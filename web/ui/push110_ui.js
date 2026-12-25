// The camera stays fixed for the entire gesture. Project the surface normal at
// the exact point that was picked, then solve signed distance in screen space.
const FaceDrag=(()=>{
 'use strict';
 let enabled=false,d=null;
 const pane=panes[3],hint=pane.querySelector('.viewhint'),normalHint=hint.textContent;
 const button=wbtn('推拉',()=>toggle(!enabled),'smallb'),tag=el('div',null,'faceDelta');
 button.id='bpush3';function labels(){button.title=toolLabel('t')+' 切换面推拉 · 直接拖动表面，Shift 拖出独立固体';if(enabled)hint.textContent='拖面推拉 · Shift 拖动挤出 · '+toolLabel('t')+' 退出'}
 labels();window.addEventListener('uks-hotkeys-change',labels);
 button.setAttribute('aria-pressed','false');
 b('box3').before(button);tag.id='bpushDelta';tag.hidden=true;pane.append(tag);
 function clear(){
  d=null;tag.hidden=true;draw();highlight()
 }
 function cancel(){if(d){clear();msg('已取消推拉，原几何保持不变。')}}
 function stop(){
  if(!enabled)return;
  cancel();enabled=false;hint.textContent=normalHint;
  button.setAttribute('aria-pressed','false');button.classList.remove('active');v3.style.cursor=''
 }
 function toggle(on){
  if(!on){stop();msg('已恢复 3D 环绕操作。');return}
  if(!ren||inspection)bad('请先返回可编辑的 3D 视图。');
  if(drag||orbitPointer!=null)bad('请先结束当前拖动。');
  if(boxMode)toggleBox();
  invalidatePlan();setMode2('select');
  enabled=true;button.classList.add('active');button.setAttribute('aria-pressed','true');
  v3.style.cursor='crosshair';labels();
  msg('沿面法线拖动，向内推或向外拉。按住 Shift 开始拖动可挤出独立固体。按 Esc 取消。')
 }
 b('box3').addEventListener('click',stop,true);
 b('stamp').addEventListener('click',stop,true);
 function key(e){
  if(e.ctrlKey||e.metaKey||e.altKey)return false;
  const k=UKSPrefs.toolKey(e);
  if(k==='t'||enabled&&k==='escape'){
   e.preventDefault();if(!e.repeat)guard(()=>toggle(!enabled));return true
  }
  return false
 }
 function start(e){
  if(!enabled||e.button!==0||boxMode)return false;
  const p=loc(e,v3),w=v3.clientWidth,h=v3.clientHeight;
  const ray=new T.Raycaster();
  ray.setFromCamera({x:2*p[0]/w-1,y:1-2*p[1]/h},cam2);
  const hit=ray.intersectObjects(model.children.filter(m=>m.userData.ids))[0];
  if(!hit)return false;
  const [id,index]=hit.object.userData.ids[hit.faceIndex],it=items[id],face=it?.g.fs[index];
  if(!face||!visibleItem(it))return false;
  choose(id,false,index);
  const n=new T.Vector3(...face.n),anchor=hit.point.clone(),viewP=anchor.clone().applyMatrix4(cam2.matrixWorldInverse);
  const dir=n.clone().transformDirection(cam2.matrixWorldInverse),unitPx=h/(2*Math.tan(cam2.fov*Math.PI/360)*Math.max(.5,-viewP.z));
  const projected=[(dir.x-dir.z*viewP.x/viewP.z)*unitPx,-(dir.y-dir.z*viewP.y/viewP.z)*unitPx];
  // Looking straight down the normal has a singular projection. Up always
  // means out in this position, with a one-to-one scale at the surface depth.
  const front=Math.hypot(...projected)<unitPx*.28;
  const axis=front?[0,-unitPx]:projected,scale=Math.hypot(...axis);
  const kind=e.shiftKey?'extrude':'push';
  d={pointer:e.pointerId,rev:revision,kind,it,face,index,p,axis,scale,amount:0,anchor:anchor.toArray(),front,problem:'',lock:Advanced.uvLock,texture:mat};
  show();highlight();return true
 }
 function show(){
  const a=d.amount,info=(d.kind==='push'?'推拉':'挤出')+'  '+(a>0?'+':'')+round(a)+' u'+(d.snapped?' · 已吸附':'');
  tag.hidden=false;tag.classList.toggle('bad',!!d.problem);tag.textContent=d.problem?'无法应用 · '+info:info;
  msg(d.problem||info+(d.front?' · 正对该面，向上拖动为向外。':' · 沿高亮方向拖动。')+'松开应用，Esc 取消。',!!d.problem)
 }
 function move(e){
  if(!d||d.pointer!==e.pointerId)return false;
  const p=loc(e,v3),v=S.sub(p,d.p),moved=Math.hypot(...v)>3;
  const raw=moved?(v[0]*d.axis[0]+v[1]*d.axis[1])/(d.scale*d.scale):0;
  const near=moved?Snap110UI.distance(d.it,d.face,raw,Math.min(32,7/d.scale)):null;
  const amount=near??snap(raw);
  if(amount===d.amount&&d.snapped===(near!=null))return true;
  d.amount=amount;d.snapped=near!=null;d.plan=null;d.problem='';
  try{
   if(d.kind==='extrude'&&amount<0)bad('独立挤出只能向外。反向拖动或按 Esc 取消。');
   if(amount)d.plan=Solid110.preview([d.it],{kind:d.kind,face:d.index,amount,mat:d.texture,lock:d.lock})
  }catch(err){d.problem=err.message}
  show();highlight();dragPaint();return true
 }
 function finish(e){
  if(!d||d.pointer!==e.pointerId)return false;
  move(e);const task=d;clear();
  guard(()=>{
   if(task.problem)bad('地图未改动 · '+task.problem);
   if(!task.plan){msg('已选中表面。可拖动它，或点“快速建模”精确输入数值。');return}
   if(revision!==task.rev||selected()[0]!==task.it||fi!==task.index)bad('选区已改变，已取消这次修改。');
   ModelUI.commit(task.plan.jobs,'已'+(task.kind==='push'?'推拉':'挤出')+' '+round(task.amount)+' u。Ctrl+Z 撤销。',{kind:task.kind,amount:task.amount,lock:task.lock,mat:task.texture,face:task.index})
  });return true
 }
 function draw2(v,ctx){
  if(!d?.plan)return;
  const [u,k]=v.ax;
  ctx.save();ctx.strokeStyle=uksLightCanvas()?'#a9510c':'#ffca6a';ctx.lineWidth=1.8;ctx.setLineDash([5,3]);
  for(const f of d.plan.jobs[0].solids.at(-1).fs){
   ctx.beginPath();f.poly.forEach((p,j)=>ctx[j?'lineTo':'moveTo'](...xy(v,[p[u],p[k]])));ctx.closePath();ctx.stroke()
  }
  ctx.restore()
 }
 function draw3(group){
  if(!d)return;
  const vs=[],face=[],color=d.problem?0xff6262:d.snapped?0x67cfff:0xffb641;
  for(const f of d.plan?.jobs[0]?.solids.at(-1)?.fs||[]){
   const poly=f.poly;poly.forEach((p,j)=>vs.push(...p,...poly[(j+1)%poly.length]));
   if(vec.dot(d.face.n,f.n)>.99999)for(let i=1;i<poly.length-1;i++)face.push(...poly[0],...poly[i],...poly[i+1])
  }
  const start=new T.Vector3(...d.anchor),dist=Math.max(16,Math.min(180,46/d.scale)),normal=new T.Vector3(...d.face.n);
  const arrow=new T.ArrowHelper(normal,start,dist,color,dist*.25,dist*.14);
  for(const obj of [arrow.line,arrow.cone]){obj.material.depthTest=false;obj.material.transparent=true;obj.renderOrder=81}
  // ArrowHelper reuses global buffers. Clone to let clear3 dispose only our copy.
  arrow.line.geometry=arrow.line.geometry.clone();arrow.cone.geometry=arrow.cone.geometry.clone();
  group.add(arrow);
  if(vs.length)group.add(new T.LineSegments(geom3(vs),new T.LineBasicMaterial({color,transparent:true,depthTest:false,depthWrite:false})));
  if(face.length)group.add(new T.Mesh(geom3(face),new T.MeshBasicMaterial({color,side:T.DoubleSide,opacity:.34,transparent:true,depthTest:false,depthWrite:false})))
 }
 return {start,move,finish,key,toggle,cancel,stop,draw2,draw3,get dragging(){return !!d}}
})();
