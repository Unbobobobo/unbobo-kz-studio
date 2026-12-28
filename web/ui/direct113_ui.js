// The direct tools share one pointer owner, selected face, status strip
// and transparent overlay. Neither navigation nor an interrupted drag commits.
directTool=(()=>{
 'use strict';
 const pane=panes[3],strip=el('div',null,'directStrip'),tools=el('div',null,'directTools');
 const menu=wbtn('编辑 ▾',()=>expand(!strip.classList.contains('expanded')),'smallb');
 const panel=el('div',null,'surfacePanel directPanel'),readout=el('div',null,'surfaceStatus'),row=el('div',null,'directRow');
 menu.id='bdirectMenu';menu.title='3D 编辑 · 1 轮廓、2 顶点与边、3 面上切割、4 材质、5 折线';
 menu.setAttribute('aria-controls','bdirectTools');menu.setAttribute('aria-expanded','false');
 tools.id='bdirectTools';tools.setAttribute('role','group');tools.setAttribute('aria-label','3D 直接编辑');
 strip.append(menu,tools);b('push3').after(strip);
 readout.id='bdirectStatus';readout.setAttribute('role','status');
 panel.id='bdirectPanel';row.id='bdirectActions';row.hidden=panel.hidden=true;panel.append(readout,row);pane.append(panel);
 let name='',tool=null,pointer=null,layer=null,queued=0,latest=null;
 const kinds={poly:['轮廓','在同一面上点出多边形，闭合后拉伸',createPolygon113],
  vertex:['顶点','拖动顶点或边中点，按住 Shift 开始拖动可调高度',createVertex113],
  cut:['切割','在一个面上画线，沿面法线贯穿切割',createCut113],
  paint:['材质','左键刷面，Alt 单击取材，按住 Shift 起笔刷整块',createPaint114],
  path:['折线','沿线生成岩壁、平台、墙和建筑细节',createPath114],
  kzpick:['取点','单击表面取点，Esc 返回基础实体设置',KZPick115.create]};
 const ids=Object.keys(kinds),buttons={},instances={};
 function expand(on){
  strip.classList.toggle('expanded',on);
  menu.setAttribute('aria-expanded',String(on))
 }
 function syncBar(){
  const selectedMode=isMax===3?(name||(surfaceTool?.enabled?'block':mode)):mode;
  q('[data-mode]').forEach(n=>n.classList.toggle('active',n.dataset.mode===selectedMode))
 }
 function showActive(){
  for(const id of ids){
   const on=name===id,button=buttons[id];button.classList.toggle('active',on);
   button.setAttribute('aria-pressed',String(on))
  }
  menu.textContent=(kinds[name]?.[0]||'编辑')+' ▾';menu.classList.toggle('active',!!name);
  pane.classList.toggle('directOn',!!name);panel.hidden=!name;syncBar()
 }
 function status(text,warn=false){
  if(UKSI18N.source(readout)!==text)readout.textContent=readout.title=text;
  panel.classList.toggle('invalid',!!warn)
 }
 function controls(...nodes){
  if(nodes.length!==row.childNodes.length||nodes.some((n,i)=>n!==row.childNodes[i]))row.replaceChildren(...nodes);
  row.hidden=!nodes.length
 }
 function caster(e){
  const p=loc(e,v3),r=new T.Raycaster();
  r.setFromCamera({x:2*p[0]/v3.clientWidth-1,y:1-2*p[1]/v3.clientHeight},cam2);return r
 }
 function hit(e){
  const h=caster(e).intersectObjects(model.children.filter(m=>m.userData.ids),false)[0];
  if(!h)return null;
  const [id,index]=h.object.userData.ids[h.faceIndex],it=items[id],face=it?.g.fs[index];
  return face&&visibleItem(it)?{it,index,face,point:h.point.toArray()}:null
 }
 function onPlane(e,f){
  const ray=caster(e).ray;
  const den=vec.dot(f.n,ray.direction.toArray()),d=vec.dot(f.n,S.sub(f.origin,ray.origin.toArray()))/den;
  if(!Number.isFinite(d)||Math.abs(den)<1e-7||d<cam2.near||d>cam2.far)bad('看不到工作面，请调整视角。');
  return ray.at(d,new T.Vector3()).toArray()
 }
 function pixel(p){
  const v=new T.Vector3(...p).project(cam2);
  return [(v.x+1)*v3.clientWidth*.5,(1-v.y)*v3.clientHeight*.5]
 }
 function select(it,index){
  if(!it||!visibleItem(it)||items[it.id]!==it)bad('请重新选择可见固体。');
  selIds=[it.id];fi=index;planRevision++;
  inspect();dragPaint();highlight()
 }
 function draw3(group){
  if(!tool)return;
  layer=new T.Group();group.add(layer);tool.draw3?.(layer)
 }
 function repaint(){
  if(!tool||!over||!ren||inspection)return;
  if(layer){layer.removeFromParent();clear3(layer)}
  draw3(over);render();dragPaint()
 }
 function stopQueue(){if(queued)cancelAnimationFrame(queued);queued=0;latest=null}
 function refresh(){if(tool&&!tool.pending&&pointer==null)tool.enter?.()}
 function cancel(){
  expand(false);stopQueue();pointer=null;
  if(!tool)return;
  tool.cancel();refresh();repaint()
 }
 function interrupt(){
  if(!tool?.interrupt){cancel();return}
  expand(false);stopQueue();pointer=null;tool.interrupt();repaint()
 }
 function stop(){
  expand(false);stopQueue();if(!tool)return;
  const wasPoly=name==='poly'||name==='path';
  tool.cancel();tool.stop?.();tool=null;name='';pointer=null;layer=null;
  controls();showActive();v3.style.cursor='';
  if(!items.length&&wasPoly)world3();else highlight();dragPaint()
 }
 function open(id){
  if(!Object.hasOwn(kinds,id))return;
  if(!ren||inspection)bad('请先返回可编辑的 3D 视口。');
  if(drag||orbitPointer!=null)bad('请先松开鼠标，结束当前操作。');
  if(boxMode)toggleBox();
  invalidatePlan();setMode2('select');
  if(isMax!==-1&&isMax!==3)maximize(3);
  name=id;tool=instances[id];showActive();v3.style.cursor='crosshair';v3.focus({preventScroll:true});
  refresh();if(!items.length)world3();else highlight();dragPaint();
  msg('3D '+kinds[id][0]+' · '+kinds[id][1]+(id==='kzpick'?'。':'。Esc 取消或退出。'))
 }
 function toggle(id){if(id!==name)open(id);else{stop();msg('已退出 3D 编辑。左键拖动可环绕查看。')}}
 for(const [i,id] of ids.entries()){
  const [label,note,factory]=kinds[id];
  const btn=wbtn(label,()=>toggle(id),'smallb');btn.id='b'+id+'3';btn.title='3D '+label+'（'+(i+1)+'）· '+note;
  btn.dataset.shortcut=i+1;btn.setAttribute('aria-keyshortcuts',String(i+1));
  buttons[id]=btn;if(id!=='kzpick')tools.append(btn);
  instances[id]=factory({hit,pixel,ray:e=>caster(e).ray,onPlane,select,controls,status,repaint,active:()=>name===id})
 }
 showActive();
 document.addEventListener('pointerdown',e=>{if(!strip.contains(e.target))expand(false)},true);
 document.addEventListener('focusin',e=>{if(!strip.contains(e.target))expand(false)});
 for(const id of ['stamp','box3'])b(id).addEventListener('click',stop,true);
 for(const id of ['shell','isolate'])b(id).addEventListener('click',cancel,true);
 for(const id of ['snap','level'])b(id).addEventListener('change',()=>{if(tool&&!tool.pending){tool.leave?.();repaint()}});
 v3.addEventListener('pointerleave',()=>{if(!tool||pointer!=null)return;stopQueue();tool.leave?.()});
 function start(e){
  if(!tool)return false;
  if(e.button!==0){navigate();return false}
  stopQueue();pointer=e.pointerId;
  guard(()=>{try{tool.start?.(e)}catch(err){cancel();throw err}});return true
 }
 function move(e){
  if(!tool||orbit2||inspection||drag||boxDrag)return false;
  if(pointer!=null){
   if(pointer===e.pointerId)guard(()=>tool.move?.(e));
   return true
  }
  if(e.buttons||orbitPointer!=null)return true;
  latest=e;
  if(!queued)queued=requestAnimationFrame(()=>{
   const saved=latest;stopQueue();
   if(saved&&tool&&!orbit2&&pointer==null)guard(()=>tool.move?.(saved))
  });
  return true
 }
 function finish(e){
  if(!tool||e.button!==0)return false;
  if(pointer!==e.pointerId)return true;
  pointer=null;guard(()=>{try{tool.finish?.(e)}catch(err){cancel();throw err}});return true
 }
 function navigate(){
  stopQueue();expand(false);if(tool&&pointer==null)tool.leave?.()
 }
 function wheel(e){
  if(!tool)return false;
  if(pointer!=null||tool.wheel?.(e))return true;
  navigate();return false
 }
 function key(e){
  const k=UKSPrefs.shortcut(e),mod=e.ctrlKey||e.metaKey;
  if(k==='escape'&&strip.classList.contains('expanded')){expand(false);v3.focus({preventScroll:true});e.preventDefault();return true}
  if(!mod&&!e.altKey&&!e.shiftKey&&/^[12345]$/.test(k)){
   e.preventDefault();if(!e.repeat)guard(()=>toggle(ids[+k-1]));return true
  }
  if(isMax===3&&!inspection&&!mod&&!e.altKey&&e.shiftKey&&k==='x'){
   e.preventDefault();if(!e.repeat){if(name==='cut')guard(()=>tool.cycle?.());else guard(()=>open('cut'))}return true
  }
  if(!tool)return false;
  if(k==='escape'){
   e.preventDefault();if(!e.repeat){if(tool.pending){cancel();msg('已取消此次编辑，地图保持不变。再按 Esc 退出。')}else toggle(name)}
   return true
  }
  if(guard(()=>tool.key?.(e)))return true;
  if(tool.pending&&(['backspace','delete'].includes(k)||k.startsWith('arrow')||mod&&['d','g','t'].includes(k))){
   e.preventDefault();msg('请先确认当前预览，或按 Esc 取消。');return true
  }
  return false
 }
 function solo(id,e){
  if(isMax!==3||inspection||e?.shiftKey)return false;
  if(id==='block'){if(!surfaceTool.enabled)guard(()=>surfaceTool.toggle(true));return true}
  if(!Object.hasOwn(kinds,id))return false;
  if(name!==id)guard(()=>open(id));return true
 }
 return {inspectPath:()=>instances.path.inspect(),pathPrompt:text=>instances.path.prompt(text),get replacing(){return instances.path.replacing},
  reopenAt(e){
   if(name&&name!=='path'||pointer!=null||!ren)return false;
   const it=hit(e)?.it;
   return !!it&&instances.path.reopen(it.id)
  },
  hit,open,stop,cancel,interrupt,refresh,syncBar,start,move,finish,wheel,navigate,key,solo,draw3,draw2:(v,c)=>tool?.draw2?.(v,c),
  materialChanged:previous=>tool?.materialChanged?.(previous),get enabled(){return !!tool},get polygon(){return name==='poly'||name==='path'},
  get historyState(){return tool?.historyState},travelDraft:back=>tool?.travelDraft?.(back),
  get painting(){return name==='paint'},get picking(){return name==='kzpick'},get pathActive(){return name==='path'},
  get dragging(){return pointer!=null},get pending(){return !!tool?.pending}}
})();
