'use strict';
const {contextBridge,ipcRenderer}=require('electron');
if(location.protocol==='uks:'&&location.hostname==='editor'&&process.isMainFrame){
 contextBridge.exposeInMainWorld('uksDesktop',Object.freeze({
  previewMovement:active=>ipcRenderer.send('uks:preview-movement',active===true),
  chooseCompiler:()=>ipcRenderer.invoke('uks:choose-compiler'),
  restoreCompiler:()=>ipcRenderer.invoke('uks:restore-compiler'),
  save:(name,bytes)=>ipcRenderer.invoke('uks:save',name,bytes)
 }));
}
