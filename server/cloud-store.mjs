// A bearer capability only selects a mailbox. The encryption key never leaves the pair.
// Keep four bounded SQLite shards separate from the transient signaling rooms.
const day=86400000,chunk=1048576,capacity=256*chunk;
const json=(value,status=200)=>Response.json(value,{status});
const invalid=(status=400)=>json({},status);
const number=(req,name)=>{
 const value=req.headers.get(name);
 return /^(0|[1-9]\d{0,14})$/.test(value)?Number(value):-1;
};

export async function cloudRequest(req,env){
 const url=new URL(req.url);
 if(url.search||!/^\/v2(?:\/(?:[0-9]|[1-7][0-9]))?$/.test(url.pathname))return invalid(403);
 const cors={
  'Access-Control-Allow-Origin':req.headers.get('Origin')??env.APPLY_PAGES_ORIGIN,'Vary':'Origin',
  'Access-Control-Allow-Methods':'GET, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers':'Authorization, Content-Type, X-Revision, X-Upload, X-Parts',
  'Access-Control-Max-Age':'3600','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'
 };
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 const auth=req.headers.get('Authorization');
 if(!/^Bearer [a-f0-9]{64}$/.test(auth))return invalid(403);
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(auth));
 const key=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
 const room=env.ROOMS.get(env.ROOMS.idFromName('apply-cloud-'+(new Uint8Array(digest)[0]%4)));
 const headers=new Headers({'X-Mailbox':key});
 for(const name of ['Content-Type','X-Revision','X-Upload','X-Parts']){
  if(req.headers.has(name))headers.set(name,req.headers.get(name));
 }
 const result=await room.fetch(new Request(req.url,{method:req.method,headers,body:req.body,duplex:'half'}));
 return new Response(result.body,{status:result.status,headers:{...cors,'Content-Type':result.headers.get('Content-Type')||'application/octet-stream'}});
}

function schema(storage){
 const sql=(q,...args)=>storage.sql.exec(q,...args);
 sql('CREATE TABLE IF NOT EXISTS boxes (k TEXT PRIMARY KEY, rev INTEGER, id TEXT, parts INTEGER, expires INTEGER)');
 sql('CREATE TABLE IF NOT EXISTS blocks (k TEXT, id TEXT, part INTEGER, data BLOB, expires INTEGER, PRIMARY KEY(k,id,part))');
 return sql;
}
export async function sweep(storage){
 const sql=schema(storage),now=Date.now();
 sql('DELETE FROM blocks WHERE expires<=?',now);
 sql('DELETE FROM boxes WHERE expires<=?',now-30*day);
 if([...sql('SELECT 1 FROM boxes LIMIT 1')].length||[...sql('SELECT 1 FROM blocks LIMIT 1')].length)await storage.setAlarm(now+day);
}
async function boundedBody(req){
 const reader=req.body?.getReader();
 if(!reader)return null;
 const buffer=new Uint8Array(chunk);
 let size=0;
 for(;;){
  const {done,value}=await reader.read();
  if(done)return buffer.buffer.slice(0,size);
  if(size+value.length>chunk){await reader.cancel();return null;}
  buffer.set(value,size);size+=value.length;
 }
}
export async function mailbox(req,storage){
 const key=req.headers.get('X-Mailbox');
 if(!/^[a-f0-9]{64}$/.test(key))return invalid(403);
 const part=Number(new URL(req.url).pathname.split('/')[2]??-1);
 const id=req.headers.get('X-Upload'),parts=number(req,'X-Parts'),expected=number(req,'X-Revision');
 const write=req.method==='PUT';
 let data;
 if(write){
  if(req.headers.get('Content-Type')!=='application/octet-stream'||!/^([a-f0-9]{8})-([a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id)||
   parts<1||parts>72||part<0||part>=parts||expected<0)return invalid();
  data=await boundedBody(req);
  if(!data)return invalid(413);
  if(!data.byteLength||part<parts-1&&data.byteLength!==chunk||parts===1&&data.byteLength<29)return invalid();
 }
 if((write||req.method==='DELETE')&&!await storage.getAlarm())await storage.setAlarm(Date.now()+day);
 const sql=schema(storage);
 // No await between checking the expected revision and publishing all blocks.
 return storage.transactionSync(()=>{
  const now=Date.now(),expires=now+30*day;
  const [box]=sql('SELECT * FROM boxes WHERE k=?',key);
  if(box&&box.expires<=now)return invalid(410);
  const rev=box?.rev??0;
  if(req.method==='DELETE'&&part===-1){
   if(!box&&storage.sql.databaseSize>capacity)return invalid(507);
   sql('DELETE FROM blocks WHERE k=?',key);
   sql("INSERT OR REPLACE INTO boxes VALUES(?,?,'',0,?)",key,rev,now);
   return json({deleted:true});
  }
  if(req.method==='GET'){
   if(part===-1)return json({rev,id:box?.id??'',parts:box?.parts??0});
   if(!box||rev!==expected||part>=box.parts)return invalid(409);
   const [block]=sql('SELECT data FROM blocks WHERE k=? AND id=? AND part=?',key,box.id,part);
   return block?new Response(block.data,{headers:{'Content-Type':'application/octet-stream'}}):invalid(409);
  }
  if(!write)return invalid(405);
  if(rev!==expected||id===box?.id)return invalid(409);
  if(part===0)sql('DELETE FROM blocks WHERE k=? AND id<>?',key,box?.id??'');
  else{
   const [result]=sql('SELECT count(*) AS n FROM blocks WHERE k=? AND id=? AND expires>?',key,id,now);
   if(result.n!==part)return invalid(409);
  }
  if(storage.sql.databaseSize>capacity){
   const [usage]=sql('SELECT coalesce(sum(length(data)),0) AS bytes FROM blocks');
   if(usage.bytes+data.byteLength>capacity)return invalid(507);
  }
  sql('INSERT INTO blocks VALUES(?,?,?,?,?)',key,id,part,data,now+day);
  if(part!==parts-1)return json({rev});
  sql('DELETE FROM blocks WHERE k=? AND id<>?',key,id);
  sql('UPDATE blocks SET expires=? WHERE k=?',expires,key);
  sql('INSERT OR REPLACE INTO boxes VALUES(?,?,?,?,?)',key,rev+1,id,parts,expires);
  return json({rev:rev+1});
 });
}
