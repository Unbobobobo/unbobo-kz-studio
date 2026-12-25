// World-axis handles in the perspective pane. The overlay is visual only.
// Pointer capture, the history transaction and selection all belong to the workbench.
Gizmo170=(()=>{
 'use strict';
 const host=panes[3],layer=el('div'),paint=el('canvas'),ctx=paint.getContext('2d');
 const dock=el('div'),options=el('div'),meter=el('output'),toolrow=el('div');
 layer.id='bgizmo170';layer.append(paint);layer.setAttribute('aria-hidden','true');
 dock.id='bgizmoDock170';dock.setAttribute('role','toolbar');dock.setAttribute('aria-label','透视图变换');
 options.id='bgizmoOptions170';toolrow.className='gzTools';meter.id='bgizmoMeter170';
 options.hidden=meter.hidden=dock.hidden=layer.hidden=true;
 dock.append(toolrow,options);host.append(layer,dock,meter);
 const tr=s=>UKSI18N.translate(s),axis=[0,1,2],modes=['move','rotate','scale'],labels=['移动','旋转','缩放'];
 const colors=['#ff6465','#42e497','#55aaff'],accent='#ffe476',ink='#102033';
 const paths=['M12 2v20M2 12h20M8 6l4-4 4 4M8 18l4 4 4-4M6 8l-4 4 4 4M18 8l4 4-4 4','M20 11a8 8 0 1 1-2.6-5.9L20 8M20 2v6h-6','M14 3h7v7M21 3l-8 8M10 21H3v-7M3 21l8-8','M3 6h4m4 0h10M3 12h10m4 0h4M3 18h4m4 0h10M7 4v4m10 2v4M7 16v4'];
 const titles=['移动 · 6　拖箭头沿轴移动，拖色块在平面内移动','旋转 · 7　拖圆环旋转，按住 Alt 自由调整','缩放 · 8　拖轴端方块改单轴，拖中心方块等比缩放','变换选项 · 吸附、轴心与 UV 锁'];
 let tool='move',enabled=true,center=null,adjust=false,token=null,frame=null,hot=null,d=null,raf=0,preview=null;
 const btn=(id,label,title,action)=>{
  const n=el('button',label);n.type='button';n.id='bgz'+id;n.title=title;n.setAttribute('aria-label',title);
  n.onclick=()=>{if(!d)guard(action)};return n
 };
 const buttons=paths.map((path,k)=>{
  const n=btn(['Move','Rotate','Scale','Options'][k],null,titles[k],()=>{
   if(k===3){options.hidden=!options.hidden;sync();return}
   if(tool===modes[k]&&enabled&&!adjust)enabled=false;
   else{enabled=true;tool=modes[k]}
   adjust=false;dismiss();refresh()
  });
  n.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
  if(k<3){n.append(el('span',labels[k]));n.setAttribute('aria-keyshortcuts',String(k+6))}
  toolrow.append(n);return n
 });
 const angle=el('select'),uv=el('input'),lockLabel=el('label'),angleLabel=el('label');
 angle.id='bgzStep';angle.setAttribute('aria-label','角度吸附');
 for(const n of [5,15,45,0])angle.add(new Option(n?n+'°':'自由',String(n)));
 angle.value='15';angleLabel.append(el('span','角度吸附'),angle);
 uv.type='checkbox';uv.id='bgzUV';uv.onchange=()=>{Advanced.uvLock=uv.checked};lockLabel.append(uv,el('span','锁定 UV'));
 const pivots=el('div',null,'gzPivots');
 const reset=btn('Reset','选区中心','还原选区中心',()=>setPivot(null));
 const base=btn('Base','底面中心','把轴心放到选区底面中心',()=>{
  const a=B.bounds(selected());setPivot([a.center[0],a.center[1],a.lo[2]])
 });
 const custom=btn('Custom','拖动轴心','用移动手柄调整旋转和缩放的轴心',()=>{
  adjust=true;enabled=true;dismiss();refresh()
 });
 pivots.append(reset,base,custom);
 const hint=el('small','按住 Alt 暂停吸附。再点当前工具可隐藏手柄。');
 options.append(angleLabel,lockLabel,pivots,hint);
 const pivotDone=btn('Done','完成轴心','完成轴心调整 · Enter',()=>{adjust=false;dismiss();refresh()});
 toolrow.append(pivotDone);
 function dismiss(focus=true){
  if(!options.hidden)options.hidden=true;
  buttons[3].setAttribute('aria-expanded','false');
  if(focus)v3.focus({preventScroll:true})
 }
 function setPivot(p){center=p;adjust=false;enabled=true;dismiss();refresh()}
 function sync(){
  buttons.forEach((n,k)=>{
   if(k<3){
    n.classList.toggle('active',enabled&&!adjust&&tool===modes[k]);
    n.setAttribute('aria-pressed',String(n.classList.contains('active')))
   }else{
    n.classList.toggle('active',!options.hidden);n.setAttribute('aria-expanded',String(!options.hidden))
   }
  });
  pivotDone.hidden=!adjust;uv.checked=Advanced.uvLock;
  reset.classList.toggle('active',!center&&!adjust);custom.classList.toggle('active',adjust);
  dock.classList.toggle('gzCompact',v3.clientWidth<420||v3.clientHeight<270);
  dock.classList.toggle('gzSmall',v3.clientHeight<243);
  dock.classList.toggle('gzAdjust',adjust);
  dock.style.setProperty('--gz-height',v3.clientHeight+'px');
  dock.style.setProperty('--gz-width',v3.clientWidth+'px')
 }
 function available(){
  return !!ren&&!!cam2&&!$('bench').hidden&&!inspection&&!Preview13?.immersive&&!Preview13?.busy&&
   !Flight.active&&!Quick14?.opened&&!Workbench16.menuOpen&&!DimensionUI14?.editing&&!boxMode&&mode==='select'&&
   !pending&&!poly&&!Cut107.pending&&!directTool?.enabled&&!surfaceTool?.enabled&&!b('push3').classList.contains('active')&&
   b('lpMenu13')?.hidden&&!b('directTools')?.parentElement.classList.contains('expanded')&&
   v3.clientWidth>0&&v3.clientHeight>0&&selIds.length>0
 }
 function eligible(list){
  return list.length&&list.every(it=>visibleItem(it)&&!Locked16.has(it.id)&&
   (isolated?isolated.includes(it.id):it.point||!(hiddenShell&&shell(it)||isTrigger(it))))
 }
 function hide(){
  if(!dock.hidden){dock.hidden=true;host.classList.remove('gzVisible');dismiss(false)}
  layer.hidden=true;meter.hidden=true;frame=null;setHot(null)
 }
 function setHot(h){
  const changed=h?.id!==hot?.id;hot=h;
  if(changed||d){
   v3.classList.toggle('gzHot',!!hot);
   if(!d&&frame)drawFrame()
  }
 }
 const sub=(p,q)=>[p[0]-q[0],p[1]-q[1]],plus=(p,q,f=1)=>[p[0]+q[0]*f,p[1]+q[1]*f];
 const dot=(p,q)=>p[0]*q[0]+p[1]*q[1],cross=(p,q)=>p[0]*q[1]-p[1]*q[0],mag=p=>Math.hypot(...p);
 const scale=(v,s)=>[v[0]*s,v[1]*s],normal=v=>scale(v,1/(mag(v)||1));
 const mixed=(u,v,theta)=>plus(scale(u,Math.cos(theta)),v,Math.sin(theta));
 const solve=(v,u,w)=>[cross(v,w)/cross(u,w),cross(u,v)/cross(u,w)];
 const gap=(p,a,b)=>{
  const ab=sub(b,a),t=ct(dot(sub(p,a),ab)/(dot(ab,ab)||1),0,1);
  return mag(sub(p,plus(a,ab,t)))
 };
 // Camera-space derivative at the pivot. Constant pixel length keeps even
 // very small blocks editable. Use the frozen basis for an entire gesture.
 function project(origin,kind){
  const w=v3.clientWidth,h=v3.clientHeight,p=new T.Vector3(...origin).applyMatrix4(cam2.matrixWorldInverse),z=-p.z;
  if(z<cam2.near||z>cam2.far)return null;
  const focal=h/(2*Math.tan(cam2.fov*Math.PI/360)),unit=focal/z,c=[w/2+p.x*unit,h/2-p.y*unit];
  if(!d&&(c[0]<0||c[1]<0||c[0]>w||c[1]>h))return null;
  const m=cam2.matrixWorld.elements;
  const basis=axis.map(a=>[m[a]+p.x/z*m[a+8],-m[a+4]-p.y/z*m[a+8]]);
  const length=ct(Math.min(w,h-60)*.29,44,94),r=length*.86,handles=[];
  if(kind==='rotate'){
   for(const a of axis){
    const u=basis[(a+1)%3],v=basis[(a+2)%3],pts=[];
    for(let i=0;i<=96;i++){
     const theta=i*Math.PI/48;
     const near=m[8+(a+1)%3]*Math.cos(theta)+m[8+(a+2)%3]*Math.sin(theta)>0;
     pts.push({p:plus(c,mixed(u,v,theta),r),near,theta})
    }
    handles.push({id:'r'+a,a,u,v,pts})
   }
  }else{
   const dirs=basis.map((v,a)=>mag(v)<.125?normal([[1,1],[-1,1],[1,-1]][a]):normal(v));
   // A foreshortened pair can point in exactly the same screen direction.
   // Separate only their tips. The drag remains constrained to a world axis.
   for(let a=0;a<3;a++)for(let j=0;j<a;j++)if(dot(dirs[a],dirs[j])>.93){
    const sign=cross(dirs[j],dirs[a])<0?-1:1,u=dirs[j];
    dirs[a]=mixed(u,[-u[1],u[0]],sign*.48)
   }
   if(kind==='move'||kind==='pivot')for(const a of axis){
    const i=(a+1)%3,j=(a+2)%3,u=basis[i],v=basis[j];
    if(Math.abs(cross(u,v))<.22||Math.abs(cross(dirs[i],dirs[j]))<.42){
     // If a plane is nearly edge-on, a diamond in the largest open sector
     // controls its two coordinates as screen-horizontal and screen-vertical.
     const cand=Array.from({length:24},(_,k)=>[Math.cos(k*Math.PI/12),Math.sin(k*Math.PI/12)]);
     const distance=p=>Math.min(...dirs.map(q=>mag(sub(p,q))),...handles.map(t=>mag(sub(p,normal(sub(t.corners[0],c))))));
     const direction=cand.sort((p,q)=>distance(q)-distance(p))[0];
     const mid=plus(c,direction,length*.53);
     const corners=[[0,-10],[10,0],[0,10],[-10,0]].map(x=>plus(mid,x));
     handles.push({id:'p'+a,a,i,j,u:[1,0],v:[0,-1],corners,edge:true});continue
    }
    const x=dirs[i],y=dirs[j],l=length*.24,t=l+ct(length*.23,12,19);
    const corners=[[l,l],[t,l],[t,t],[l,t]].map(([f,g])=>plus(plus(c,x,f),y,g));
    handles.push({id:'p'+a,a,i,j,u,v,corners})
   }
   for(const a of axis){
    const dir=dirs[a],end=plus(c,dir,length);
    handles.push({id:'a'+a,a,dir,end,base:plus(c,dir,11),span:Math.max(.32,mag(basis[a]))})
   }
   if(kind==='scale')handles.push({id:'all',end:c})
  }
  return {w,h,c,r,unit,kind,handles,origin}
 }
 function find(p,f=frame){
  if(!f)return null;
  let best=null,min=8;
  for(const h of f.handles){
   if(h.id==='all'&&Math.max(...sub(p,f.c).map(Math.abs))<=10)return h;
   if(h.pts){
    for(let i=1;i<h.pts.length;i++){
     const {p:q,near,theta}=h.pts[i],prev=h.pts[i-1].p;
     const distance=gap(p,prev,q)+(near?0:1.4);
     if(distance<min){min=distance;best={...h,theta}}
    }
   }else if(h.corners){
    const side=h.corners.map((v,i)=>cross(sub(h.corners[(i+1)%4],v),sub(p,v)));
    if(side.every(x=>x>=0)||side.every(x=>x<=0))return h
   }else if(h.base){
    const distance=gap(p,h.base,h.end);
    if(distance<min){min=distance;best=h}
   }
  }
  return best
 }
 function drawFrame(){
  if(!frame)return;
  const {w,h,c,handles,kind,r}=frame,ratio=Math.min(devicePixelRatio||1,2);
  if(paint.width!==Math.round(w*ratio)||paint.height!==Math.round(h*ratio)){
   paint.width=Math.round(w*ratio);paint.height=Math.round(h*ratio)
  }
  ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);
  ctx.lineCap='round';ctx.lineJoin='round';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 12px system-ui,sans-serif';
  const path=(pts,close=false)=>{
   ctx.beginPath();pts.forEach((p,i)=>ctx[i?'lineTo':'moveTo'](...p));if(close)ctx.closePath()
  };
  const stroke=(t,width)=>{ctx.strokeStyle=t;ctx.lineWidth=width;ctx.stroke()};
  const fill=t=>{ctx.fillStyle=t;ctx.fill()};
  const tint=x=>(d?.handle||hot)?.id===x.id?accent:colors[x.a];
  const label=(p,a,t)=>{
   ctx.lineWidth=3;ctx.strokeStyle=ink;ctx.strokeText(names[a],...p);ctx.fillStyle=t;ctx.fillText(names[a],...p)
  };
  if(kind==='rotate'){
   for(const front of [false,true])for(const handle of handles){
    const {pts}=handle;
    ctx.beginPath();
    for(let j=1;j<pts.length;j++)if(pts[j].near===front){
     ctx.moveTo(...pts[j-1].p);ctx.lineTo(...pts[j].p)
    }
    const t=tint(handle);
    ctx.globalAlpha=front?1:.55;stroke(ink,front?4.8:3.4);stroke(t,t===accent?3.6:front?2.6:1.5)
   }
   ctx.globalAlpha=1;
   for(const h of handles){
    // Choose a part of each ring not occluded by another ring.
    let q=null,score=-1;
    for(let j=0;j<96;j+=4){
     const point=h.pts[j];let s=100;
     for(const other of handles)if(other!==h)for(let k=0;k<96;k+=3)s=Math.min(s,mag(sub(point.p,other.pts[k].p)));
     s+=point.near?5:0;
     if(s>score){score=s;q=point.p}
    }
    if(q)label(plus(q,normal(sub(q,c)),11),h.a,tint(h))
   }
   if(d?.kind==='rotate'&&Number.isFinite(d.theta)){
    const {u,v}=d.handle,from=plus(c,mixed(u,v,d.initial),r),to=plus(c,mixed(u,v,d.initial+(d.op?.amount||0)*Math.PI/180),r);
    path([from,c,to]);stroke(ink,3);stroke(accent,1.6)
   }
  }else for(const handle of handles){
   const {a,dir,end,corners}=handle,t=tint(handle);
   if(corners){path(corners,true);fill(t+'88');stroke(ink,3);stroke(t,1.5)}
   if(dir){
    path([c,end]);stroke(ink,5);stroke(t,t===accent?3.7:2.6);
    const side=[-dir[1],dir[0]],base=plus(end,dir,-11);
    if(kind==='scale'){ctx.beginPath();ctx.rect(end[0]-5,end[1]-5,10,10)}
    else path([plus(end,dir,2),plus(base,side,5.5),plus(base,side,-5.5)],true);
    stroke(ink,3);fill(t);label(plus(end,dir,14),a,t)
   }
  }
  ctx.beginPath();
  if(kind==='scale')ctx.rect(c[0]-6,c[1]-6,12,12);else ctx.arc(...c,kind==='pivot'?6:4,0,Math.PI*2);
  stroke(ink,3);fill(kind==='pivot'||(d?.handle||hot)?.id==='all'?accent:'#f7fafc')
 }
 function refresh(){
  const key=selIds.join(',');
  if(!token||token.project!==projectKey14||token.key!==key||token.rev!==revision){
   token={project:projectKey14,key,rev:revision};center=null;adjust=false;hot=null;
   if(d){cancelGesture();return}
  }
  if(!available()){if(d)cancelGesture();return hide()}
  const list=d?.list||selected();
  if(!eligible(list)){if(d)cancelGesture();return hide()}
  const onlyPoint=list.length===1&&list[0].point;
  if(onlyPoint){tool='move';adjust=false}
  buttons[1].disabled=buttons[2].disabled=onlyPoint;
  const kind=adjust?'pivot':tool,box=d?.box||B.bounds(list);
  const origin=d?.at||(kind==='move'?box.center:center||box.center);
  const f=project(origin,kind);
  if(!f&&!d&&!center)return hide();
  if(dock.hidden){dock.hidden=false;host.classList.add('gzVisible')}sync();
  frame=enabled?f:null;layer.hidden=!frame;
  if(frame)drawFrame();else setHot(null);
  // Keep the numeric dimension editor reachable without covering the handles.
  const read=b('dim14');
  if(frame&&!d&&!read.hidden&&!DimensionUI14.editing){
   const [x,y]=frame.c,r=frame.r+37;
   const l=read.offsetLeft,t=read.offsetTop,w=read.offsetWidth,h=read.offsetHeight;
   if(l<x+r&&l+w>x-r&&t<y+r&&t+h>y-r){
    const edge=frame.h-44-h;
    const sy=y+r<edge?y+r:y-r-h>42?y-r-h:y<frame.h*.5?edge:42;
    read.style.top=Math.max(42,Math.round(sy))+'px';
    const minX=dock.classList.contains('gzSmall')?6:Math.min(12+dock.offsetWidth,frame.w-w-5);
    const off=Math.abs(sy+h/2-y)<r+h/2;
    read.style.left=ct(off?frame.w-w-7:l,Math.max(5,minX),Math.max(5,frame.w-w-5))+'px'
   }
  }
  if(adjust&&!d&&frame)showMeter(tr('轴心')+'   '+origin.map(round).join('   ')+' u');
  else if(!d)meter.hidden=true
 }
 function showMeter(text,error=false){
  if(meter.textContent!==text)meter.textContent=text;
  meter.classList.toggle('error',error);meter.hidden=false;
  const h=v3.clientHeight,y=frame?.c[1]||h/2;
  meter.style.top=(y<h*.46?Math.max(42,h-meter.offsetHeight-46):43)+'px'
 }
 // Cache only selected triangles. During preview, keep the real document,
 // undo stack, original UVs and the unselected portion of each batch intact.
 function captureMeshes(list){
  const ids=new Set(list.map(it=>it.id)),batches=[],points=[];
  for(const mesh of model.children){
   const {ids:faces,assetId}=mesh.userData;
   if(assetId!=null&&ids.has(assetId))points.push({mesh,assetId,base:mesh.position.clone()});
   if(!faces)continue;
   const {position,normal,uv}=mesh.geometry.attributes,parts=[];
   for(let i=0;i<faces.length;i++){
    const [id,face]=faces[i];if(!ids.has(id))continue;
    const tex=material(items[id].g.fs[face].tex);
    parts.push({id,face,start:3*i,width:tex?.w||128,height:tex?.h||128,
     original:position.array.slice(9*i,9*i+9),uv:uv.array.slice(6*i,6*i+6),n:normal.array.slice(9*i,9*i+9)})
   }
   if(parts.length)batches.push({mesh,parts,position,normal,uv,cull:mesh.frustumCulled})
  }
  return {model,batches,points}
 }
 function patchMeshes(plan){
  if(!d.cache&& !plan)return;
  if(d.cache?.model!==model)d.cache=captureMeshes(d.list);
  for(const {mesh,parts,position,normal,uv,cull} of d.cache.batches){
   mesh.frustumCulled=plan?false:cull;
   for(const part of parts){
    const {id,face,start,original,width,height}=part;
    if(!plan){
     position.array.set(original,start*3);normal.array.set(part.n,start*3);uv.array.set(part.uv,start*2);continue
    }
    const f=preview.get(id).g.fs[face],a=f.axes,o=plan.origin,m=plan.matrix,t=plan.translation;
    for(let j=0;j<3;j++){
     const x=original[3*j]-o[0],y=original[3*j+1]-o[1],z=original[3*j+2]-o[2];
     const p=m.map((row,k)=>row[0]*x+row[1]*y+row[2]*z+o[k]+t[k]);
     position.setXYZ(start+j,...p);normal.setXYZ(start+j,...f.n);
     if(!plan.lock)uv.setXY(start+j,(vec.dot(p,a.slice(0,3))/a[9]+a[3])/width,1-(vec.dot(p,a.slice(4,7))/a[10]+a[7])/height)
    }
   }
   position.needsUpdate=normal.needsUpdate=true;
   if(!plan?.lock)uv.needsUpdate=true
  }
  for(const {mesh,assetId,base} of d.cache.points){
   mesh.position.copy(base);
   if(plan){
    const q=preview.get(assetId).g.center,p=items[assetId].g.center;
    mesh.position.set(...q.map((x,i)=>x-p[i]+base.getComponent(i)))
   }
  }
 }
 function updateView(plan){
  if(plan===d.plan&&plan==null&&!preview)return;
  preview=plan?new Map(plan.items.map(it=>[it.id,it])):null;
  patchMeshes(plan);d.plan=plan;draw();highlight()
 }
 const quantize=(v,step)=>step?+(Math.round(v/step)*step).toFixed(6):round(v);
 function theta(h,p,f){
  const v=sub(p,f.c);
  if(mag(v)<5||Math.abs(cross(h.u,h.v))<.13)return null;
  const [x,y]=solve(v,h.u,h.v);return Math.atan2(y,x)
 }
 function operation(p,fine){
  const {frame:f,handle:h,kind,box,origin,lock}=d;
  const v=sub(p,d.from),step=fine?0:d.grid;
  if(!d.moved&&mag(v)<2)return null;
  d.moved=true;
  if(kind==='rotate'){
   const now=theta(h,p,f);
   if(d.tangent){
    d.turn=dot(v,d.tangent)/f.r
   }else if(now!=null){
    d.turn+=Math.atan2(Math.sin(now-d.theta),Math.cos(now-d.theta));
    d.theta=now
   }
   const amount=quantize(d.turn*180/Math.PI,fine?0:d.step);
   return {kind,axis:h.a,amount,origin,lock}
  }
  if(kind==='scale'){
   const uniform=h.id==='all',side=uniform?Math.max(...box.size):box.size[h.a];
   if(!(side>1e-6))bad('这个方向没有可缩放的尺寸。');
   const delta=uniform?side*(Math.exp((v[0]-v[1])/155)-1):dot(v,h.dir)/f.unit/h.span;
   const factor=(side+quantize(delta,step))/side;
   if(factor<=0)bad('缩放不能穿过轴心，请往回拖。');
   return {kind,factors:axis.map(a=>uniform||a===h.a?factor:1),origin,lock}
  }
  const delta=[0,0,0];
  if(h.corners){
   const [a,b]=solve(v,h.u,h.v);delta[h.i]=quantize(a/f.unit,step);delta[h.j]=quantize(b/f.unit,step)
  }else delta[h.a]=quantize(dot(v,h.dir)/f.unit/h.span,step);
  return {kind,delta,lock}
 }
 function sample(p,fine){
  if(!d)return;
  if(!available()||token.rev!==revision||token.project!==projectKey14||token.key!==selIds.join(',')||
    v3.clientWidth!==d.frame.w||v3.clientHeight!==d.frame.h||d.list.some(it=>items[it.id]!==it)){
   cancelGesture();return
  }
  try{
   const op=operation(p,fine);
   if(!op)return;
   const key=JSON.stringify(op);if(key===d.key&&!d.error)return;
   d.key=key;d.error=null;d.op=op;
   const zero=op.delta?op.delta.every(x=>!x):op.factors?op.factors.every(x=>Math.abs(x-1)<1e-8):op.amount%360===0;
   d.at=op.delta?d.origin.map((v,i)=>v+op.delta[i]):d.origin;
   if(op.kind==='pivot'){
    if(d.at.some(x=>Math.abs(x)>4095.01))bad('轴心必须在 ±4095 u 范围内。');
    d.nextCenter=d.at;refresh();showMeter(tr('轴心')+'   '+d.at.map(round).join('   ')+' u');return
   }
   const plan=zero?null:Transform170.plan(d.list,op);
   updateView(plan);
   let text;
   if(op.delta)text=axis.map(i=>names[i]+' '+(op.delta[i]>0?'+':'')+op.delta[i]).join('   ')+' u';
   else if(op.factors)text=(d.handle.id==='all'?tr('等比'):names[d.handle.a])+'  '+round(op.factors[d.handle.a??0]*100)+'%    '+(plan?.box||d.box).size.map(round).join(' × ')+' u';
   else text=names[op.axis]+'   '+(op.amount>0?'+':'')+op.amount+'°   ·   '+(fine||!d.step?tr('自由'):d.step+'°');
   showMeter(text)
  }catch(err){
   d.error=err.message;d.at=d.origin;d.op=null;d.nextCenter=null;updateView(null);refresh();showMeter(d.error,true)
  }
 }
 function start(e){
  if(e.button!==0||e.shiftKey||e.ctrlKey||e.metaKey||d||!frame||!available())return false;
  const p=loc(e,v3),handle=find(p);if(!handle)return false;
  const list=selected();if(!eligible(list))return false;
  const f=frame;
  d={frame:f,kind:f.kind,handle,from:p,pointer:e.pointerId,origin:f.origin.slice(),at:f.origin.slice(),box:B.bounds(list),list,
   grid:+b('snap').value,lock:Advanced.uvLock,step:+angle.value,turn:0,initial:0,plan:null,custom:center?.slice()};
  if(f.kind==='rotate'){
   const a=theta(handle,p,f);
   d.theta=d.initial=a??handle.theta;
   if(a==null){
    let tangent=mixed(handle.u,handle.v,d.initial+Math.PI*.5);
    if(mag(tangent)<.16)tangent=[1,0];
    d.tangent=normal(tangent)
   }
  }
  hot=handle;dismiss(false);dock.classList.add('gzBusy');v3.classList.add('gzDragging');
  DimensionUI14.refresh();refresh();return true
 }
 function move(e){
  if(!d){
   if(orbitPointer==null&&frame&&e.buttons===0)setHot(find(loc(e,v3)));
   return false
  }
  if(e.pointerId!==d.pointer)return true;
  d.mouse=loc(e,v3);d.fine=e.altKey;
  if(!raf)raf=requestAnimationFrame(()=>{raf=0;if(d)sample(d.mouse,d.fine)});
  return true
 }
 function release(){
  cancelAnimationFrame(raf);raf=0;
  const done=d;patchMeshes(null);preview=null;d=null;hot=null;
  v3.classList.remove('gzHot','gzDragging');dock.classList.remove('gzBusy');meter.hidden=true;
  return done
 }
 function cancel(){
  if(!d)return;
  const done=release();
  if(done.plan){draw();highlight()}else{DimensionUI14.refresh();refresh()}
 }
 function commit(done){
  const {plan,op,handle:h,custom:fixed,list}=done;
  if(op.kind==='scale'){
   edit(()=>Transform170.apply(plan),UKSI18N.message('已缩放选区，尺寸为 {0} u。',plan.box.size.map(round).join(' × ')));
   if(list.length===1&&!fixed&&h.a!=null)MacroUI14.resize(list[0],{axis:h.a,value:plan.box.size[h.a],anchor:'center',rows:plan.items[0].lines});
   else if(MacroUI14.recording){MacroUI14.stop();msg('这次缩放未录入，录制已暂停。录制时请对单个固体使用中心单轴缩放。',true)}
  }else{
   const command=op.kind==='move'?op:{...op,kind:'angle',origin:fixed||null};
   Repeat112.commitPreview(command,plan)
  }
  if(fixed)center=op.delta?fixed.map((v,i)=>v+op.delta[i]):fixed
 }
 function finish(e){
  if(!d||d.pointer!==e.pointerId)return false;
  sample(loc(e,v3),d.fine);
  if(!d)return true;
  const done=release();
  if(done.error)msg(done.error,true);
  else if(done.kind==='pivot'&&done.nextCenter)center=done.nextCenter;
  else if(done.plan)guard(()=>commit(done));
  if(done.plan&&!done.error&&token?.rev===revision&&items[done.list[0].id]===done.list[0]){draw();highlight()}
  DimensionUI14.refresh();refresh();return true
 }
 function key(e){
  if(e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||dock.hidden||!available())return false;
  const n=['Digit6','Digit7','Digit8','Digit9'].indexOf(e.code);
  if(e.key==='Escape'&&(!options.hidden||adjust)){if(options.hidden)adjust=false;dismiss()}
  else if(e.key==='Enter'&&adjust){adjust=false;dismiss()}
  else if(n>=0){
   if(n===3)enabled=!enabled;
   else if(!buttons[n].disabled){tool=modes[n];enabled=true}
   adjust=false;dismiss()
  }else return false;
  e.preventDefault();refresh();return true
 }
 function fineKey(e){
  if(!d||e.key!=='Alt')return;
  const next=e.type==='keydown';
  if(d.fine===next)return;
  d.fine=next;
  if(d.mouse)sample(d.mouse,next);
 }
 window.addEventListener('keydown',fineKey,true);
 window.addEventListener('keyup',fineKey,true);
 host.addEventListener('pointerleave',()=>{if(!d)setHot(null)});
 v3.addEventListener('pointerleave',()=>{if(!d)setHot(null)});
 document.addEventListener('pointerdown',e=>{if(!options.hidden&&!dock.contains(e.target)){dismiss(false);sync()}},true);
 options.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();dismiss();sync()}});
 const watcher=new MutationObserver(refresh);
 for(const node of [host,b('box3'),b('push3'),b('lpMenu13'),b('directTools')?.parentElement,$('bench'),b('quick14'),host.querySelector('.dimEdit14'),...q('[data-mode]')]){
  if(node)watcher.observe(node,{attributes:true,attributeFilter:['class','hidden']})
 }
 return {start,move,finish,cancel,refresh,key,hit:e=>find(loc(e,v3)),get dragging(){return !!d},get preview(){return preview},
  get mode(){return enabled?adjust?'pivot':tool:'off'},get pivot(){return center?.slice()||null}}
})();
