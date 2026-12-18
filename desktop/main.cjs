'use strict';
const {app,protocol,BrowserWindow,Menu,dialog,shell,session,ipcMain}=require('electron');
const path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto');
const Bridge=require('./bridge.cjs');
const {productName,version,edition=''}=require('./package.json');
const ROOT='uks://editor/',TITLE=productName+' V'+version+(edition?' '+edition:'');
const portable=app.isPackaged?path.resolve(process.env.UKS_PORTABLE_HOME||path.dirname(process.execPath)):path.resolve(__dirname,'../maccheck');
const worker=app.isPackaged?path.join(process.resourcesPath,'uks-core.exe'):path.join(portable,'runner');
const allowedLinks=new Set(['platform.openai.com','platform.claude.com','aistudio.google.com','platform.deepseek.com','platform.minimax.cn','console.volcengine.com','platform.kimi.com','bailian.console.aliyun.com','kz-rush.ru','github.com','kreedz.com','jwchong.com']);
const routes=new Set(['preferences','providers','image','plan','lighting','backup','job','stop','status','build','match','reveal','launch']);
const isRoot=url=>url===ROOT;
const message='请重新打开 UKS。如仍无法启动，请确认文件完整，所在目录允许写入。';
app.setName(productName);
if(process.platform==='win32')app.setAppUserModelId('Unbobo.KZ.Studio');
app.commandLine.appendSwitch('lang','zh-CN');
app.commandLine.appendSwitch('disable-pinch');
app.commandLine.appendSwitch('disable-background-networking');
protocol.registerSchemesAsPrivileged([{scheme:'uks',privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true,stream:true}}]);
let previewMovement=false;
let win,bridge,quitting=false,failed=false,saving=false;
function fail(){
 if(quitting||failed)return;
 failed=true;dialog.showErrorBox(TITLE,'本机编辑服务已停止。'+message);
 if(win&&!win.isDestroyed())win.destroy();app.quit();
}
function external(raw){
 try{
  const u=new URL(raw);
  if((u.protocol==='https:'&&allowedLinks.has(u.hostname)&&!u.username&&!u.password&&!u.port)||u.href==='mailto:eezzcsgo@gmail.com')shell.openExternal(u.href).catch(()=>{});
 }catch{}
}
function restricted(req){
 const u=new URL(req.url);
 if(u.host!=='editor'||u.username||u.password||u.hash)return;
 if(req.method==='GET'&&!u.search&&(u.pathname==='/'||u.pathname==='/bsp'))return u.pathname;
 if(req.method!=='POST'||req.headers.get('x-uks')!=='local')return;
 if(u.pathname==='/debug'&&/^\?kind=(?:p[0-3]|prt|pts|lin|log)$/.test(u.search))return u.pathname+u.search;
 if(!u.search&&routes.has(u.pathname.slice(1)))return u.pathname
}
async function handle(req){
 try{
  const uri=restricted(req);
  if(!uri)return new Response('未开放的功能',{status:403});
  const raw=req.method==='POST'?Buffer.from(await req.arrayBuffer()):undefined;
  const r=await bridge.request(req.method,uri,raw);
  const headers={'content-type':r.type||'application/octet-stream','cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'};
  if(uri==='/bsp'&&r.status===200){
   if(r.disposition)headers['content-disposition']=r.disposition;
   headers['content-length']=String(r.body.byteLength);
  }
  if(r.policy)headers['content-security-policy']=r.policy;
  return new Response(r.body,{status:r.status,headers});
 }catch{return new Response('本机任务繁忙或数据过大。',{status:503})}
}
function trusted(e){return !!win&&!win.isDestroyed()&&e.sender===win.webContents&&e.senderFrame===win.webContents.mainFrame&&isRoot(e.senderFrame.url)}
// The renderer cannot supply a path. Only a native directory pick is accepted.
let choosingCompiler=false;
async function chooseCompiler(event,restore=false){
 if(!trusted(event)||choosingCompiler)return {OK:false,Detail:'请先完成当前目录选择。'};
 choosingCompiler=true;
 try{
  let request={useEmbedded:true};
  if(!restore){
   const {canceled,filePaths}=await dialog.showOpenDialog(win,{title:'选择 VHLT 编译器目录',buttonLabel:'选择目录',properties:['openDirectory']});
   if(canceled||!filePaths?.length)return {canceled:true};
   const directory=filePaths[0];
   if(!trusted(event)||filePaths.length!==1||!path.isAbsolute(directory))return {OK:false,Detail:'请选择一个解压后的 VHLT 目录。'};
   request={directory}
  }
  const response=await bridge.request('POST','/compiler',Buffer.from(JSON.stringify(request)));
  if(response.status===200)return JSON.parse(response.body.toString('utf8'));
 }catch{}finally{choosingCompiler=false}
 return {OK:false,Detail:'未能设置编译器。请检查本机服务与目录权限，再试一次。'}
}
async function saveFile(event,name,bytes){
 if(!trusted(event)||typeof name!=='string'||!(bytes instanceof Uint8Array)||bytes.byteLength>310*1024*1024)return {error:'文件类型或大小不受支持。'};
 const ext=path.extname(name).toLowerCase().slice(1);
 if(!['json','zip','wad','bsp','txt','log','map','res','jmf','rmf'].includes(ext))return {error:'不支持的导出格式。'};
 if(saving)return {error:'请先完成上一次保存。'};
 const clean=path.basename(name).replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').slice(0,180);
 let tmp;
 saving=true;
 try{
  const {canceled,filePath}=await dialog.showSaveDialog(win,{title:'保存文件',defaultPath:clean,buttonLabel:'保存',filters:[{name:ext.toUpperCase()+' 文件',extensions:[ext]}],properties:['showOverwriteConfirmation','createDirectory']});
  if(canceled||!filePath)return {ok:false};
  if(path.extname(filePath).toLowerCase()!=='.'+ext)return {error:'请保留 .'+ext+' 扩展名。'};
  tmp=path.join(path.dirname(filePath),'.uks-'+crypto.randomBytes(12).toString('hex')+'.tmp');
  await fs.promises.writeFile(tmp,bytes,{flag:'wx',flush:true});
  await fs.promises.rename(tmp,filePath);tmp=null;
  return {ok:true}
 }catch{return {error:'无法写入文件，请检查空间、权限和文件占用情况。'}}
 finally{saving=false;if(tmp)await fs.promises.unlink(tmp).catch(()=>{})}
}
function create(){
 Menu.setApplicationMenu(null);
 const ses=session.fromPartition('uks-editor');
 ses.protocol.handle('uks',handle);
 const grant=(wc,p)=>wc===win?.webContents&&isRoot(wc?.getURL())&&['pointerLock','clipboard-sanitized-write'].includes(p);
 ses.setPermissionCheckHandler((wc,p)=>grant(wc,p));
 ses.setPermissionRequestHandler((wc,p,cb)=>cb(grant(wc,p)));
 ses.on('will-download',e=>e.preventDefault());
 ipcMain.on('uks:preview-movement',(e,v)=>{if(trusted(e))previewMovement=v===true});
 ipcMain.handle('uks:save',saveFile);
 ipcMain.handle('uks:choose-compiler',event=>chooseCompiler(event));
 ipcMain.handle('uks:restore-compiler',event=>chooseCompiler(event,true));
 win=new BrowserWindow({title:TITLE,width:1500,height:940,minWidth:980,minHeight:620,autoHideMenuBar:true,show:false,backgroundColor:'#17212b',icon:path.join(__dirname,'uks.png'),
  webPreferences:{session:ses,preload:path.join(__dirname,'preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true,webviewTag:false,devTools:false,spellcheck:false,disableBlinkFeatures:'Auxclick'}
 });
 // Keep the native title bar stable even when the document title is updated.
 win.on('page-title-updated',event=>event.preventDefault());
 win.removeMenu();
 const wc=win.webContents;
 wc.setWindowOpenHandler(({url})=>{external(url);return {action:'deny'}});
 wc.on('will-navigate',(e,url)=>{e.preventDefault();external(url)});
 wc.on('will-attach-webview',e=>e.preventDefault());
 wc.on('before-input-event',(e,input)=>{
  const k=input.key.toLowerCase(),mod=input.control||input.meta;
  if(k==='f11'&&input.type==='keyDown'&&!input.isAutoRepeat){e.preventDefault();win.setFullScreen(!win.isFullScreen());return}
  // The focused editor consumes F5; while playing, Ctrl is the duck key.
  const duckMove=previewMovement&&input.control&&!input.meta&&(k==='w'||k==='r');
  if(k==='f12'||(mod&&!duckMove&&['r','w','l','n','p','+','-','=','0'].includes(k))||(input.alt&&['arrowleft','arrowright'].includes(k)))e.preventDefault()
 });
 win.on('blur',()=>{previewMovement=false});
 wc.on('will-prevent-unload',e=>{
  const choice=dialog.showMessageBoxSync(win,{type:'question',title:'退出 UKS',message:'工程有未保存的修改，或编译仍在进行。',detail:'退出会丢弃未保存的修改并终止未完成的任务。',buttons:['返回编辑','仍然退出'],defaultId:0,cancelId:0,noLink:true});
  if(choice===1)e.preventDefault()
 });
 win.on('close',e=>{if(saving||choosingCompiler)e.preventDefault()});
 win.on('closed',()=>{win=null;app.quit()});
 wc.on('render-process-gone',(_e,info)=>{if(!quitting&&info.reason!=='clean-exit')fail()});
 win.once('ready-to-show',()=>{if(!win)return;win.maximize();win.show()});
 win.loadURL(ROOT).catch(fail)
}
if(!app.requestSingleInstanceLock()){app.quit()}
else{
 app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.show();win.focus()}});
 app.on('will-quit',()=>{quitting=true;bridge?.stop()});
 app.on('window-all-closed',()=>app.quit());
 bridge=new Bridge(worker,portable,fail);
 // Environment keys are required by the worker only.
 for(const k of Object.keys(process.env))if(/_API_KEY$/i.test(k))delete process.env[k];
 app.whenReady().then(create).catch(fail);
}
