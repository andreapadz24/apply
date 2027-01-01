import {cloudRequest,mailbox,sweep} from './cloud-store.mjs';
// The v1 WebSocket rendezvous has no archive API, credentials, persistent
// messages or database writes. Room presence lasts only for the open sockets.
const protocols=req=>(req.headers.get('Sec-WebSocket-Protocol')??'').split(',').map(p=>p.trim());
const allowed=(origin,env)=>(!!origin&&origin===env.APPLY_PAGES_ORIGIN)||/^http:\/\/127\.0\.0\.1:\d{4,5}$/.test(origin);

export default {
 fetch(req,env){
  // A phone installed on the Worker itself can omit Origin on same-origin GET.
  const source=req.headers.get('Origin');
  const localRead=req.method==='GET'&&!req.headers.has('Origin')&&req.headers.get('Sec-Fetch-Site')==='same-origin'&&new URL(req.url).origin===env.APPLY_PAGES_ORIGIN;
  if(new URL(req.url).pathname.startsWith('/v2')&&(allowed(source,env)||localRead))return cloudRequest(req,env);
  const [version,room,side,extra]=protocols(req);
  const url=new URL(req.url);
  if(req.method!=='GET'||url.pathname!=='/v1'||url.search||!allowed(req.headers.get('Origin'),env)||
   req.headers.get('Upgrade')?.toLowerCase()!=='websocket'||version!=='apply-v1'||extra!==undefined||
   !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(room)||
   !['first','second'].includes(side))return new Response(null,{status:403});
  return env.ROOMS.get(env.ROOMS.idFromName(room)).fetch(req);
 }
};

export class PairRoom{
 constructor(ctx){
  this.ctx=ctx;
  if(ctx.setWebSocketAutoResponse)ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping','pong'));
 }
 other(ws){return this.ctx.getWebSockets().find(p=>p!==ws&&p.readyState===1);}
 alarm(){return sweep(this.ctx.storage);}
 fetch(req){
  if(new URL(req.url).pathname.startsWith('/v2'))return mailbox(req,this.ctx.storage);
  const side=protocols(req)[2];
  if(this.ctx.getWebSockets(side).some(p=>p.readyState===1))return new Response(null,{status:409});
  const [client,server]=Object.values(new WebSocketPair());
  this.ctx.acceptWebSocket(server,[side]);
  const peer=this.other(server);
  if(peer){peer.send('paired');server.send('paired');}else server.send('alone');
  return new Response(null,{status:101,webSocket:client,headers:{'Sec-WebSocket-Protocol':'apply-v1'}});
 }
 webSocketMessage(ws,data){
  if(!(data instanceof ArrayBuffer)||data.byteLength<29||data.byteLength>51000){ws.close(1008);return;}
  const minute=Math.floor(Date.now()/60000),previous=ws.deserializeAttachment();
  const count=previous?.minute===minute?previous.count+1:1;
  if(count>40){ws.close(1008);return;}
  ws.serializeAttachment({minute,count});
  this.other(ws)?.send(data);
 }
 webSocketClose(ws){this.other(ws)?.send('alone');}
 webSocketError(ws){ws.close(1011);}
}
