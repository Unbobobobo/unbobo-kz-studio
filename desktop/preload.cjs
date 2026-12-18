'use strict';
const {contextBridge,ipcRenderer}=require('electron');
if(location.protocol==='uks:'&&location.hostname==='editor'&&process.isMainFrame){
 contextBridge.exposeInMainWorld('uksDesktop',Object.freeze({
  save:(name,bytes)=>ipcRenderer.invoke('uks:save',name,bytes)
 }));
}
