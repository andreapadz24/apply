import {githubRepo} from '../../lib/apply/mobile-runtime';
import {useEffect,useState} from 'react';
import {ChevronRight,Smartphone,X} from 'lucide-react';
import QRCode from 'qrcode';
import {tr} from '../../lib/apply/i18n';
import {ConnectionNotice} from './connection-elements';

declare const __APPLY_INSTALL_URL__:string;


// The install QR is public. Never put an enrollment grant in a browser URL.
export function PhoneSetup({automatic,begin}:{automatic:boolean;begin:()=>void}){
 const [open,setOpen]=useState(false);
 const [qr,setQR]=useState<string>();
 const [failed,setFailed]=useState(false);
 useEffect(()=>{
  if(!open)return;
  let active=true;
  setFailed(false);
  QRCode.toDataURL(__APPLY_INSTALL_URL__,{width:360,margin:4,errorCorrectionLevel:'M'})
   .then(url=>{if(active)setQR(url);},()=>{if(active)setFailed(true);});
  return ()=>{active=false;};
 },[open]);
 return <div className="phone-setup">
  <button type="button" className="phone-setup-toggle" aria-expanded={open} onClick={()=>setOpen(!open)}>
   <span className="connection-mini-icon"><Smartphone size={19}/></span>
   <span><strong>{tr('Installa Apply sul telefono')}</strong>
    <small>{automatic?tr('Cloud personale · Sincronizzazione automatica'):tr('Scambio manuale · Senza cloud')}</small>
   </span>
   {open?<X size={17}/>:<ChevronRight size={17}/>}
  </button>
  {!automatic&&<a className="phone-cloud-guide" target="_blank" rel="noreferrer" href={githubRepo+'/blob/HEAD/docs/PERSONAL.md'}>{tr('Configura il cloud personale su GitHub')} <ChevronRight size={14}/></a>}
  {open&&<div className="phone-setup-body">
   {failed?<ConnectionNotice tone="error">{tr('Impossibile creare il QR. Riprova.')}</ConnectionNotice>:
    qr?<img src={qr} width={176} height={176} alt={tr('QR di installazione')}/>:<p>{tr('Preparazione del QR…')}</p>}
   <ol>
    <li>{tr('Inquadra il QR con la fotocamera del telefono. Apre la versione di Apply su GitHub.')}</li>
    <li><b>iPhone</b> · {tr('In Safari premi Condividi, poi Aggiungi alla schermata Home.')}<br/>
        <b>Android</b> · {tr('In Chrome apri il menu e scegli Installa app.')}</li>
    <li>{tr('Apri Apply dalla nuova icona. Vai su Altro → Connessioni.')}</li>
   </ol>
   <p>{automatic?tr('Questo QR serve per l’installazione. Per collegarti, scansiona il prossimo QR dentro Apply.'):tr('Scambia i QR con Apply aperto su entrambi i dispositivi. Ripeti per ogni aggiornamento.')}</p>
   <button type="button" className="button primary connection-wide" onClick={begin}>{tr('Ho installato Apply. Collega il telefono')}<ChevronRight size={16}/></button>
  </div>}
 </div>;
}
