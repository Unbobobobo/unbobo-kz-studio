// Selection and geometry stay immutable until the entire gesture passes validation.
const Vertex107UI=(()=>{
 'use strict';
 const V=Vertex107;
 let cache;
 function data(v){
  const list=selected();
  if(!cache||cache.rev!==revision||cache.list.length!==list.length||cache.list.some((it,j)=>it!==list[j])){
   cache={rev:revision,list,planes:[]};
   try{cache.top=V.topology(list)}catch(e){cache.error=e.message}
  }
  if(!cache.top)return cache;
  cache.planes[v.j]??=V.project(cache.top,v.ax);
  return cache
 }
 function available(h,v){return h.kind!=='edge'||h.span*v.z>=20}
 function start(e,v,p,d){
  const state=data(v);if(state.error)bad(state.error);
  let hit,near=9;
  for(const h of state.planes[v.j]){
   if(!available(h,v))continue;
   const dist=Math.hypot(...S.sub(xy(v,h.pos),p));
   if(dist<near||dist===near&&h.kind==='point'){hit=h;near=dist}
  }
  if(!hit)bad('请拖动紫色圆点或橙色边中点。相邻点太近时，请放大视图。');
  const nodes=V.pick(state.top,hit,e),count=V.owners(nodes).size,label=hit.kind==='edge'?'整边':'顶点';
  drag={...d,type:'vertex',hit,nodes,label,count,rev:revision,order:selIds.join(','),locked:Advanced.uvLock};
  msg(label+' · '+count+' 块固体 · '+names[v.ax[2]]+' = '+[...new Set(nodes.map(n=>round(n.p[v.ax[2]])))].join(' / ')+' u。拖动预览，Esc 取消。');
  dragPaint();highlight()
 }
 function move(d,a,p){
  const v=d.v,isEdge=d.hit.kind==='edge',moved=Math.hypot(...S.sub(p,d.p))>2;
  // Snap the translation, not the midpoint itself. Endpoints stay on their
  // original grid even when the midpoint lies halfway between two cells.
  const step=!moved?[0,0]:isEdge&&!d.snapHit?[snap((p[0]-d.p[0])/v.z),snap((d.p[1]-p[1])/v.z)]:S.sub(a,d.hit.pos);
  const delta=place(v,step,0);
  if(d.step?.every((x,i)=>x===delta[i]))return;
  d.step=delta;d.jobs=[];d.problem='';
  try{
   d.jobs=V.preview(d.nodes,delta,d.locked);
   const sign=x=>(x>0?'+':'')+round(x);
   msg(d.label+' · '+d.count+' 块固体　'+names[v.ax[0]]+' '+sign(step[0])+' u　'+names[v.ax[1]]+' '+sign(step[1])+' u　'+(d.jobs.length?'松开应用，Esc 取消。':'尚未移动。'))
  }catch(err){d.problem=err.message;msg('无法应用 · '+d.problem,true)}
  if(drag===d)highlight()
 }
 function finish(d,a,p){
  if(revision!==d.rev||selIds.join(',')!==d.order)bad('选区已经变化，请重新拖动。');
  move(d,a,p);
  if(d.problem)bad('未修改地图 · '+d.problem);
  if(!d.jobs.length){msg('未移动'+d.label+'。');return}
  edit(()=>{V.apply(d.jobs);fi=-1},'已移动'+d.label+'，更新 '+d.jobs.length+' 块固体。按 Ctrl+Z 可整批撤销。')
 }
 function draw(v,ctx){
  if(mode!=='vertex')return;
  const state=data(v);if(state.error)return;
  const light=uksLightCanvas(),pal=light?editorColors.light:editorColors.dark;
  const d=drag?.type==='vertex'?drag:null,[u,w]=v.ax,to=p=>xy(v,[p[u],p[w]]);
  const tint=d?.problem?(light?'#bc2730':'#ff7277'):pal.vertexLine;
  ctx.save();ctx.lineJoin='round';
  if(d?.jobs?.length){
   ctx.strokeStyle=tint;ctx.lineWidth=1.5;ctx.setLineDash([5,3]);
   for(const job of d.jobs)for(const f of job.g.fs){
    ctx.beginPath();f.poly.forEach((p,i)=>ctx[i?'lineTo':'moveTo'](...to(p)));ctx.closePath();ctx.stroke()
   }
   ctx.setLineDash([])
  }
  for(const h of state.planes[v.j]){
   if(!available(h,v))continue;
   const [x,y]=xy(v,h.pos);
   if(x< -10||x>v.w+10||y< -10||y>v.h+10)continue;
   const linked=h.options.some(o=>o.links>1),point=h.kind==='point';
   ctx.fillStyle=point?pal.vertex:pal.vertexLine;ctx.strokeStyle=pal.vertexEdge;ctx.lineWidth=1.35;
   ctx.beginPath();if(point)ctx.arc(x,y,5,0,7);else ctx.rect(x-4,y-4,8,8);ctx.fill();ctx.stroke();
   if(linked){ctx.strokeStyle=pal.handleEdge;ctx.lineWidth=1.4;ctx.beginPath();ctx.arc(x,y,7.5,0,7);ctx.stroke()}
  }
  if(d){
   ctx.strokeStyle=ctx.fillStyle=tint;ctx.lineWidth=2.3;
   const moved=d.nodes.map(n=>S.add(n.p,d.step||[0,0,0]));
   if(d.hit.kind==='edge'){ctx.beginPath();ctx.moveTo(...to(moved[0]));ctx.lineTo(...to(moved[1]));ctx.stroke()}
   moved.forEach((p,j)=>{
    const [x,y]=to(p);ctx.beginPath();ctx.moveTo(...to(d.nodes[j].p));ctx.lineTo(x,y);ctx.stroke();ctx.fillRect(x-4,y-4,8,8)
   });
  }
  ctx.restore()
 }
 function draw3(group){
  if(drag?.type!=='vertex')return;
  const d=drag,vs=[],points=[],color=d.problem?0xff545b:0xffae42;
  for(const {g} of d.jobs||[])for(const f of g.fs)
   f.poly.forEach((p,k)=>vs.push(...p,...f.poly[(k+1)%f.poly.length]));
  for(const node of d.nodes){
   const to=S.add(node.p,d.step||[0,0,0]);
   vs.push(...node.p,...to);points.push(...to)
  }
  const style={color,depthTest:false,depthWrite:false,transparent:true,opacity:.97};
  const line=new T.LineSegments(geom3(vs),new T.LineBasicMaterial(style));
  const handles=new T.Points(geom3(points),new T.PointsMaterial({...style,size:8,sizeAttenuation:false}));
  line.renderOrder=80;handles.renderOrder=81;group.add(line,handles)
 }
 function weld(){
  const it=oneBrush(),pts=E.vertices(it.g),face=it.g.fs[fi],rev=revision;
  if(pts.length>96)bad('此物体超过 96 个顶点，请先分块。');
  if(pts.length<5)bad('此固体已只有四个顶点，不能继续焊接。');
  const list=el('div'),diagram=canvas(550,378),layout=el('div'),info=el('div',null,'note');
  const [lockLabel,lock]=check10('锁定 UV',Advanced.uvLock),dest=el('select');
  dest.id='bvWeldTarget';lock.id='bvWeldUV';list.id='bvWeldList';diagram.id='bvWeldDiagram';info.id='bvWeldInfo';
  info.setAttribute('role','status');
  list.style.cssText='display:grid;grid-auto-rows:minmax(27px,auto);gap:2px;align-content:start;max-height:min(34vh,232px);overflow:auto;padding:4px;border:1px solid var(--border);border-radius:6px';
  layout.style.cssText='display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px;align-items:start';
  diagram.style.cssText='display:block;width:100%;height:auto;max-height:34vh;border:1px solid var(--border);border-radius:6px;cursor:pointer';
  diagram.setAttribute('aria-label','固体预览，点击编号勾选顶点');
  const onFace=p=>face&&Math.abs(vec.dot(p,face.n)-face.d)<.01;
  const checks=pts.map((p,j)=>{
   const [label,x]=check10('#'+(j+1)+'　'+p.map(round).join('  '),!!onFace(p));
   label.style.cssText='font-family:Consolas,monospace;overflow-wrap:anywhere;cursor:pointer;min-width:0;padding:2px 6px';
   x.id='bvWeldPick'+j;x.onchange=update;list.append(label);return x
  });
  const ids=()=>checks.flatMap((x,i)=>x.checked?[i]:[]);
  const select=(txt,pred)=>wbtn(txt,()=>{checks.forEach((x,i)=>x.checked=!!pred(pts[i]));update()},'smallb');
  const controls=row10(select('顶层',p=>Math.abs(p[2]-it.g.hi[2])<.01),select('底层',p=>Math.abs(p[2]-it.g.lo[2])<.01),
   ...(face?[select('当前面',onFace)]:[]),select('清空',()=>false));
  const view=options10([['iso','立体'],['0','XY 俯视'],['1','XZ 正视'],['2','YZ 侧视']]);view.id='bvWeldView';
  controls.append(view);
  const config=row10(lab10('焊接到',dest),lockLabel);
  layout.append(list,diagram);
  const panel=wrap10(controls,layout,config,info);
  const target=()=>dest.value==='center'?null:Number(dest.value);
  let clicks=[];
  function renderWire(result){
   const ctx=diagram.getContext('2d'),ww=diagram.width,hh=diagram.height,light=uksLightCanvas();
   const axis=axes[+view.value],project=p=>axis?[p[axis[0]],-p[axis[1]]]:[p[0]-.62*p[1],.28*p[0]+.42*p[1]-p[2]];
   const projected=pts.map(project),lo=[0,1].map(j=>Math.min(...projected.map(p=>p[j]))),hi=[0,1].map(j=>Math.max(...projected.map(p=>p[j])));
   const scale=Math.min((ww-96)/Math.max(.001,hi[0]-lo[0]),(hh-88)/Math.max(.001,hi[1]-lo[1]));
   const to=p=>project(p).map((n,j)=>(n-(lo[j]+hi[j])/2)*scale+(j?hh:ww)/2);
   ctx.fillStyle=light?'#f5f8fd':'#111e2d';ctx.fillRect(0,0,ww,hh);
   function wire(g,tint,width){
    ctx.strokeStyle=tint;ctx.lineWidth=width;
    for(const f of g.fs){ctx.beginPath();f.poly.forEach((p,i)=>ctx[i?'lineTo':'moveTo'](...to(p)));ctx.closePath();ctx.stroke()}
   }
   wire(it.g,light?'#acbbce':'#567086',2);
   if(result){wire(I.geo(result.rows),light?'#14775a':'#58dfb4',4);const [x,y]=to(result.dest);
    ctx.strokeStyle=light?'#a45204':'#ffbf62';ctx.lineWidth=5;ctx.beginPath();ctx.arc(x,y,22,0,7);ctx.stroke()}
   clicks=pts.map(to);ctx.font='bold 19px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
   for(const [i,[x,y]] of clicks.entries()){
    ctx.fillStyle=checks[i].checked?'#7952c3':light?'#41556d':'#3c526e';ctx.beginPath();ctx.arc(x,y,15,0,7);ctx.fill();ctx.fillStyle='#fff';ctx.fillText(i+1,x,y+1)
   }
  }
  function update(){
   const chosen=ids(),last=dest.value||'center';
   dest.replaceChildren(new Option('所选点的中心','center'),...chosen.map(i=>new Option('顶点 #'+(i+1),String(i))));
   dest.value=chosen.includes(Number(last))?last:'center';
   let result;
   try{
    result=V.weld(it,chosen,target(),lock.checked);
    info.textContent='已选 '+chosen.length+' 点 · 焊接位置 '+result.dest.map(round).join(' / ')+' u · 剩余 '+result.count+' 个顶点。绿色为结果。';
    info.style.color='var(--light)'
   }catch(err){info.textContent=err.message;info.style.color=chosen.length<2?'var(--light)':'var(--gold)'}
   b('actions').lastElementChild.disabled=!result;renderWire(result)
  }
  diagram.onclick=e=>{
   const r=diagram.getBoundingClientRect(),x=(e.clientX-r.left)*diagram.width/r.width,y=(e.clientY-r.top)*diagram.height/r.height;
   const near=clicks.map(([px,py],i)=>[i,Math.hypot(px-x,py-y)]).filter(p=>p[1]<23).sort((a,b)=>a[1]-b[1]);
   if(!near.length)return;
   const overlap=near.filter(([,dist])=>dist-near[0][1]<.01);
   const i=(overlap.find(([j])=>!checks[j].checked)||overlap[0])[0];checks[i].checked=!checks[i].checked;update()
  };
  dest.onchange=lock.onchange=view.onchange=update;
  popup('顶点焊接','勾选同一固体的两个或多个顶点，或点图中的编号。其他固体不会跟随。',[['取消'],['确认焊接',()=>{
   if(revision!==rev||selected().length!==1||selected()[0]!==it)bad('选区已变化，请重新选择。');
   const chosen=ids(),result=V.weld(it,chosen,target(),lock.checked);
   edit(()=>{B.change(it,result.rows);fi=-1},'已将 '+chosen.length+' 个顶点焊接为一点，剩余 '+result.count+' 个顶点。');
   Advanced.uvLock=lock.checked
  }]],[panel]);wide10();b('actions').lastElementChild.id='bvWeldApply';update()
 }
 return {start,move,finish,draw,draw3,weld}
})();
function vertexStart(e,v,p,d){Vertex107UI.start(e,v,p,d)}
function vertexDraw(v,ctx){Vertex107UI.draw(v,ctx)}
