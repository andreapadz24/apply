"use client";
import { tr } from "../../lib/apply/i18n";
import { Brand } from "./elements";
export function StartupShell({error,retry}:{error?:string;retry?:()=>void}){
 return <div className="app-shell startup-shell" aria-busy={!error}><header className="app-header"><div className="masthead"><div className="brand-link"><Brand/></div><div className="startup-nav desktop-nav" aria-hidden="true"><i/><i/><i/><i/><i/></div><div className="startup-actions" aria-hidden="true"><i/><i/></div></div></header><main className="main-content"><div className="startup-content">{error?<div className="startup-error" role="alert"><p>{error}</p>{retry&&<button type="button" className="button secondary" onClick={retry}>{tr("Riprova")}</button>}</div>:<><div className="startup-heading" aria-hidden="true"/><div className="startup-description" aria-hidden="true"/><div className="startup-grid" aria-hidden="true"><i/><i/><i/><i/></div><div className="startup-panel" aria-hidden="true"/></>}</div></main></div>;
}
