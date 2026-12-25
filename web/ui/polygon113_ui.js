// A draft stays on the plane of the first point. World geometry is produced
// only after the loop and all of its convex pieces pass the same checks.
function createPolygon113(D){
 'use strict';
 const G=Surface112,P=Polygon113,dist=(a,b)=>Math.hypot(...S.sub(a,b));
 const height=el('input'),lab=el('label','厚度'),apply=wbtn('建造 ↵',commit,'primary');
 const close=wbtn('闭合 ↵',seal,'primary'),undo=wbtn('退一点',back),modify=wbtn('改轮廓',reopen),discard=wbtn('取消',abandon);
 height.id='bpoly3Height';height.type='number';height.step='any';height.min='1';height.max='8190';
 height.setAttribute('aria-label','沿工作面向外的厚度（u）');lab.append(height);
 for(const [button,id] of [[apply,'Apply'],[close,'Close'],[undo,'Undo'],[modify,'Edit'],[discard,'Cancel']])button.id='bpoly3'+id;
 let draft=null,hover=null,grab=null,index=null,scene=null;
 const world=(t,uv,h=0)=>G.point(t.f,uv,h),pos=(e,t)=>surfaceTool.project(e,t.f);
 const retarget=()=>v3.focus({preventScroll:true});
 function enter(){
  D.controls();D.status('逐点描轮廓 · Alt 从水平起面开始')
 }
 function cancel(){draft=hover=grab=index=scene=null}
 function abandon(){cancel();enter();D.repaint();retarget()}
 function label(t){
  const z=t.f.n[2];
  return !t.f.poly?'起面 Z '+round(t.f.origin[2]):Math.abs(z)<1e-6?'墙面':z>.99999?'顶面':z<-.99999?'底面':'斜面'
 }
 function leave(){
  if(grab)return;
  hover=null;
  if(!draft){enter();D.repaint();return}
  if(!draft.closed){draft.cursor=null;draft.tip='';show()}
 }
 function show(){
  const t=draft;
  if(!t)return;
  if(t.closed){
   apply.disabled=!t.plan||!!grab;
   D.controls(lab,modify,discard,apply);
   D.status(t.problem||(t.pts.length+' 点 · '+t.plan.blocks.length+' 块 · '+round(t.h)+' u · '+(grab?'松开预览':'拖动或滚轮调厚')),!!t.problem)
  }else{
   close.disabled=t.pts.length<3||!!grab;undo.disabled=!!grab;
   D.controls(undo,discard,close);
   const hint=t.tip||(t.pts.length>=3?'点首点或 Enter 闭合':'继续点选 · Backspace 回退');
   D.status(t.problem||(t.pts.length+' 点 · '+hint),!!t.problem)
  }
  D.repaint()
 }
 function at(e){
  const hit=e.altKey?null:D.hit(e),z=b('level').valueAsNumber;
  if(!hit&&(!Number.isFinite(z)||Math.abs(z)>4095))bad('请先将起面设在 ±4095 u 以内。');
  const f=G.frame(hit?.face,[0,0,z]),{uv,feature}=surfaceTool.project(e,f);
  return {it:hit?.it,f,a:uv,feature}
 }
 function allowed(t,uv){
  const q=world(t,uv);
  if(q.some(x=>!Number.isFinite(x)||Math.abs(x)>4095.000001))bad('超出 ±4095 u 范围，请移动鼠标。');
  if(t.f.edges.some(({p,inside})=>vec.dot(inside,vec.sub(q,p))<-.001))bad('超出所选面，请在蓝色边界内落点。')
 }
 function problem(t,uv){
  try{allowed(t,uv);return ''}catch(e){return e.message}
 }
 function near(e,t){
  const cursor=loc(e,v3);let closest=7,found=-1;
  for(const [i,q] of t.pts.entries()){
   const d=dist(cursor,D.pixel(world(t,q)));
   if(d<closest){found=i;closest=d}
  }
  return found
 }
 function start(e){
  hover=null;
  if(draft?.closed){
   if(!(draft.h>=1&&draft.h<=8190)){D.status('请先输入有效厚度。',true);return}
   grab={kind:'lift',y:e.clientY,h:draft.h};show();return
  }
  if(!draft){
   try{
    const target=at(e);allowed(target,target.a);
    draft={...target,pts:[],rev:revision,source:items,problem:'',tip:'',closed:false,h:b('thick').valueAsNumber}
   }catch(err){D.status(err.message,true);return}
  }
  const t=draft,idx=near(e,t);
  grab={kind:idx>=0?'edit':'add',idx,start:loc(e,v3),old:idx>=0?t.pts[idx].slice():null};
  t.problem='';update(e)
 }
 function update(e){
  const t=draft;
  if(!t)return;
  if(t.closed){
   if(grab?.kind==='lift'){
    const n=ct(grab.h+Math.round((grab.y-e.clientY)/8)*+b('snap').value,1,8190);
    if(t.h!==n){t.h=n;height.value=n;validate()}
   }
   return
  }
  try{
   const {uv,feature}=pos(e,t),idx=near(e,t),moved=grab&&dist(loc(e,v3),grab.start)>3;
   const edit=grab?.kind==='edit',canClose=t.pts.length>=3&&(idx===0||dist(uv,t.pts[0])<.001);
   t.cursor=canClose&&!moved?t.pts[0]:uv;
   t.problem=problem(t,t.cursor);
   if(edit&&(moved||grab.moved)){grab.moved=true;if(!t.problem)t.pts[grab.idx]=t.cursor.slice()}
   t.tip=edit&&grab.moved?'拖动第 '+(grab.idx+1)+' 个点':canClose?'单击首点闭合':idx>=0?'拖动修改第 '+(idx+1)+' 个点':feature?'已吸附'+feature:'';
  }catch(err){t.problem=err.message;t.cursor=null}
  show()
 }
 function move(e){
  if(draft){update(e);return}
  try{
   hover=at(e);hover.problem=problem(hover,hover.a);
   D.status(hover.problem||(label(hover)+' · 单击起笔'+(hover.feature?' · '+hover.feature:'')+' · Alt 水平起面'),!!hover.problem)
  }catch(err){hover=null;D.status(err.message,true)}
  D.repaint()
 }
 function finish(e){
  const t=draft,s=grab;if(!t||!s)return;
  update(e);grab=null;
  if(s.kind==='lift'){show();return}
  if(t.problem){
   if(s.old)t.pts[s.idx]=s.old;
   if(!t.pts.length){const reason=t.problem;abandon();D.status(reason,true);return}
   show();return
  }
  if(s.kind==='edit'&&s.moved){t.tip='';t.cursor=null;show();return}
  if(t.pts.length>=3&&((s.idx===0&&!s.moved)||dist(t.pts[0],t.cursor)<.001)){seal();return}
  if(t.pts.some(q=>dist(q,t.cursor)<.001)){t.problem='已有这个点，可按住拖动修改位置。';show();return}
  if(t.pts.length>=96){t.problem='轮廓已满 96 个点，请闭合或分段。';show();return}
  t.pts.push(t.cursor.slice());t.cursor=null;t.tip='';show()
 }
 function validate(){
  const t=draft;if(!t?.closed)return;
  t.plan=null;t.problem='';
  try{
   const plan=P.preview(t.f,t.pts,t.h,mat);
   if(scene!==items){scene=items;index=SpatialIndex.create(items)}
   for(const g of plan.solids){
    const obstacle=index.query(g).find(it=>it!==t.it&&SpatialIndex.overlap(g,it.g));
    if(obstacle)bad('与固体 #'+(obstacle.id+1)+' 穿插，请改轮廓或厚度。')
   }
   t.plan=plan
  }catch(err){t.problem=err.message}
  show()
 }
 function seal(){
  const t=draft;if(!t||grab||t.closed)return;
  t.cursor=null;t.tip='';
  try{P.check(t.f,t.pts)}
  catch(err){t.problem=err.message;show();return}
  t.closed=true;height.value=Number.isFinite(t.h)?t.h:'';validate();retarget();
  msg('轮廓已闭合。滚轮或上下拖动调整厚度，按 Enter 建造。要修改点位，点“改轮廓”。')
 }
 function reopen(){
  if(!draft||grab)return;
  Object.assign(draft,{closed:false,plan:null,problem:'',tip:'',cursor:null});
  show();retarget()
 }
 function back(){
  if(!draft||grab)return;
  if(draft.closed){reopen();return}
  draft.pts.pop();
  if(!draft.pts.length){abandon();return}
  reopen()
 }
 function commit(){
  const t=draft;if(!t?.closed||grab)return;
  if(t.rev!==revision||items!==t.source||t.it&&!visibleItem(t.it)){
   abandon();bad('场景已变化，请重新绘制。')
  }
  validate();if(!t.plan){msg(t.problem,true);return}
  const {blocks}=t.plan,amount=t.h;
  edit(()=>append(blocks),'轮廓已建造 · '+blocks.length+' 块 · 厚度 '+round(amount)+' u。按 Ctrl+Z 整体撤销。');
  retarget()
 }
 function key(e){
  if(!draft||e.ctrlKey||e.metaKey||e.altKey||!['Enter','Backspace'].includes(e.key))return false;
  e.preventDefault();
  if(!e.repeat){if(e.key==='Backspace')back();else draft.closed?commit():seal()}
  return true
 }
 function wheel(e){
  if(!draft?.closed)return false;
  if(!grab&&e.deltaY){
   draft.h=ct((Number.isFinite(draft.h)?draft.h:0)-Math.sign(e.deltaY)*+b('snap').value,1,8190);
   height.value=draft.h;validate()
  }
  return true
 }
 height.onfocus=()=>height.select();
 height.oninput=()=>{if(draft?.closed){draft.h=height.valueAsNumber;validate()}};
 height.onkeydown=e=>{
  if(e.isComposing||!['Escape','Enter'].includes(e.key))return;
  e.preventDefault();e.stopPropagation();
  if(!e.repeat)guard(e.key==='Enter'?commit:abandon)
 };
 function path(t){
  if(!t?.pts)return [];
  const base=t.pts.map(q=>world(t,q)),lines=[];
  for(let i=1;i<base.length;i++)lines.push([base[i-1],base[i]]);
  if(!t.closed){
   if(t.cursor&&base.length&&grab?.kind!=='edit'&&world(t,t.cursor).every(n=>Math.abs(n)<20000))lines.push([base.at(-1),world(t,t.cursor)]);
   return lines
  }
  lines.push([base.at(-1),base[0]]);
  if(!Number.isFinite(t.h)||Math.abs(t.h)>8190)return lines;
  const top=t.pts.map(q=>world(t,q,t.h));
  top.forEach((q,i)=>lines.push([q,top[(i+1)%top.length]],[q,base[i]]));
  return lines
 }
 function draw2(v,c){
  const t=draft;if(!t)return;
  const [u,w]=v.ax,to=p=>xy(v,[p[u],p[w]]);
  c.save();c.setLineDash([5,3]);c.lineWidth=1.6;c.strokeStyle=t.problem?'#f25350':uksLightCanvas()?'#075eab':'#73d9ff';
  for(const [a,b] of path(t)){c.beginPath();c.moveTo(...to(a));c.lineTo(...to(b));c.stroke()}
  c.setLineDash([]);c.fillStyle=c.strokeStyle;
  for(const p of t.pts){const [x,y]=to(world(t,p));c.fillRect(x-2,y-2,4,4)}
  c.restore()
 }
 function draw3(group){
  const t=draft||hover,{lines,fill,good}=surfaceTool.guides(group,t);
  if(!t)return;
  const tint=t.problem?0xff554d:good;
  function points(ps,color,size){
   if(!ps.length)return;
   const m=new T.Points(geom3(ps.flat()),new T.PointsMaterial({color,size,sizeAttenuation:false,transparent:true,depthWrite:false,depthTest:false}));
   m.renderOrder=87;group.add(m)
  }
  if(!draft){points([world(t,t.a)],tint,7);return}
  if(t.closed&&t.plan){
   for(const part of t.plan.parts)fill(part.map(p=>world(t,p,t.h)),tint,.32);
   const p=t.pts;
   for(let i=0;i<p.length;i++){
    const a=p[i],b=p[(i+1)%p.length];fill([world(t,a),world(t,b),world(t,b,t.h),world(t,a,t.h)],tint,.135)
   }
  }
  lines(path(t).flat(2),tint);
  if(t.pts.length){
   if(!t.closed){
    points(t.pts.slice(1).map(q=>world(t,q)),tint,6);
    points([world(t,t.pts[0])],t.problem?tint:0xffb72c,9)
   }
  }
  if(!t.closed&&t.cursor&&world(t,t.cursor).every(n=>Math.abs(n)<=20000))points([world(t,t.cursor)],tint,6)
 }
 return {enter,cancel,move,leave,start,finish,key,wheel,draw2,draw3,materialChanged:validate,get pending(){return !!draft}}
}
