import {acceptGrant,makeGrant,openSignal,seal,linkStorage,type Link,type Grant} from './remembered-device';
import {decodePairingCode,encodePairingCode} from './pairing-code';
import {api} from './client';
import {mergeDeviceArchives,snapshotFingerprint,type DeviceArchive,type SyncConflict,type SyncFingerprint} from './device-sync';
const LIMIT=72*1024*1024,CHUNK=16384;
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const encoder=new TextEncoder(),decoder=new TextDecoder();
const delay=(ms:number)=>new Promise<void>(r=>setTimeout(r,ms));
async function stable(value:unknown):Promise<string>{const serialize=(v:unknown):string=>v&&typeof v==='object'?Array.isArray(v)?'['+v.map(serialize).join(',')+']':'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+serialize((v as Record<string,unknown>)[k])).join(',')+'}':JSON.stringify(v);const bytes=await crypto.subtle.digest('SHA-256',encoder.encode(serialize(value)));return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');}
export type PeerStatus={phase:'waiting'|'connecting'|'verify'|'exchange'|'review'|'conflict'|'syncing'|'done'|'error';verification?:string;conflicts?:SyncConflict[];positions?:number;documents?:number;message?:string;remoteFailed?:boolean;interrupted?:boolean};
type Snapshot={deviceId:string;generation:number;baseline:SyncFingerprint|null;archive:DeviceArchive};
export type IceOptions={remote?:boolean;turnUrl?:string;turnUsername?:string;turnCredential?:string};
function iceServers(options:IceOptions):RTCIceServer[]{const result:RTCIceServer[]=options.remote?[{urls:'stun:stun.l.google.com:19302'}]:[];if(options.turnUrl){if(!/^turns?:[^\s]+$/i.test(options.turnUrl)||!options.turnUsername||!options.turnCredential)throw Error('Configurazione relay non valida.');result.push({urls:options.turnUrl,username:options.turnUsername,credential:options.turnCredential});}return result;}
export class DevicePeer {
 private pc:RTCPeerConnection;private channel:RTCDataChannel|null=null;private nonce='';private offer='';private answer='';private approved=false;private peerId='';private localId='';private local:Snapshot|null=null;private remote:Snapshot|null=null;private plan:DeviceArchive|null=null;private digest='';private peerDigest='';private ready=false;private peerReady=false;private applying=false;private computing=false;private localResult:boolean|null=null;private peerResult:boolean|null=null;private sent=false;private queue=Promise.resolve();private incoming=Promise.resolve();private expected=0;private received=0;private chunks:Uint8Array[]=[];private closed=false;private connectTimer:number|undefined;private disconnectTimer:number|undefined;private transferTimer:number|undefined;private resultTimer:number|undefined;private coordinationTimer:number|undefined;private reviewed=false;private reportedConflict=false;
 private initiator=false;
 private remember=false;
 private cloudOffer?:string|true;
 private cloudReply?:string|true;
 get cloudAccess(){
  const token=this.initiator?this.cloudOffer:this.cloudReply;
  return this.cloudOffer&&this.cloudReply&&typeof token==='string'?token:undefined;
 }
 private peerRemembers=false;
 private grant?:Grant;
 private authenticated=false;
 private proofSent?:Promise<void>;
 private unchanged=false;
 private generation?:number;
 get syncedGeneration(){return this.generation;}
 constructor(options:IceOptions,private notify:(status:PeerStatus)=>void,private trusted?:Link){this.pc=new RTCPeerConnection({iceServers:iceServers(options)});this.pc.ondatachannel=e=>this.setup(e.channel);this.pc.onconnectionstatechange=()=>{const state=this.pc.connectionState;if(state!=='disconnected'&&this.disconnectTimer!==undefined){clearTimeout(this.disconnectTimer);this.disconnectTimer=undefined;}if(state==='disconnected'&&!this.closed&&this.disconnectTimer===undefined)this.disconnectTimer=window.setTimeout(()=>{if(this.pc.connectionState==='disconnected')this.interrupt();},30000);if(['failed','closed'].includes(state))this.interrupt();};}
 private interrupt(){if(this.closed||this.localResult!==null&&this.peerResult!==null)return;const uncertain=this.applying||this.localResult!==null;this.fail(uncertain?'Sincronizzazione incompleta. Ricontrolla i due dispositivi e riprova.':'Collegamento interrotto. Nessun aggiornamento automatico effettuato.',uncertain,!uncertain);}
 private clearCoordination(){if(this.coordinationTimer!==undefined)clearTimeout(this.coordinationTimer);this.coordinationTimer=undefined;}
 private waitForConfirmation(timeout=120000){this.clearCoordination();this.coordinationTimer=window.setTimeout(()=>{if(!this.closed)this.interrupt();},timeout);}
 private watchTransfer(){if(!this.reviewed&&this.coordinationTimer!==undefined)this.waitForConfirmation(300000);if(this.transferTimer!==undefined)clearTimeout(this.transferTimer);this.transferTimer=window.setTimeout(()=>this.interrupt(),45000);}
 private stopTransfer(){if(this.transferTimer!==undefined)clearTimeout(this.transferTimer);this.transferTimer=undefined;}
 private async gather(){if(this.pc.iceGatheringState==='complete')return;await new Promise<void>(resolve=>{const done=()=>{if(this.pc.iceGatheringState==='complete'){clearTimeout(timer);this.pc.removeEventListener('icegatheringstatechange',done);resolve();}};const timer=window.setTimeout(()=>{this.pc.removeEventListener('icegatheringstatechange',done);resolve();},10000);this.pc.addEventListener('icegatheringstatechange',done);done();});}

 private verifying=false;
 private watchConnection(timeout:number,message:string){
  if(this.connectTimer!==undefined)clearTimeout(this.connectTimer);
  if(!this.closed&&!this.verifying)this.connectTimer=window.setTimeout(()=>this.fail(message),timeout);
 }
 private localSdp(){
  const sdp=this.pc.localDescription?.sdp;
  if(!sdp?.includes('a=candidate:'))throw Error('Nessun percorso di rete disponibile. Prova un’altra rete o un relay privato.');
  return sdp;
 }
 private async setRemote(description:RTCSessionDescriptionInit){
  try{await this.pc.setRemoteDescription(description);}
  catch{throw Error('Il browser non ha accettato il collegamento. Ricomincia dal primo QR.');}
 }
 async start(){
  this.initiator=true;
  this.nonce=crypto.randomUUID();
  this.setup(this.pc.createDataChannel('apply-device-sync-v1',{ordered:true}));
  await this.pc.setLocalDescription(await this.pc.createOffer());
  await this.gather();
  this.offer=this.localSdp();
  const code=encodePairingCode(this.nonce,'offer',this.offer);
  this.watchConnection(180000,'Invito scaduto. Crea un nuovo QR e scansiona la risposta entro 3 minuti.');
  return code;
 }
 async accept(code:string,quick=false){
  const sig=decodePairingCode(code,'offer');
  this.nonce=sig.nonce;this.offer=sig.description.sdp;
  await this.setRemote(sig.description);
  await this.pc.setLocalDescription(await this.pc.createAnswer());
  await this.gather();
  this.answer=this.localSdp();
  const reply=encodePairingCode(this.nonce,'answer',this.answer);
  if(quick)this.watchConnection(30000,'Nessun percorso di rete disponibile. Prova un’altra rete o un relay privato.');
  else this.watchConnection(180000,'Tempo scaduto. Verifica la rete e ripeti entrambe le scansioni.');
  void this.verify();
  return reply;
 }
 checkAnswer(code:string){return decodePairingCode(code,'answer',this.nonce);}
 async finish(code:string){
  if(this.closed||this.answer)throw Error('Invito scaduto. Crea un nuovo QR e scansiona la risposta entro 3 minuti.');
  const sig=this.checkAnswer(code);
  await this.setRemote(sig.description);
  if(this.closed)return;
  this.answer=sig.description.sdp;
  this.notify({phase:'connecting'});
  this.watchConnection(30000,'Nessun percorso di rete disponibile. Prova un’altra rete o un relay privato.');
  void this.verify();
 }
 private setup(ch:RTCDataChannel){
  if(this.closed||this.channel){ch.close();return;}
  this.channel=ch;ch.binaryType='arraybuffer';
  ch.onopen=()=>void this.verify();
  ch.onmessage=e=>{if(this.closed)return;this.incoming=this.incoming.then(()=>this.receive(e.data)).catch(()=>this.interrupt());};
  ch.onerror=()=>this.interrupt();ch.onclose=()=>this.interrupt();
  void this.verify();
 }
 // The incoming channel may already be open, or open before the SDP promise resolves.
 private async verify(){
  if(this.closed||this.verifying||!this.offer||!this.answer||this.channel?.readyState!=='open')return;
  this.verifying=true;
  if(this.connectTimer!==undefined)clearTimeout(this.connectTimer);
  try{
   if(this.trusted){
    this.waitForConfirmation(30000);
    this.proofSent=this.prove(this.trusted);
    await this.proofSent;
    return;
   }
   const code=(await stable([this.nonce,this.offer,this.answer])).slice(0,8).toUpperCase();
   if(!this.closed)this.notify({phase:'verify',verification:code.slice(0,4)+' '+code.slice(4)});
  }catch{this.interrupt();}
 }
 private transcript(){return stable([this.nonce,this.offer,this.answer]);}
 private async checkTrust(link:Link){
  const current=await linkStorage();
  if(this.closed||current?.room!==link.room||link.initiator!==this.initiator||current.peerId!==link.peerId)throw Error('Link revoked');
 }
 private async prove(link:Link){
  await this.checkTrust(link);
  const local=await api<{deviceId:string}>('device-sync/identity');
  if(local.deviceId!==link.localId)throw Error('Archive changed');
  const packet=await seal(link,await this.transcript(),'approve');
  await this.send({type:'proof',bytes:Array.from(new Uint8Array(packet))});
 }
 private async authenticate(bytes:unknown){
  const link=this.trusted;
  if(!link||!this.proofSent||this.authenticated||!Array.isArray(bytes)||bytes.length!==35)throw Error('Unexpected proof');
  if(await openSignal(link,await this.transcript(),Uint8Array.from(bytes).buffer)!=='approve')throw Error('Bad proof');
  await this.proofSent;
  await this.checkTrust(link);
  this.authenticated=this.approved=true;this.localId=link.localId;this.peerId=link.peerId;
  this.notify({phase:'exchange'});
  await this.exchange();
 }
 async remembered(){
  if(this.closed||!this.localResult||!this.peerResult||!this.remember||!this.peerRemembers||!this.grant)return null;
  const link=await acceptGrant(this.grant,this.localId,this.peerId,this.initiator);
  return {...link,cloud:this.cloudAccess};
 }
 async approve(){if(this.trusted||this.closed||this.channel?.readyState!=='open'||this.approved)return;this.approved=true;this.waitForConfirmation();try{const info=await api<{deviceId:string}>('device-sync/identity');if(this.closed)return;this.localId=info.deviceId;this.notify({phase:'exchange'});await this.send({type:'hello',id:this.localId});await this.exchange();}catch{this.interrupt();}}
 private send(message:unknown){const work=this.queue.then(async()=>{const ch=this.channel;if(this.closed||!ch||ch.readyState!=='open')throw Error('Disconnected');const bytes=encoder.encode(JSON.stringify(message));if(bytes.length>LIMIT)throw Error('Archive too large');ch.send('APPLY:'+bytes.length);for(let at=0;at<bytes.length;at+=CHUNK){const start=Date.now();while(ch.bufferedAmount>1024*1024){if(ch.readyState!=='open'||Date.now()-start>20000)throw Error('Transfer interrupted');await delay(30);}if(this.closed||ch.readyState!=='open')throw Error('Disconnected');ch.send(bytes.slice(at,at+CHUNK).buffer as ArrayBuffer);}ch.send('END');});this.queue=work.catch(()=>{});return work;}
 private async receive(data:unknown){if(this.closed)return;if(typeof data==='string'){if(data.startsWith('APPLY:')&&!this.expected){const size=Number(data.slice(6));if(!Number.isSafeInteger(size)||size<=0||size>LIMIT||!this.approved&&size>4096)throw Error('Invalid transfer');this.expected=size;this.received=0;this.chunks=[];this.watchTransfer();return;}if(data==='END'&&this.expected===this.received&&this.expected>0){const bytes=new Uint8Array(this.received);let at=0;for(const c of this.chunks){bytes.set(c,at);at+=c.length;}this.expected=0;this.received=0;this.chunks=[];this.stopTransfer();await this.message(JSON.parse(decoder.decode(bytes)));return;}throw Error('Invalid frame');}if(!(data instanceof ArrayBuffer)||!this.expected||this.received+data.byteLength>this.expected)throw Error('Invalid transfer');this.chunks.push(new Uint8Array(data));this.received+=data.byteLength;this.watchTransfer();}
 private async message(message:any){if(this.closed)return;if(!message||typeof message.type!=='string')throw Error('Invalid protocol');if(message.type==='proof')return this.authenticate(message.bytes);
  if(this.trusted&&(!this.authenticated||message.type==='hello'))throw Error('Untrusted session');
  if(message.type==='hello'){if(!uuid.test(message.id)||this.peerId&&this.peerId!==message.id)throw Error('Invalid peer');this.peerId=message.id;if(this.localId&&this.peerId===this.localId)throw Error('Same device');await this.exchange();return;}if(!this.approved||!this.peerId||!this.localId)throw Error('Unapproved exchange');
  if(message.type==='snapshot'){if(this.remote||message.snapshot?.deviceId!==this.peerId||message.snapshot?.archive?.format!==1)throw Error('Invalid snapshot');this.remote=message.snapshot;await this.compute();}
  else if(message.type==='plan'){if(typeof message.digest!=='string'||!/^[a-f0-9]{64}$/.test(message.digest))throw Error('Invalid plan');this.peerDigest=message.digest;this.review();}
  else if(message.type==='ready'){if(this.peerReady||!this.plan||message.digest!==this.digest||this.peerDigest!==this.digest)throw Error('Invalid confirmation');
   const validCloud=this.initiator?message.cloud===true:typeof message.cloud==='string'&&/^[a-f0-9]{64}$/.test(message.cloud);
   if(validCloud&&(this.trusted||message.remember===true))this.cloudReply=message.cloud;
   this.peerRemembers=!this.trusted&&message.remember===true;
   if(this.peerRemembers&&!this.initiator)this.grant=message.grant;
   this.peerReady=true;await this.commit();}
  else if(message.type==='result'){if(!this.ready||!this.peerReady||this.peerResult!==null||typeof message.ok!=='boolean'||message.digest!==this.digest)throw Error('Invalid result');this.peerResult=message.ok;this.finished();}
  else if(message.type==='conflict'){this.clearCoordination();if(!this.reportedConflict){this.reportedConflict=true;this.notify({phase:'conflict',conflicts:[]});}}else throw Error('Invalid message');
 }
 private async exchange(){if(this.closed||this.sent||!this.approved||!this.peerId||!this.localId)return;if(this.peerId===this.localId)throw Error('Same device');this.sent=true;this.waitForConfirmation(300000);this.local=await api<Snapshot>('device-sync/snapshot?peer='+encodeURIComponent(this.peerId));if(this.closed)return;await this.send({type:'snapshot',snapshot:this.local});await this.compute();}
 private async compute(){if(this.closed||!this.local||!this.remote||this.plan||this.digest||this.computing)return;this.computing=true;let base:SyncFingerprint|null=null;if(this.local.baseline&&this.remote.baseline&&await stable(this.local.baseline)===await stable(this.remote.baseline))base=this.local.baseline;if(this.trusted&&!base){
   this.clearCoordination();this.reportedConflict=true;
   this.notify({phase:'conflict',conflicts:[]});await this.send({type:'conflict'});return;
  }
  const m=await mergeDeviceArchives(this.local.archive,this.remote.archive,base);if(this.closed)return;if(!m.archive){this.clearCoordination();this.reportedConflict=true;this.notify({phase:'conflict',conflicts:m.conflicts});await this.send({type:'conflict'});return;}this.plan=m.archive;this.digest=await stable(await snapshotFingerprint(m.archive));if(this.trusted&&base)this.unchanged=this.digest===await stable(base)&&
   this.digest===await stable(await snapshotFingerprint(this.local.archive))&&
   this.digest===await stable(await snapshotFingerprint(this.remote.archive));
  await this.send({type:'plan',digest:this.digest});this.review();}
 private review(){if(this.closed||this.reviewed||this.reportedConflict||!this.plan||!this.digest||!this.peerDigest)return;if(this.peerDigest!==this.digest){this.fail('Le due copie non coincidono. Nessun dato modificato.');return;}this.reviewed=true;this.clearCoordination();if(this.trusted){void this.confirm();return;}this.notify({phase:'review',positions:this.plan.tables.applications?.length??0,documents:this.plan.tables.document_versions?.length??0});}
 async confirm(remember=false,cloud=false){if(this.closed||this.reportedConflict||this.trusted&&!this.authenticated||!this.reviewed||!this.plan||!this.digest||this.digest!==this.peerDigest||this.ready)return;this.ready=true;this.waitForConfirmation();this.notify({phase:'syncing'});try{this.remember=remember&&!this.trusted;
   if(this.remember&&this.initiator)this.grant=makeGrant();
   if(this.trusted?.requested||this.remember&&cloud){
    this.cloudOffer=this.initiator?Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join(''):true;
   }
   await this.send({type:'ready',cloud:this.cloudOffer,digest:this.digest,remember:this.remember,grant:this.initiator?this.grant:undefined});await this.commit();}catch{this.interrupt();}}
 private async commit(){if(this.closed||this.reportedConflict||this.applying||!this.ready||!this.peerReady||!this.plan||!this.local)return;this.clearCoordination();this.applying=true;try{
   if(this.trusted)await this.checkTrust(this.trusted);
   if(this.closed)return;
   if(this.unchanged){
    const id=await api<{generation:number}>('device-sync/identity');
    if(id.generation!==this.local.generation)throw Error('Concurrent edit');
    this.generation=id.generation;
   }else{
    const applied=await api<{generation:number}>('device-sync/apply','POST',{archive:this.plan,expectedGeneration:this.local.generation,peer:this.peerId});
    this.generation=applied.generation;
   }
   this.localResult=true;}catch{this.localResult=false;}if(this.closed)return;if(this.peerResult===null)this.resultTimer=window.setTimeout(()=>this.interrupt(),120000);try{await this.send({type:'result',digest:this.digest,ok:this.localResult});}catch{}this.finished();}
 private finished(){if(this.closed||this.localResult===null||this.peerResult===null)return;if(this.resultTimer!==undefined)clearTimeout(this.resultTimer);this.resultTimer=undefined;if(this.localResult&&this.peerResult){if(!this.remember||!this.peerRemembers)this.grant=undefined;this.notify({phase:'done'});}else this.notify({phase:'error',message:'Sincronizzazione incompleta. Ricontrolla i due dispositivi e riprova.',remoteFailed:true});}
 private fail(message:string,remoteFailed=false,interrupted=false){if(this.closed)return;this.notify({phase:'error',message,remoteFailed,interrupted});this.close();}
 close(){this.closed=true;this.grant=undefined;this.clearCoordination();if(this.connectTimer!==undefined)clearTimeout(this.connectTimer);if(this.disconnectTimer!==undefined)clearTimeout(this.disconnectTimer);if(this.resultTimer!==undefined)clearTimeout(this.resultTimer);this.stopTransfer();this.channel?.close();this.pc.close();this.chunks=[];this.local=null;this.remote=null;this.plan=null;}
}
