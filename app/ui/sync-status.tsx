import {Popover} from '@base-ui/react/popover';
import {ArrowRight,Check,Clock3,LoaderCircle,MonitorSmartphone,TriangleAlert} from 'lucide-react';
import type {AutoStatus} from '../../lib/apply/auto-sync';
import {tr} from '../../lib/apply/i18n';

export function syncMessage(status:AutoStatus){
 switch(status){
  case 'saved':return {
   title:tr('Copia cloud aggiornata'),
   detail:tr('Puoi chiudere Apply. Per aggiornare l’altro dispositivo, apri Apply lì quando sei online.')
  };
  case 'uploading':return {
   title:tr('Aggiornamento del cloud in corso'),
   detail:tr('Lascia Apply aperto finché l’invio è completo.')
  };
  case 'pending':return {
   title:tr('Invio in attesa. Dati salvati sul dispositivo.'),
   detail:tr('Controlla Internet e lascia Apply aperto. L’invio ripartirà da solo.')
  };
  case 'expired':return {
   title:tr('Copia cloud scaduta o eliminata'),
   detail:tr('Salva un backup su entrambi i dispositivi. Poi scollegali e ripeti il collegamento con un nuovo QR.')
  };
  case 'full':return {
   title:tr('Limite di sincronizzazione raggiunto'),
   detail:tr('I dati restano qui. Riprova più tardi. Se il problema continua, salva un backup e controlla la dimensione dei documenti.')
  };
  case 'consent':return {
   title:tr('Completa l’attivazione sull’altro dispositivo'),
   detail:tr('Apri Connessioni sull’altro dispositivo e premi «Attiva sincronizzazione cloud». Tieni Apply aperto su entrambi con lo stesso Wi-Fi.')
  };
  case 'waiting':return {
   title:tr('In attesa dell’altro dispositivo'),
   detail:tr('Tieni Apply aperto su entrambi i dispositivi sulla stessa rete Wi-Fi.')
  };
  case 'connecting':return {
   title:tr('Collegamento automatico in corso…'),
   detail:tr('Tieni Apply aperto su entrambi i dispositivi sulla stessa rete Wi-Fi.')
  };
  case 'syncing':return {
   title:tr('Sincronizzazione in corso…'),
   detail:tr('Non chiudere Apply durante la sincronizzazione.')
  };
  case 'synced':return {
   title:tr('Dispositivi sincronizzati'),
   detail:tr('Per il prossimo scambio diretto, apri Apply su entrambi i dispositivi con lo stesso Wi-Fi.')
  };
  case 'conflict':return {
   title:tr('Modifiche incompatibili rilevate'),
   detail:tr('Sincronizzazione sospesa. Controlla entrambe le copie prima di riprovare.')
  };
  case 'other-tab':return {
   title:tr('Sincronizzazione attiva in un’altra scheda.'),
   detail:tr('Apri l’altra scheda di Apply per controllare lo stato.')
  };
  case 'offline':return {
   title:tr('Collegamento assente. Riprovo automaticamente.'),
   detail:tr('Controlla Internet e riapri Apply su entrambi i dispositivi.')
  };
 }
}

export function SyncIndicator({status,onOpen}:{status:AutoStatus;onOpen:()=>void}){
 const {title,detail}=syncMessage(status);
 const busy=['connecting','syncing','uploading'].includes(status);
 const problem=['expired','full','conflict','offline'].includes(status);
 const waiting=['waiting','pending','consent','other-tab'].includes(status);
 const Icon=busy?LoaderCircle:problem?TriangleAlert:waiting?Clock3:MonitorSmartphone;
 const tone=busy?'busy':problem?'error':waiting?'waiting':'ready';
 const StatusIcon=tone==='ready'?Check:Icon;
 return <Popover.Root>
  <Popover.Trigger openOnHover delay={240} closeDelay={160}
   className={'icon-button pair-indicator pair-'+status} data-tone={tone}
   aria-label={tr('Sincronizzazione. {0}',title)}>
   <Icon size={19} aria-hidden="true" className={busy?'spin':undefined}/>
  </Popover.Trigger>
  <Popover.Portal>
   <Popover.Positioner className="pair-positioner" sideOffset={10} collisionPadding={12}>
    <Popover.Popup className="pair-popup">
     <Popover.Title className="pair-popup-title">{tr('Sincronizzazione')}</Popover.Title>
     <div className="pair-popup-status" data-tone={tone} role="status">
      <StatusIcon size={17} aria-hidden="true" className={busy?'spin':undefined}/>
      <strong>{title}</strong>
     </div>
     <Popover.Description className="pair-popup-detail">{detail}</Popover.Description>
     <Popover.Close className="pair-popup-link" onClick={onOpen}>
      {tr('Gestisci dispositivi')}<ArrowRight size={16} aria-hidden="true"/>
     </Popover.Close>
    </Popover.Popup>
   </Popover.Positioner>
  </Popover.Portal>
 </Popover.Root>;
}
