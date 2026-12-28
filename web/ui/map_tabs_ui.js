// The editor renders one document at a time. The other tab owns only its
// document and editing state. Clip16 remains shared for cross-map paste.
MapTabs=(()=>{
 const strip=el('div');
 strip.id='bmapTabs';
 strip.hidden=true;
 strip.setAttribute('role','group');
 strip.setAttribute('aria-label','地图标签');
 b('views').before(strip);
 let starter=projectKey14,other=null,index=0;
 const controls=['level','thick','snap','search','point'];
 const tabs=[0,1].map(slot=>{
  const row=el('div',null,'mapTab');
  const name=UKSI18N.protect(el('span'));
  const button=wbtn('',()=>{if(slot!==index)toggle()},'ghost tabName');
  button.append(name);
  button.ondblclick=()=>{if(slot===index)b('fileName').ondblclick()};
  const close=wbtn('×',()=>closeTab(slot),'ghost tabClose');
  close.title='关闭地图';
  close.setAttribute('aria-label','关闭地图');
  row.append(button,close);
  strip.append(row);
  return {row,name,button}
 });

 function sync(){
  strip.hidden=!other;
  $('bench').classList.toggle('twoMaps',!!other);
  if(!other)return;
  for(const [slot,tab] of tabs.entries()){
   const current=slot===index;
   const title=current?file:other.file;
   const changed=current?dirty:other.dirty;
   tab.name.textContent=title+(changed?' •':'');
   tab.button.title=title+' · Ctrl+Tab';
   tab.button.setAttribute('aria-pressed',String(current));
   tab.row.classList.toggle('current',current)
  }
 }
 function ready(){
  requireIdle166();
  if(Flight.active||Preview13.immersive||Preview13.busy||BuildView.busy||Save16.writing||MacroUI14.recording||directTool?.picking)
   bad('请先结束飞行、预览、录制或当前任务，再切换地图。')
 }
 function replaceable(){
  return starter===projectKey14&&!dirty&&!history.length&&!next.length
 }
 function plan(files,keepCurrent=false){
  return UKSTypedCore.mapTabs.planOpen(files,{hasSecond:!!other,replaceStarter:!keepCurrent&&replaceable()})
 }
 function requireSpace(){
  ready();
  if(other)bad('最多同时打开两张地图。请先关闭一张地图，或减少本次选择的文件。')
 }
 function capture(){
  return {
   projectKey14,doc,file,custom,meta:sceneMeta,items,ids:selIds,fi,mat,history,next,dirty,
   view:{
    isolated,pose:B.copy(pose),active,hiddenShell,ignoreGroups,
    planes:views.map(({x,y,z})=>({x,y,z})),
    inputs:Object.fromEntries(controls.map(id=>[id,b(id).value])),
   },
  }
 }
 function prepare({d,name,lib,meta,project16},handle,changed=false){
  const list=B.flatten(d);
  if(list.length>45000)bad('对象过多，已还原。');
  const data=readSceneMeta(meta,list);
  const sources=Edit16.sources(lib,data.texSources16);
  if(Object.keys(sources).length)data.texSources16=sources;
  else delete data.texSources16;
  Save16.snapshot(d,lib,name,data,'{{UKS_NUMBER}}',false,true);
  const key={};
  if(project16&&handle)Save16.bind(handle,key,name);
  return {
   projectKey14:key,doc:d,file:name,custom:lib,meta:data,items:list,
   ids:[],fi:-1,mat:'KB_TILE',history:[],next:[],dirty:changed,
  }
 }
 function activate(tab){
  Quick14.close();
  if(boxMode)toggleBox();
  setMode2('select');
  surfaceTool?.reset();
  cleanPlan();
  JumpView.clear();
  BuildView.changeProject();
  ({projectKey14,doc,file,custom,items,history,next,dirty,mat,fi}=tab);
  revision++;
  selIds=tab.ids;
  sceneBounds=B.bounds(items);
  sceneMeta=tab.meta;
  sceneIndex(items);
  reloadBackdrop();
  const view=tab.view;
  isolated=view?.isolated??null;
  active=view?.active??0;
  hiddenShell=view?.hiddenShell??true;
  ignoreGroups=view?.ignoreGroups??false;
  b('shell').classList.toggle('active',hiddenShell);
  if(view){
   pose=view.pose;
   views.forEach((v,i)=>Object.assign(v,view.planes[i]));
   for(const id of controls)b(id).value=view.inputs[id]
  }else{
   b('search').value='';
   b('level').value=0;
   b('thick').value=32
  }
  sync();
  refreshAll(!view);
  if(!view&&dirty)Backup.changed('edit');
  msg('当前地图 · '+file)
 }
 function show(tab,parked,slot){
  const previous=parked?.projectKey14===projectKey14?parked:capture();
  const oldOther=other,oldIndex=index;
  Backup.flush('edit');
  other=parked;
  index=slot;
  try{
   activate(tab);
  }catch(error){
   other=oldOther;index=oldIndex;
   activate(previous);
   throw error
  }
 }
 function toggle(){
  if(!other)return;
  ready();
  show(other,capture(),1-index)
 }
 function open(files,{quiet=false,keepCurrent=false}={}){
  const selection=plan(files,keepCurrent);
  if(selection.kind==='textures')return importContent(files,quiet);
  ready();
  // Complete parsing and validation for both maps before changing either tab.
  const notes=[];
  const incoming=selection.groups.map(group=>{
   const source=decodeImport(group);
   if(selection.groups.length===2&&source.note.length)notes.push(group[0].name);
   notes.push(...source.note);
   return prepare(source,group[0].handle,!selection.canBindFile)
  });
  if(selection.keepCurrent)show(incoming[0],capture(),1);
  else show(incoming[0],incoming[1]??null,0);
  reportImport(notes,quiet)
 }
 function create(document,name){
  requireSpace();
  if(replaceable()){
   edit(()=>{
    setDoc(document,name);
    b('level').value=0;
    b('thick').value=32
   },'已新建 '+name+'，上一份地图可用 Ctrl+Z 恢复。',true);
   return
  }
  const fresh=prepare({d:document,name,lib:new Map()},null,true);
  show(fresh,capture(),1);
 }
 function discard(slot){
  if(!other){
   const empty=prepare({d:baseDoc(),name:'untitled',lib:new Map()});
   show(empty,null,0);
   starter=projectKey14
  }else if(slot===index){
   show(other,null,0)
  }else{
   other=null;index=0;sync()
  }
 }
 function closeTab(slot){
  ready();
  const current=slot===index;
  if(!(current?dirty:other.dirty))return discard(slot);
  const name=current?file:other.file;
  const key=current?projectKey14:other.projectKey14;
  popup('关闭地图','“'+name+'”有未保存的修改。是否保存后再关闭？',[
   ['取消'],['放弃修改',()=>discard(slot)],
   ['保存并关闭',async()=>{
    if(!current)toggle();
    const dialog=b('modal'),buttons=[...b('actions').children];
    for(const button of buttons)button.disabled=true;
    try{
     const saved=await Save16.save();
     if(saved&&dialog.open&&buttons[0].isConnected&&projectKey14===key)discard(index);
     else if(!current&&other&&projectKey14===key)toggle()
    }catch(error){
     if(!current&&other&&projectKey14===key)toggle();
     throw error
    }finally{
     for(const button of buttons)button.disabled=false
    }
   }],
  ])
 }
 return {sync,plan,open,create,toggle,requireSpace,closeCurrent:()=>closeTab(index),
  get full(){return !!other},get otherDirty(){return !!other?.dirty}}
})();
