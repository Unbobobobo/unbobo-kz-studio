// V1.4 action recorder. Instrument successful commands, never raw keyboard or
// pointer events. A replacement brush keeps its local part number within each
// prototype, even when the author edits just the centre left by an inset.
const MacroUI14=(()=>{
 'use strict';
 const M=Macro14,key='uks.actions.14',ident=(k,n)=>{n.id='bmacro'+k;return n};
 const dot=ident('Stop',wbtn('',()=>open()));dot.hidden=true;dot.title='暂停录制，查看和保存动作';b('views').append(dot);
 let active=false,draft=[],draftName='',roots=null,done=[],undone=[],library=null,loading=null,writing=false,tip='';
 const reset=()=>{roots=null;done=[];undone=[]};
 function status(){
  dot.hidden=!active;dot.textContent='录制中 · '+draft.length+' 步　停止';
  b('macro14')?.classList.toggle('active',active)
 }
 function stop(){active=false;reset();status()}
 function historyChanged(back){
  if(!active)return;
  const event=(back?done:undone).at(-1);
  if(event&&(back?event.prev:event.redo)===doc){
   if(back){
    done.pop();undone.push(event);event.redo=next.at(-1)?.doc;
    draft=event.before;roots=event.beforeRoots
   }else{
    undone.pop();done.push(event);event.prev=history.at(-1)?.doc;
    draft=event.after;roots=event.afterRoots
   }
   status()
  }
 }
 function capture(fn){
  if(!active)return;
  try{
   const {command,changes}=fn();
   if(!changes.length||changes.some(x=>x.it.point))bad('请选择普通固体。');
   if(draft.length>=M.maxSteps)bad('已达到 32 步上限。');
   const beforeRoots=roots,groups=roots||changes.map(({it})=>[it.lines]);
   const map=new Map(changes.map(({it,pieces})=>[it.lines,pieces]));
   const scope=groups.map(rows=>rows.flatMap((r,i)=>map.has(r)?[i]:[]));
   if(!scope[0]?.length||scope.some(ids=>ids.join()!==scope[0].join())||map.size!==scope.length*scope[0].length)
    bad('目标已切换，请分开录制不同选区。');
   if(scope[0].length!==groups[0].length)command.pick=scope[0];
   const step=M.step(command);
   const afterRoots=groups.map(rows=>rows.flatMap(row=>map.get(row)||[row]));
   if(afterRoots.some(rows=>rows.length>512))bad('结果过多，请分批录制。');
   const after=[...draft,step];
   done.push({before:draft,beforeRoots,after,afterRoots,prev:history.at(-1)?.doc});
   roots=afterRoots;draft=after;undone=[];status()
  }catch(e){
   tip='这一步未录入，录制已暂停。'+e.message;stop();msg(tip,true)
  }
 }
 function model(jobs,o){
  capture(()=>{
   const s={...o};
   if(s.kind==='array'||s.kind==='bevel'&&s.mode==='edge')bad('请使用多段切割、顶边或竖边倒角、轴向面推拉、挤出或内缩。');
   if(['push','extrude','inset'].includes(s.kind)||s.mode==='face')s.scope=M.direction(jobs[0].it.g.fs[s.face]);
   return {command:s,changes:jobs}
  })
 }
 const updated=list=>list.map(it=>({it,pieces:[it.e.solids[it.bi]]}));
 function transform(list,op){
  capture(()=>{
   if(op.kind==='copy'||op.origin)bad('仅录制移动和绕选区中心旋转。');
   return {command:{...op,kind:op.kind==='move'?'move':'rotate'},changes:updated(list)}
  })
 }
 function resize(it,p){
  capture(()=>({command:{kind:'resize',axis:p.axis,amount:p.value,mode:p.anchor,lock:Advanced.uvLock},changes:[{it,pieces:[p.rows]}]}))
 }
 function paint(list,index,texture){
  capture(()=>({command:{kind:'paint',scope:index<0?'all':M.direction(list[0].g.fs[index]),mat:texture},changes:updated(list)}))
 }
 function stroke(plan,s){
  capture(()=>{
   if(s.opts.mode!=='keep')bad('录制材质刷时，请用“保留 UV”。');
   const scopes=new Set([...s.targets.values()].map(({it,index})=>index<0?'all':M.direction(it.g.fs[index])));
   if(scopes.size!==1)bad('每笔请只涂同一方向的面，或按 Shift 涂整块。');
   return {command:{kind:'paint',mat:s.opts.mat,scope:[...scopes][0]},changes:updated([...new Set([...s.targets.values()].map(t=>t.it))])}
  })
 }
 async function access(entries){
  const write=entries!=null;
  if(UKSPrefs.desktop){
   const r=await api('preferences',write?{actions14:'write',entries}:{actions14:'read'});
   if(!r.OK)bad(r.Detail||'无法访问本机动作库。');
   if(!write)return M.library(r.entries)
  }else if(write)localStorage.setItem(key,JSON.stringify(entries));
  else return M.library(JSON.parse(localStorage.getItem(key)||'[]'))
 }
 async function persist(entries){
  if(writing)bad('正在保存，请稍候。');
  const checked=M.library(entries);writing=true;
  try{await access(checked);library=checked}finally{writing=false}
 }
 function open(){
  if(Preview13?.immersive||inspection||drag||orbitPointer!=null||poly||pending||Cut107.pending||directTool?.pending||directTool?.picking||surfaceTool?.pending||FaceDrag.dragging)bad('请先完成或取消当前预览。');
  if(writing||loading)bad('正在访问本机动作库，请稍候。');
  const wasActive=active;
  active=false;status();
  const source=selected(),rev=revision,modal=b('modal');
  const create=(k,label,fn)=>ident(k,wbtn(label,fn));
  const panel=ident('Panel',el('div')),left=el('div',null,'macLeft'),right=el('div',null,'macRight');
  const viewport=el('div',null,'macPreview'),canvas=ident('View',el('canvas')),zoom=el('small');
  const [oldLabel,old]=check10('原状'),[wireLabel,wire]=check10('结构线',true);
  const summary=ident('Summary',el('strong')),message=ident('Note',el('div'));
  message.setAttribute('role','status');canvas.setAttribute('aria-label','动作预览，可拖动旋转和滚轮缩放');
  viewport.append(canvas,zoom,el('small','左拖旋转　右拖平移　滚轮缩放','macHelp'));
  const toolbar=row10(wbtn('复位视角',()=>view.reset()),el('span',null,'spc'),wireLabel,oldLabel);
  const detail=el('div',null,'macDetail');detail.append(summary,message);left.append(viewport,toolbar,detail);
  const list=ident('List',el('div')),bank=ident('Bank',el('select')),name=ident('Name',el('input'));
  const feedback=ident('Feedback',el('small'));
  bank.title='已保存的动作与本次草稿';name.placeholder='动作名，如「工业平台」';name.maxLength=40;
  const save=create('Save','保存动作',saveCurrent),del=create('Delete','删除',deleteCurrent);
  const rec=create('Start','开始录制',record),clear=create('Clear','清空',clearSteps);
  const importFile=ident('File',el('input'));importFile.type='file';importFile.accept='.json';importFile.onchange=()=>guard(loadFile);
  const fromFile=create('Import','导入',()=>importFile.click());
  const toFile=create('Export','导出',async()=>{
   const a=M.entry({name:name.value,steps});
   if(await saveBlob(a.name.replace(/[\\/:*?"<>|]/g,'_')+'.uks-actions.json',JSON.stringify({format:'uks-actions',version:1,...a},null,2)))notify('动作已导出。')
  });
  const mode=ident('Scope',options10(Object.entries(M.scopeNames),'walls'));
  const tex=ident('Tex',options10(texNames().filter(Paint114.allowed).sort().map(t=>[t,t]),Paint114.allowed(mat)?mat:'KB_TILE'));
  const swatch=el('canvas');swatch.width=swatch.height=56;
  tex.title='选择要复用的贴图';mode.title='选择贴图范围';
  const updateChip=()=>{const t=material(tex.value),ctx=swatch.getContext('2d');ctx.clearRect(0,0,56,56);if(t)ctx.drawImage(thumb(t),0,0,56,56)};
  tex.onchange=updateChip;updateChip();
  const add=create('Append','加贴图',()=>modify([...steps,{kind:'paint',scope:mode.value,mat:tex.value}]));
  const title=el('strong'),top=row10(title,el('span',null,'spc'),clear,rec);
  const tray=row10(mode,swatch,tex,add);tray.classList.add('macPaint');
  const line=row10(bank,del,fromFile,toFile);line.classList.add('macBank');
  const named=row10(name,save);named.classList.add('macName');
  const hint=el('div','录制快速建模、推拉、悬浮尺寸、移动、中心旋转或保留 UV 的贴图。也可直接添加顶面、侧面贴图。','macHint');
  right.append(line,named,top,list,tray,hint,feedback,importFile);panel.append(left,right);
  let steps=draft.slice(),selectedName='',plan=null,shown=[],view=null,busy=false,apply;
  const recorded=wasActive&&roots&&source.length>0&&source.every(it=>roots.some(parts=>parts.includes(it.lines)));
  const original=source.filter(it=>!it.point).slice(0,M.maxInputs).map(it=>it.g);
  const connected=()=>panel.isConnected&&modal.open;
  function notify(text,warn=false){feedback.textContent=text;feedback.classList.toggle('macWarn',warn)}
  function syncBank(select=''){
   selectedName=select;
   bank.replaceChildren(new Option('本次草稿',''));
   for(const e of library||[])bank.add(UKSI18N.protect(new Option(e.name,e.name)));
   bank.value=select;del.disabled=!select||!library;save.disabled=!library||!steps.length;bank.disabled=!library
  }
  function selectEntry(){
   const entry=library.find(a=>a.name===bank.value);
   if(!selectedName)draftName=name.value;
   name.value=entry?.name??draftName;steps=(entry?.steps||draft).slice();syncBank(entry?.name);notify('');show()
  }
  bank.onchange=selectEntry;
  function modify(rows){
   const data=M.read(rows);
   if(selectedName&&draft.length&&draft!==steps&&JSON.stringify(draft)!==JSON.stringify(steps)&&!confirm(UKSI18N.translate('用此动作替换本次草稿？已保存的动作不会改变。')))return;
   reset();draft=steps=data;draftName=name.value;syncBank();notify('');show()
  }
  function clearSteps(){
   if(steps.length&&!confirm(UKSI18N.translate('清空本次草稿？不会删除已保存的动作。')))return;
   reset();draft=steps=[];draftName=name.value='';syncBank();notify('');show()
  }
  function record(){
   if(selectedName){
    if(draft.length&&JSON.stringify(draft)!==JSON.stringify(steps)&&!confirm(UKSI18N.translate('从所选动作继续录制并替换本次草稿？')))return;
    reset();draft=steps.slice()
   }
   draftName=name.value;tip='';active=true;status();modal.close();
   msg('正在录制。完成后点“录制中”停止，选择其他同类固体后打开动作库复用。')
  }
  async function saveCurrent(){
   const a=M.entry({name:name.value,steps}),index=library.findIndex(e=>e.name===a.name);
   if(index!==-1&&!confirm(UKSI18N.message('替换本机已有动作「{0}」？',a.name)))return;
   const next=library.slice();if(index===-1)next.push(a);else next[index]=a;
   await doWrite(next,()=>{syncBank(a.name);selectEntry();notify('已保存到本机，可跨工程使用。')})
  }
  async function deleteCurrent(){
   if(!selectedName||!confirm(UKSI18N.message('从本机动作库删除「{0}」？',selectedName)))return;
   await doWrite(library.filter(e=>e.name!==selectedName),()=>{syncBank();selectEntry();notify('已删除。')})
  }
  async function doWrite(next,after){
   busy=true;panel.inert=true;refresh();
   try{await persist(next);if(connected())after()}finally{busy=false;panel.inert=false;if(connected())refresh()}
  }
  async function loadFile(){
   const f=importFile.files[0];importFile.value='';if(!f)return;
   if(f.size>262144)bad('动作文件不能超过 256 KiB。');
   let data;try{data=JSON.parse(await f.text())}catch{bad('无法读取动作文件。')}
   if(!connected())return;
   if(data?.format!=='uks-actions'||data.version!==1)bad('请导入 UKS 导出的 .uks-actions.json 文件。');
   const a=M.entry(data);
   if(draft.length&&!confirm(UKSI18N.translate('导入动作会替换本次草稿，继续吗？')))return;
   reset();draftName=name.value=a.name;draft=steps=a.steps;syncBank();show();notify('已导入草稿，确认后可保存到动作库。')
  }
  function compare(){view.update(old.checked||!plan?original:shown)}
  function current(){
   return source.length===selIds.length&&source.every((it,i)=>it===items[selIds[i]])&&rev===revision
  }
  function refresh(){
   apply.disabled=true;old.checked=false;old.disabled=true;plan=null;detail.classList.remove('macWarn');b('error').textContent='';
   if(!steps.length||!source.length){
    summary.textContent=steps.length?'等待选择固体':'录制你的第一步';
    message.textContent=steps.length?'关闭面板，选择同类固体后再次打开。':'点“开始录制”，在地图上实际操作一遍，完成后点“录制中”停止。'
   }else if(recorded&&roots){
    summary.textContent='录制完成 · '+steps.length+' 步';
    message.textContent='这里显示刚刚完成的原件。保存后选择另一批固体，再打开本面板预览应用。'
   }else try{
    if(!current())bad('地图或选区已变更，请重新打开面板。');
    plan=M.preview(source,steps,material);shown=plan.solids;
    summary.textContent=source.length+' 块 → '+plan.parts+' 块　·　'+steps.length+' 步';
    let warning='';
    if(steps.some(s=>['move','rotate','push','extrude','resize'].includes(s.kind))){
     const skip=new Set(source),rest=SpatialIndex.create(items.filter(it=>!skip.has(it)));
     const hits=rest.hits(plan.jobs.flatMap(j=>j.solids.map(g=>({g,cls:j.it.cls}))),[0,0,0],3);
     if(hits.length)warning='与 '+hits.map(it=>'#'+(it.id+1)).join('、')+' 相交，请核对。'
    }
    if(plan.jobs.some(j=>j.it.ei!==0&&j.pieces.length>1))warning='实体归属保留，切分可能影响独立跳台的运动。'+warning;
    message.textContent=!plan.changed?'当前选区没有变化。':warning||'确认后整批写入，Ctrl+Z 一次撤销。';
    detail.classList.toggle('macWarn',!!warning);old.disabled=false;apply.disabled=busy||!plan.changed
   }catch(e){plan=null;summary.textContent='暂时无法应用';message.textContent=e.message;detail.classList.add('macWarn')}
   compare()
  }
  function show(){
   list.replaceChildren();title.textContent='操作步骤 · '+steps.length;
   rec.textContent=steps.length?'继续录制':'开始录制';rec.disabled=steps.length>=M.maxSteps;
   clear.disabled=toFile.disabled=!steps.length;save.disabled=!steps.length||!library;add.disabled=steps.length>=M.maxSteps;
   if(!steps.length)list.append(el('span','暂无步骤。只记录支持的制图操作，不记录按键或输入内容。','macEmpty'));
   for(const [i,s] of steps.entries()){
    const item=el('div',null,'macStep'),text=el('span',M.describe(s));text.title=text.textContent;
    const move=d=>{const a=steps.slice();a.splice(i,1);if(d)a.splice(i+d,0,s);modify(a)};
    const [up,down,remove]=['上移','下移','移除'].map((label,j)=>{
     const button=wbtn(['↑','↓','×'][j],()=>move([-1,1,0][j]),'ghost');
     button.title=label+'第 '+(i+1)+' 步';button.setAttribute('aria-label',button.title);return button
    });
    up.disabled=!i;down.disabled=i===steps.length-1;item.append(el('small',String(i+1).padStart(2,'0')),text,up,down,remove);list.append(item)
   }
   refresh()
  }
  function commit(){
   if(!current()||!plan?.changed||busy)bad('预览已失效，请重新确认。');
   const jobs=plan.jobs;
   if(jobs.some(j=>j.it.e.solids[j.it.bi]!==j.it.lines))bad('选区已更改，请重新打开。');
   edit(()=>{Advanced.applyCuts(jobs,inheritTags);selIds=pickFrom(jobs.flatMap(j=>j.pieces));fi=-1},
    '动作已应用到 '+source.length+' 块固体，共 '+steps.length+' 步。Ctrl+Z 可整批撤销。')
  }
  popup('操作录制','每次演示一套操作。换一批固体后，先预览再应用。保存的动作只存参数和纹理名称。',[['关闭'],['应用到选区',commit]],[panel]);
  apply=ident('Apply',b('actions').lastElementChild);
  old.onchange=compare;wire.onchange=()=>view.wire(wire.checked);
  view=RockStudio.viewer(canvas,original,zoom,()=>{},true);
  name.value=draftName;syncBank();show();
  if(wasActive)notify('已停止录制。可保存动作，或关闭面板后更换选区。');
  else if(tip){notify(tip,true);tip=''}
  const close=()=>{
   if(connected())return;
   modal.removeEventListener('close',close);view.destroy();
   if(!selectedName)draftName=name.value;
   panel.remove()
  };
  modal.addEventListener('close',close);
  if(!library){
   loading=access().then(entries=>{
    library=entries;if(!connected())return;
    syncBank();
    if(!steps.length&&!wasActive&&entries.length){bank.value=entries[0].name;selectEntry()}
   }).catch(e=>{if(connected())notify('动作库暂不可用，仍可录制和导出。'+e.message,true)}).finally(()=>{loading=null})
  }else if(!steps.length&&!wasActive&&library.length){bank.value=library[0].name;selectEntry()}
 }
 return {open,stop,model,paint,stroke,resize,transform,history:historyChanged,get recording(){return active},get draft(){return M.read(draft)}}
})();
