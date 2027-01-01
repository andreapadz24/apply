"use client";
import { tr, intlLocale } from "../../lib/apply/i18n";

import { useEffect, useState } from "react";
import { ArrowDownToLine, Info, ExternalLink, FilePlus2, FileText, FolderOpen, Layers, Link2, PencilLine, Plus, Search, Trash2, Upload } from "lucide-react";
import { DOC_KINDS, DOC_TYPES, fileLabel, fileSize, formatDay, romeNow, type ApplicationSummary, type DocKind, type DocumentDetail, type DocumentVersion } from "../../lib/apply/model";
import { api, docFile, docPath, errorText } from "../../lib/apply/client";
import { FullDocument } from "./full-document";

import { Busy, Dialog, DownloadLink, Empty, ErrorBox, FileGlyph } from "./elements";

export function Documents({ docs, open, upload, write }: { docs: DocumentVersion[]; open: (id: string) => void; upload: () => void; write: () => void }) {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<DocKind | "all">("all");
  const term = query.toLocaleLowerCase(intlLocale()).trim();
  const shown = docs.filter((doc) => (kind === "all" || kind === doc.kind) && (!term || (doc.name + " " + doc.originalName).toLocaleLowerCase(intlLocale()).includes(term)));
  return (
    <div className="view">
      <header className="page-heading"><div><h1>{tr("Documenti")}</h1><p>{docs.length} {docs.length === 1 ? tr("versione in archivio") : tr("versioni in archivio")}</p></div>
        <div className="heading-actions"><button type="button" className="button secondary" onClick={write}><PencilLine size={17} />{tr("Scrivi cover letter")}</button><button type="button" className="button primary" onClick={upload}><Upload size={17} />{tr("Carica documento")}</button></div>
      </header>
      <div className="list-toolbar document-toolbar">
        <label className="search"><Search size={18} /><input placeholder={tr("Cerca un documento")} aria-label={tr("Cerca documenti")} value={query} onChange={(event) => setQuery(event.target.value)} /></label>
        <div className="view-switch" role="group" aria-label={tr("Tipo di documento")}>
          <button type="button" className={kind === "all" ? "active" : ""} aria-pressed={kind === "all"} onClick={() => setKind("all")}>{tr("Tutti")}</button>
          {DOC_KINDS.map((value) => <button key={value} type="button" className={kind === value ? "active" : ""} aria-pressed={kind === value} onClick={() => setKind(value)}>{value === "other" ? tr("Altri") : DOC_TYPES[value]}</button>)}
        </div>
      </div>
      {shown.length ? (
        <div className="document-grid">
          {shown.map((doc) => (
            <article key={doc.id} className="surface document-card">
              <button type="button" className="document-card-main" onClick={() => open(doc.id)}>
                <FileGlyph kind={doc.kind} /><strong>{doc.name}</strong><span>{doc.originalName}</span>
              </button>
              <div className="document-card-foot"><span><Link2 size={15} />{doc.usedBy.length ? tr("Usato in ") + doc.usedBy.length : tr("Mai associato")}</span><DownloadLink iconOnly href={docFile(doc.id, true)} label={tr("Scarica ") + doc.name} /></div>
            </article>
          ))}
        </div>
      ) : <section className="surface"><Empty icon={<FolderOpen size={24} />} title={docs.length ? tr("Nessun documento trovato") : tr("Il tuo archivio è ancora vuoto")}
        description={docs.length ? undefined : tr("Carica il primo curriculum o scrivi una cover letter.")}
        action={docs.length ? <button className="button secondary" type="button" onClick={() => { setKind("all"); setQuery(""); }}>{tr("Mostra tutti")}</button>
          : <button className="button secondary" type="button" onClick={upload}><FilePlus2 size={17} />{tr("Carica un documento")}</button>} /></section>}
    </div>
  );
}

export function DocumentPreview({ id, docs, apps, close, open, openApp, edit, upload, remove, masterIds=[] }: {
  id: string; docs: DocumentVersion[]; apps: ApplicationSummary[]; close: () => void; masterIds?:string[]; open: (id: string) => void;
  openApp: (id: string) => void; edit: (doc: DocumentDetail) => void; upload: (doc: DocumentVersion) => void; remove: (doc: DocumentVersion) => void;
}) {
  const [doc, setDoc] = useState<DocumentDetail | null>(null);
  const [error, setError] = useState("");
  const [attempt, retry] = useState(0);
  const [info,setInfo]=useState(false);
  useEffect(() => {
    let active = true;
    api<DocumentDetail>(docPath(id)).then((result) => { if (active) setDoc(result); }).catch((failure) => { if (active) setError(errorText(failure)); });
    return () => { active = false; };
  }, [id, attempt]);
  const summary = docs.find((doc) => doc.id === id);
  const current = doc?.id === id ? doc : null;
  const master=masterIds.includes(id);
  const related = current ? docs.filter((version) => version.seriesId === current.seriesId && version.id !== id) : [];
  return (
    <Dialog title={current?.name ?? summary?.name ?? tr("Anteprima documento")} close={close} wide className="document-full-dialog"
      description={current ? DOC_TYPES[current.kind] + " · " + fileLabel(current) + " · " + fileSize(current.size) : undefined}>
      <div className="full-preview-body">
        {error ? <ErrorBox message={error} retry={() => {setError("");retry(value=>value+1);}}/> : current ? <FullDocument key={current.id} doc={current}/> : <Busy label={tr("Caricamento documento…")}/>}
      </div>
      {current&&<footer className="document-full-footer"><button type="button" className="button secondary" onClick={()=>setInfo(true)}><Info size={18}/><span>{tr("Informazioni")}</span></button><div className="spacer"/><DownloadLink href={docFile(current.id,true)} label={tr("Scarica")}/></footer>}
      {info&&current&&<Dialog title={tr("Informazioni documento")} description={current.originalName} close={()=>setInfo(false)} wide><div className="dialog-body"><div className="preview-meta">{master&&<p className="muted text-small">{tr("Documento di riferimento del profilo. Per eliminarlo, seleziona prima un altro documento nelle impostazioni o rimuovi il riferimento.")}</p>}<section><h3><Link2 size={16}/>{tr("Candidature collegate")}</h3>{current.usedBy.length?<div className="preview-links">{current.usedBy.map(appId=>{const app=apps.find(item=>item.id===appId);return app?<button type="button" className="text-button" key={appId} onClick={()=>openApp(appId)}>{app.company} · {app.role}</button>:null;})}</div>:<p className="muted text-small">{tr("Nessun collegamento.")}</p>}</section>{related.length>0&&<section><h3><Layers size={16}/>{tr("Altre versioni")}</h3><div className="preview-links">{related.map(version=><button type="button" className="text-button" key={version.id} onClick={()=>{setInfo(false);open(version.id);}}>{version.name} · {formatDay(romeNow(new Date(version.createdAt)))}</button>)}</div></section>}</div></div><footer className="dialog-footer"><button type="button" className="icon-button danger-text" disabled={current.usedBy.length>0||master} onClick={()=>{setInfo(false);remove(current);}} title={master?tr("Rimuovi prima il riferimento nelle impostazioni del profilo"):current.usedBy.length?tr("Versione utilizzata in una candidatura"):tr("Elimina versione")} aria-label={tr("Elimina versione")}><Trash2 size={18}/></button><span className="spacer"/>{current.written?<button type="button" className="button secondary" onClick={()=>edit(current)}><PencilLine size={16}/>{tr("Modifica lettera")}</button>:<button type="button" className="button secondary" onClick={()=>upload(current)}><Plus size={16}/>{tr("Nuova versione")}</button>}{current.mime==="application/pdf"&&<a className="button secondary" href={docFile(current.id)} target="_blank" rel="noreferrer"><ExternalLink size={16}/>{tr("Apri PDF")}</a>}</footer></Dialog>}
    </Dialog>
  );
}
