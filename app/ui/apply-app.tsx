"use client";
import { revealTheme } from "./theme-wave";
import {SyncIndicator} from './sync-status';
import {useAutoSync} from './auto-sync';
import { tr, language, LOCALES, subscribeLanguage, currentLanguage } from "../../lib/apply/i18n";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import {
  ArrowDownToLine, BriefcaseBusiness, Check, FolderOpen, LayoutDashboard, LoaderCircle,
  Languages, Link2, LockKeyhole, LogOut, Monitor, Moon, Settings, Sun, TriangleAlert, UserRound, X,
} from "lucide-react";
import {
  romeNow, isOpportunity, type Application, type ApplicationDetail, type DocKind, type DocumentDetail,
  type DocumentVersion, type Profile, type Status, type Workspace,
} from "../../lib/apply/model";
import { api, appPath, asVersion, docPath, errorText, exportCsv } from "../../lib/apply/client";
import { Applications } from "./applications";
import { Detail, DetailLoader, toSummary } from "./detail";
import { Documents, DocumentPreview } from "./documents";
import { Brand, Busy, ErrorBox, NewButton } from "./elements";
import { AttachDialog, ConfirmDialog, EventDialog, QuickApplication, UploadDocument, WriteLetter, type Confirmation } from "./forms";
import { Overview, type Preset } from "./overview";
import {LanguageButton,chooseLanguage} from "./language";
import { ProfileView } from "./profile";
import { Opportunities, CareerSwitcher } from "./opportunities";
import type { CareerProfileState, CareerCopyField } from "../../lib/apply/career-profile";
import { ProfileEditor } from "./profile-editor";
import {DeviceSyncSettings} from "./device-sync";
import {AgentConnectionSettings} from "./agent-connection";
import {DeviceBackupSettings} from "./device-backup";
import {PwaInstallAdvice,PwaUpdateBanner,PwaUpdateSettings,usePwaUpdate,activateUpdate,type PwaUpdate} from "./pwa";
import {currentBuild} from "../../lib/apply/pwa-update";
import {mobileEdition} from "../../lib/apply/mobile-runtime";
import { changeCareerField } from "../../lib/apply/profile-edit";

const sections = [
  { id: "overview", get label(){return tr("Overview");}, get mobileLabel(){return tr("Home");}, icon: LayoutDashboard, hash: "overview" },
  { id: "applications", get label(){return tr("Candidature");}, get mobileLabel(){return tr("Lavori");}, icon: BriefcaseBusiness, hash: "candidature" },
  { id: "documents", get label(){return tr("Documenti");}, get mobileLabel(){return tr("Documenti");}, icon: FolderOpen, hash: "documenti" },
  { id: "profile", get label(){return tr("Profilo");}, get mobileLabel(){return tr("Profilo");}, icon: UserRound, hash: "profilo" },
  { id: "settings", get label(){return tr("Impostazioni");}, get mobileLabel(){return tr("Altro");}, icon: Settings, hash: "impostazioni" },
] as const;
type Section = typeof sections[number]["id"] | "prospects";
type Route = { section: Section; id?: string };
type Theme = "system" | "light" | "dark";
type Overlay =
  | { kind: "quick" }
  | { kind: "upload"; base?: DocumentVersion; initialName?: string; master?:boolean; masterKind?:"cv"|"cover"; initialKind?:DocKind }
  | { kind: "write"; base?: DocumentDetail; master?:boolean }
  | { kind: "document"; id: string }
  | { kind: "attach"; id: string; doc: DocKind; replace: boolean; mode?:"archive"|"upload" }
  | { kind: "event"; id: string }
  | { kind: "confirm"; data: Confirmation };

function routeFromHash(): Route {
  const [page, id] = window.location.hash.slice(1).split("/");
  const section: Section = page === "da-candidare" ? "prospects" : sections.find((item) => item.hash === page)?.id ?? "overview";
  return { section, id: (section === "applications" || section === "prospects") && id ? id : undefined };
}

function routeHash(route: Route) {
  return "#" + (route.section === "prospects" ? "da-candidare" : sections.find((item) => item.id === route.section)!.hash) + (route.id ? "/" + route.id : "");
}

function readTheme(): Theme {
  try{const value = localStorage.getItem("apply.theme");
  return value === "light" || value === "dark" || value === "system" ? value : "light";}catch{return "light";}
}

function profileInitials(profile: Profile) {
  return (profile.name === "Account personale" ? profile.email.split("@")[0].replace(/[._-]/g, " ") : profile.name)
    .split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase();
}

export function SettingsView({ theme, choose, profile, notify, update, applyUpdate }: { theme: Theme; choose: (theme: Theme, trigger: HTMLButtonElement) => void; profile: Profile; notify: (message: string, failure?: boolean) => void; update:PwaUpdate; applyUpdate:()=>Promise<void> }) {
  const [exporting, setExporting] = useState(false);
  async function download() {
    setExporting(true);
    try { await exportCsv(); notify(tr("Esportazione pronta.")); }
    catch (error) { notify(errorText(error), true); }
    finally { setExporting(false); }
  }
  return (
    <div className="settings-general">
      <PwaUpdateSettings update={update} apply={applyUpdate}/>
      <section className="surface settings-panel">
        <div className="settings-title-row"><span className="profile-section-icon"><Sun size={24}/></span><div><h2>{tr("Aspetto")}</h2><p>{tr("Scegli come vuoi visualizzare Apply.")}</p></div></div>
        <div className="theme-choices" role="group" aria-label={tr("Tema")}>
          {([{ id: "light", title: tr("Chiaro"), icon: Sun }, { id: "dark", title: tr("Scuro"), icon: Moon }, { id: "system", title: tr("Sistema"), icon: Monitor }] as const).map(({ id, title, icon: Icon }) => (
            <button type="button" className={theme === id ? "active" : ""} key={id} onClick={event => choose(id, event.currentTarget)} aria-pressed={theme === id}><Icon size={20} /><span>{title}</span>{theme === id && <Check size={15} />}</button>
          ))}
        </div>
      </section>
      <section className="surface settings-panel">
        <div className="settings-title-row"><span className="profile-section-icon"><Languages size={24}/></span><div><h2>{tr("Lingua")}</h2><p>{tr("Scegli la lingua dell’interfaccia.")}</p></div></div>
        <div className="language-options" role="group" aria-label={tr("Lingua")}>{LOCALES.map(l=><button type="button" lang={l.id} className={language===l.id?"active":""} aria-pressed={language===l.id} key={l.id} onClick={async()=>{if(l.id!==language){if(!await chooseLanguage(l.id))notify(tr("Impossibile salvare la lingua. Riprova."),true);}}}>{l.name}</button>)}</div>
      </section>
      <section className="surface settings-panel">
        <div className="settings-title-row"><span className="profile-section-icon settings-export-icon"><ArrowDownToLine size={24}/></span><div><h2>{tr("I tuoi dati")}</h2><p>{tr("Esporta una copia delle candidature per tenerla con te.")}</p></div></div>
        <div className="settings-line"><div><strong>{tr("Candidature in CSV")}</strong><p>{tr("Scarica i dati delle candidature e i nomi delle versioni collegate.")}</p></div>
          <button type="button" className="button secondary" onClick={() => { void download(); }} disabled={exporting}>{exporting ? <LoaderCircle size={16} className="spin" /> : <ArrowDownToLine size={16} />}{exporting ? tr("Esportazione…") : tr("Esporta CSV")}</button></div>
      </section>
      <section className="surface settings-panel">
        <div className="settings-title-row"><span className="profile-section-icon settings-account-icon"><LockKeyhole size={24}/></span><div><h2>{tr("Account e privacy")}</h2><p>{tr(mobileEdition?"I dati restano su questo dispositivo.":"I dati restano sul tuo computer.")}</p></div></div>
        <div className="settings-line settings-account-line"><div className="settings-profile settings-account-profile"><span className="settings-account-avatar" aria-hidden="true">{profileInitials(profile)}</span><div className="settings-account-details"><strong>{profile.name}</strong><p>{tr("Database e documenti locali")}</p></div></div>
          <span className="profile-private"><LockKeyhole size={16}/> {tr("Solo locale")}</span></div>
      </section>
    </div>
  );
}

export function ApplyApp({ initial, profile, timestamp, careerInitial = null }: { initial: Workspace | null; profile: Profile; timestamp: number; careerInitial?: CareerProfileState | null }) {
  useSyncExternalStore(subscribeLanguage,currentLanguage,currentLanguage);
  const [careerState,setCareerState]=useState(careerInitial);
  const pwa=usePwaUpdate();
  const auto=useAutoSync();
  const [settingsPane,setSettingsPane]=useState<"general"|"profile"|"connections"|"backup">(()=>{try{if(sessionStorage.getItem("apply.show-install")==="1")return "connections";}catch{}return "general";});
  const [profileEditorStart,setProfileEditorStart]=useState<{tab:string;group?:string}>({tab:"identity"});
  const careerProfile=careerState?.profile??null;
  const [workspace, setWorkspace] = useState(initial);
  const [startupLoading, setStartupLoading] = useState(false);
  const [startupError, setStartupError] = useState("");
  const [route, setRoute] = useState<Route>(()=>typeof window==="undefined"?{section:"overview"}:routeFromHash());
  const routeRef = useRef<Route>(route);
  const [preset, setPreset] = useState<Preset | null>(null);
  const [prepared, setPrepared] = useState<ApplicationDetail | null>(null);
  const [external, setExternal] = useState<ApplicationDetail | null>(null);
  const [overlay, setOverlay] = useState<Overlay | null>(null);
  const [theme, setTheme] = useState<Theme>(()=>typeof window==="undefined"?"light":readTheme());
  const [dark, setDark] = useState(()=>typeof window!=="undefined"&&(readTheme()==="dark"||readTheme()==="system"&&matchMedia("(prefers-color-scheme: dark)").matches));
  const [time, setTime] = useState(timestamp);
  const [busy, setBusy] = useState(new Set<string>());
  const [toast, setToast] = useState<{ message: string; error: boolean; id: number } | null>(null);
  const leave = useRef<(() => Promise<boolean>) | null>(null);
  const toastTimer = useRef<number | null>(null);
  const stateWrites = useRef(new Set<string>());

  const notify = useCallback((message: string, error = false) => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    setToast({ message, error, id: Date.now() });
    toastTimer.current = window.setTimeout(() => setToast(null), error ? 6400 : 3600);
  }, []);

  const setCurrent = useCallback((next: Route, detail: ApplicationDetail | null = null) => {
    routeRef.current = next;
    setRoute(next);
    setPrepared(detail);
    setExternal(null);
  }, []);

  // Reset the page position after the next route has committed, before paint.
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [route.section, route.id]);

  async function flush() {
    const saved = await (leave.current?.() ?? Promise.resolve(true));
    if (!saved) notify(tr("Correggi o annulla le modifiche in sospeso."), true);
    return saved;
  }

  async function applyUpdate(){
    if(overlay || stateWrites.current.size){notify(tr("Completa o chiudi le modifiche in corso prima di aggiornare."),true);return;}
    if(!(await flush()))return;
    if(stateWrites.current.size)return;
    try{await activateUpdate();}catch{notify(tr("Aggiornamento non completato. Riprova."),true);}
  }
  async function navigate(next: Route, detail: ApplicationDetail | null = null, skipSave = false) {
    if (routeRef.current.section === next.section && routeRef.current.id === next.id) return;
    if (!skipSave && !(await flush())) return;
    if (window.location.hash !== routeHash(next)) window.history.pushState(null, "", routeHash(next));
    setCurrent(next, detail);
  }

  useEffect(() => {
    const initialRoute=routeFromHash();if(initialRoute.section!==routeRef.current.section||initialRoute.id!==routeRef.current.id)setCurrent(initialRoute);
    const fromHistory = async () => {
      const current = routeRef.current;
      const next = routeFromHash();
      if (current.section === next.section && current.id === next.id) return;
      if (leave.current && !(await leave.current())) {
        window.history.replaceState(null, "", routeHash(current));
        notify(tr("Correggi o annulla le modifiche in sospeso."), true);
        return;
      }
      setOverlay(null);
      setCurrent(next);
    };
    window.addEventListener("hashchange", fromHistory);
    const interval = window.setInterval(() => setTime(Date.now()), 30_000);
    return () => {
      window.removeEventListener("hashchange", fromHistory);
      window.clearInterval(interval);
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    };
  }, [setCurrent, notify]);

  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const update = () => {
      const setting = readTheme();
      setTheme(setting);
      const isDark = setting === "dark" || (setting === "system" && media.matches);
      setDark(isDark);
      document.documentElement.dataset.theme = isDark ? "dark" : "light";
    };
    update();
    media.addEventListener("change", update);
    window.addEventListener("storage", update);
    return () => { media.removeEventListener("change", update); window.removeEventListener("storage", update); };
  }, []);

  useEffect(()=>{
    if(route.id||overlay||route.section==="settings"&&settingsPane==="profile")return;
    let cancelled=false,running=false;
    const update=async()=>{if(cancelled||running||stateWrites.current.size||document.visibilityState==="hidden")return;running=true;
      try{const next=await api<Workspace>("workspace");if(!cancelled&&!stateWrites.current.size)setWorkspace(previous=>JSON.stringify(previous)===JSON.stringify(next)?previous:next);}catch{/* offline/local server restart: preserve last good state */}finally{running=false;}};
    const refresh=()=>{void update();void api<CareerProfileState>("profile").then(data=>{if(!cancelled&&!stateWrites.current.size)setCareerState(data);}).catch(()=>{});};
    window.addEventListener("apply-synced",refresh);
    void update();const timer=window.setInterval(update,3000);document.addEventListener("visibilitychange",update);
    return()=>{cancelled=true;window.removeEventListener("apply-synced",refresh);window.clearInterval(timer);document.removeEventListener("visibilitychange",update);};
  },[route.section,route.id,settingsPane,overlay]);
  function chooseTheme(mode: Theme, trigger: HTMLButtonElement) {
    const isDark = mode === "dark" || (mode === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
    try{localStorage.setItem("apply.theme", mode);}catch{}
    if (dark === isDark) { setTheme(mode); return; }
    revealTheme(trigger, () => {
      setTheme(mode);
      setDark(isDark);
      document.documentElement.dataset.theme = isDark ? "dark" : "light";
    });
  }

  const acceptApp = useCallback((application: Application) => {
    const summary = toSummary(application);
    const attachmentIds = new Set(application.attachments.map(({ id }) => id));
    setWorkspace((previous) => {
      if (!previous) return { applications: [summary], documents: [] };
      const found = previous.applications.some((app) => app.id === summary.id);
      return {
        applications: found ? previous.applications.map((app) => app.id === summary.id ? summary : app) : [summary, ...previous.applications],
        documents: previous.documents.map((doc) => {
          const linked = doc.usedBy.includes(summary.id);
          const shouldBeLinked = attachmentIds.has(doc.id);
          if (linked === shouldBeLinked) return doc;
          return { ...doc, usedBy: shouldBeLinked ? [...doc.usedBy, summary.id] : doc.usedBy.filter((id) => id !== summary.id) };
        }),
      };
    });
  }, []);

  const registerLeave = useCallback((handler: (() => Promise<boolean>) | null) => { leave.current = handler; }, []);

  function addDocument(doc: DocumentVersion) {
    setWorkspace((previous) => previous ? { ...previous, documents: [doc, ...previous.documents.filter((item) => item.id !== doc.id)] }
      : { applications: [], documents: [doc] });
  }

  async function refresh() {
    setStartupError(""); setStartupLoading(true);
    try { setWorkspace(await api<Workspace>("workspace")); }
    catch (error) { setStartupError(errorText(error)); }
    finally { setStartupLoading(false); }
  }

  async function switchSettingsPane(pane:"general"|"profile"|"connections"|"backup"){if(pane===settingsPane)return;if(leave.current&&!(await leave.current()))return;setSettingsPane(pane);}
  const openProfileSettings=(tab="identity",group?:string)=>{setProfileEditorStart({tab,group});setSettingsPane("profile");goSection("settings");};
  function goSection(section: Section) {
    if (section === "applications") setPreset(null);
    void navigate({ section });
  }
  const goApp = (id: string) => { const app=workspace?.applications.find(a=>a.id===id); void navigate({ section: app&&isOpportunity(app)?"prospects":"applications", id }); };
  const goProspect = (id:string) => {void navigate({section:"prospects",id});};
  const showPreset = (metric: Preset) => { setPreset(metric); void navigate({ section: "applications" }); };
  const openNew = async () => { if (await flush()) setOverlay({ kind: "quick" }); };
  const close = () => setOverlay(null);
  const confirm = (data: Confirmation) => setOverlay({ kind: "confirm", data });

  async function changeStatus(id: string, status: Status | null) {
    if (stateWrites.current.has(id)) return;
    stateWrites.current.add(id);
    setBusy(new Set(stateWrites.current));
    try { acceptApp((await api<ApplicationDetail>(appPath(id), "PATCH", { status },{expectedRevision:workspace?.applications.find(a=>a.id===id)?.revision})).application); }
    catch (error) { notify(errorText(error), true); }
    finally { stateWrites.current.delete(id); setBusy(new Set(stateWrites.current)); }
  }

  function markProspectSent(id:string) {
    const app=workspace?.applications.find(a=>a.id===id);
    if(!app || !isOpportunity(app)) return;
    confirm({title:tr("Hai inviato la candidatura?"),description:app.company+" · "+app.role+". Segnala l’invio soltanto dopo aver completato l’application. Apply non invia nulla all’azienda.",label:tr("Sì, inviata"),kind:"primary",action:async()=>{
      const result=await api<ApplicationDetail>(appPath(id),"PATCH",{status:"sent",appliedDate:romeNow(new Date()).slice(0,10)},{expectedRevision:app.revision});
      acceptApp(result.application);notify(tr("Spostata nelle candidature inviate."));
    }});
  }
  async function duplicate(id: string) {
    try {
      const copy = await api<ApplicationDetail>(appPath(id, "/duplicate"), "POST", { id: crypto.randomUUID() });
      acceptApp(copy.application);
      await navigate({ section: isOpportunity(copy.application)?"prospects":"applications", id: copy.application.id }, copy);
      notify(tr("Candidatura duplicata."));
    } catch (error) { notify(errorText(error), true); }
  }

  function removeApplication(id: string) {
    const app = workspace?.applications.find((item) => item.id === id);
    confirm({
      title: tr("Eliminare questa candidatura?"),
      description: (app ? app.company + " · " + app.role + ". " : "") + tr("La scheda e la timeline saranno eliminate. I documenti resteranno in archivio."),
      label: tr("Elimina candidatura"),
      action: async () => {
        await api(appPath(id), "DELETE");
        setWorkspace((previous) => previous ? {
          applications: previous.applications.filter((item) => item.id !== id),
          documents: previous.documents.map((doc) => ({ ...doc, usedBy: doc.usedBy.filter((used) => used !== id) })),
        } : previous);
        setPreset(null);
        await navigate({ section: app&&isOpportunity(app)?"prospects":"applications" }, null, true);
        notify(tr("Candidatura eliminata."));
      },
    });
  }

  function removeDocument(doc: DocumentVersion) {
    confirm({
      title: tr("Eliminare questa versione?"),
      description: tr("Il documento «") + doc.name + tr("» verrà rimosso dall’archivio."),
      label: tr("Elimina versione"),
      action: async () => {
        await api(docPath(doc.id), "DELETE");
        setWorkspace((previous) => previous ? { ...previous, documents: previous.documents.filter((item) => item.id !== doc.id) } : previous);
        notify(tr("Versione eliminata."));
      },
    });
  }

  function externalChange(result: ApplicationDetail, message: string) {
    acceptApp(result.application);
    setExternal(result);
    close();
    notify(message);
  }

  const activeSection = route.section === "prospects" ? "applications" : route.section;
  const activeIndex = sections.findIndex(({ id }) => id === activeSection);
  const now = new Date(time);
  const applications = workspace?.applications ?? [];
  const submitted=applications.filter(a=>!isOpportunity(a));
  const opportunities=applications.filter(isOpportunity);
  const pendingCount=opportunities.filter(a=>a.status!=="withdrawn").length;
  const docs = workspace?.documents ?? [];

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="masthead">
          <button type="button" className="brand-link" aria-label={tr("Apply. Overview")} onClick={() => goSection("overview")}><Brand />{mobileEdition&&currentBuild.version.includes("-beta.")&&<span className="beta-marker">{tr("Beta · Dati fittizi")}</span>}</button>
          <nav className="primary-nav desktop-nav" aria-label={tr("Navigazione principale")} style={{ "--active-section": activeIndex } as CSSProperties}>
            {sections.map(({ id, label, icon: Icon }) => (
              <button key={id} type="button" aria-current={activeSection === id ? "page" : undefined} onClick={() => goSection(id)}>
                <Icon size={19} /><span>{label}</span>
              </button>
            ))}
          </nav>
          <div className="masthead-actions">
            {auto&&<SyncIndicator status={auto} onOpen={async()=>{if(!await flush())return;setSettingsPane("connections");await navigate({section:"settings"},null,true);}}/>}
            <LanguageButton notify={notify}/>
            <button type="button" className="icon-button theme-toggle" aria-label={dark ? tr("Passa al tema chiaro") : tr("Passa al tema scuro")} title={dark ? tr("Tema chiaro") : tr("Tema scuro")} onClick={event => chooseTheme(dark ? "light" : "dark", event.currentTarget)}>
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <NewButton onClick={() => { void openNew(); }} className="masthead-new" />
          </div>
        </div>
      </header>

      <nav className="primary-nav mobile-nav" aria-label={tr("Navigazione principale")} style={{ "--active-section": activeIndex } as CSSProperties}>
        {sections.map(({ id, label, mobileLabel, icon: Icon }) => (
          <button key={id} type="button" aria-label={label} aria-current={activeSection === id ? "page" : undefined} onClick={() => goSection(id)}>
            <Icon size={22} /><span>{mobileLabel}</span>
          </button>
        ))}
      </nav>

      <main className="main-content" id="main-content" aria-busy={startupLoading}>
        <div className="route-frame" data-route-kind={route.id ? "detail" : "main"} data-route-section={route.section} key={route.id ?? route.section}>
          {route.section === "settings" ? <div className="view settings-view"><header className="page-heading"><div><h1>{tr("Impostazioni")}</h1><p>{tr("Personalizza Apply e il tuo profilo.")}</p></div></header><div className="settings-profile-tabs" role="group" aria-label={tr("Sezioni impostazioni")}><button className={settingsPane==="general"?"active":""} type="button" aria-pressed={settingsPane==="general"} onClick={()=>void switchSettingsPane("general")}><Sun size={19}/> {tr("Aspetto e dati")}</button><button className={settingsPane==="profile"?"active":""} type="button" aria-pressed={settingsPane==="profile"} onClick={()=>void switchSettingsPane("profile")}><UserRound size={19}/> {tr("Profilo")}</button><button className={settingsPane==="connections"?"active":""} type="button" aria-pressed={settingsPane==="connections"} onClick={()=>void switchSettingsPane("connections")}><Link2 size={19}/> {tr("Connessioni")}</button><button type="button" className={settingsPane==="backup"?"active":""} aria-pressed={settingsPane==="backup"} onClick={()=>void switchSettingsPane("backup")}><LockKeyhole size={19}/> {tr("Backup")}</button></div>{settingsPane==="backup"?<div className="settings-general"><section className="surface settings-panel backup-panel"><DeviceBackupSettings/></section></div>:settingsPane==="profile"?(careerState?<ProfileEditor initialTab={profileEditorStart.tab} initialGroup={profileEditorStart.group} state={careerState} docs={docs} onSaved={setCareerState} registerLeave={registerLeave} close={()=>void switchSettingsPane("general")} notify={notify} uploadDoc={kind=>kind==="other"?setOverlay({kind:"upload",initialKind:"other"}):setOverlay({kind:"upload",initialName:kind==="cv"?tr("CV master"):tr("Cover letter"),master:true,masterKind:kind})} writeCover={()=>setOverlay({kind:"write",master:true})} previewDoc={id=>setOverlay({kind:"document",id})}/>:<ErrorBox message={tr("Impossibile caricare il profilo. Ricarica per riprovare.")} retry={()=>window.location.reload()}/>):settingsPane==="connections"?<div className="settings-general connections-view"><DeviceSyncSettings auto={auto} registerLeave={registerLeave} notify={notify}/><AgentConnectionSettings/></div>:<SettingsView theme={theme} choose={chooseTheme} profile={profile} notify={notify} update={pwa} applyUpdate={applyUpdate}/>}</div>
            : route.section === "profile" ? <ProfileView career={careerProfile} photoUpdatedAt={careerState?.photoUpdatedAt??null} account={profile} settings={openProfileSettings} docs={docs} upload={() => setOverlay({ kind:"upload", initialName:tr("CV master"), master:true,masterKind:"cv" })} coverUpload={()=>setOverlay({kind:"upload",initialName:tr("Cover letter"),master:true,masterKind:"cover"})} coverWrite={()=>setOverlay({kind:"write",master:true})} extraUpload={()=>setOverlay({kind:"upload",initialKind:"other"})} onEdit={async(id,patch)=>{if(!careerState)throw new Error(tr("Profilo non disponibile."));const updated=changeCareerField(careerState.profile,id,patch);const next=await api<CareerProfileState>("profile","PUT",{profile:updated,revision:careerState.revision});setCareerState(next);notify(tr("Dato aggiornato e salvato."));}} open={(id) => setOverlay({ kind:"document", id })} />
            : !workspace ? <div className="view">{startupLoading ? <Busy /> : <ErrorBox message={startupError || tr("Impossibile caricare il tuo spazio. Riprova.")} retry={() => { void refresh(); }} />}</div>
            : route.section === "overview" ? <Overview apps={submitted} now={now} open={goApp} all={() => goSection("applications")} showPreset={showPreset} pendingCount={pendingCount} openProspects={() => goSection("prospects")} />
            : route.section === "documents" ? <Documents docs={docs} open={(id) => setOverlay({ kind: "document", id })} upload={() => setOverlay({ kind: "upload" })} write={() => setOverlay({ kind: "write" })} />
            : route.id ? <DetailLoader key={route.id} id={route.id} prepared={prepared} back={() => goSection(route.section==="prospects"?"prospects":"applications")} render={(data) => (
              <Detail initial={data} external={external} docs={docs} back={() => goSection(route.section==="prospects"?"prospects":"applications")} onAccept={acceptApp}
                registerLeave={registerLeave} notify={notify} addEvent={() => setOverlay({ kind: "event", id: data.application.id })}
                attach={(doc, replace, mode) => setOverlay({ kind: "attach", doc, replace, mode, id: data.application.id })}
                preview={(id) => setOverlay({ kind: "document", id })} confirm={confirm}
                duplicate={() => { void duplicate(data.application.id); }} deleteApplication={() => removeApplication(data.application.id)} />
            )} />
            : route.section === "prospects" ? <Opportunities apps={opportunities} busy={busy} onOpen={goProspect} markSent={markProspectSent} archive={id=>{void changeStatus(id,"withdrawn");}} restore={id=>{void changeStatus(id,"draft");}} add={()=>{void openNew()}} submitted={submitted.length} openSubmitted={()=>goSection("applications")}/>
            : <Applications navigation={<CareerSwitcher current="submitted" pending={pendingCount} submitted={submitted.length} openPending={()=>goSection("prospects")} openSubmitted={()=>{}}/>} apps={submitted} wall={romeNow(now)} preset={preset} clearPreset={() => setPreset(null)} add={() => { void openNew(); }} open={goApp} busy={busy} change={(id, status) => { void changeStatus(id, status); }} />}
        </div>
      </main>

      {overlay?.kind === "quick" && <QuickApplication docs={docs} onDocument={addDocument} close={close} onSaved={(result) => {
        acceptApp(result.application); close(); void navigate({ section: isOpportunity(result.application)?"prospects":"applications", id: result.application.id }, result); notify(isOpportunity(result.application)?tr("Opportunità aggiunta."):tr("Candidatura aggiunta."));
      }} />}
      {overlay?.kind === "document" && <DocumentPreview key={overlay.id} id={overlay.id} docs={docs} apps={applications} close={close}
        masterIds={[careerProfile?.masterDocId,careerProfile?.masterCoverDocId].filter((v):v is string=>!!v)} open={(id) => setOverlay({ kind: "document", id })} openApp={(id) => { close(); goApp(id); }}
        edit={(doc) => setOverlay({ kind: "write", base: doc })} upload={(doc) => setOverlay({ kind: "upload", base: doc })} remove={removeDocument} />}
      {overlay?.kind === "upload" && <UploadDocument base={overlay.base} initialName={overlay.initialName} master={!!overlay.master} masterKind={overlay.masterKind} initialKind={overlay.initialKind} close={close} save={(doc) => {
        addDocument(asVersion(doc)); setOverlay({ kind: "document", id: doc.id });
        if(overlay.master&&careerState&&(doc.kind==="cv"||doc.kind==="cover")){void (async()=>{try{const updates=doc.kind==="cv"?{masterDocId:doc.id,cvName:doc.originalName,cvSize:doc.size,cvDate:new Date(doc.createdAt).toLocaleDateString("it-IT")}:{masterCoverDocId:doc.id};const next=await api<CareerProfileState>("profile","PUT",{profile:{...careerState.profile,...updates},revision:careerState.revision});setCareerState(next);notify(doc.kind==="cv"?tr("CV caricato e impostato come master."):tr("Cover letter caricata e impostata come riferimento."));}catch(e){notify(tr("Documento caricato. Selezionalo nelle impostazioni del profilo: ")+errorText(e),true);}})();}
        else notify(tr("Documento caricato."));
      }} />}
      {overlay?.kind === "write" && <WriteLetter base={overlay.base} close={close} save={(doc) => {
        addDocument(asVersion(doc)); setOverlay({ kind:"document",id:doc.id });if(overlay.master&&careerState){void (async()=>{try{const next=await api<CareerProfileState>("profile","PUT",{profile:{...careerState.profile,masterCoverDocId:doc.id},revision:careerState.revision});setCareerState(next);notify(tr("Cover letter salvata e impostata come riferimento."));}catch(e){notify(tr("Cover letter salvata. Selezionala nelle impostazioni: ")+errorText(e),true);}})();}else notify(tr("Cover letter salvata."));
      }} />}
      {overlay?.kind === "event" && <EventDialog appId={overlay.id} close={close} save={(result) => externalChange(result, tr("Evento aggiunto."))} />}
      {overlay?.kind === "attach" && <AttachDialog appId={overlay.id} kind={overlay.doc} docs={docs} replace={overlay.replace} mode={overlay.mode} close={close}
        addDoc={addDocument} save={(result) => externalChange(result, tr("Documento associato."))} />}
      {overlay?.kind === "confirm" && <ConfirmDialog confirmation={overlay.data} close={close} />}

      <PwaInstallAdvice updateAvailable={!!pwa.next}/>
      <PwaUpdateBanner next={pwa.next} apply={applyUpdate}/>
      {toast && <div key={toast.id} className={"toast" + (toast.error ? " toast-error" : "")} role={toast.error ? "alert" : "status"}>
        {toast.error ? <TriangleAlert size={18} /> : <Check size={18} />}<span>{toast.message}</span><button className="icon-button" aria-label={tr("Chiudi notifica")} type="button" onClick={() => setToast(null)}><X size={15} /></button>
      </div>}
    </div>
  );
}
