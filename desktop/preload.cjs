'use strict';
const {contextBridge,ipcRenderer,webUtils}=require('electron');
if(location.protocol==='uks:'&&location.hostname==='editor'&&process.isMainFrame){
 contextBridge.exposeInMainWorld('uksDesktop',Object.freeze({
  previewMovement:active=>ipcRenderer.send('uks:preview-movement',active===true),
  chooseCompiler:()=>ipcRenderer.invoke('uks:choose-compiler'),
  restoreCompiler:()=>ipcRenderer.invoke('uks:restore-compiler'),
  chooseAssets:(action='pick',remember=false)=>ipcRenderer.invoke('uks:choose-assets',action,remember),
  assetBatch:(paths,mode='preview')=>ipcRenderer.invoke('uks:asset-batch',paths,mode),
  projectFile:(file,digest)=>{
   const original=webUtils.getPathForFile(file);
   return original?ipcRenderer.invoke('uks:project-file',original,digest):Promise.resolve(null)
  },
  saveProject:(name,bytes,handle,as)=>ipcRenderer.invoke('uks:save-project',name,bytes,handle,as),
  save:(name,bytes)=>ipcRenderer.invoke('uks:save',name,bytes)
 }));
}
