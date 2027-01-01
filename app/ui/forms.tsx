"use client";
import { tr } from "../../lib/apply/i18n";

import { useId, useRef, useState, type FormEvent } from "react";
import { FileUp, Paperclip, Trash2, FileText, CheckCircle2, UploadCloud, X, LoaderCircle } from "lucide-react";
import {
  CURRENCY_CODES, DOC_KINDS, DOC_TYPES, EVENT_KINDS, EVENT_TYPES, FILE_LIMIT, STATUSES, STATUS, WORK, WORK_MODES,
  romeNow, type ApplicationDetail, type ApplicationInput, type DocKind, type DocumentDetail, type DocumentVersion,
  type EventKind, type Status, type WorkMode,
} from "../../lib/apply/model";
import { api, appPath, asVersion, errorText, storeUpload } from "../../lib/apply/client";
import { Dialog, ErrorBox, Field, FormSubmit, Select } from "./elements";
import { GrowingText } from "./profile-controls";
import {GeoInput} from "./geo-input";

export const FORMATS = ".pdf,.docx,.odt,.txt,.md,.png,.jpg,.jpeg,.webp,.gif";
export const IMAGE_FORMATS = ".png,.jpg,.jpeg,.webp,.gif";

type Salary = Pick<ApplicationInput, "salaryKind" | "salaryMin" | "salaryMax" | "currency">;

export function SalaryFields({ value, change }: { value: Salary; change: (data: Partial<Salary>) => void }) {
  const listId = useId();
  return (
    <>
      <Field label={tr("RAL")}>
        <Select value={value.salaryKind ?? ""} onChange={(event) => {
          const salaryKind = (event.target.value || null) as Salary["salaryKind"];
          change({ salaryKind, ...(salaryKind === "unknown" || salaryKind === null ? { salaryMin: null, salaryMax: null } : salaryKind === "single" ? { salaryMin: value.salaryMin ?? value.salaryMax, salaryMax: null } : {}) });
        }}>
          <option value="">{tr("Seleziona")}</option><option value="unknown">{tr("Non dichiarata")}</option><option value="single">{tr("Importo singolo")}</option><option value="range">{tr("Fascia retributiva")}</option>
        </Select>
      </Field>
      {value.salaryKind && value.salaryKind !== "unknown" && <>
        <Field label={tr("Valuta")}><input list={listId} placeholder="EUR" value={value.currency ?? ""} maxLength={3}
          onChange={(event) => change({ currency: event.target.value.toUpperCase() || null })} />
          <datalist id={listId}>{CURRENCY_CODES.map((code) => <option value={code} key={code} />)}</datalist>
        </Field>
        <Field label={value.salaryKind === "range" ? tr("RAL minima") : tr("Importo lordo annuo")}><input type="number" step="0.01" min="0" max="1000000000" placeholder={tr("Es. 30.000")} value={value.salaryMin ?? ""}
          onChange={(event) => change({ salaryMin: event.target.value === "" ? null : event.target.valueAsNumber })} /></Field>
        {value.salaryKind === "range" && <Field label={tr("RAL massima")}><input type="number" step="0.01" min="0" max="1000000000" placeholder={tr("Es. 45.000")} value={value.salaryMax ?? ""}
          onChange={(event) => change({ salaryMax: event.target.value === "" ? null : event.target.valueAsNumber })} /></Field>}
      </>}
    </>
  );
}

type Choice = { id: string; file?: File };
const noChoice = { id: "" };

function DocumentChoice({ kind, docs, value, change, disabled }: { kind: DocKind; docs: DocumentVersion[]; value: Choice; change: (value: Choice) => void; disabled?: boolean }) {
  const fileInput = useRef<HTMLInputElement>(null);
  return (
    <div className="document-choice">
      <Select aria-label={DOC_TYPES[kind] + tr(" dall’archivio")} value={value.file ? "" : value.id} disabled={disabled}
        onChange={(event) => { if (fileInput.current) fileInput.current.value = ""; change({ id: event.target.value }); }}>
        <option value="">{value.file?.name ?? tr("Dall’archivio")}</option>
        {docs.filter((doc) => doc.kind === kind).map((doc) => <option key={doc.id} value={doc.id}>{doc.name} · {doc.originalName}</option>)}
      </Select>
      <label className="button secondary icon-only upload-trigger" title={tr("Carica ") + DOC_TYPES[kind].toLowerCase()}><FileUp size={17} />
        <input ref={fileInput} aria-label={tr("Carica ") + DOC_TYPES[kind].toLowerCase()} type="file" accept={FORMATS} disabled={disabled}
          onChange={(event) => { const file = event.target.files?.[0]; if (file) change({ id: crypto.randomUUID(), file }); }} />
      </label>
      {value.file && <button className="icon-button" disabled={disabled} type="button" aria-label={tr("Rimuovi selezione del file")}
        onClick={() => { if (fileInput.current) fileInput.current.value = ""; change(noChoice); }}><Trash2 size={16} /></button>}
    </div>
  );
}

async function resolveChoice(choice: Choice, kind: DocKind) {
  if (!choice.file) return { id: choice.id };
  if (choice.file.size > FILE_LIMIT) throw new Error(tr("Il file supera il limite di 15 MB."));
  const name = choice.file.name.replace(/\.[^.]+$/, "") || choice.file.name;
  return { id: choice.id, doc: asVersion(await storeUpload(choice.file, kind, name.slice(0, 250), choice.id)) };
}

export function QuickApplication({ docs, onDocument, onSaved, close }: {
  docs: DocumentVersion[]; onDocument: (doc: DocumentVersion) => void; onSaved: (result: ApplicationDetail) => void; close: () => void;
}) {
  const id = useRef<string | null>(null);
  const [values, setValues] = useState({
    company: "", role: "", jobUrl: "", appliedDate: "", workMode: "", status: "", country: "", city: "",
  });
  const [salary, setSalary] = useState<Salary>({ salaryKind: null, salaryMin: null, salaryMax: null, currency: "EUR" });
  const [cv, setCv] = useState<Choice>(noChoice);
  const [cover, setCover] = useState<Choice>(noChoice);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = (key: keyof typeof values, value: string) => setValues((previous) => ({ ...previous, [key]: value }));

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!values.company.trim() || !values.role.trim()) { setError(tr("Compila azienda e posizione.")); return; }
    if (salary.salaryMin != null && salary.salaryMax != null && salary.salaryMin > salary.salaryMax) {
      setError(tr("La RAL minima deve essere inferiore o uguale alla RAL massima.")); return;
    }
    id.current ??= crypto.randomUUID();
    setError(""); setBusy(true);
    try {
      const first = await resolveChoice(cv, "cv");
      if (first.doc) { onDocument(first.doc); setCv({ id: first.id }); }
      const second = await resolveChoice(cover, "cover");
      if (second.doc) { onDocument(second.doc); setCover({ id: second.id }); }
      const result = await api<ApplicationDetail>("applications", "POST", {
        ...salary, id: id.current, ...values, currency: salary.salaryKind && salary.salaryKind !== "unknown" ? salary.currency : null,
        workMode: (values.workMode || null) as WorkMode | null, status: (values.status || null) as Status | null,
        jobUrl: values.jobUrl.trim() || null, appliedDate: values.appliedDate || null, country: values.country.trim()||null, city:values.city.trim()||null, documentIds: [first.id, second.id].filter(Boolean),
      });
      onSaved(result);
    } catch (error) {
      setError(errorText(error));
    } finally { setBusy(false); }
  }

  return (
    <Dialog title={tr("Nuova candidatura")} close={close} busy={busy}>
      <form className="dialog-form" onSubmit={submit}>
        <div className="dialog-body">
          <div className="form-grid">
            <Field label={tr("Azienda *")}><input required autoFocus maxLength={250} placeholder={tr("Nome dell’azienda")} value={values.company} onChange={(event) => input("company", event.target.value)} /></Field>
            <Field label={tr("Posizione *")}><input required maxLength={250} placeholder={tr("Titolo della posizione")} value={values.role} onChange={(event) => input("role", event.target.value)} /></Field>
            <Field label={tr("Stato")}><Select value={values.status} onChange={(event) => input("status", event.target.value)}><option value="">{tr("Senza stato")}</option>{STATUSES.map((status) => <option key={status} value={status}>{STATUS[status].label}</option>)}</Select></Field>
            <Field label={tr("Data di candidatura")}><input type="date" value={values.appliedDate} onChange={(event) => input("appliedDate", event.target.value)} /></Field>
            <Field label={tr("Paese")}><GeoInput label={tr("Paese")} kind="country" value={values.country} onChange={v=>input("country",v)}/></Field>
            <Field label={tr("Città")}><GeoInput label={tr("Città")} kind="city" country={values.country} value={values.city} onChange={v=>input("city",v)} onPick={r=>setValues(prev=>({...prev,city:r.name,country:r.country}))}/></Field>
            <Field label={tr("Modalità lavorativa")}><Select value={values.workMode} onChange={(event) => input("workMode", event.target.value)}><option value="">{tr("Seleziona")}</option>{WORK_MODES.map((work) => <option key={work} value={work}>{WORK[work]}</option>)}</Select></Field>
            <SalaryFields value={salary} change={(next) => setSalary((current) => ({ ...current, ...next }))} />
            <Field label={tr("Link all’annuncio")} wide><input type="url" maxLength={2500} placeholder="https://" value={values.jobUrl} onChange={(event) => input("jobUrl", event.target.value)} /></Field>
          </div>
          <div className="quick-files">
            <div className="field"><span>{tr("Curriculum")}</span><DocumentChoice kind="cv" docs={docs} value={cv} change={setCv} disabled={busy} /></div>
            <div className="field"><span>{tr("Cover letter")}</span><DocumentChoice kind="cover" docs={docs} value={cover} change={setCover} disabled={busy} /></div>
          </div>
          {error && <ErrorBox message={error} />}
        </div>
        <footer className="dialog-footer"><button type="button" className="button secondary" onClick={close} disabled={busy}>{tr("Annulla")}</button><FormSubmit busy={busy} label={tr("Crea candidatura")} /></footer>
      </form>
    </Dialog>
  );
}

function formatFileSize(bytes:number){return bytes>=1024*1024?tr("{0} MB",(bytes/(1024*1024)).toFixed(1)):tr("{0} KB",Math.max(1,Math.round(bytes/1024)));}
function DocumentDropzone({file,busy,choose,master,masterKind}:{file:File|null;busy:boolean;choose:(f:File|null)=>void;master:boolean;masterKind:"cv"|"cover"}){
 const ref=useRef<HTMLInputElement>(null);const [dragging,setDragging]=useState(false);
 const accept=master?".pdf,.docx,.odt,.txt,.md":FORMATS;
 function picked(f:File|null){choose(f);if(ref.current)ref.current.value="";}
 return <div className={"document-dropzone"+(dragging?" dragging":"")+(file?" has-file":"")} onDragOver={e=>{e.preventDefault();if(!busy)setDragging(true);}} onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))setDragging(false);}} onDrop={e=>{e.preventDefault();setDragging(false);if(!busy)picked(e.dataTransfer.files[0]??null);}}>
   <input ref={ref} type="file" className="sr-only" aria-hidden="true" tabIndex={-1} aria-label={tr("Selezione file")} accept={accept} disabled={busy} onChange={e=>picked(e.target.files?.[0]??null)}/>
   {file?<><div className="dropzone-selected"><span className="dropzone-file-icon"><FileText size={27}/></span><div><strong>{file.name}</strong><p>{formatFileSize(file.size)} {tr("· Pronto al caricamento")}</p></div><CheckCircle2 size={22} className="dropzone-check"/><button type="button" className="icon-button" disabled={busy} aria-label={tr("Rimuovi file selezionato")} onClick={()=>picked(null)}><X size={19}/></button></div><button type="button" className="button secondary" onClick={()=>ref.current?.click()} disabled={busy}>{tr("Sostituisci file")}</button></>:<><span className="dropzone-upload-icon"><UploadCloud size={32}/></span><strong>{tr("Trascina il file qui")}</strong><p>{master?(masterKind==="cover"?tr("PDF o documento della cover letter"):tr("PDF o documento del curriculum")):tr("PDF, Word, ODT, testo o immagini")} {tr("· max 15 MB")}</p><button type="button" className="button secondary dropzone-browse" onClick={()=>ref.current?.click()} disabled={busy}><FileUp size={17}/> {tr("Scegli file")}</button></>}
 </div>;
}
export function UploadDocument({ close, save, base, initialName, master=false, masterKind="cv", initialKind }: { close: () => void; save: (doc: DocumentDetail) => void; base?: DocumentVersion; initialName?: string; master?:boolean;masterKind?:"cv"|"cover";initialKind?:DocKind }) {
  const id = useRef<string | null>(null);
  const [kind, setKind] = useState<DocKind>(base?.kind ?? (master?masterKind:initialKind??"cv"));
  const [name, setName] = useState(initialName ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pick=(next:File|null)=>{setError("");setFile(next);if(next&&!name)setName(next.name.replace(/\.[^.]+$/, "").slice(0,250));};
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!file) { setError(tr("Seleziona un file.")); return; }
    if (file.size > FILE_LIMIT) { setError(tr("Il file supera il limite di 15 MB.")); return; }
    id.current ??= crypto.randomUUID();
    setBusy(true); setError("");
    try { save(await storeUpload(file, kind, name.trim()||file.name.replace(/\.[^.]+$/,""), id.current, base?.id, master)); }
    catch (error) { setError(errorText(error)); }
    finally { setBusy(false); }
  }
  return <Dialog title={master?(masterKind==="cover"?tr("Carica cover letter"):tr("Carica CV master")):base?tr("Carica una nuova versione"):tr("Carica documento")} description={master?(masterKind==="cover"?tr("Questa sarà la cover letter di riferimento del profilo."):tr("Questo documento diventerà il curriculum di riferimento del profilo.")):tr("Carica un documento nel tuo archivio privato.")} close={close} busy={busy}>
      <form className="dialog-form doc-upload-form" onSubmit={submit}>
        <div className="dialog-body doc-upload-body">
          <DocumentDropzone file={file} busy={busy} choose={pick} master={master} masterKind={masterKind}/>
          <div className="doc-upload-fields">{!master&&<Field label={tr("Tipo di documento")}><Select value={kind} disabled={!!base || !!initialKind || busy} onChange={event=>setKind(event.target.value as DocKind)}>{DOC_KINDS.map(kind=><option key={kind} value={kind}>{DOC_TYPES[kind]}</option>)}</Select></Field>}
          <Field label={tr("Nome della versione")}><input maxLength={250} placeholder={tr("Es. CV Operations")} value={name} onChange={e=>setName(e.target.value)}/></Field></div>
          {master&&<div className="upload-privacy-note"><CheckCircle2 size={16}/> <span>{tr("Il file resta privato e potrai scaricarlo dal profilo.")}</span></div>}
          {error&&<ErrorBox message={error}/>}
        </div>
        <footer className="dialog-footer"><button type="button" className="button secondary" onClick={close} disabled={busy}>{tr("Annulla")}</button><button type="submit" className="button primary" disabled={busy||!file}>{busy&&<LoaderCircle className="spin" size={16}/>} {busy?tr("Caricamento…"):master?(masterKind==="cover"?tr("Carica cover letter"):tr("Carica e imposta CV")):tr("Carica documento")}</button></footer>
      </form>
  </Dialog>;
}

export function WriteLetter({ base, close, save }: { base?: DocumentDetail; close: () => void; save: (doc: DocumentDetail) => void }) {
  const id = useRef<string | null>(null);
  const [name, setName] = useState(base?.name ?? "");
  const [text, setText] = useState(base?.body ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault();
    id.current ??= crypto.randomUUID();
    setBusy(true); setError("");
    try { save(await api<DocumentDetail>("documents/letters", "POST", { id: id.current, name, body: text, baseId: base?.id })); }
    catch (error) { setError(errorText(error)); }
    finally { setBusy(false); }
  }
  return (
    <Dialog title={base ? tr("Modifica cover letter") : tr("Scrivi cover letter")} close={close} busy={busy}
      description={base ? tr("Le candidature già collegate conserveranno la versione che hai inviato.") : undefined}>
      <form className="dialog-form" onSubmit={submit}>
        <div className="dialog-body form-grid">
          <Field label={tr("Nome della versione")} wide><input required autoFocus maxLength={250} placeholder={tr("Es. Cover letter · Azienda")} value={name} onChange={(event) => setName(event.target.value)} /></Field>
          <Field label={tr("Testo della lettera")} wide><GrowingText required rows={8} maxLength={100000} placeholder={tr("Scrivi o incolla la tua lettera…")} value={text} onChange={(event) => setText(event.target.value)} /></Field>
          {error && <div className="wide"><ErrorBox message={error} /></div>}
        </div>
        <footer className="dialog-footer"><button type="button" className="button secondary" onClick={close} disabled={busy}>{tr("Annulla")}</button><FormSubmit busy={busy} label={base ? tr("Salva nuova versione") : tr("Salva cover letter")} /></footer>
      </form>
    </Dialog>
  );
}

export function AttachDialog({ appId, kind, docs, replace, mode="archive", addDoc, save, close }: {
  appId: string; kind: DocKind; docs: DocumentVersion[]; replace: boolean; mode?:"archive"|"upload"; addDoc: (doc: DocumentVersion) => void;
  save: (result: ApplicationDetail) => void; close: () => void;
}) {
  const [value, setValue] = useState<Choice>(noChoice);
  const [selectionMode,setSelectionMode]=useState<"archive"|"upload">(mode);
  const [archiveSearch,setArchiveSearch]=useState("");
  const archiveDocs=docs.filter(d=>d.kind===kind);
  const matching=archiveDocs.filter(d=>!archiveSearch.trim()||(d.name+" "+d.originalName).toLocaleLowerCase().includes(archiveSearch.trim().toLocaleLowerCase()));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!value.id) { setError(tr("Seleziona un documento o carica un file.")); return; }
    setBusy(true); setError("");
    try {
      const result = await resolveChoice(value, kind);
      if (result.doc) { addDoc(result.doc); setValue({ id: result.id }); }
      save(await api<ApplicationDetail>(appPath(appId, "/documents"), "POST", { documentId: result.id }));
    } catch (error) { setError(errorText(error)); }
    finally { setBusy(false); }
  }
  return (
    <Dialog title={(replace ? tr("Sostituisci collegamento · ") : tr("Associa documento · ")) + DOC_TYPES[kind]} close={close} busy={busy}>
      <form className="dialog-form" onSubmit={submit}>
        <div className="dialog-body attach-document-body">
          <div className="attach-mode" role="group" aria-label={tr("Origine documento")}><button className={selectionMode==="archive"?"active":""} aria-pressed={selectionMode==="archive"} type="button" disabled={busy} onClick={()=>{setSelectionMode("archive");setValue(noChoice);setError("");}}><FileText size={18}/> {tr("Dall’archivio")}</button><button className={selectionMode==="upload"?"active":""} aria-pressed={selectionMode==="upload"} type="button" disabled={busy} onClick={()=>{setSelectionMode("upload");setValue(noChoice);setError("");}}><FileUp size={18}/> {tr("Carica file")}</button></div>
          {selectionMode==="archive"?<div className="attach-archive"><Field label={tr("Cerca versione")}><input type="search" placeholder={tr("Cerca un documento…")} value={archiveSearch} onChange={e=>setArchiveSearch(e.target.value)}/></Field>{matching.length?<div className="attach-list" role="group" aria-label={tr("Documenti disponibili")}>{matching.map(d=><button type="button" key={d.id} aria-pressed={value.id===d.id} className={"attach-list-row"+(value.id===d.id?" selected":"")} onClick={()=>setValue({id:d.id})} disabled={busy}><span className="attach-file-icon"><FileText size={22}/></span><span className="attach-file-text"><strong>{d.name}</strong><small>{d.originalName}</small></span><span className="attach-radio" aria-hidden="true">{value.id===d.id?<CheckCircle2 size={21}/>:null}</span></button>)}</div>:<p className="attach-empty">{archiveDocs.length?tr("Nessun documento corrisponde alla ricerca."):tr("Nessun documento di questo tipo in archivio.")} <button type="button" className="text-button" onClick={()=>setSelectionMode("upload")}>{tr("Carica un file")}</button></p>}</div>:<DocumentDropzone file={value.file??null} busy={busy} choose={file=>setValue(file?{id:crypto.randomUUID(),file}:noChoice)} master={false} masterKind="cv"/>}
          {error&&<ErrorBox message={error}/>}
        </div>
        <footer className="dialog-footer"><button type="button" className="button secondary" onClick={close} disabled={busy}>{tr("Annulla")}</button><button className="button primary" type="submit" disabled={busy||!value.id}>{busy&&<LoaderCircle className="spin" size={16}/>} {replace?tr("Aggiorna collegamento"):tr("Associa documento")}</button></footer>
      </form>
    </Dialog>
  );
}

export function EventDialog({ appId, close, save }: { appId: string; close: () => void; save: (result: ApplicationDetail) => void }) {
  const id = useRef<string | null>(null);
  const [type, setType] = useState<EventKind>("note");
  const [happenedAt, setHappenedAt] = useState(() => romeNow());
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault();
    id.current ??= crypto.randomUUID();
    setBusy(true); setError("");
    try { save(await api<ApplicationDetail>(appPath(appId, "/events"), "POST", { id: id.current, type, happenedAt, title, note })); }
    catch (error) { setError(errorText(error)); }
    finally { setBusy(false); }
  }
  return (
    <Dialog title={tr("Aggiungi alla timeline")} close={close} busy={busy}>
      <form className="dialog-form" onSubmit={submit}>
        <div className="dialog-body form-grid">
          <Field label={tr("Tipo di evento")}><Select value={type} onChange={(event) => setType(event.target.value as EventKind)}>{EVENT_KINDS.map((kind) => <option value={kind} key={kind}>{EVENT_TYPES[kind]}</option>)}</Select></Field>
          <Field label={tr("Data e ora")}><input type="datetime-local" value={happenedAt} required onChange={(event) => setHappenedAt(event.target.value)} /></Field>
          <Field label={tr("Titolo")} wide><input value={title} maxLength={250} onChange={(event) => setTitle(event.target.value)} placeholder={tr("Es. Colloquio con il team")} /></Field>
          <Field label={tr("Note")} wide><textarea value={note} rows={5} maxLength={16000} onChange={(event) => setNote(event.target.value)} placeholder={tr("Aggiungi dettagli sull’evento")} /></Field>
          {error && <div className="wide"><ErrorBox message={error} /></div>}
        </div>
        <footer className="dialog-footer"><button type="button" className="button secondary" onClick={close} disabled={busy}>{tr("Annulla")}</button><FormSubmit busy={busy} label={tr("Aggiungi evento")} /></footer>
      </form>
    </Dialog>
  );
}

export type Confirmation = { title: string; description: string; label: string; kind?: "primary"|"danger"; action: () => Promise<void> };

export function ConfirmDialog({ confirmation, close }: { confirmation: Confirmation; close: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError("");
    try { await confirmation.action(); close(); }
    catch (error) { setError(errorText(error)); }
    finally { setBusy(false); }
  }
  return (
    <Dialog title={confirmation.title} description={confirmation.description} close={close} busy={busy}>
      <form className="dialog-form" onSubmit={submit}>
        {error && <div className="dialog-body"><ErrorBox message={error} /></div>}
        <footer className="dialog-footer">
          <button type="button" className="button secondary" autoFocus onClick={close} disabled={busy}>{tr("Annulla")}</button>
          <button type="submit" className={"button "+(confirmation.kind??"danger")} disabled={busy}>{confirmation.kind==="primary"?<CheckCircle2 size={16}/>:<Trash2 size={16}/>} {busy ? "Attendi…" : confirmation.label}</button>
        </footer>
      </form>
    </Dialog>
  );
}
