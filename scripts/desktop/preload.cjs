'use strict';
const {contextBridge,ipcRenderer}=require('electron');
if(process.isMainFrame){
 contextBridge.exposeInMainWorld('applyDesktop',{
  agent(action,client,write=false,expected=null){
   if(action!=='status'&&!navigator.userActivation.isActive)return Promise.resolve({state:'error'});
   return ipcRenderer.invoke('apply-agent',action,client,write,expected);
  }
 });
}
