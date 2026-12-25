// A handle owns one exact 3D vertex or the two endpoints of one edge. The
// original solid and its texture coordinates stay untouched until pointerup.
function createVertex113(D){
 'use strict';
 const V=Vertex107;
 let cache=null,hover=null,stroke=null,zMode=false;
 const xyButton=wbtn('XY 水平',()=>axis(false)),zButton=wbtn('Z 高度',()=>axis(true));
 xyButton.id='bvertexXY';zButton.id='bvertexZ';
 xyButton.title='平行于地面移动。按住 Shift 开始拖动可临时改为升降。';
 zButton.title='只调整高度，保持原来的 X 和 Y 坐标。';
 const distance=(a,b)=>Math.hypot(...S.sub(a,b)),signed=n=>(n>0?'+':'')+round(n);
 function axis(z){
  if(stroke||!D.active())return;
  zMode=z;enter();v3.focus({preventScroll:true})
 }
 function state(){
  const it=selIds.length===1?items[selIds[0]]:null;
  if(!it||it.point||!visibleItem(it)||!model)return null;
  if(cache?.it===it&&cache.model===model)return cache;
  // Use the same visible world meshes as picking. A selected hidden shell,
  // for example, must not leave floating controls in an otherwise clear view.
  const meshes=model.children.filter(m=>m.userData.ids);
  cache={it,model,meshes,handles:[]};
  if(!meshes.some(m=>m.userData.ids.some(row=>row[0]===it.id)))return cache;
  try{
   const {nodes,edges}=V.topology([it]);
   for(const n of nodes)cache.handles.push({p:n.p,nodes:[n],label:'顶点'});
   for(const {a,b} of edges)cache.handles.push({p:vec.avg([a.p,b.p]),nodes:[a,b],label:'整边'})
  }catch(err){cache.error=err.message}
  return cache
 }
 function prompt(){
  const info=state();
  if(info?.error){D.status(info.error,true);return}
  if(!info?.handles.length){D.status('先在 3D 视口点选一个可见固体');return}
  D.status(zMode?'拖紫色圆点或橙色边中点调整高度':'拖紫点移顶点，拖橙方移整边 · Shift 升降')
 }
 function enter(){
  for(const [btn,on] of [[xyButton,!zMode],[zButton,zMode]]){
   btn.classList.toggle('active',on);btn.setAttribute('aria-pressed',String(on))
  }
  D.controls(xyButton,zButton);prompt()
 }
 function cancel(){stroke=null;hover=null;cache=null}
 function visible(p,meshes){
  const target=new T.Vector3(...p),direction=target.sub(cam2.position),dist=direction.length();
  if(dist<=cam2.near)return false;
  const r=new T.Raycaster(cam2.position,direction.normalize(),cam2.near,dist-.015);
  return !r.intersectObjects(meshes,false).length
 }
 function pick(e){
  const data=state();if(!data?.handles.length)return null;
  const p=loc(e,v3),options=[];
  for(const h of data.handles){
   const v=new T.Vector3(...h.p).project(cam2);
   if(v.z< -1||v.z>1||Math.abs(v.x)>1||Math.abs(v.y)>1)continue;
   const d=distance(p,D.pixel(h.p));
   if(d<=8)options.push({d,z:v.z,h})
  }
  // Do the expensive scene ray test only for handles next to the cursor.
  options.sort((a,b)=>a.d-b.d||a.z-b.z||a.h.nodes.length-b.h.nodes.length);
  return options.find(({h})=>visible(h.p,data.meshes))?.h||null
 }
 function start(e){
  hover=null;const handle=pick(e);
  if(!handle){
   const hit=D.hit(e);
   if(hit){D.select(hit.it,hit.index);prompt();D.repaint()}
   else D.status('请点选固体，再拖动顶点或边中点');
   return
  }
  const it=state().it,vertical=zMode||e.shiftKey,anchor=handle.p;
  const relative=new T.Vector3(...anchor).applyMatrix4(cam2.matrixWorldInverse);
  const unit=-2*relative.z/(v3.clientHeight*cam2.projectionMatrix.elements[5]);
  const r=new T.Vector3().setFromMatrixColumn(cam2.matrixWorld,0);r.z=0;r.normalize();
  const right=r.toArray(),forward=[-r.y,r.x,0],normal=vertical?forward:[0,0,1];
  const axis=new T.Vector3(...normal);
  const line=new T.Vector3(...anchor).sub(cam2.position).normalize();
  // Looking along the movement plane produces an unstable ray intersection.
  // In this narrow range use a fixed world-per-pixel scale at the picked depth.
  const flat=Math.abs(axis.dot(line))<.14;
  stroke={id:e.pointerId,it,handle,vertical,rev:revision,locked:Advanced.uvLock,
   anchor,unit,right,forward,flat,plane:new T.Plane(axis,-vec.dot(normal,anchor)),
   down:loc(e,v3),origin:D.pixel(anchor),grid:+b('snap').value,
   camera:cam2.matrixWorld.clone(),width:v3.clientWidth,height:v3.clientHeight,
   jobs:[],delta:[0,0,0],error:''};
  D.status(handle.label+(vertical?' · 上下拖动调整高度':' · 水平拖动')+' · Esc 取消');D.repaint()
 }
 function movement(d,e){
  const [dx,dy]=S.sub(loc(e,v3),d.down);
  if(Math.hypot(dx,dy)<2.5)return [0,0,0];
  let shift;
  if(d.flat){
   shift=d.vertical?[0,0,-dy*d.unit]:d.right.map((n,i)=>(dx*n-dy*d.forward[i])*d.unit)
  }else{
   // Add only the cursor displacement to the exact projected anchor. Picking
   // the rim of a marker cannot introduce a half-grid jump on the first move.
   const [x,y]=d.origin,ray=new T.Raycaster();
   ray.setFromCamera({x:2*(x+(d.vertical?0:dx))/d.width-1,y:1-2*(y+dy)/d.height},cam2);
   const p=ray.ray.intersectPlane(d.plane,new T.Vector3());
   if(!p)bad('拖动越过工作面，请调整观察角度。');
   shift=S.sub(p.toArray(),d.anchor)
  }
  return shift.map((n,i)=>d.vertical===(i===2)?Math.round(n/d.grid)*d.grid:0)
 }
 function update(e){
  const d=stroke;if(!d||d.id!==e.pointerId)return;
  try{
   if(revision!==d.rev||state()?.it!==d.it)bad('选区已改变，请重新拖动。');
   if(d.width!==v3.clientWidth||d.height!==v3.clientHeight||!d.camera.equals(cam2.matrixWorld))
    bad('视角已改变，请重新拖动。');
   const delta=movement(d,e);
   if(!d.error&&delta.every((n,i)=>d.delta[i]===n))return;
   d.error='';d.jobs=[];d.delta=delta;
   if(!delta.every(n=>Number.isFinite(n)&&Math.abs(n)<=8190))bad('超出 ±4095 u，请缩短位移。');
   const jobs=V.preview(d.handle.nodes,delta,d.locked);
   if(jobs.length&&JumpLab.solid(d.it)){
    d.index??=SpatialIndex.create(items);
    const g=jobs[0].g;
    const other=d.index.query(g).find(it=>it!==d.it&&SpatialIndex.overlap(g,it.g)&&!SpatialIndex.overlap(d.it.g,it.g));
    if(other)bad('与固体 #'+(other.id+1)+' 穿插，请缩短位移。')
   }
   d.jobs=jobs;
   const axes=d.vertical?'Z '+signed(delta[2]):'X '+signed(delta[0])+'  Y '+signed(delta[1]);
   D.status(d.handle.label+' · '+axes+' u · 松开应用');
   msg(d.handle.label+'位移　'+axes+' u。松开应用，按 Esc 取消。')
  }catch(err){
   d.error=err.message;d.jobs=[];
   D.status(d.error.replace(/^固体 #\d+ · /,'').split('。')[0],true);
   msg('无法应用 · '+d.error,true)
  }
  D.repaint()
 }
 function move(e){
  if(stroke){update(e);return}
  if(e.buttons)return;
  const h=pick(e);if(h===hover)return;
  hover=h;
  if(h)D.status(h.label+' · '+h.p.map(round).join(' / ')+' u');
  else prompt();
  D.repaint()
 }
 function leave(){if(!stroke&&hover){hover=null;prompt();D.repaint()}}
 function finish(e){
  if(!stroke||stroke.id!==e.pointerId)return;
  update(e);
  const d=stroke;stroke=null;
  if(d.error||!d.jobs.length){
   if(d.error)msg('已保留原固体 · '+d.error,true);
   else prompt();
   D.repaint();return
  }
  edit(()=>{V.apply(d.jobs);fi=-1},'已移动'+d.handle.label+'。按 Ctrl+Z 撤销。');
  prompt();D.repaint()
 }
 function draw2(v,ctx){
  const d=stroke;if(!d)return;
  const [u,w]=v.ax,to=p=>xy(v,[p[u],p[w]]);
  ctx.save();ctx.strokeStyle=d.error?'#f45059':uksLightCanvas()?'#02669d':'#61d4ff';ctx.lineWidth=1.7;ctx.setLineDash([5,3]);
  for(const {g} of d.jobs)for(const f of g.fs){
   ctx.beginPath();f.poly.forEach((p,i)=>ctx[i?'lineTo':'moveTo'](...to(p)));ctx.closePath();ctx.stroke()
  }
  if(d.delta.every(n=>Number.isFinite(n)&&Math.abs(n)<=8190))for(const n of d.handle.nodes){
   ctx.beginPath();ctx.moveTo(...to(n.p));ctx.lineTo(...to(S.add(n.p,d.delta)));ctx.stroke()
  }
  ctx.restore()
 }
 // Constant-size, double-rimmed dots and squares. A small depth bias makes
 // coplanar handles legible without drawing through the back of the solid.
 function markers(group,points,edge,active,error=false){
  if(!points.length)return;
  const rgb=error?[1,.23,.22]:active?[.22,.9,1]:edge?[1,.62,.14]:[.67,.4,1];
  const material=new T.ShaderMaterial({
   uniforms:{tint:{value:new T.Vector3(...rgb)},diameter:{value:ren.getPixelRatio()*(active?16:edge?10:13)},square:{value:edge}},
   transparent:true,depthWrite:false,depthTest:!active,
   vertexShader:'uniform float diameter; void main(){vec4 p=modelViewMatrix*vec4(position,1.0); p.xyz*=1.0-min(0.01,2.0/max(1.0,-p.z)); gl_Position=projectionMatrix*p; gl_PointSize=diameter;}',
   fragmentShader:'uniform bool square; uniform vec3 tint; void main(){vec2 q=abs(gl_PointCoord*2.0-1.0); float d=square?max(q.x,q.y):length(q); if(d>1.0)discard; vec3 col=mix(tint,vec3(1.0),smoothstep(0.52,0.63,d)); col=mix(col,vec3(0.06,0.09,0.15),smoothstep(0.72,0.83,d)); gl_FragColor=vec4(col,1.0-smoothstep(0.9,1.0,d));}'
  });
  const obj=new T.Points(geom3(points.flat()),material);obj.renderOrder=active?90:edge?86:87;group.add(obj)
 }
 function draw3(group){
  const data=state();if(!data?.handles.length)return;
  const d=stroke,active=d?.handle||hover;
  if(!d){
   const idle=data.handles.filter(h=>h!==active);
   for(const edge of [false,true])markers(group,idle.filter(h=>(h.nodes.length===2)===edge).map(h=>h.p),edge,false)
  }
  if(!active)return;
  const delta=d?.delta.every(n=>Number.isFinite(n)&&Math.abs(n)<=8190)?d.delta:[0,0,0];
  const dest=active.nodes.map(n=>S.add(n.p,delta)),lines=[];
  if(d){
   const faces=[];
   for(const {g} of d.jobs)for(const f of g.fs){
    f.poly.forEach((p,i)=>lines.push(...p,...f.poly[(i+1)%f.poly.length]));
    if(f.poly.some(v=>dest.some(u=>distance(u,v)<.06)))
     for(let i=1;i+1<f.poly.length;i++)faces.push(...f.poly[0],...f.poly[i],...f.poly[i+1])
   }
   if(faces.length){
    const shade=new T.Mesh(geom3(faces),new T.MeshBasicMaterial({color:uksLightCanvas()?0x0071b7:0x6cd8ff,side:T.DoubleSide,transparent:true,opacity:.13,depthWrite:false,depthTest:false}));
    shade.renderOrder=88;group.add(shade)
   }
   active.nodes.forEach((n,i)=>lines.push(...n.p,...dest[i]))
  }
  if(dest.length===2)lines.push(...dest[0],...dest[1]);
  if(lines.length){
   const wire=new T.LineSegments(geom3(lines),new T.LineBasicMaterial({color:d?.error?0xff454d:uksLightCanvas()?0x0071b7:0x6cd8ff,transparent:true,opacity:.95,depthTest:false,depthWrite:false}));
   wire.renderOrder=89;group.add(wire)
  }
  markers(group,[S.add(active.p,delta)],dest.length===2,true,!!d?.error)
 }
 return {enter,start,move,finish,cancel,draw3,draw2,leave,get pending(){return !!stroke}}
}
