// The EXE stores backup generations independently of browser ports. Normal saves are untouched.
const Backup=(()=>{
 const edits=new WeakMap(),route={revision:0,saved:0};
 let chain=Promise.resolve(),latest=0;
 function progress(kind){
  if(kind==='route')return route;
  if(!edits.has(projectKey14))edits.set(projectKey14,{revision:0,saved:0});
  return edits.get(projectKey14)
 }
 const pendingBackup=kind=>progress(kind).revision!==progress(kind).saved;
 const indicator=b('backStatus');
 let routeHash=project(),routeSaved=routeHash;
 function captureRoute(flushNow=false){
  if(!host)return;
  const data=project();
  if(routeHash!==data){routeHash=data;changed('route')}
  if(flushNow)flush('route')
 }
 const routeUnsaved=()=>routeSaved!==project();
 const savedRoute=snapshot=>{routeSaved=snapshot};
 const mark=(t,w=false)=>{indicator.textContent=t;indicator.classList.toggle('warn',w)};
 function changed(kind){
  if(!host)return;
  const state=progress(kind);
  state.revision++;
  clearTimeout(state.timer);mark('待备份');
  state.timer=setTimeout(()=>{if(state===progress(kind))flush(kind)},3500)
 }
 function flush(kind='edit',force=false){
  if(!host)return Promise.resolve();
  const state=progress(kind),rev=state.revision;
  clearTimeout(state.timer);
  if(!force&&(state.saved===rev||state.queued===rev))return chain;
  let data,name;
  try{data=kind==='edit'?project2():project();name=kind==='edit'?file:fileBase()}catch(e){mark('备份失败',true);indicator.title=e.message;return force?Promise.reject(e):chain}
  state.queued=rev;
  mark('备份中');
  const task=chain.then(async()=>{
   let res=await api('backup',{Action:'save',Kind:kind,Name:name,Project:JSON.parse(data)});
   if(!res.OK)throw Error(res.Detail||'保存副本失败。');
   state.saved=rev;
   latest=Date.now();const t=new Date(latest).toLocaleTimeString('zh-CN',{hour12:false,hour:'2-digit',minute:'2-digit'});
   mark(pendingBackup('edit')||pendingBackup('route')?'待备份':'已备份 '+t);
   return res
  });
  chain=task.catch(e=>{mark('备份失败',true);indicator.title=e.message})
   .finally(()=>{if(state.queued===rev)delete state.queued});
  return force?task:chain
 }
 async function list(){const r=await api('backup',{Action:'list'});if(!r.OK)throw Error(r.Detail);return r.List}
 async function recover(entry,download=false){
  const r=await api('backup',{Action:'read',ID:entry.ID});if(!r.OK)bad(r.Detail);
  if(download){saveBlob(entry.Name+(entry.Kind==='edit'?'.uks.json':'.json'),JSON.stringify(r.Project));return}
  if(entry.Kind==='edit'){
   if(dirty)await flush('edit',true);
   importContent([{name:entry.Name+'.uks.json',bytes:new TextEncoder().encode(JSON.stringify(r.Project))}],true);
   b('modal').close();msg('已恢复 '+entry.Name+'。如需回退，按 Ctrl+Z。')
  }else{
   if(!kzMode())bad('恢复路线前，请在设置中开启“KZ 地图创作增强”。也可以先另存文件。');
   const x=verify(r.Project);if(routeUnsaved())await flush('route',true);b('modal').close();b('classic').click();markRoute(x);captureRoute()
  }
 }
 function open(){
  if(!host){popup('恢复中心','此页以独立 HTML 运行。请通过 UKS.exe 启动以启用本地恢复副本。仍可用 Ctrl+S 手动保存。');return}
  const panel=el('div',null,'uklist recovery10'),state=el('small','正在读取…');
  const load=async()=>{
   try{const l=await list();panel.replaceChildren();state.textContent=l.length?'本机有 '+l.length+' 份恢复副本。':'还没有恢复副本。现在可以先存一份。';
    for(const e of l){
     const name=el('div',null,'grow10');name.append(el('strong',e.Name+'　·　'+(e.Kind==='route'?'KZ 路线':'三视图')),el('small',new Date(e.Time).toLocaleString('zh-CN',{hour12:false})+'　'+(e.Bytes/1048576).toFixed(2)+' MB'));
     const cmd=async d=>{try{await recover(e,d)}catch(err){state.textContent=err.message}};
     panel.append(row10(name,wbtn('另存文件',()=>cmd(true),'ghost'),wbtn('恢复',()=>cmd(false))))
    }
   }catch(e){state.textContent=e.message}
  };
  popup('恢复中心','编辑停顿约 3.5 秒后自动保存，连续编辑时每 30 秒检查。程序目录的 recovery 文件夹保留最近 20 份，合计最多 512 MB。手动存档不受影响。',[['完成']],[wrap10(row10(state,el('span',null,'spc'),wbtn('立即备份',async()=>{try{await flush('edit',true);await load()}catch(e){state.textContent=e.message}},'primary')),panel)]);wide10();load()
 }
 function start(){
  if(!host){mark('离线');return}
  list().then(entries=>{if(entries.length&&!latest&&!progress('edit').revision)mark(entries.length+' 份副本')}).catch(()=>mark('备份不可用',true));
  const periodic=()=>{if(!$('classic').hidden)captureRoute();for(const k of ['edit','route'])if(pendingBackup(k))flush(k)};
  setInterval(periodic,30000);document.addEventListener('visibilitychange',()=>{if(document.hidden)periodic()});
  setInterval(()=>{if(!$('classic').hidden)captureRoute()},750)
 }
 return {savedRoute,start,flush,changed,list,open,recover,routeUnsaved,captureRoute}
})();
function markRoute(x){mark();st=x;sel=0;faceId=objId=-1;ruler=null;UKSI18N.userValue($('prompt'),st.prompt);spec();refresh(true);say('已恢复路线副本。')}
listen('backup',Backup.open);
setTimeout(Backup.start,500);
