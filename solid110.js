// Immutable Valve 220 modeling. A preview owns the same rows later committed by
// the editor. Do not use Build.change/affine here: those also move scene tags.
const Solid110=(()=>{
 'use strict';
 const I=IO,B=Build,A=Advanced,E=EditTools,{dot,cross,sub,avg}=SolidKit,{add}=Studio;
 const MAX_ITEMS=64,MAX_PARTS=512,MAX_COUNT=64,EPS=1e-5,xyz=[[1,0,0],[0,1,0],[0,0,1]];
 const fail=s=>{throw Error(s)},mul=(p,k)=>p.map(x=>x*k),len=p=>Math.hypot(...p);
 const unit=p=>len(p)>1e-8?mul(p,1/len(p)):fail('边或面已退化，无法确定建模方向。');
 const at=(p,n,t)=>add(p,mul(n,t)),inside=(n,p,f)=>dot(n,p)-f;
 const blocked=t=>t===Studio.MARK||/^(?:ORIGIN|BOUNDINGBOX|BEVEL|BEVELBRUSH)$/i.test(t);
 const uniform=t=>/^(?:!|\*|CLIP|SKY$|AAATRIGGER$|CONTENT|CURRENT)/i.test(t);
 function number(x,name,min=1,signed=false){
  const size=signed?Math.abs(x):x;
  if(!Number.isFinite(x)||size<min||size>8190)fail(name+(signed?'的绝对值':'')+'须为 '+min+'–8190 u。');
  return x
 }
 function axis(x){if(![0,1,2].includes(x))fail('请选择 X、Y 或 Z 轴。');return x}
 function count(x){if(!Number.isInteger(x)||x<2||x>MAX_COUNT)fail('数量须为 2–'+MAX_COUNT+' 的整数。');return x}
 function selectedFace(g,index){
  if(!Number.isInteger(index)||!g.fs[index])fail('请先在 3D 视图中单击要操作的面。');
  return g.fs[index]
 }
 function texture(g,o,base){
  const t=g.fs[0].tex;
  if(uniform(t)&&g.fs.every(f=>f.tex===t))return t;
  const mat=I.material(o.mat??base?.tex??t);
  if(blocked(mat)||uniform(mat)&&mat!==base?.tex)fail('请选择常规纹理作为新切面材质。');
  return mat
 }
 // Long defining vectors keep serialized sloping planes stable even near ±4095.
 function plane(n,p){
  n=unit(n);
  let k=0;
  for(let j=1;j<3;j++)if(Math.abs(n[j])<Math.abs(n[k]))k=j;
  const u=unit(cross(xyz[k],n)),v=cross(n,u);
  return [at(p,u,128),p,at(p,v,128)]
 }
 function moved(f,shift,lock){
  const axes=f.axes.slice();
  if(lock)for(const k of [0,4])axes[k+3]-=dot(shift,axes.slice(k,k+3))/axes[k===0?9:10];
  return I.line(f.points.map(p=>add(p,shift)),f.tex,axes)
 }
 function validate(g){
  if([...g.lo,...g.hi].some(x=>!Number.isFinite(x)||Math.abs(x)>4095.01))fail('几何超出 ±4095 u 范围，请调整距离或位置。');
  const pts=E.vertices(g),edges=new Map();
  if(g.fs.some(f=>f.poly.length<3))fail('有表面消失或退化，请减小数值或先切割。');
  for(const f of g.fs){
   if(!A.validAxes(f.axes,f.n))fail('存在无效的纹理轴，请检查贴图。');
   if(pts.some(p=>inside(f.n,p,f.d)>.004))fail('切线太靠近原边，无法稳定生成凸体。请调整数值。');
   const ids=f.poly.map(p=>pts.findIndex(q=>len(sub(p,q))<.01));
   for(let i=0;i<ids.length;i++){
    const a=ids[i],b=ids[(i+1)%ids.length];
    if(a<0||b<0||len(sub(pts[a],pts[b]))<.09999)fail('结果包含极短边，请调整数值。');
    const key=Math.min(a,b)*pts.length+Math.max(a,b);
    edges.set(key,(edges.get(key)||0)+1)
   }
  }
  if(pts.length<4||pts.length-edges.size+g.fs.length!==2||[...edges.values()].some(n=>n!==2)||A.volume(g)<1e-4)
   fail('无法形成封闭凸体，请检查形状并调整参数。');
  return g
 }
 function checked(rows,budget){
  const n=rows.length;
  if(n<4||n>128)fail('单个固体需要 4–128 个有效面，请简化轮廓。');
  budget.cost+=n*(n-1)*(n-2)/6;
  if(budget.cost>1500000)fail('几何过于复杂，请减少分段或分批操作。');
  let g;try{g=I.geo(rows)}catch{fail('当前尺寸无法形成有效固体，请减小数值或改变方向。')}
  return validate(g)
 }
 function closeVolume(a,b){
  if(!Number.isFinite(b)||Math.abs(a-b)>Math.max(.003,Math.abs(a)*.00003))fail('几何体积校验未通过，请调整数值。')
 }
 // Split against one oriented plane. Keep the original line, including its UV,
 // whenever any of its area survives. Both caps refer to the identical plane.
 function bisect(g,n,p,mat,budget){
  const d=dot(n,p),a=[],b=[];
  for(const f of g.fs){
   const ds=f.poly.map(q=>inside(n,q,d));
   if(ds.some(x=>x< -EPS))a.push(f.line);
   if(ds.some(x=>x>EPS))b.push(f.line)
  }
  const pts=plane(n,p);
  a.push(I.line(pts,mat));b.push(I.line(pts.slice().reverse(),mat));
  const left=checked(a,budget),right=checked(b,budget);
  closeVolume(A.volume(g),A.volume(left)+A.volume(right));
  return {a,b,left,right}
 }
 function split(it,o,budget){
  const g=it.g,ax=axis(o.axis??g.size.indexOf(Math.max(...g.size))),width=g.size[ax];
  const byStep=o.spacing!=null,step=byStep?number(o.spacing,'切割间距'):width/count(o.count);
  if(step<1-EPS)fail('每一段至少需要 1 u，请减少段数。');
  const total=byStep?Math.ceil((width-EPS)/step):o.count;
  if(total<2)fail('间距必须小于该轴长度。');
  if(total>MAX_COUNT)fail('切割超过 '+MAX_COUNT+' 段，请加大间距。');
  if(width-(total-1)*step<1-EPS)fail('末段不足 1 u，请更改间距。');
  const pieces=[],solids=[],mat=texture(g,o);
  let core=g;
  for(let i=1;i<total;i++){
   const p=g.center.slice();p[ax]=g.lo[ax]+step*i;
   const {a,b,left,right}=bisect(core,xyz[ax],p,mat,budget);
   pieces.push(a);solids.push(left);core=right;
   if(i===total-1){pieces.push(b);solids.push(right)}
  }
  return {it,pieces,solids,axis:ax,step}
 }
 function edgeAt(g,f,k){
  const a=f.poly[k],b=f.poly[(k+1)%f.poly.length];
  if(!a||!Number.isInteger(k))fail('请在选中面上指定一条有效的边。');
  const other=g.fs.filter(t=>t!==f&&[a,b].every(p=>Math.abs(inside(t.n,p,t.d))<.005));
  if(other.length!==1)fail('所选边缺少唯一的相邻面。请检查固体。');
  return {a,b,f,h:other[0]}
 }
 function bevel(it,o,budget){
  const {g}=it,width=number(o.amount,'倒角宽度'),mode=o.mode??'top';
  const picks=[];
  if(mode==='vertical'){
   for(const [j,f]of g.fs.entries())for(let k=0;k<f.poly.length;k++){
    const a=f.poly[k],b=f.poly[(k+1)%f.poly.length];
    if(Math.hypot(a[0]-b[0],a[1]-b[1])>.001)continue;
    const edge=edgeAt(g,f,k);if(j<g.fs.indexOf(edge.h))picks.push(edge)
   }
   if(!picks.length)fail('没有平行于 Z 轴的竖边，请切换为指定单边。')
  }else if(['edge','face','top'].includes(mode)){
   const f=mode==='top'?g.fs.find(t=>t.n[2]>.99999999):selectedFace(g,o.face);
   if(!f)fail('没有水平顶面，请在 3D 视图中指定一个面。');
   if(mode==='edge')picks.push(edgeAt(g,f,o.edge));
   else for(let i=0;i<f.poly.length;i++)picks.push(edgeAt(g,f,i))
  }else fail('请指定倒角范围。');
  const rows=it.lines.slice(),mat=texture(g,o,picks[0].f);
  for(const {a,b,f,h}of picks){
   // The width is measured along each incident face, not along the bisector.
   const n=unit(add(f.n,h.n)),sine=Math.sqrt(Math.max(0,(1-dot(f.n,h.n))*.5));
   if(sine<.0001)fail('相邻面过于平坦，请选择另一条边。');
   const center=at(avg([a,b]),n,-width*sine);
   rows.push(I.line(plane(n,center),mat))
  }
  const out=checked(rows,budget);
  if(A.volume(out)>=A.volume(g)-EPS)fail('倒角没有切入固体，请增大宽度。');
  return {it,pieces:[rows],solids:[out],edges:picks.length}
 }
 function outward(f,i){
  const a=f.poly[i],b=f.poly[(i+1)%f.poly.length],n=unit(cross(sub(b,a),f.n));
  return dot(sub(avg(f.poly),a),n)>0?mul(n,-1):n
 }
 function faceOperation(it,o,budget){
  const {g}=it,f=selectedFace(g,o.face),amount=number(o.amount,'距离',1,o.kind==='push');
  const shift=mul(f.n,amount);
  if(o.kind==='push'){
   const rows=it.lines.slice();rows[o.face]=moved(f,shift,o.lock??A.uvLock);
   const out=checked(rows,budget);
   if((A.volume(out)-A.volume(g))*Math.sign(amount)<EPS)fail('该方向无法继续推拉，请减小距离。');
   return {it,pieces:[rows],solids:[out]}
  }
  const mat=texture(g,o,f);
  if(o.kind==='extrude'){
   const rows=[I.line(f.points.slice().reverse(),f.tex,f.axes),moved(f,shift,o.lock??A.uvLock)];
   for(let i=0;i<f.poly.length;i++){
    const n=outward(f,i),pts=plane(n,f.poly[i]);
    const side=edgeAt(g,f,i).h;
    rows.push(I.line(pts,mat,side.tex===mat&&A.validAxes(side.axes,n)?side.axes:undefined))
   }
   const out=checked(rows,budget);
   const area=f.poly.reduce((s,p,i)=>s+dot(cross(p,f.poly[(i+1)%f.poly.length]),f.n),0);
   closeVolume(Math.abs(area)*.5*amount,A.volume(out));
   return {it,pieces:[it.lines,rows],solids:[g,out]}
  }
  const pieces=[],solids=[];
  let core=g,last;
  for(let i=0;i<f.poly.length;i++){
   const n=outward(f,i),p=at(f.poly[i],n,-amount);
   const {a,b,left,right}=bisect(core,n,p,mat,budget);
   if(!right.fs.some(t=>t.line===f.line))fail('内缩边框发生挤压，请减小宽度。');
   pieces.push(b);solids.push(right);core=left;last=a
  }
  const center=core.fs.find(t=>t.line===f.line);
  if(!center||center.poly.length!==f.poly.length)fail('内缩后中心面会消失或丢失边，请减小宽度。');
  return {it,pieces:[last,...pieces],solids:[core,...solids]}
 }
 function array(list,o,budget){
  const mode=o.mode??'linear',total=count(o.count),box=B.bounds(list);
  if(!['linear','stair','circle'].includes(mode))fail('请选择直线、环形或阶梯阵列。');
  if(list.some(it=>it.ei!==0))fail('阵列只支持世界固体。带有实体联动的复制请使用“文字修改选区”。');
  if(total*list.length>MAX_PARTS)fail('阵列结果不能超过 '+MAX_PARTS+' 块，请减少份数或选区。');
  const pivot=box.center;
  let center,radius,ax,step,rise=0;
  if(mode==='circle'){
   if(o.center!=null){
    if(!Array.isArray(o.center)||![2,3].includes(o.center.length)||!o.center.every(Number.isFinite))fail('请填写有效的圆心坐标。');
    center=[o.center[0],o.center[1],pivot[2]];
    radius=number(len(sub(pivot,center)),'圆心到选区中心的半径');
   }else{
    radius=number(o.radius,'半径');center=sub(pivot,[radius,0,0])
   }
  }else{
   ax=axis(o.axis??0);step=number(o.step,'步距',1,true);
   if(mode==='stair'){
    if(ax===2)fail('阶梯请沿 X 或 Y 轴排列，使用升高值调整 Z 轴。');
    rise=number(o.rise,'每步升高',1,true)
   }
  }
  const jobs=list.map(it=>({it,pieces:[it.lines],solids:[it.g]}));
  for(let i=1;i<total;i++){
   const angle=mode==='circle'?2*Math.PI*i/total:0,c=Math.cos(angle),s=Math.sin(angle);
   const rotate=([x,y,z])=>[c*x-s*y,s*x+c*y,z];
   let target;
   if(mode==='circle')target=add(center,rotate(sub(pivot,center)));
   else{target=at(pivot,xyz[ax],i*step);target[2]+=rise*i}
   const spin=mode==='circle'&&o.rotate===true;
   const map=p=>add(target,spin?rotate(sub(p,pivot)):sub(p,pivot));
   for(const job of jobs){
    const rows=job.it.g.fs.map(f=>{
     const pts=f.points.map(map),a=f.axes.slice();
     for(const k of [0,4]){
      const u=f.axes.slice(k,k+3),dir=spin?rotate(u):u;
      a[k+3]+=(dot(u,f.points[0])-dot(dir,pts[0]))/a[k===0?9:10];
      a.splice(k,3,...dir)
     }
     return I.line(pts,f.tex,a)
    });
    const out=checked(rows,budget);closeVolume(A.volume(job.it.g),A.volume(out));
    job.pieces.push(rows);job.solids.push(out)
   }
  }
  // Copies preserve any intentional intersections within a source group.
  // Intersections between *separate* copies would create duplicate world solids.
  const all=jobs.flatMap(job=>job.solids.map((g,index)=>({g,index})));
  const tree=SpatialIndex.create(all,()=>true);
  for(const item of all)for(const seen of tree.query(item.g)){
   if(seen.index>=item.index)continue;
   if(SpatialIndex.overlap(item.g,seen.g))fail('阵列第 '+(seen.index+1)+' 和第 '+(item.index+1)+' 份发生穿插，请增大步距、升高或半径。')
  }
  return {jobs,center,radius,axis:ax,count:total,mode}
 }
 function preview(list,o={}){
  if(!Array.isArray(list)||!list.length||list.some(it=>!it?.lines||it.point))fail('请先选中普通固体，不要混选点实体。');
  if(list.length>MAX_ITEMS)fail('单次最多处理 '+MAX_ITEMS+' 个固体。');
  if(new Set(list.map(it=>it.lines)).size!==list.length)fail('选区含重复对象，请重新选择。');
  if(!['split','bevel','push','extrude','inset','array'].includes(o.kind))fail('请选择建模工具。');
  if(list.length!==1&&(['push','extrude','inset'].includes(o.kind)||o.kind==='bevel'&&['edge','face'].includes(o.mode)))fail('请只选中一块固体，并在 3D 视图中点选目标面。');
  const budget={cost:0};
  for(const it of list){
   if(it.g.fs.some(f=>blocked(f.tex)))fail('不能修改原点、包围盒、倒角辅助块或署名。');
   validate(it.g)
  }
  let result,parts=0;
  if(o.kind==='array'){result=array(list,o,budget);parts=result.jobs.length*result.count}
  else{
   const jobs=[];
   for(const it of list){
    try{
     const job=o.kind==='split'?split(it,o,budget):o.kind==='bevel'?bevel(it,o,budget):faceOperation(it,o,budget);
     parts+=job.pieces.length;if(parts>MAX_PARTS)fail('结果超过 '+MAX_PARTS+' 块，请分批操作。');
     jobs.push(job)
    }catch(e){fail('固体 #'+(it.id+1)+' · '+e.message)}
   }
   result={jobs}
  }
  return {...result,parts,kind:o.kind}
 }
 return {preview,MAX_ITEMS,MAX_PARTS,MAX_COUNT}
})();
