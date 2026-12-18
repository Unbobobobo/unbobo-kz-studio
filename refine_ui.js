// Preview history is private to this session, distinct from document undo and autosave.
const RefineUI=(()=>{
 'use strict';
 const R=RefinePlan,P=Spatial,L=Landscape,input=b('refineInput');
 let log=[],at=-1;
 function error(text=''){
  const n=b('refineError');n.hidden=!text;n.textContent=text;
  input.setAttribute('aria-invalid',String(!!text))
 }
 function clear(){
  log=[];at=-1;input.value='';error();b('refineBar').hidden=true
 }
 function inspect(){
  const n=b('refineSelected'),list=selected(),record=LandUI.record();
  n.hidden=!!record||!R.selectable(list);
  if(!n.hidden&&sceneMeta.landscapes?.length){
   const ids=new Set(selIds);n.hidden=sceneMeta.landscapes.some(r=>r.members.some(i=>ids.has(i)))
  }
 }
 function label(scope){
  if(!scope||scope.target==='all')return '全部';
  if(scope.target!=='indices')return P.labels[scope.target];
  const a=scope.indices;return '第 '+a[0]+(a.length>1?'–'+a.at(-1):'')+' 个'
 }
 function example(p){
  if(p.scope?.target&&p.scope.target!=='all')return p.scope.target==='indices'?'再抬高 8，或写“全部抬高 8”':'再高一点，或写“全部加高 16”';
  if(p.refineSelection)return p.slots.length>1?'顶面统一对齐，或输入“全部加厚 16”':'岩石化，或沿 X 轴复制 3 个，净距 96';
  if(R.sequence(p.spec))return p.blocks.length>1?'把第 '+Math.min(3,p.blocks.length)+' 个抬高 16':'向右移 32，再抬高 8';
  if(p.spatial?.placements.length===2)return '只把'+P.labels[p.spatial.placements[0].side]+P.kinds[p.spatial.request.spec.kind]+'加高 64';
  if(p.landscape||['wall','terrain'].includes(p.spec?.kind||p.spatial?.request.spec.kind))return '起伏改成 96，再换一个种子';
  return p.spec||p.spatial?'再高一点，宽度增加 32':'整体向右移 32'
 }
 // The ordinal in the XY pane is the same ordinal the parser uses. Zooming
 // out drops colliding labels without changing the underlying selection order.
 function targeted(plan,i){
  const scope=plan.scope;
  if(!scope||scope.target==='all')return false;
  if(scope.indices)return scope.indices.includes((plan.slotOf?.[i]??i)+1);
  for(const p of plan.spatial?.placements||[]){
   if(i<p.count)return scope.target===p.side;
   i-=p.count
  }
  return false
 }
 function draw(v,g,p){
  if(v.j!==0)return;
  const steps=p.refineSelection||R.sequence(p.spec),pl=p.spatial?.placements;
  if(!steps&&!(pl?.length===2))return;
  const labels=[];
  if(p.slots)p.boxes.forEach((box,i)=>labels.push({point:box.center,name:String(i+1),active:p.scope?.indices?.includes(i+1)}));
  else if(steps)p.items.forEach((it,i)=>labels.push({point:it.g.center,name:String(i+1),active:targeted(p,i)}));
  else{
   let at=0;
   for(const part of pl){
    const group=p.items.slice(at,at+part.count);
    labels.push({point:B.bounds(group).center,name:P.labels[part.side],active:targeted(p,at)});at+=part.count
   }
  }
  labels.sort((a,b)=>Number(b.active)-Number(a.active));
  g.save();g.font='600 11px system-ui, sans-serif';g.textAlign='center';g.textBaseline='middle';
  const used=[];
  for(const row of labels){
   const [x,y]=xy(v,row.point),name=UKSI18N.translate(row.name),width=Math.ceil(g.measureText(name).width)+10;
   if(x<0||x>v.w||y<0||y>v.h||used.some(a=>Math.abs(x-a.x)<(a.width+width)/2+2&&Math.abs(y-a.y)<19))continue;
   used.push({x,y,width});
   g.beginPath();g.roundRect(x-width/2,y-8,width,16,5);
   g.fillStyle=row.active?'#f0e3ff':'#2d2044';g.fill();
   g.strokeStyle=row.active?'#a277e7':'#b793eb';g.lineWidth=1;g.stroke();
   g.fillStyle=row.active?'#432467':'#efe5ff';g.fillText(name,x,y+.5)
  }
  g.restore()
 }
 function controls(){
  const p=pending;
  b('visionAdjust').hidden=!p.vision;
  b('refineBar').hidden=false;
  b('refineUndo').disabled=at<=0;b('refineRedo').disabled=at>=log.length-1;
  b('refineHistory').textContent='记录 · '+log[at].step;
  b('refineHistory').title='查看修改记录　·　'+log[at].text;
  b('refineScope').textContent=label(p.scope);
  input.placeholder=example(p);input.value='';error();
  if(p.refineSelection){
   b('accept').hidden=!p.changed.length;
   if(!p.blocked)b('accept').textContent=p.slots.length>p.refineSelection.length?'应用并新增 '+(p.slots.length-p.refineSelection.length)+' 个':'原位应用'
  }else if(p.landscape?.replace&&!p.blocked)b('accept').textContent='替换整组地形'
 }
 function start(plan,title,detail,box){
  log=[{plan,title,detail,box,text:plan.refineSelection?'原始选区':title,step:0}];at=0;controls()
 }
 function verify(){
  if(!pending||pending!==log[at]?.plan||pending.indices!==selIds.join(',')||pending.level!==b('level').value||
   pending.revision!==revision||pending.texture!==mat)bad('地图、选区或材质已变化，请重新预览。')
 }
 function show(index){
  const entry=log[index],{plan:p,title,detail,box}=entry;
  at=index;pending=p;
  planNote(p.blocked?'warn':'preview',(p.blocked?'发现空间冲突　·　':'')+title,p.blocked?(p.note?p.note+'　·　':'')+p.warning:detail);
  SpaceUI.clear();LandUI.clear();
  if(p.landscape){
   LandUI.bind(p.landscape);
   b('prompt').title='请用“继续修改”或“调整地形”保留当前预览。上方指令用于重新建造。'
  }else if(p.spatial)SpaceUI.bind(p);
  else if(!p.offset?.some(Boolean))SpaceUI.adjust(p);
  controls();
  fit2(box,true);fit3(box,true);
  msg(p.blocked?'橙色标记冲突区域。请核对位置后再应用。':'本地预览 · '+(entry.step?'第 '+entry.step+' 步　'+entry.text:'初始方案')+'　·　尚未写入地图',p.blocked)
 }
 function summary(p,text){
  const s=p.landscape?.spec||p.spatial?.request.spec||p.spec;
  const dims=B.bounds(p.items).size.map(round).join(' × ')+' u';
  const target=label(p.scope);
  const type=p.refineSelection?'选区预览 · '+p.slots.length+' 个物体':
   s?.profile?L.profiles[s.profile]:s?({platforms:'跳台',stairs:'台阶',...P.kinds})[s.kind]:p.vision?'参考图建造':'组合建造';
  let title=(p.landscape?.replace?'替换整组 · ':'')+type+'　·　'+target+'　·　'+text.slice(0,38)+(text.length>38?'…':'');
  let detail=dims+'　·　'+p.items.length+' 个 Brush';
  if(p.spatial){
   detail=p.spatial.placements.map(row=>{
    const part=p.spatial.variants?.[row.side]?.spec||s;
    const h=part.kind==='terrain'&&!part.profile?part.targetHeight:part.height;
    return P.labels[row.side]+(h!=null?'高 '+h:'')+'，预留 '+row.sideGap+' u'
   }).join('　/　')+'　·　净空 '+p.spatial.options.height+' u'
  }else if(p.refineSelection&&p.note){
   detail=p.note+(p.changed.length?'':' · 已满足要求，无变化')
  }else if(p.refineSelection||R.sequence(s)){
   const entries=p.slots?p.boxes.map(g=>({g})):p.items;
   const ids=p.scope.indices,list=ids?ids.map(i=>entries[i-1]):entries;
   const tops=list.map(i=>round(i.g.hi[2])),lo=Math.min(...tops),hi=Math.max(...tops);
   detail=(ids?target:'共 '+entries.length+' 个')+'　·　顶面 Z '+lo+(lo===hi?'':' 至 '+hi)+' u　·　'+(ids?B.bounds(list).size.map(round).join(' × ')+' u':dims);
   if(s)detail+='　·　基础净距 '+s.gap+' u'
  }else if(s?.profile)detail=dims+'　·　起伏 '+s.amplitude+'　·　种子 '+s.seed+'　·　手绘 '+Object.keys(s.edits||{}).length+' 点';
  return {title,detail}
 }
 function run(){
  try{
   verify();
   const text=input.value.trim(),local=UKSCommands.build(text);
   if(!text)bad('请输入修改要求，例如“'+example(pending)+'”。');
   if(ModelText.parse(local)){
    if(!pending.refineSelection||at>0)bad('请先应用或放弃当前预览，再在底栏对选区执行建模指令。');
    ModelUI.fromPrompt(local);return
   }
   const cmd=Refine.read(local);
   const {plan,ctx,box}=R.next(pending,cmd,{items,selection:selected(),mat,kzEnhanced:kzMode(),level:b('level').value});
   const check=SpaceUI.check(plan,ctx);
   if(plan.spatial&&check.blocked)bad('空间检查未通过。'+check.warning);
   const updated={...plan,...check,texture:mat,level:b('level').value,indices:selIds.join(','),revision};
   const entry={plan:updated,box,text,...summary(updated,text),step:log[at].step+1};
   log=log.slice(0,at+1);log.push(entry);
   // Keep the initial snapshot and the most recent changes, even for large terrain.
   while(log.length>26||log.length>3&&log.reduce((a,r)=>a+r.plan.items.length,0)>14000)log.splice(1,1);
   show(log.length-1);input.focus({preventScroll:true})
  }catch(e){
   if(!pending){msg(e.message,true);return}
   error(e.message);msg('本次修改未生效，已保留上一份预览。',true);input.focus({preventScroll:true});input.select()
  }
 }
 function openHistory(){
  verify();const rows=el('div',null,'refineLog');
  for(let i=log.length-1;i>=0;i--){
   const entry=log[i];
   const btn=wbtn('',()=>{verify();b('modal').close();show(i)},i===at?'active':'');
   const title=el('b',entry.text);if(entry.step)UKSI18N.protect(title);
   btn.append(el('small',entry.step?'第 '+entry.step+' 步':'初始方案'),title);btn.title=entry.detail;
   rows.append(btn)
  }
  popup('修改记录','点选任一步回到该预览。回退后输入新要求会覆盖后续步骤。仅在当前预览期间保留，最多记录最近 25 次修改。',[['关闭']],[rows])
 }
 function begin(){
  const list=selected();
  if(b('refineSelected').hidden)bad('请先选择 1–40 个普通固体。成组工坊地形请用“重新塑形”，复杂机关请用几何工具。');
  const plan=R.selectedPlan(list),ctx=P.context(items.filter(i=>!plan.replacing.has(i.id)),[],128,kzMode());
  stagePlan(plan,'文字修改选区　·　'+list.length+' 个固体','按点选顺序从 1 编号。可位移、加厚、顶面对齐、等距复制或向内挖空。',B.bounds(list),ctx);
  input.focus({preventScroll:true})
 }
 function fromPrompt(text,original=text){
  if(!Refine.selectionRequest(text))return false;
  begin();input.value=original;run();return true
 }
 // Original solid pieces inherit visibility/selection tags in finishSceneEdit.
 // Copies remain in the same visibility groups but get independent edit groups.
 function copyGroups(plan,original){
  if(!original.length||plan.slots.length===plan.refineSelection.length)return;
  const byRow=new Map(items.map(it=>[it.lines,it.id]));
  const groups=sceneMeta.groups.slice(),waves=new Map();
  for(const s of plan.slots.slice(plan.refineSelection.length)){
   if(!waves.has(s.wave))waves.set(s.wave,new Map());
   const members=waves.get(s.wave),id=plan.refineSelection[s.source];
   members.set(id,(members.get(id)||[]).concat(s.parts.map(row=>byRow.get(row))))
  }
  let serial=1+groups.reduce((n,g)=>Math.max(n,g.id),0);
  for(const wave of waves.values()){
   const parents=new Map(),fresh=[];
   for(const [k,group] of original.entries()){
    const members=group.members.flatMap(id=>wave.get(id)||[]);
    if(!members.length)continue;
    if(group.kind==='vis')groups[k]={...groups[k],members:groups[k].members.concat(members)};
    else{
     parents.set(group.id,serial);
     fresh.push({...group,id:serial++,name:(group.name+' 副本').slice(0,100),members})
    }
   }
   for(const g of fresh)g.parent=parents.get(g.parent)||0;
   groups.push(...fresh)
  }
  sceneMeta=SceneTools.read({...sceneMeta,groups},items.length);sceneIndex(items)
 }
 function applySelected(plan){
  if(!plan.changed.length)bad('预览与原图相同，没有需要写入的修改。');
  const original=sceneMeta.groups,added=plan.slots.length-plan.refineSelection.length,modified=plan.changed.length-added;
  edit(()=>{
   R.commitSelection(plan,doc,selected(),inheritTags);
   // Preserve click order across entity and worldspawn lines even after splices.
   const ids=new Map(B.flatten(doc).map(it=>[it.lines,it.id]));
   selIds=plan.blocks.map(row=>ids.get(row));fi=-1
  },'已更新 '+modified+' 个物体'+(added?'，新增 '+added+' 个副本':'')+'。Ctrl+Z 可整批撤销。',false,()=>copyGroups(plan,original))
 }
 listen('refineSelected',begin);
 listen('refineRun',run);
 listen('refineUndo',()=>{verify();if(at>0)show(at-1)});
 listen('refineRedo',()=>{verify();if(at<log.length-1)show(at+1)});
 listen('refineHistory',openHistory);
 listen('refineScope',()=>{const prefix=UKSI18N.locale==='ru'?'Все: ':UKSI18N.locale==='en'?'All: ':'全部';input.value=prefix+input.value.replace(/^(?:全部|all:\s*|все:\s*)/i,'');error();input.focus();input.setSelectionRange(input.value.length,input.value.length)});
 input.oninput=()=>error();
 input.onkeydown=e=>{
  if(e.isComposing||e.keyCode===229)return;
  if(e.key==='Enter'){e.preventDefault();run()}
  else if(e.key==='Escape'){e.preventDefault();b('cancel').click()}
  else if(e.key==='ArrowUp'&&!input.value&&at>0){e.preventDefault();input.value=log[at].text;input.select()}
 };
 return {clear,start,inspect,applySelected,draw,targeted,fromPrompt}
})();
