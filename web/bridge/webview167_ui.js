// The Windows desktop host injects a per-window credential during startup.
// Ordinary browser previews and the earlier desktop test harness skip this adapter.
(()=>{
 const session=document.querySelector('meta[name="uks-webview-session"]')?.content;
 const local=location.host==='wails.localhost'&&location.protocol==='http:'||
  location.host==='wails'&&location.protocol==='wails:';
 if(!local||!/^[a-f0-9]{32,128}$/.test(session||''))return;
 const chunkSize=4*1024*1024;
 const fileTickets=new WeakMap();
 function request(path,options={}){
  const target=new URL(path,location.href);
  if(target.protocol!==location.protocol||target.host!==location.host)throw Error('不能向外部网址发送本机请求。');
  const headers=new Headers(options.headers);
  headers.set('X-UKS-Session',session);
  return fetch(target,{...options,headers,credentials:'omit',redirect:'error',cache:'no-store'});
 }
 function send(path,body={}){
  return request('/desktop167/'+path,{
   method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
  }).then(async response=>{
   const result=await response.json().catch(()=>null);
   if(result&&typeof result==='object')return result;
   throw Error('本机操作未完成，请重试。');
  });
 }
 async function download(action,ticket,size,signal){
  signal?.throwIfAborted();
  const bytes=new Uint8Array(size);
  for(let offset=0;offset<size;offset+=chunkSize){
   const length=Math.min(size-offset,chunkSize);
   const query=new URLSearchParams({ticket,offset,length});
   const response=await request('/desktop167/'+action+'?'+query,{signal});
   if(!response.ok){
    const reply=await response.json().catch(()=>null);
    throw Error(reply?.error||'文件在读取期间发生变化，请重新选择。');
   }
   const segment=new Uint8Array(await response.arrayBuffer());
   if(segment.length!==length)throw Error('文件没有完整读出，请重新选择。');
   bytes.set(segment,offset);
  }
  return bytes;
 }
 function wrapFile({name,ticket,size,assetPath=''}){
  if(typeof name!=='string'||typeof ticket!=='string'||!Number.isSafeInteger(size)||size<0||size>350*1024*1024)
   throw Error('本机文件信息无效，请重新选择。');
  const file=Object.freeze({
   name,size,webkitRelativePath:assetPath,
   async arrayBuffer(signal){return (await download('read',ticket,size,signal)).buffer},
   async text(){return new TextDecoder().decode(await this.arrayBuffer())}
  });
  fileTickets.set(file,ticket);
  return file;
 }
 async function openFiles(mode){
  const reply=await send('open',{mode});
  if(reply.error)throw Error(reply.error);
  if(reply.canceled||!reply.files?.length)return [];
  return reply.files.map(wrapFile);
 }
 async function saveBytes(name,bytes,{project=false,handle='',as=false,objBundle=false}={}){
  const result=await send('save-begin',{name,project,handle,as,objBundle,size:bytes.byteLength});
  if(!result.ticket)return result;
  const {ticket}=result;
  try{
   for(let offset=0;offset<bytes.length;offset+=chunkSize){
    const body=bytes.subarray(offset,offset+chunkSize);
    const url='/desktop167/save-chunk?'+new URLSearchParams({ticket,offset});
    const response=await request(url,{method:'POST',headers:{'Content-Type':'application/octet-stream'},body});
    if(!response.ok){
     const reply=await response.json().catch(()=>null);
     throw Error(reply?.error||'文件没有完整写入。');
    }
    const reply=await response.json().catch(()=>null);
    if(reply?.error)throw Error(reply.error);
   }
   return await send('save-finish',{ticket});
  }catch(e){
   return {error:e.message||'无法保存文件。'};
  }finally{
   await send('save-cancel',{ticket}).catch(()=>{});
  }
 }
 async function assetBatch(paths,mode){
  const reply=await send('asset-list',{paths,mode});
  if(reply.error)return reply;
  for(const row of reply.rows||[]){
   if(!row.ticket)continue;
   try{row.bytes=await download('asset-read',row.ticket,row.size)}
   catch(e){row.issue=e.message}
   delete row.ticket;
  }
  return reply;
 }
 const desktop=Object.freeze({
  nativeOpen:openFiles,
  previewMovement:()=>{},
  chooseCompiler:()=>send('compiler-pick'),
  restoreCompiler:()=>send('compiler-restore'),
  chooseAssets:(action='pick',remember=false)=>send('assets-select',{action,remember}),
  assetBatch:(paths,mode='preview')=>assetBatch(paths,mode),
  projectFile:(file,digest)=>{
   const ticket=fileTickets.get(file);
   return ticket?send('claim',{ticket,digest}):Promise.resolve(null);
  },
  saveProject:(name,bytes,handle,as)=>saveBytes(name,bytes,{project:true,handle,as}),
  exportOBJ:(name,bytes)=>saveBytes(name,bytes,{objBundle:true}),
  save:(name,bytes)=>saveBytes(name,bytes)
 });
 Object.defineProperty(window,'uksDesktop',{value:desktop});
 Object.defineProperty(window,'UKSWebView',{
  value:Object.freeze({request,respondToClose:isDirty=>{
   window.runtime?.EventsOn('uks:request-close',id=>send('quit-state',{id,dirty:!!isDirty()}).catch(()=>{}));
  }})
 });
 // Keep the editor document in its own window. Only accepted external
 // links go through the host's URL allowlist.
 document.addEventListener('click',e=>{
  const a=e.target.closest?.('a[href]');
  if(!a)return;
  const url=new URL(a.href,location.href);
  if(url.protocol==='blob:'||url.protocol==='data:'||a.hash&&url.origin===location.origin)return;
  e.preventDefault();
  if(url.protocol==='https:'||url.protocol==='mailto:')send('external',{url:url.href}).catch(()=>{});
 },true);
 document.addEventListener('dragover',e=>{
  if(e.dataTransfer?.types.includes('Files'))e.preventDefault();
 },true);
 document.addEventListener('drop',e=>{
  if(e.dataTransfer?.types.includes('Files'))e.preventDefault();
 },true);
 window.addEventListener('keydown',e=>{
  if(e.key!=='F11')return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if(!e.repeat)send('fullscreen').catch(()=>{});
 },true);
})();
