import {gzip,ZStream,zlibInflateInit2,zlibInflate,zlibInflateEnd,Z_OK,Z_FINISH,Z_STREAM_END} from 'pako';

type Direction='offer'|'answer';
type Signal={nonce:string;description:{type:Direction;sdp:string}};
const invalid='Codice di collegamento non valido.';
const tooLarge='Codice troppo grande.';
const maxBytes=100000;

// Keep the beta.6 wire format independent of browser Compression Streams.
export function encodePairingCode(nonce:string,type:Direction,sdp:string){
 const payload=new TextEncoder().encode(JSON.stringify({nonce,description:{type,sdp}}));
 if(payload.length>maxBytes||sdp.length>80000)throw Error(tooLarge);
 const bytes=gzip(payload);
 if(bytes.length>37500)throw Error(tooLarge);
 const code='APPLY1:'+btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
 if(code.length>50000)throw Error(tooLarge);
 return code;
}

function readSignal(code:string):Signal{
 if(code.length>50000||!/^APPLY1:[\w-]+$/.test(code))throw Error(invalid);
 const base64=code.slice(7).replaceAll('-','+').replaceAll('_','/');
 const stream=new ZStream();
 // Accept one complete gzip member with its checksum. Cap output before decoding JSON.
 if(zlibInflateInit2(stream,15+16)!==Z_OK)throw Error(invalid);
 try{
  stream.input=Uint8Array.from(atob(base64.padEnd(Math.ceil(base64.length/4)*4,'=')),c=>c.charCodeAt(0));
  stream.avail_in=stream.input.length;
  stream.output=new Uint8Array(maxBytes+1);
  stream.avail_out=stream.output.length;
  const result=zlibInflate(stream,Z_FINISH);
  if(stream.total_out>maxBytes)throw Error(tooLarge);
  if(result!==Z_STREAM_END||stream.avail_in!==0)throw Error(invalid);
  const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(stream.output.subarray(0,stream.total_out)));
  const {nonce,description}=data;
  if(typeof nonce!=='string'||!/^([a-f0-9]{8})(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(nonce)||
     !['offer','answer'].includes(description?.type)||typeof description.sdp!=='string'||
     description.sdp.length>80000||!description.sdp.startsWith('v=0'))throw Error(invalid);
  return {nonce,description:{type:description.type,sdp:description.sdp}};
 }catch(e){
  if(e instanceof Error&&e.message===tooLarge)throw e;
  throw Error(invalid);
 }finally{zlibInflateEnd(stream);}
}

export function decodePairingCode(code:string,expected:Direction,nonce?:string){
 const signal=readSignal(code.replace(/\s/g,''));
 if(signal.description.type!==expected)throw Error(expected==='offer'
  ?'Questo QR è una risposta. Inquadra il primo QR di invito.'
  :'Questo QR è un invito. Inquadra il QR di risposta sull’altro dispositivo.');
 if(nonce!==undefined&&signal.nonce!==nonce)throw Error('La risposta è di un altro invito. Scansiona di nuovo il QR attuale.');
 return signal;
}
