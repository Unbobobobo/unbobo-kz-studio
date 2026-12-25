// Retain a transform, never geometry or entity references. A new revision from
// another tool, a document load, undo or redo makes the old transform stale.
const Repeat112=(()=>{
 'use strict';
 const shortcut=()=>jackKeys166()?'':'Ctrl+Shift+D',help='先移动、旋转或复制。复制后调整副本位置，可按相同步距连续复制。';
 const button=wbtn('',run,'smallb'),label=el('span'),key=el('small');
 button.id='brepeat112';button.hidden=true;
 button.style.cssText='width:100%;min-width:0;margin-top:6px;justify-content:space-between';
 label.style.cssText='text-overflow:ellipsis;overflow:hidden;white-space:nowrap';
 key.style.cssText='flex:none;color:var(--light);font-size:10px';
 button.append(label,key);b('dup').parentElement.after(button);
 function keyHints(){
  key.textContent=shortcut();
  key.hidden=!shortcut();
  if(shortcut())button.setAttribute('aria-keyshortcuts','Control+Shift+D');
  else button.removeAttribute('aria-keyshortcuts');
  b('dup').title=jackKeys166()?'复制并偏移一格，移动副本后可点“再次复制”':'复制并偏移一格 · Ctrl+D　调整副本位置后，按 '+shortcut()+' 沿相同步距继续复制'
 }
 keyHints();
 window.addEventListener('uks-hotkeys-change',()=>{keyHints();inspect()});
 let last=null;
 const current=()=>last?.revision===revision?last:null;
 const zero=d=>d.every(v=>v===0);
 const signed=n=>(n>0?'+':'')+(Math.abs(n)<.001?n:round(n));
 function describe(op){
  if(op.delta)return (op.kind==='copy'?'复制':'移动')+' '+op.delta.map((v,j)=>v?names[j]+signed(v):'').filter(Boolean).join(' ')+' u';
  return '旋转 '+names[op.axis]+' '+signed(op.amount)+'°'+(op.origin?' · 固定中心':'')
 }
 function unavailable(){
  if(!current())return help;
  if(!selIds.length)return '请选择要重复操作的对象。';
  if(last.op.delta&&zero(last.op.delta))return '副本和原件重合。请先移动副本，再沿相同步距复制。';
  return ''
 }
 function inspect(){
  if(last&&last.revision!==revision)last=null;
  button.hidden=!!unavailable();
  if(button.hidden)return;
  label.textContent='再次'+describe(last.op);
  button.title=label.textContent+(shortcut()?' · '+shortcut():'')+(last.op.origin?'　旋转中心 '+last.op.origin.map(round).join(', '):'');
 }
 function command(){
  const reason=unavailable(),item=cmd10('重复上次操作',reason||'对当前选区再次'+describe(last.op),run,shortcut());
  item.id='brepeatCommand112';item.disabled=!!reason;
  return item
 }
 function vector(d){
  if(!Array.isArray(d)||d.length!==3||!d.every(Number.isFinite))bad('请输入有效的三轴位移。');
  return d.map(v=>+v.toFixed(6))
 }
 function execute(op,prepared=null){
  const list=selected();if(!list.length)bad('请先选择要编辑的对象。');
  const box=B.bounds(list);
  let saved=op;
  if(op.delta){
   if(zero(op.delta))return;
   if(op.delta.some((v,j)=>box.lo[j]+v< -4095.01||box.hi[j]+v>4095.01))bad('操作会超出 ±4095 u 编辑范围，请缩小步距或调整选区。');
   // Only nudges of the newly copied set extend its step. Moving another
   // selection starts a plain move rather than silently creating duplicates.
   const prior=current();
   if(op.kind==='move'&&prior?.op.kind==='copy'&&prior.ids.size===selIds.length&&selIds.every(id=>prior.ids.has(id))){
    saved={kind:'copy',delta:vector(prior.op.delta.map((v,j)=>v+op.delta[j])),lock:op.lock}
   }
  }
  const notice='已'+describe(op)+'。',oldLock=Advanced.uvLock;
  try{
   Advanced.uvLock=op.lock;
   if(op.kind==='copy')copyLinked(op.delta,notice+(shortcut()?' 按 '+shortcut()+' 继续复制。':' 点“再次复制”保持同一步距。'));
   else if(prepared)edit(()=>Transform170.apply(prepared),notice);
   else if(op.kind==='move')edit(()=>B.move(list,op.delta),notice);
   else if(op.kind==='quarter')edit(()=>B.rotate(list,op.view),notice);
   else{
    const matrix=Advanced.matrix('rotate',op.axis,op.amount);
    edit(()=>Advanced.affine(list,matrix,op.origin||box.center,op.lock),notice)
   }
  }finally{Advanced.uvLock=oldLock}
  MacroUI14.transform(list,op);
  last={revision,op:saved,ids:saved.kind==='copy'?new Set(selIds):null};
  inspect();
  if(saved.kind==='copy'&&op.kind==='move')msg(unavailable()||notice+' '+(shortcut()?shortcut():'点“再次复制”')+' 继续'+describe(saved)+'。')
 }
 function run(){
  if(inspection)bad('请先退出署名预览。');
  if(drag||orbitPointer!=null||FaceDrag.dragging||directTool?.pending||surfaceTool?.pending||poly||pending||!b('cutBar').hidden)bad('请先完成或取消当前操作。');
  const reason=unavailable();if(reason)bad(reason);
  execute(last.op)
 }
 function copy(delta){
  if(delta==null){delta=[0,0,0];delta[axes[active][0]]=+b('snap').value}
  execute({kind:'copy',delta:vector(delta),lock:Advanced.uvLock})
 }
 function move(delta){execute({kind:'move',delta:vector(delta),lock:Advanced.uvLock})}
 function rotate(view){
  const [u,v,axis]=view;
  execute({kind:'quarter',view:[...view],axis,amount:u===0&&v===2?-90:90,lock:Advanced.uvLock})
 }
 function angle(axis,amount,origin,lock){
  if(amount%360===0)bad('请输入非整圈的旋转角度。');
  execute({kind:'angle',axis,amount,origin:origin&&[...origin],lock})
 }
 return {run,inspect,command,copy,move,rotate,angle,commitPreview:execute}
})();
