import {Check,Info,LoaderCircle,TriangleAlert} from 'lucide-react';
import type {ReactNode} from 'react';
import {tr} from '../../lib/apply/i18n';

export function ConnectionNotice({children,tone='info'}:{children:ReactNode;tone?:'info'|'success'|'error'|'loading'}){
 const Icon=tone==='success'?Check:tone==='error'?TriangleAlert:tone==='loading'?LoaderCircle:Info;
 return <div className={'connection-notice connection-notice-'+tone} role={tone==='error'?'alert':'status'}><span className="connection-mini-icon"><Icon size={18} className={tone==='loading'?'spin':undefined}/></span><div>{children}</div></div>;
}
export function ConnectionProgress({step,labels,complete=false}:{step:number;labels:string[];complete?:boolean}){
 return <ol className="connection-progress" aria-label={tr('Avanzamento')} style={{'--connection-steps':labels.length} as React.CSSProperties}>{labels.map((label,i)=><li key={label} className={i<step||complete?'complete':i===step?'current':''} aria-current={i===step&&!complete?'step':undefined}><span aria-hidden="true">{i<step||complete?<Check size={14}/>:i+1}</span><strong>{tr(label)}</strong></li>)}</ol>;
}
export function ConnectionCounts({positions,documents}:{positions:number;documents:number}){
 return <div className="connection-counts"><div><strong>{positions}</strong><span>{tr('Candidature')}</span></div><div><strong>{documents}</strong><span>{tr('Documenti')}</span></div></div>;
}
