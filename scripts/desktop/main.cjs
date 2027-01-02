'use strict';
const {app,ipcMain,BrowserWindow,dialog,Menu,shell,session}=require('electron');
const {join,resolve}=require('node:path');
const {spawn}=require('node:child_process');
const {homepage}=require('./package.json');
const port=process.env.APPLY_DATA_DIR&&process.env.APPLY_PORT||'43721';
if(!/^\d{4,5}$/.test(port)||Number(port)>65535||Number(port)<1024)throw Error('Invalid local port');
const origin='http://127.0.0.1:'+port;
const runtime=join(process.resourcesPath,'runtime');
const mac=process.platform==='darwin';
app.enableSandbox();
const profile=process.env.APPLY_DATA_DIR?resolve(process.env.APPLY_DATA_DIR)+'-desktop-profile':join(app.getPath('appData'),'Apply Desktop');
app.setPath('userData',profile);
app.setPath('sessionData',profile);
let win,server,closing=false;
const t=(it,en)=>app.getLocale().startsWith('it')?it:en;
function focus(){
 if(!win||win.isDestroyed())return;
 if(win.isMinimized())win.restore();
 win.show();win.focus();
}
function failure(message){
 if(closing)return;
 closing=true;
 dialog.showErrorBox('Apply',message);
 app.exit(1);
}
function launchServer(){
 const env={...process.env,APPLY_PORT:port};
 for(const k of Object.keys(env))if(/^(NODE_OPTIONS|NODE_PATH|ELECTRON_RUN_AS_NODE)$/i.test(k))delete env[k];
 const failed=()=>failure(t('Impossibile avviare il servizio locale. Chiudi eventuali versioni precedenti di Apply e riprova.','Local service unavailable. Quit any earlier version of Apply and try again.'));
 server=spawn(join(runtime,process.platform==='win32'?'node.exe':'node'),[join(runtime,'dist','server.mjs')],{
  env,cwd:runtime,windowsHide:true,stdio:['ignore','ignore','ignore','ipc']
 });
 const timer=setTimeout(failed,30000);
 server.once('error',failed);
 server.once('exit',failed);
 server.once('message',message=>{
  clearTimeout(timer);
  if(message!=='ready')return failed();
  openWindow().catch(failed);
 });
}
let sequence=0;
ipcMain.handle('apply-agent',(event,action,client,write,expected)=>{
 const frame=event.senderFrame,url=frame?.url;
 const error={state:'error'};
 if(!server?.connected||closing||!win||win.isDestroyed()||event.sender!==win.webContents||
    !frame||frame!==event.sender.mainFrame||!(url===origin+'/'||url?.startsWith(origin+'/#'))||
    !['status','connect','disconnect'].includes(action)||!['codex','dot','claude','claude-code','gemini'].includes(client)||
    typeof write!=='boolean'||(expected!==null&&typeof expected!=='boolean'))return error;
 const id=++sequence;
 return new Promise(resolve=>{
  function finish(state){clearTimeout(timer);server.off('message',receive);resolve(state);}
  function receive(message){if(message?.type==='agent'&&message.id===id)finish(message.result);}
  const timer=setTimeout(()=>finish(error),25000);
  server.on('message',receive);
  server.send({type:'agent',id,action,client,write,expected},err=>{if(err)finish(error);});
 });
});
async function checkUpdates(){
 const url=new URL(homepage);
 if(url.origin!=='https://github.com'||!/^\/[a-z0-9-]+\/apply$/i.test(url.pathname))return;
 try{
  const res=await fetch('https://api.github.com/repos'+url.pathname+'/releases/latest',{redirect:'error',signal:AbortSignal.timeout(10000)});
  if(!res.ok)throw Error();
  const {tag_name:tag}=await res.json();
  if(!/^v\d+\.\d+\.\d+$/.test(tag))throw Error();
  const newer=tag.slice(1).localeCompare(app.getVersion().split('-')[0],'en',{numeric:true})>0;
  const {response}=await dialog.showMessageBox(win,{message:newer?t('È disponibile Apply ','Apply is available ')+tag:t('Apply è aggiornato','Apply is up to date'),detail:'Apply '+app.getVersion(),buttons:[t('Chiudi','Close'),t('Vedi su GitHub','View on GitHub')]});
  if(response===1)await shell.openExternal(homepage+'/releases/tag/'+tag);
 }catch{dialog.showErrorBox('Apply',t('Verifica non riuscita. Riprova più tardi.','Could not check for updates. Try again later.'));}
}
function external(raw){
 try{
  const link=new URL(raw);
  if(['https:','http:','mailto:'].includes(link.protocol)&&!link.username&&!link.password&&link.origin!==origin)
   shell.openExternal(link.href).catch(()=>dialog.showErrorBox('Apply',t('Impossibile aprire il link.','Cannot open link.')));
 }catch{/* Ignore malformed destinations. */}
}
async function openWindow(){
 const ses=session.defaultSession;
 const trusted=c=>Boolean(c&&c===win?.webContents&&c.getURL().startsWith(origin+'/'));
 ses.setPermissionCheckHandler((c,p,o)=>trusted(c)&&o===origin&&(p==='media'||p==='clipboard-sanitized-write'));
 ses.setPermissionRequestHandler(async(c,p,respond,details)=>{
  if(p==='clipboard-sanitized-write')return respond(trusted(c)&&details.isMainFrame);
  if(!trusted(c)||p!=='media'||!details.isMainFrame||details.mediaTypes?.join()!=='video')return respond(false);
  const {response}=await dialog.showMessageBox(win,{message:t('Consenti ad Apply di usare la fotocamera per leggere il QR?','Allow Apply to use the camera to scan a QR code?'),buttons:[t('Annulla','Cancel'),t('Consenti','Allow')],cancelId:0});
  respond(response===1&&trusted(c));
 });
 win=new BrowserWindow({title:'Apply',width:1320,height:880,minWidth:380,minHeight:520,show:false,
  icon:join(runtime,'dist/client/pwa/icon-512.png'),backgroundColor:'#f6f7fb',
  webPreferences:{preload:join(__dirname,"preload.cjs"),sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true,webviewTag:false,devTools:false,backgroundThrottling:false}});
 const view=win.webContents;
 view.setWindowOpenHandler(({url})=>{external(url);return {action:'deny'};});
 view.on('will-navigate',(e,url)=>{if(url!==origin+'/'&&!url.startsWith(origin+'/#')){e.preventDefault();external(url);}});
 view.on('will-redirect',e=>e.preventDefault());
 view.on('will-attach-webview',e=>e.preventDefault());
 view.on('will-prevent-unload',e=>{
  if(dialog.showMessageBoxSync(win,{message:t('Ci sono modifiche o una sincronizzazione in corso. Uscire comunque?','Changes or sync in progress. Leave anyway?'),buttons:[t('Resta','Stay'),t('Esci','Leave')],cancelId:0})===1)e.preventDefault();
 });
 const items=[
  {label:'Apply',submenu:[{role:'about'},{label:t('Cerca aggiornamenti…','Check for updates…'),click:checkUpdates},
   {label:t('Apri anche nel browser','Open in browser'),click:()=>shell.openExternal(origin+'/')},
   {type:'separator'},{role:'quit'}]},
  {role:'editMenu'},
  {label:t('Vista','View'),submenu:[{role:'reload'},{role:'resetZoom'},{role:'zoomIn'},{role:'zoomOut'},{role:'togglefullscreen'}]},
  {role:'windowMenu'}
 ];
 Menu.setApplicationMenu(Menu.buildFromTemplate(items));
 win.once('ready-to-show',focus);
 await win.loadURL(origin+'/');
}
if(!app.requestSingleInstanceLock())app.quit();
else{
 app.on('second-instance',focus);
 if(mac)app.on('activate',focus);
 app.on('window-all-closed',()=>app.quit());
 app.on('will-quit',()=>{closing=true;if(server?.connected)server.disconnect();});
 app.whenReady().then(launchServer).catch(()=>failure('Apply could not start.'));
}
