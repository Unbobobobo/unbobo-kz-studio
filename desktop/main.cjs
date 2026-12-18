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
// File handles stay in the native process. The preload accepts only a real File
// delivered by Chromium; exports, imports from archives, and backups never bind.
const projectFiles=new Map(),projectLimit=128*1024*1024;
const fileConflict='原工程已被外部修改、移动或删除。为保护原件，请按 Ctrl+Shift+S 另存为其他文件。';
function projectHandle(target,digest,prior){
 const handle=prior||crypto.randomBytes(24).toString('hex');
 projectFiles.delete(handle);
 projectFiles.set(handle,{target,digest});
 // The editor's undo history holds 60 states. Old handles safely fall back to Save As.
 while(projectFiles.size>128)projectFiles.delete(projectFiles.keys().next().value);
 return handle
}
async function projectFingerprint(target){
 let st;
 try{st=await fs.promises.lstat(target)}catch(err){if(err.code==='ENOENT')return null;throw err}
 if(!st.isFile()||st.isSymbolicLink()||st.nlink!==1||st.size>projectLimit)return false;
 const hash=crypto.createHash('sha256');
 let n=0;
 for await(const part of fs.createReadStream(target)){
  n+=part.length;if(n>projectLimit)return false;hash.update(part)
 }
 const after=await fs.promises.lstat(target);
 if(!after.isFile()||after.nlink!==1||st.ino!==after.ino||st.dev!==after.dev||n!==after.size||
    st.size!==after.size||st.mtimeMs!==after.mtimeMs||st.ctimeMs!==after.ctimeMs)return false;
 return hash.digest('hex')
}
async function acceptProject(event,target,digest){
 if(!trusted(event)||typeof target!=='string'||!path.isAbsolute(target)||!/[.]uks[.]json$/i.test(target)||
    typeof digest!=='string'||!/^[a-f0-9]{64}$/.test(digest))return null;
 try{
  if(await projectFingerprint(target)!==digest||!trusted(event))return null;
  return {handle:projectHandle(target,digest)}
 }catch{return null}
}
async function saveProject(event,name,bytes,handle,as){
 if(!trusted(event)||typeof name!=='string'||!/^[\w-]{1,45}[.]uks[.]json$/i.test(name)||
    !(bytes instanceof Uint8Array)||!bytes.byteLength||bytes.byteLength>projectLimit||
    typeof handle!=='string'||typeof as!=='boolean')return {error:'请检查工程名与内容，工程上限为 128 MiB。'};
 if(saving)return {error:'请先完成上一次保存。'};
 saving=true;
 let tmp;
 try{
  const prior=projectFiles.get(handle);
  let target=prior?.target,expected=prior?.digest;
  if(!prior||as){
   const pick=await dialog.showSaveDialog(win,{title:as?'工程另存为':'保存工程',defaultPath:name,buttonLabel:'保存',
    filters:[{name:'UKS 工程（.uks.json）',extensions:['json']}],properties:['showOverwriteConfirmation','createDirectory']});
   if(pick.canceled||!pick.filePath||!trusted(event))return {ok:false};
   target=pick.filePath;
   if(!path.isAbsolute(target)||!/[.]uks[.]json$/i.test(target))return {error:'请在文件名末尾保留 .uks.json，或使用默认文件名。'};
   const same=prior&&(process.platform==='win32'?target.toLowerCase()===prior.target.toLowerCase():target===prior.target);
   if(!same)expected=await projectFingerprint(target);
   if(expected===false)return {error:'目标不是普通工程文件或超过容量限制，请选择其他文件名。'}
  }
  const digest=crypto.createHash('sha256').update(bytes).digest('hex');
  const draft=path.join(path.dirname(target),'.uks-'+crypto.randomBytes(12).toString('hex')+'.tmp');
  const f=await fs.promises.open(draft,'wx',0o600);tmp=draft;
  try{await f.writeFile(bytes);await f.sync()}finally{await f.close()}
  if(await projectFingerprint(tmp)!==digest)return {error:'写入后的工程校验失败，原文件未改动。'};
  if(!trusted(event)||await projectFingerprint(target)!==expected)return {error:fileConflict};
  await fs.promises.rename(tmp,target);tmp=null;
  return {ok:true,handle:projectHandle(target,digest,prior?handle:null),filename:path.basename(target)}
 }catch{return {error:'工程未写入。请检查文件是否被占用、目录权限和磁盘空间，或按 Ctrl+Shift+S 另存。'}}
 finally{if(tmp)await fs.promises.unlink(tmp).catch(()=>{});saving=false}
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
// A single native directory grant, never a path supplied by the project.
// Read only explicitly named GoldSrc assets. Do not walk the folder tree.
const assetPreference=()=>path.join(app.getPath('userData'),'uks-resources.json');
let assetRoot='',assetRemember=false,assetReady=null,choosingAssets=false,assetEpoch=0;
function localDirectory16(dir){
 return typeof dir==='string'&&path.isAbsolute(dir)&&!/^[/\\]{2}/.test(dir)&&!/[\0\r\n]/.test(dir)
}
async function restoreAssets16(){
 const cfg=assetPreference();
 try{
  const stat=await fs.promises.lstat(cfg);
  if(!stat.isFile()||stat.size>32768)return;
  const data=JSON.parse(await fs.promises.readFile(cfg,'utf8'));
  if(data.type==='UKS.LocalResources.1'&&localDirectory16(data.directory)){
   assetRoot=data.directory;assetRemember=true
  }
 }catch{}
}
async function saveAssets16(directory,remember){
 const cfg=assetPreference();
 const old=await fs.promises.lstat(cfg).catch(e=>{if(e.code!=='ENOENT')throw e});
 if(old){
  if(!old.isFile()||old.size>32768||JSON.parse(await fs.promises.readFile(cfg,'utf8')).type!=='UKS.LocalResources.1')throw Error('配置文件已被其他文件占用。');
  if(!remember){await fs.promises.unlink(cfg);return}
 }
 if(!remember)return;
 await fs.promises.mkdir(path.dirname(cfg),{recursive:true});
 const tmp=cfg+'.'+crypto.randomBytes(12).toString('hex')+'.tmp';
 const f=await fs.promises.open(tmp,'wx',0o600);
 try{
  try{await f.writeFile(JSON.stringify({type:'UKS.LocalResources.1',directory}));await f.sync()}finally{await f.close()}
  await fs.promises.rename(tmp,cfg)
 }finally{await fs.promises.unlink(tmp).catch(()=>{})}
}
function assetStatus16(){
 return {configured:!!assetRoot,remember:assetRemember,label:assetRoot?path.basename(assetRoot):'',epoch:assetEpoch}
}
async function chooseAssets16(event,action='pick',remember=false){
 if(!trusted(event)||!['status','pick','clear','remember'].includes(action)||typeof remember!=='boolean')return {error:'无法确认资源目录。'};
 await (assetReady??=restoreAssets16());
 if(action==='status')return assetStatus16();
 if(choosingAssets)return {error:'请先完成当前目录选择。'};
 choosingAssets=true;
 try{
  let directory=assetRoot;
  if(action==='pick'){
   const choice=await dialog.showOpenDialog(win,{title:'选择 cstrike 资源根目录',buttonLabel:'关联目录',properties:['openDirectory']});
   if(choice.canceled||!choice.filePaths?.length)return {...assetStatus16(),canceled:true};
   const target=choice.filePaths[0];
   if(!trusted(event)||choice.filePaths.length!==1||!localDirectory16(target))return {error:'请选择本机 cstrike 资源根目录。'};
   directory=await fs.promises.realpath(target);
   if(!localDirectory16(directory)||!(await fs.promises.stat(directory)).isDirectory())return {error:'无法使用此目录。'};
   const found=await Promise.all(['models','sprites','gfx','sound'].map(n=>fs.promises.lstat(path.join(directory,n)).then(s=>s.isDirectory(),()=>false)));
   if(!found.some(Boolean)&&path.basename(directory).toLowerCase()!=='cstrike')return {error:'请选择包含 models、sprites、sound 或 gfx 的上一级目录。'}
  }else if(action==='clear'){directory='';remember=false}
  if(action==='remember'&&!directory)return {error:'请先选择资源目录。'};
  if(assetRemember||remember)await saveAssets16(directory,remember);
  assetRoot=directory;assetRemember=remember;assetEpoch++;
  return assetStatus16()
 }catch{return {error:'无法关联或保存此目录。请检查目录权限及本机用户配置。'}}
 finally{choosingAssets=false}
}
const allowedAsset16=/^(?:models\/(?:[\w-]+\/)*[\w-]+\.mdl|sprites\/(?:[\w-]+\/)*[\w-]+\.spr|sound\/(?:[\w-]+\/)*[\w-]+\.(?:wav|mp3)|gfx\/env\/[\w-]+\.tga|[\w-]+\.wad)$/i;
async function readAsset16(root,name,remaining,pack){
 if(typeof name!=='string'||name.length>127||!allowedAsset16.test(name)||name.split('/').some(s=>/^(?:con|aux|nul|prn|com\d|lpt\d)(?:\.|$)/i.test(s)))return {issue:'路径格式不支持'};
 const parts=name.split('/');
 let full=root,stat;
 for(let i=0;i<parts.length;i++){
  full=path.join(full,parts[i]);stat=await fs.promises.lstat(full);
  if(stat.isSymbolicLink()||!(i===parts.length-1?stat.isFile():stat.isDirectory()))return {issue:'请使用普通目录和文件'}
 }
 const rel=path.relative(root,await fs.promises.realpath(full));
 if(rel.startsWith('..'+path.sep)||rel==='..'||path.isAbsolute(rel)||stat.nlink!==1)return {issue:'请使用目录内的普通文件'};
 if(!stat.size||stat.size>(pack?128:64)*1024*1024||stat.size>remaining)return {issue:'文件为空或超过读取上限'};
 const f=await fs.promises.open(full,'r');
 try{
  const inside=await f.stat();
  if(!inside.isFile()||inside.dev!==stat.dev||inside.ino!==stat.ino||inside.size!==stat.size)return {issue:'文件已变化，请刷新'};
  // Sound is only checked for availability while editing. Read it for the package on request.
  const length=!pack&&/\.(wav|mp3)$/i.test(name)?Math.min(12,stat.size):stat.size;
  const bytes=Buffer.alloc(length);
  let offset=0;
  while(offset<length){
   const {bytesRead}=await f.read(bytes,offset,length-offset,offset);if(!bytesRead)return {issue:'读取不完整'};
   offset+=bytesRead
  }
  const after=await f.stat();if(after.size!==stat.size||after.mtimeMs!==stat.mtimeMs)return {issue:'读取期间文件发生变化'};
  if(length!==stat.size){
   const audio=/\.wav$/i.test(name)?bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WAVE'&&bytes.readUInt32LE(4)+8<=stat.size:
    bytes.toString('ascii',0,3)==='ID3'||bytes[0]===255&&(bytes[1]&224)===224;
   return audio?{present:true}:{issue:'声音文件头无效'}
  }
  return {bytes}
 }finally{await f.close()}
}
async function assetBatch16(event,paths,mode='preview'){
 if(!trusted(event)||!Array.isArray(paths)||paths.length>2048||!['preview','pack'].includes(mode))return {error:'一次最多核对 2048 项资源。'};
 await (assetReady??=restoreAssets16());
 const root=assetRoot,epoch=assetEpoch;
 if(!root)return {...assetStatus16(),rows:[]};
 try{
  const stat=await fs.promises.lstat(root);
  if(!stat.isDirectory()||await fs.promises.realpath(root)!==root)throw Error()
 }catch{return {...assetStatus16(),error:'资源目录已移动或无法访问，请重新关联。'}}
 const rows=[],seen=new Set();let remaining=256*1024*1024;
 for(const p of paths){
  if(epoch!==assetEpoch||!trusted(event))return {error:'资源目录已变化，请重新核对。'};
  if(typeof p!=='string'||p.length>127)return {error:'无效的资源路径。'};
  if(seen.has(p.toLowerCase()))continue;
  seen.add(p.toLowerCase());
  let row;
  try{row=await readAsset16(root,p,remaining,mode==='pack')}
  catch(e){row={issue:e.code==='ENOENT'?'未找到':'无法读取'}}
  if(row.bytes)remaining-=row.bytes.byteLength;
  rows.push({path:p,...row})
 }
 if(epoch!==assetEpoch)return {error:'资源目录已变化，请重新核对。'};
 return {...assetStatus16(),rows}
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
 ipcMain.handle('uks:choose-assets',chooseAssets16);
 ipcMain.handle('uks:asset-batch',assetBatch16);
 ipcMain.handle('uks:save',saveFile);
 ipcMain.handle('uks:project-file',acceptProject);
 ipcMain.handle('uks:save-project',saveProject);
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
  if(k==='f12'||(mod&&!duckMove&&['r','w','n','p','+','-','=','0'].includes(k))||(input.alt&&['arrowleft','arrowright'].includes(k)))e.preventDefault()
 });
 win.on('blur',()=>{previewMovement=false});
 wc.on('will-prevent-unload',e=>{
  const choice=dialog.showMessageBoxSync(win,{type:'question',title:'退出 UKS',message:'工程有未保存的修改，或编译仍在进行。',detail:'退出会丢弃未保存的修改并终止未完成的任务。',buttons:['返回编辑','仍然退出'],defaultId:0,cancelId:0,noLink:true});
  if(choice===1)e.preventDefault()
 });
 win.on('close',e=>{if(saving||choosingCompiler||choosingAssets)e.preventDefault()});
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
