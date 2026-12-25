// Project the proposed Valve 220 mapping directly onto the visible geometry.
// The document, entity links, groups and selection stay untouched until release.
function createPaint114(D){
 'use strict';
 const P=Paint114,swatch=canvas(48),modes=['keep','fit','align'];
 let mode='keep',source=null,picker='',stroke=null,hover=null,preview=null,problem='',shown=null;
 swatch.id='bpaintSwatch';swatch.setAttribute('role','img');
 const sampleButton=wbtn('取材',()=>switchMode('sample'));sampleButton.id='bpaintSample';
 sampleButton.title='点一个可见面，吸取纹理和 UV。也可按住 Alt 单击';
 const buttons=modes.map((id,i)=>{
  const btn=wbtn(['保留 UV','贴合','对齐'][i],()=>switchMode(id));
  btn.id='bpaint'+['Keep','Fit','Align'][i];
  btn.title=['只换纹理，保留各面的偏移、缩放及方向','每个面贴满一张纹理，按纹理轴适配范围','先取样，再沿共面或相邻棱边对齐纹理。绕整块可能在背面留下接缝'][i];
  return btn
 });
 function mark(btn,on){btn.classList.toggle('active',on);btn.setAttribute('aria-pressed',String(on))}
 function panel(){
  const t=material(mat);
  if(source&&(source.tex!==mat||source.texture!==t||source.file!==file)){source=null;if(mode==='align')mode='keep'}
  if(t!==shown){
   shown=t;const g=swatch.getContext('2d');g.clearRect(0,0,48,48);
   if(t)g.drawImage(thumb(t),0,0,48,48)
  }
  swatch.title=mat+(t?' · '+t.w+' × '+t.h:' · 缺少纹理');
  swatch.setAttribute('aria-label','当前纹理 '+swatch.title);
  mark(sampleButton,!!picker);
  buttons.forEach((btn,i)=>mark(btn,modes[i]===(picker==='align'?'align':mode)));
  D.controls(swatch,sampleButton,...buttons)
 }
 function hint(){
  if(picker)return picker==='align'?'先点取对齐的参考面 · Esc 取消':'点取纹理和 UV · Esc 取消';
  if(!material(mat))return '缺少 '+mat+'，请重新选材或导入 WAD';
  if(!P.allowed(mat))return '请在纹理库选一张普通纹理';
  return mat+(mode==='align'?' · 拖过共面或相邻面 · Alt 换样':' · 点涂或拖刷 · Alt 取材 · Shift 整块')
 }
 function clear(){stroke=hover=preview=null;problem=''}
 function cancel(){clear();picker=''}
 function stop(){cancel();mode='keep';source=shown=null}
 function enter(){panel();D.status(hint(),!picker&&(!material(mat)||!P.allowed(mat)))}
 function switchMode(next){
  if(!D.active()||stroke)return;
  clear();
  if(next==='sample')picker=picker?'':'sample';
  else if(next==='align'&&!source)picker='align';
  else{mode=next;picker=''}
  enter();D.repaint();v3.focus({preventScroll:true})
 }
 function materialChanged(){cancel();enter();D.repaint()}
 function leave(){
  if(!stroke&&(hover||preview||problem)){clear();enter();D.repaint()}
 }
 function options(){return {mode,mat,texture:material(mat),sample:source}}
 function propose(targets,opts){
  problem='';preview=null;
  try{
   if(!opts.texture)bad('缺少 '+opts.mat+'，请重新选材或导入 WAD。');
   preview=P.preview(targets,opts)
  }catch(err){problem=err.message}
 }
 function hoverAt(e,h=D.hit(e)){
  if(!h){leave();return}
  const picking=!!(picker||e.altKey),whole=!picking&&e.shiftKey;
  if(hover?.face===h.face&&hover.picking===picking&&hover.whole===whole)return;
  hover={...h,picking,whole};problem='';preview=null;
  if(picking){
   if(!P.allowed(h.face.tex))problem='工具面不能作为取材来源。';
   else if(!material(h.face.tex))problem='缺少 '+h.face.tex+'，请先导入 WAD。';
   D.status(problem||'取材 · '+h.face.tex+' · 单击吸取纹理和 UV',!!problem)
  }else{
   propose([{it:h.it,index:whole?-1:h.index}],options());
   D.status(problem||(whole?'整块 · '+(preview?.count||0)+' 面将改变':hint()),!!problem)
  }
  D.repaint()
 }
 // Alt reveals the original surface immediately, even with a stationary mouse.
 function modifier(e){
  if(D.active()&&!stroke&&hover&&!e.repeat&&(e.key==='Alt'||e.key==='Shift'))hoverAt(e,hover)
 }
 window.addEventListener('keyup',modifier);
 function take(h){
  if(!h)bad('请点取一个可见的固体表面。');
  const copy=P.sample(h.it,h.index);
  if(!material(copy.tex))bad('缺少 '+copy.tex+'，请先导入配套 WAD。');
  if(mat!==copy.tex)invalidatePlan();
  mat=copy.tex;source={...copy,texture:material(mat),file};if(picker==='align')mode='align';
  cancel();inspect();tiles();enter();D.repaint();
  D.status('已取 '+mat+(mode==='align'?' · 拖过相邻面以对齐':' · 选「对齐」可沿边续贴'));
  msg('已从第 '+(h.it.id+1)+' 个固体吸取 '+mat+' 和 UV。')
 }
 function start(e){
  clear();
  const h=D.hit(e);
  if(picker||e.altKey){
   try{take(h)}catch(err){problem=err.message;D.status(problem,true);D.repaint()}
   return
  }
  if(!h){D.status('请从一个可见的固体表面起笔。',true);D.repaint();return}
  stroke={opts:options(),rev:revision,whole:e.shiftKey,targets:new Map(),last:null};
  extend(e,h)
 }
 function target(h){
  if(!h)return;
  const index=stroke.whole?-1:h.index,key=h.it.id+':'+index;
  if(!stroke.targets.has(key)){
   if(stroke.targets.size>=P.maxTargets){stroke.limit=true;return}
   stroke.targets.set(key,{it:h.it,index})
  }
 }
 function extend(e,first){
  const s=stroke,old=s.targets.size,x=e.clientX,y=e.clientY;
  // Do not brush objects hidden behind a toolbar or another pane during capture.
  const inside=(x,y)=>document.elementFromPoint(x,y)===v3;
  if(!first&&!inside(x,y)){s.last=null;return}
  if(s.last){
   const [a,b]=s.last,steps=Math.min(12,Math.ceil(Math.hypot(x-a,y-b)/8));
   if(!steps)return;
   for(let n=1;n<steps;n++){
    const clientX=a+(x-a)*n/steps,clientY=b+(y-b)*n/steps;
    if(inside(clientX,clientY))target(D.hit({clientX,clientY}))
   }
  }
  s.last=[x,y];
  const h=first||D.hit(e);
  target(h);
  if(s.limit){
   if(preview||!problem){preview=null;problem='本笔超过 '+P.maxTargets+' 个目标，请分几次刷。';D.status(problem,true);D.repaint()}
   return
  }
  const changed=s.targets.size!==old;
  if(!changed&&hover?.face===h?.face)return;
  hover=h;
  if(changed)propose([...s.targets.values()],s.opts);
  const skip=preview?.skipped?' · 跳过 '+preview.skipped+' 个工具面':'';
  D.status(problem||((s.whole?'整块 · ':'')+preview.count+' 面将改变'+skip+' · 松开应用 · Esc 取消'),!!problem);
  D.repaint()
 }
 function move(e){if(stroke)extend(e);else if(!e.buttons)hoverAt(e)}
 function finish(e){
  if(!stroke)return;
  extend(e);
  const s=stroke,plan=preview,err=problem;
  clear();
  if(s.rev!==revision||s.opts.mat!==mat||s.opts.texture!==material(mat))bad('地图或纹理已更改，已取消本笔。');
  if(!plan||!plan.count){
   const note=err?'本笔未应用 · '+err:plan?.skipped?'其余贴图相同，已保留工具面。':'这些面的贴图已相同。';
   D.status(note,!!err);msg(note,!!err);D.repaint();return
  }
  const note='已将 '+mat+' 刷到 '+plan.count+' 个面'+(plan.skipped?'，保留 '+plan.skipped+' 个工具面':'')+'。可一次撤销整笔。';
  edit(()=>P.apply(plan),note);MacroUI14.stroke(plan,s);
  D.status('已刷 '+plan.count+' 面 · '+mat+' · 可整笔撤销')
 }
 function draw3(group){
  const t=material(mat);
  if(preview?.faces.length&&t){
   const vs=[],uv=[];
   for(const {face:f} of preview.faces){
    const a=f.axes,u=a.slice(0,3),v=a.slice(4,7);
    for(let k=1;k+1<f.poly.length;k++)for(const p of [f.poly[0],f.poly[k],f.poly[k+1]]){
     vs.push(...p);uv.push((vec.dot(p,u)/a[9]+a[3])/t.w,1-(vec.dot(p,v)/a[10]+a[7])/t.h)
    }
   }
   const g=geom3(vs),tex=new T.CanvasTexture(thumb(t));
   tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
   g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
   const M=/LIGHT/.test(mat)?T.MeshBasicMaterial:T.MeshLambertMaterial;
   const mesh=new T.Mesh(g,new M({map:tex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetUnits:-3,polygonOffsetFactor:-1}));
   mesh.renderOrder=3;group.add(mesh)
  }
  if(hover){
   // Lift only the outline toward the eye to avoid coplanar depth flicker.
   const eye=cam2.position.toArray(),vs=[];
   const ps=hover.face.poly.map(p=>{
    const d=S.sub(eye,p),k=Math.min(.001,.35/Math.max(.001,Math.hypot(...d)));
    return p.map((x,i)=>x+d[i]*k)
   });
   ps.forEach((p,i)=>vs.push(...p,...ps[(i+1)%ps.length]));
   const edge=new T.LineSegments(geom3(vs),new T.LineBasicMaterial({color:problem?0xff6751:hover.picking?0xfcc661:0x88ffe4,transparent:true,depthWrite:false}));
   edge.renderOrder=4;group.add(edge)
  }
 }
 return {enter,start,move,finish,cancel,stop,draw3,leave,materialChanged,key:modifier,get pending(){return !!(stroke||picker)}}
}
