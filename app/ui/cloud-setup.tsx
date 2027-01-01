import {useEffect,useState} from 'react';
import {ArrowUpRight,Check,ChevronRight,Cloud,X} from 'lucide-react';
import {tr} from '../../lib/apply/i18n';
import {ConnectionNotice,ConnectionProgress} from './connection-elements';

const tokens='https://dash.cloudflare.com/?to=/:account/api-tokens';
const template=tokens+'&permissionGroupKeys='+encodeURIComponent(JSON.stringify([{key:'workers_scripts',type:'edit'}]))+'&name=Apply';
type Account={id:string;name:string};

function message(code:string){
 switch(code){
  case 'permission':return tr('Controlla il token. Copialo per intero e verifica il permesso Workers Scripts → Edit.');
  case 'domain':return tr('Scegli il tuo indirizzo gratuito workers.dev in Workers & Pages. Poi torna qui e riprova.');
  case 'account':return tr('Usa lo stesso account Cloudflare con cui hai iniziato.');
  case 'kit':return tr('File di installazione danneggiati. Reinstalla Apply.');
  case 'busy':return tr('Configurazione già in corso. Attendi e riprova.');
  case 'limit':return tr('Limite Cloudflare raggiunto. Riprova più tardi.');
  default:return tr('Configurazione incompleta. Controlla Internet e i permessi, poi riprova.');
 }
}

export function CloudSetup({close}:{close:()=>void}){
 const [step,setStep]=useState(0),[token,setToken]=useState(''),[accounts,setAccounts]=useState<Account[]>([]);
 const [account,setAccount]=useState(''),[free,setFree]=useState(false);
 const [manualId,setManualId]=useState(false);
 const [busy,setBusy]=useState('status'),[error,setError]=useState('');
 function restart(){setManualId(false);setStep(0);setToken('');setError('');setFree(false);setAccounts([]);setAccount('');}
 async function send(action:'check'|'publish'|'verify'|'status'){
  setBusy(action);setError('');
  try{
   const body=action==='publish'?{action,token,account,free}:action==='check'?{action,token,account}:{action};
   const res=await fetch('/api/cloud-setup',{method:'POST',headers:{'Content-Type':'application/json'},redirect:'error',body:JSON.stringify(body)});
   const data=await res.json();
   if(!res.ok||data.error){if(action==='check'&&data.error==='permission')setManualId(true);setError(data.error||'network');return;}
   if(data.accounts){setAccounts(data.accounts);setAccount(data.accounts[0].id);setStep(1);}
   if(data.pending||data.ready){setToken('');setStep(data.ready?3:2);}
  }catch{setError('network');}
  finally{setBusy('');}
 }
 useEffect(()=>{void send('status');},[]);
 function phone(){
  try{sessionStorage.setItem('apply.show-install','1');}catch{}
  location.reload();
 }
 return <div className="connection-detail cloud-setup">
  <div className="connection-detail-head"><strong><Cloud size={18}/>{tr('Sincronizzazione automatica')}</strong>
  {step!==3&&<button type="button" aria-label={tr('Chiudi')} disabled={!!busy} onClick={close}><X size={18}/></button>}</div>
  <ConnectionProgress labels={[tr('Accesso'),tr('Conferma'),tr('Telefono')]} step={Math.min(step,2)} complete={step===3}/>
  {step===0&&<>
   <p>{tr('Accedi a Cloudflare e scegli il tuo account gratuito. Conferma il permesso Workers Scripts → Edit e premi Create Token.')}</p>
   <a className="button secondary connection-wide" href={template} target="_blank" rel="noreferrer">{tr('Crea il token su Cloudflare')} <ArrowUpRight size={16}/></a>
   <a className="connection-doc-link" href="https://dash.cloudflare.com/sign-up" target="_blank" rel="noreferrer">{tr('Prima volta? Crea un account gratuito')}</a>
   <label className="connection-field"><span>{tr('Incolla qui il token di Cloudflare')}</span>
    <input type="password" autoComplete="off" autoCapitalize="none" spellCheck={false} value={token} maxLength={512} disabled={!!busy} onChange={e=>{setToken(e.target.value.trim());setError('');}}/>
   </label>
   {manualId&&<label className="connection-field"><span>{tr('Se il token è corretto, cerca “Copy account ID” su Cloudflare e incolla qui l’ID.')}</span>
    <input autoComplete="off" maxLength={32} disabled={!!busy} value={account} onChange={e=>setAccount(e.target.value.trim())}/>
   </label>}
   <p className="connection-caption">{tr('Il token può modificare tutti i Worker di questo account. Apply lo usa solo ora. Revocalo appena finito.')}</p>
  </>}
  {step===1&&<>
   <label className="connection-field"><span>Cloudflare</span>
    {accounts.length===1?<strong>{accounts[0].name}</strong>:<select value={account} disabled={!!busy} onChange={e=>{setAccount(e.target.value);setFree(false);setError('');}}>{accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select>}
   </label>
   <p>{tr('Apply crea il servizio di sincronizzazione e una pagina pubblica per installare l’app. Nessuna candidatura verrà inviata in questo passaggio.')}</p>
   <a className="connection-doc-link" href={'https://dash.cloudflare.com/'+account+'/workers-and-pages'} target="_blank" rel="noreferrer">{tr('Controlla il piano su Cloudflare')} <ArrowUpRight size={15}/></a>
   <label className="device-check"><input type="checkbox" checked={free} disabled={!!busy} onChange={e=>setFree(e.target.checked)}/>{tr('Ho verificato che questo account usa Workers Free.')}</label>
   <p className="connection-caption">{tr('Apply non attiva piani a pagamento. Se esaurisci la quota gratuita, la sincronizzazione può fermarsi.')}</p>
  </>}
  {step===2&&<ConnectionNotice>{tr('Il servizio è stato creato. Potrebbe volerci un minuto prima che sia raggiungibile.')}</ConnectionNotice>}
  {step===3&&<><ConnectionNotice tone="success">{tr('Cloud pronto. Ora installa Apply sul telefono usando il nuovo QR.')}</ConnectionNotice>
   <a className="connection-doc-link" href={tokens} target="_blank" rel="noreferrer">{tr('Revoca il token Apply su Cloudflare')} <ArrowUpRight size={15}/></a>
   <p className="connection-caption">{tr('Se hai già Apply sul telefono, fai un backup prima di cambiare icona. La nuova app ha un archivio separato.')}</p>
  </>}
  {error&&<ConnectionNotice tone="error">{message(error)}{error==='domain'&&<p><a className="connection-doc-link" href={'https://dash.cloudflare.com/'+account+'/workers-and-pages'} target="_blank" rel="noreferrer">Workers & Pages ↗</a></p>}</ConnectionNotice>}
  {busy?<ConnectionNotice tone="loading">{busy==='publish'?tr('Preparo e verifico la tua app. Tieni aperta questa pagina…'):tr('Verifica in corso…')}</ConnectionNotice>:
   <div className="cloud-actions">
    {(step===1||step===2)&&<button type="button" className="button secondary" onClick={restart}>{tr('Indietro')}</button>}
    <button type="button" className="button primary" disabled={step===0?!token:step===1&&!free} onClick={()=>step===3?phone():void send(step===0?'check':step===1?'publish':'verify')}>
     {step===0?tr('Verifica account'):step===1?tr('Configura il mio cloud'):step===2?tr('Verifica di nuovo'):tr('Mostra il QR di installazione')}{step===1?<Check size={16}/>:<ChevronRight size={16}/>}
    </button>
   </div>}
 </div>;
}
