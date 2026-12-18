// Keep all construction state outside the document. A captured pointer owns one
// gesture only. The second press is a deliberate confirmation, never a hover.
surfaceTool=(()=>{
 'use strict';
 const Geo=Surface112,pane=panes[3],hint=pane.querySelector('.viewhint'),normalHint=hint.textContent;
 const button=wbtn('建造',()=>toggle(!enabled),'smallb'),panel=el('div',null,'surfacePanel'),status=el('div',null,'surfaceStatus');
 const row=el('div',null,'surfaceRow'),apply=wbtn('建造',commit,'primary'),discard=wbtn('取消',()=>cancel(true));
 button.id='bsurface3';button.setAttribute('aria-pressed','false');b('push3').before(button);
 panel.id='bsurfacePanel';panel.hidden=true;panel.append(status,row);pane.append(panel);
 status.id='bsurfaceStatus';status.setAttribute('role','status');
 apply.id='bsurfaceApply';discard.id='bsurfaceCancel';
 let enabled=false,draft=null,stroke=null,hover=null,last=null,index=null,source=null,raf=0,cursor=null;
 // Keep the transparent tool overlay separate from selection/route meshes. A
 // pointer move should never have to rebuild an entire multi-object selection.
 let layer=null;
 function overlay(){
  if(!enabled||!ren||!over||inspection)return;
  if(layer){layer.removeFromParent();clear3(layer)}
  draw3(over);render()
 }
 const inputs=['宽','深','厚'].map((text,i)=>{
  const lab=el('label',text),x=el('input');x.type='number';x.step='any';x.min='1';x.max='8190';
  x.id='bsurface'+['Width','Depth','Height'][i];x.setAttribute('aria-label',['底面宽度','底面深度','向外厚度'][i]+'（u）');
  lab.title=['沿面上横轴的长度','沿面上纵轴的长度','沿面外法线的长度'][i]+'，单位 u';
  lab.append(x);row.append(lab);
  x.onfocus=()=>x.select();
  x.oninput=()=>{if(!draft||stroke)return;const t=draft,val=x.valueAsNumber;
   if(i===2)t.h=val;else t.b[i]=t.a[i]+t.sign[i]*val;
   t.rayProblem='';validate(true)
  };
  x.onkeydown=e=>{
   if(e.isComposing||!['Escape','Enter'].includes(e.key))return;
   e.stopPropagation();e.preventDefault();if(e.repeat)return;
   if(e.key==='Escape')cancel(true);else guard(commit)
  };
  return x
 });
 row.append(apply,discard);
 const step=()=>+b('snap').value;
 const thick=()=>b('thick').valueAsNumber;
 const workZ=()=>b('level').valueAsNumber;
 const size=t=>[Math.abs(t.b[0]-t.a[0]),Math.abs(t.b[1]-t.a[1]),t.h];
 const dims=t=>size(t).map(x=>Number.isFinite(x)?round(x):'—').join(' × ')+' u';
 const label=t=>!t.f.poly?'水平起面 Z '+round(t.f.origin[2]):t.f.n[2]>.99999?'顶面':t.f.n[2]<-.99999?'底面':Math.abs(t.f.n[2])<1e-6?'侧面':'斜面';
 function keys(){
  const map={select:'v',block:'b',poly:'p',cut:'c',point:'e',vertex:'x',hole:'h'};
  q('[data-mode]').forEach(n=>{
   const k=map[n.dataset.mode],label=toolLabel(k);
   n.querySelector('small').textContent=label;n.setAttribute('aria-keyshortcuts',label);
   n.title=label+' · '+({c:'拖线预览与切换保留侧，Enter 应用',x:'顶点与整边编辑 · 多选可联动共用顶点',h:'贯穿矩形挖孔'}[k]||UKSPrefs.toolNames[k])
  });
  button.setAttribute('aria-keyshortcuts',toolLabel('r'));
  button.title='3D 表面建造（'+toolLabel('r')+'）· 拖出矩形，再上下拖动拉出厚度。Alt 使用起面，Shift 单击复用尺寸。';
  if(enabled)display()
 }
 keys();window.addEventListener('uks-hotkeys-change',keys);
 const clearHover=()=>{cursor=null;hover=null;if(raf)cancelAnimationFrame(raf);raf=0};
 function repaint(){overlay();dragPaint()}
 function display(keep=false){
  panel.hidden=!enabled;row.hidden=!draft||!!stroke;
  if(!enabled)return;
  const t=draft||hover,problem=t?.problem||'';
  panel.classList.toggle('invalid',!!problem);
  if(!draft){
   status.textContent=problem||(t?label(t)+(t.snap?' · '+t.snap:'')+'   ·   ':'')+(t?.reuse?'同尺寸 '+dims(t):'拖出矩形')+'  ·  Alt 水平起面'+(last&&!t?.reuse?'  ·  Shift 复用':'');
   status.title='鼠标指向目标面后拖动。Alt 强制使用顶部工具栏的水平起面，Esc 退出。';
  }else{
   status.textContent=problem||(stroke?dims(t)+'  ·  '+(stroke.kind==='base'?'松开预览厚度':'松开建造'):'上下拖动拉伸，或输入尺寸  ·  Enter 建造');
   status.title=problem||label(t)+' · '+dims(t)+' · '+mat+' · 滚轮调整厚度，Esc 取消';
   apply.disabled=!!problem||!draft.plan;
   if(!keep&&!row.hidden)size(t).forEach((n,i)=>inputs[i].value=Number.isFinite(n)?+n.toFixed(6):'')
  }
 }
 function forget(){
  clearHover();draft=null;stroke=null;display()
 }
 function cancel(notify=false){
  if(!enabled)return;
  const changed=hover||draft;forget();
  if(changed)repaint();
  if(notify){v3.focus({preventScroll:true});msg('已取消本次建造。拖出新矩形，或再按 Esc 退出。')}
 }
 function stop(){
  if(!enabled)return;
  enabled=false;directTool?.syncBar();forget();layer=null;source=index=null;panel.hidden=true;pane.classList.remove('surfaceOn');
  button.classList.remove('active');button.setAttribute('aria-pressed','false');v3.style.cursor='';hint.textContent=normalHint;
  if(!items.length)world3();else highlight();dragPaint()
 }
 function toggle(on){
  if(!on){stop();msg('已退出表面建造。左键拖动可环绕查看。');return}
  if(!ren||inspection)bad('请先返回可编辑的 3D 视图。');
  if(orbitPointer!=null||drag)bad('请先松开鼠标，结束当前操作。');
  if(boxMode)toggleBox();
  invalidatePlan();setMode2('select');enabled=true;directTool?.syncBar();
  if(isMax!==-1&&isMax!==3)maximize(3);
  pane.classList.add('surfaceOn');button.classList.add('active');button.setAttribute('aria-pressed','true');
  v3.style.cursor='crosshair';v3.focus({preventScroll:true});display();
  if(!items.length)world3();else highlight();
  msg('在可见面拖出矩形，松开预览。再上下拖动或填写尺寸。按住 Alt 可从起面建造，Esc 取消。')
 }
 for(const id of ['stamp','box3'])b(id).addEventListener('click',stop,true);
 for(const id of ['shell','isolate'])b(id).addEventListener('click',()=>cancel(),true);
 for(const id of ['level','snap'])b(id).addEventListener('change',()=>{if(enabled&&!draft){clearHover();display();overlay()}});
 v3.addEventListener('pointerleave',()=>{if(!enabled||draft||orbit2)return;clearHover();display();overlay()});
 function rayAt(p){
  const r=new T.Raycaster();r.setFromCamera({x:2*p[0]/v3.clientWidth-1,y:1-2*p[1]/v3.clientHeight},cam2);return r
 }
 function location(ray,f){
  const v=ray.ray.direction.toArray(),o=ray.ray.origin.toArray(),den=vec.dot(f.n,v);
  const k=vec.dot(f.n,S.sub(f.origin,o))/den;
  if(Math.abs(den)<1e-7||k<.5||k>48000)bad('看不到工作面，请调整视角或起面高度。');
  return ray.ray.at(k,new T.Vector3()).toArray()
 }
 function screen(p){
  const v=new T.Vector3(...p).project(cam2);
  return [(v.x+1)*v3.clientWidth*.5,(1-v.y)*v3.clientHeight*.5]
 }
 function pickUV(ray,t,p){
  const q=location(ray,t.f);t.snap='';
  if(Snap110UI.enabled&&t.f.poly){
   const poly=t.f.poly,targets=poly.map((v,i)=>[v,'顶点']).concat(poly.map((v,i)=>[SolidKit.avg([v,poly[(i+1)%poly.length]]),'边中点']),[[SolidKit.avg(poly),'面中心']]);
   let best=7,hit;
   for(const [v,name] of targets){
    const dist=Math.hypot(...S.sub(screen(v),p));
    if(dist<best){best=dist;hit=v;t.snap=name}
   }
   if(hit)return Geo.uv(t.f,hit)
  }
  return Geo.uv(t.f,q,step())
 }
 function target(e){
  const p=loc(e,v3),ray=rayAt(p);
  const hit=!e.altKey&&ray.intersectObjects(model.children.filter(m=>m.userData.ids),false)[0];
  const [id,j]=hit?hit.object.userData.ids[hit.faceIndex]:[-1,-1],it=items[id],face=it?.g.fs[j];
  if(!face&&(!Number.isFinite(workZ())||Math.abs(workZ())>4095))bad('请将起面设置在 ±4095 u 以内。');
  const f=Geo.frame(face,[0,0,workZ()]),t={f,it,rev:revision,scene:items,sign:[1,1],problem:'',h:thick()};
  t.a=pickUV(ray,t,p);t.b=t.a.slice();
  if(e.shiftKey&&last){
   t.reuse=true;t.sign=last.sign.slice();t.b=t.a.map((v,i)=>v+t.sign[i]*last.size[i]);t.h=last.size[2];compute(t)
  }
  return t
 }
 function compute(t){
  t.plan=null;t.problem='';
  try{
   if(t.rayProblem)bad(t.rayProblem);
   if(size(t).some(n=>!Number.isFinite(n)||n<1))bad('宽、深、厚都需要至少 1 u。');
   if(size(t).some(n=>n>8190))bad('尺寸过大，每边最多 8190 u。');
   const plan=Geo.preview(t.f,t.a,t.b,t.h,mat);
   if(source!==items){index=SpatialIndex.create(items);source=items}
   const obstacle=index.query(plan.g).find(it=>it!==t.it&&SpatialIndex.overlap(plan.g,it.g));
   if(obstacle)bad('与对象 '+(obstacle.id+1)+' 穿插，请调整位置或尺寸。');
   t.plan=plan
  }catch(err){t.problem=err.message}
 }
 function validate(keep=false){
  if(!draft)return;compute(draft);display(keep);repaint()
 }
 function commit(){
  if(!draft||stroke)return;
  const t=draft;
  if(t.rev!==revision||t.scene!==items||t.it&&!visibleItem(t.it)){cancel();bad('场景已更改，请重新选面。')}
  compute(t);
  if(!t.plan){display(true);bad(t.problem)}
  const data={sign:t.sign.slice(),size:size(t)};
  forget();
  edit(()=>append([t.plan.lines]),'已建造 '+dims(t)+' · '+mat+'。Shift 单击可复用尺寸，Ctrl+Z 撤销。');
  last=data;display();v3.focus({preventScroll:true})
 }
 function start(e){
  if(!enabled||e.button!==0)return false;
  clearHover();
  guard(()=>{
   if(draft){
    if(!Number.isFinite(draft.h)||draft.h<1)bad('请先输入至少 1 u 的厚度。');
    stroke={id:e.pointerId,kind:'height',y:e.clientY,h:draft.h};display();return
   }
   const t=target(e);draft=t;
   stroke={id:e.pointerId,kind:t.reuse?'reuse':'base',x:e.clientX,y:e.clientY};
   display();repaint()
  });
  return true
 }
 function adjust(e){
  const t=draft;
  if(stroke.kind==='base'){
   t.rayProblem='';
   try{const p=loc(e,v3);t.b=pickUV(rayAt(p),t,p);t.sign=t.b.map((v,i)=>v<t.a[i]?-1:1)}
   catch(err){t.rayProblem=err.message}
  }else if(stroke.kind==='height'){
   const dy=stroke.y-e.clientY;
   t.h=Math.max(1,stroke.h+Math.round(dy/8)*step())
  }
  validate()
 }
 function move(e){
  if(!enabled||orbit2||inspection||drag||boxDrag)return false;
  if(stroke){
   if(stroke.id===e.pointerId)adjust(e);
   return true
  }
  if(draft||e.buttons)return true;
  cursor=e;
  if(!raf)raf=requestAnimationFrame(()=>{
   raf=0;if(!cursor||!enabled||stroke||draft||orbit2)return;
   try{hover=target(cursor)}catch(err){hover={problem:err.message}}
   display();overlay()
  });
  return true
 }
 // Recompute modifier-dependent previews even if the pointer has not moved.
 for(const name of ['keydown','keyup'])window.addEventListener(name,e=>{
  if(!enabled||draft||!cursor||!['Shift','Alt'].includes(e.key)||pane.classList.contains('uksFlying'))return;
  if(e.repeat||e.isComposing||e.target.closest?.('input,textarea,select,dialog'))return;
  const {clientX,clientY}=cursor;
  move({clientX,clientY,shiftKey:e.shiftKey,altKey:e.altKey,buttons:0})
 });
 function finish(e){
  if(!enabled||e.button!==0)return false;
  if(!stroke||stroke.id!==e.pointerId)return true;
  const k=stroke.kind;adjust(e);stroke=null;
  if(k==='base'){
   if(draft.rayProblem||size(draft).slice(0,2).some(n=>n<1)){
    const reason=draft.rayProblem||'请拖出有宽度和深度的矩形。';cancel();msg(reason,true);return true
   }
   display();msg(draft.problem||'上下拖动调整厚度，松开建造。也可滚轮微调或填写尺寸，Enter 确认。',!!draft.problem)
  }else{display();guard(commit)}
  return true
 }
 function wheel(e){
  if(!enabled)return false;
  if(stroke)return true;
  if(!draft){clearHover();display();overlay();return false}
  if(e.deltaY){draft.h=ct((draft.h||0)-Math.sign(e.deltaY)*step(),1,8190);validate()}
  return true
 }
 function key(e){
  const k=UKSPrefs.toolKey(e),mod=e.ctrlKey||e.metaKey;
  if(!mod&&!e.altKey&&k==='r'){e.preventDefault();if(!e.repeat)guard(()=>toggle(!enabled));return true}
  if(!enabled)return false;
  if(k==='escape'){e.preventDefault();if(!e.repeat)draft?cancel(true):toggle(false);return true}
  if(!draft)return false;
  if(!mod&&!e.altKey&&k==='enter'){e.preventDefault();if(!e.repeat)guard(commit);return true}
  if(['delete','backspace'].includes(k)||k.startsWith('arrow')||mod&&k==='d'){
   e.preventDefault();msg('请先确认建造，或按 Esc 取消预览。');return true
  }
  return false
 }
 function draw2(v,ctx){
  const t=draft;if(!t||!size(t).every(n=>Number.isFinite(n)&&Math.abs(n)<20000))return;
  const [u,w]=v.ax;ctx.save();ctx.lineWidth=1.7;ctx.setLineDash([5,3]);
  ctx.strokeStyle=t.problem?'#fc625d':uksLightCanvas()?'#0965b3':'#75d8ff';
  for(const [a,c] of segments(t)){
   ctx.beginPath();ctx.moveTo(...xy(v,[a[u],a[w]]));ctx.lineTo(...xy(v,[c[u],c[w]]));ctx.stroke()
  }
  ctx.restore()
 }
 function corners(t){
  const base=Geo.footprint(t.f,t.a,t.b),top=base.map(v=>v.map((x,i)=>x+t.f.n[i]*t.h));return [base,top]
 }
 function segments(t){
  const [base,top]=corners(t);
  return base.flatMap((p,i)=>[[p,base[(i+1)%4]],[p,top[i]],[top[i],top[(i+1)%4]]])
 }
 // Both rectangle and polygon draws share the same clipped local grid.
 function guides(g,t){
  const light=uksLightCanvas(),good=light?0x0864bd:0x6bd6ff;
  function lines(vertices,color,opacity=1,depthTest=false){
   if(!vertices.length)return;
   const m=new T.LineSegments(geom3(vertices),new T.LineBasicMaterial({color,depthTest,depthWrite:false,transparent:true,opacity}));
   m.renderOrder=72;g.add(m)
  }
  function fill(poly,color,opacity){
   const vs=[];for(let i=1;i<poly.length-1;i++)vs.push(...poly[0],...poly[i],...poly[i+1]);
   const m=new T.Mesh(geom3(vs),new T.MeshBasicMaterial({color,transparent:true,side:T.DoubleSide,opacity,depthTest:false,depthWrite:false}));
   m.renderOrder=70;g.add(m)
  }
  if((t?.f&&!t.f.poly)||(!items.length&&!t?.f)){
   const z=t?.f?.origin[2]??workZ(),spacing=step(),a=t?.a||[0,0];
   if(Number.isFinite(z)){
    const vs=[],half=Math.min(4095,spacing*16);
    for(let i=-16;i<=16;i++){
     const x=a[0]+spacing*i,y=a[1]+spacing*i;
     vs.push(x,a[1]-half,z,x,a[1]+half,z,a[0]-half,y,z,a[0]+half,y,z)
    }
    lines(vs,light?0x4b7f9d:0x7296ae,.4,true)
   }
  }
  if(t?.f?.poly){
   const poly=t.f.poly;fill(poly,good,.095);
   // Clip the local construction grid to the actual convex face. At distance
   // show major lines only, while snapping still uses the selected grid step.
   const uv=poly.map(p=>Geo.uv(t.f,p)),vs=[];
   for(let j=0;j<2;j++){
    const a=uv.map(p=>p[j]),lo=Math.min(...a),hi=Math.max(...a);
    let delta=step();
    const center=SolidKit.avg(poly),u=Geo.uv(t.f,center);u[j]+=delta;
    let pixels=Math.hypot(...S.sub(screen(Geo.point(t.f,u)),screen(center)));
    while(delta<8192&&((hi-lo)/delta>48||pixels<9)){delta*=2;pixels*=2}
    for(let x=Math.ceil((lo+.0001)/delta)*delta;x<hi-.0001;x+=delta){
     const cuts=[];
     for(let i=0;i<uv.length;i++){
      const p=uv[i],q=uv[(i+1)%uv.length];
      if((p[j]<x)===(q[j]<x))continue;
      const f=(x-p[j])/(q[j]-p[j]);
      cuts.push(Geo.point(t.f,p.map((v,k)=>v+(q[k]-v)*f)))
     }
     if(cuts.length===2)vs.push(...cuts[0],...cuts[1])
    }
   }
   lines(vs,good,.27);
   lines(poly.flatMap((p,i)=>[...p,...poly[(i+1)%poly.length]]),good,.78)
  }
  return {lines,fill,good}
 }
 function project(e,f){
  const p=loc(e,v3),t={f},uv=pickUV(rayAt(p),t,p);return {uv,feature:t.snap}
 }
 function draw3(group){
  if(!enabled)return;
  const g=layer=new T.Group();group.add(g);
  const t=draft||hover,{lines,fill,good}=guides(g,t);
  if(!t?.f)return;
  const tone=t.problem?0xff655c:good;
  const marker=Geo.point(t.f,t.a);
  const dot=new T.Points(geom3(marker),new T.PointsMaterial({color:t.snap?0xffc166:tone,size:7,sizeAttenuation:false,depthTest:false,depthWrite:false,transparent:true}));
  dot.renderOrder=80;g.add(dot);
  if(!draft&&!t.reuse||!size(t).every(n=>Number.isFinite(n)&&Math.abs(n)<20000))return;
  const [base,top]=corners(t);
  fill(top,tone,.35);
  for(let i=0;i<4;i++){const k=(i+1)%4;fill([base[i],base[k],top[k],top[i]],tone,.115)}
  lines(segments(t).flat(2),tone)
 }
 return {guides,project,start,move,finish,wheel,draw2,draw3,key,cancel,stop,toggle,reset:()=>{stop();last=null},navigate:()=>{if(!draft)cancel()},
  materialChanged:()=>{if(draft)validate()},get enabled(){return enabled},get dragging(){return !!stroke},get pending(){return !!draft}}
})();
