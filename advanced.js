// Constructive editing on immutable Valve 220 plane sets. No renderer dependency.
const Advanced=(()=>{
 'use strict';
 const K=SolidKit,S=Studio,B=Build,I=IO,E=EditTools;
 const {sub,dot,cross}=K,add=S.add,len=p=>Math.hypot(...p),mul=(p,t)=>p.map(x=>x*t);
 const fail=s=>{throw Error(s)},unit=p=>len(p)>1e-10?mul(p,1/len(p)):fail('所选面的贴图轴或几何已退化。');
 const normal=p=>unit(cross(sub(p[0],p[1]),sub(p[2],p[1])));
 const basis=[[1,0,0],[0,1,0],[0,0,1]],clone=()=>basis.map(r=>r.slice());
 const checkXYZ=p=>{if(p.length!==3||!p.every(v=>Number.isFinite(v)&&Math.abs(v)<=4095.01))fail('坐标应在 ±4095 u 内，请调整位移、角度或中心。')};
 const uv=(a,p)=>[0,4].map((j,k)=>dot(a.slice(j,j+3),p)/a[9+k]+a[j+3]);
 function validAxes(a,n){
  return a.length===11&&a.every(Number.isFinite)&&Math.abs(a[9])>=1e-5&&Math.abs(a[10])>=1e-5&&
    Math.abs(dot(n,cross(a.slice(0,3),a.slice(4,7))))>1e-5;
 }
 function checked(rows){
  const g=I.geo(rows);
  if(g.fs.some(f=>f.poly.length<3||!validAxes(f.axes,f.n)))fail('产生无效面或纹理轴。请调整参数，已保留原有几何。');
  [g.lo,g.hi].forEach(checkXYZ);return g
 }
 function matrix(kind,axis,amount=0,other=0){
  const M=clone(),i=(axis+1)%3,j=(axis+2)%3;
  if(![0,1,2].includes(axis)||!Number.isFinite(amount))fail('请输入有效的变换参数。');
  if(kind==='rotate'){
   const a=(amount%360)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
   M[i][i]=M[j][j]=c;M[i][j]=-s;M[j][i]=s;
  }else if(kind==='mirror')M[axis][axis]=-1;
  else if(kind==='shear'){
   if(![0,1,2].includes(other)||other===axis||Math.abs(amount)>=89.9)fail('倾斜需要两个不同的轴，角度须在 −89.9° 至 89.9° 之间。');
   M[axis][other]=Math.tan(amount*Math.PI/180)
  }else if(kind==='scale'){
   if(amount<=0||amount>100)fail('缩放倍数需大于 0 且不超过 100。');
   M[axis][axis]=amount;
  }else fail('不支持的几何变换。');
  return M
 }
 function affineRows(list,M,origin,locked=api.uvLock,translation=[0,0,0]){
  if(!list.length)fail('请先选择对象。');
  if(![...M.flat(),...origin,...translation].every(Number.isFinite))fail('变换参数无效。');
  const co=M.map((_,j)=>cross(M[(j+1)%3],M[(j+2)%3])),det=dot(M[0],co[0]);
  if(Math.abs(det)<1e-12)fail('变换后将产生零厚度。');
  const base=add(origin,translation),map=p=>add(base,M.map(r=>dot(r,sub(p,origin))));
  const same=M.every((r,j)=>r.every((x,k)=>x===basis[j][k]));
  const changes=list.map(it=>{
   if(it.point){let p=map(it.g.center);checkXYZ(p);return I.V(p)}
   const rows=it.g.fs.map(f=>{
    const p=f.points.map(map),u=f.axes.slice();
    if(locked){
     // A transformed texture is a covector. Use inverse transpose for shear/scale.
     for(const [j,k] of [[0,9],[4,10]]){
      const old=f.axes.slice(j,j+3),v=same?old:co.map(r=>dot(r,old)/det),norm=same?1:len(v);
      if(!norm)fail('原贴图轴长度为零。');
      u.splice(j,3,...mul(v,1/norm));u[k]=f.axes[k]/norm;
      u[j+3]+=(dot(old,f.points[0])-dot(v,p[0]))/f.axes[k];
     }
    }
    if(det<0)p.reverse();
    if(!locked&&!validAxes(u,normal(p)))return I.line(p,f.tex);
    return I.line(p,f.tex,u)
   });
   if(same){const g=I.geo(rows);[g.lo,g.hi].forEach(checkXYZ)}else checked(rows);
   return rows
  });
  return changes
 }
 function affine(list,M,origin,locked=api.uvLock,translation=[0,0,0]){
  const changes=affineRows(list,M,origin,locked,translation);
  list.forEach((it,j)=>{if(it.point)it.e.kv.origin=changes[j];else B.change(it,changes[j])});
  return changes
 }
 // The side convention uses editor coordinates, with the second axis pointing up.
 function cut(list,axes,a,b,tex,side='both'){
  if(!list.length||list.some(i=>i.point))fail('请先选中一个或多个 Brush。');
  if(!['both','left','right'].includes(side))fail('请选择保留侧。');
  if(![...a,...b].every(Number.isFinite)||len(sub(a,b))<.01)fail('切割线过短，请拖动起点和终点。');
  const [u,v,w]=axes,at=(p,z)=>{let q=[0,0,0];q[u]=p[0];q[v]=p[1];q[w]=z;return q};
  const run=sub(b,a),left=at([-run[1],run[0]],0),l=unit(left);
  const plane=[at(a,0),at(b,0),at(b,128)];
  if(dot(normal(plane),l)>0)plane.reverse();
  const dist=p=>dot(sub(p,at(a,0)),l);
  const jobs=[];
  for(const it of list){
   const d=E.vertices(it.g).map(dist);
   if(Math.min(...d)>=-.04||Math.max(...d)<=.04)continue;
   const cuts=side==='both'?[plane,plane.slice().reverse()]:[side==='left'?plane:plane.slice().reverse()];
   const pieces=cuts.map(p=>{
    const g=S.brush([...it.lines,I.line(p,tex)]),out=g.fs.filter(f=>f.poly.length>=3).map(f=>f.line);
    checked(out);return out
   });
   jobs.push({it,pieces});
  }
  if(!jobs.length)fail('切割线没有穿过所选 Brush 的内部，或距离边缘太近。');
  return jobs
 }
 function applyCuts(jobs,inherit){
  const refs=[];
  for(const {it,pieces} of jobs.slice().sort((a,b)=>b.it.bi-a.it.bi)){
   if(it.e.solids[it.bi]!==it.lines)fail('选中对象已变更，请重新切割。');
   if(inherit)for(const row of pieces)inherit(row,it.lines);
   it.e.solids.splice(it.bi,1,...pieces);refs.push(...pieces)
  }
  return refs
 }
 // Incremental convex hull. A fixed interior point orients every new triangle.
 // Adjacent coplanar triangles become one plane, as required by the MAP format.
 function facets(pts){
  const n=pts.length;
  if(n<4||n>256)fail('凸包需要 4 至 256 个不同顶点。过于复杂时请分段处理。');
  pts.forEach(checkXYZ);
  const furthest=fn=>{let best=-1,k=-1;for(let i=0;i<n;i++){let d=fn(pts[i]);if(d>best){k=i;best=d}}return k};
  const a=0,b=furthest(p=>len(sub(p,pts[a]))),ab=sub(pts[b],pts[a]),c=furthest(p=>len(cross(ab,sub(p,pts[a]))));
  const N=normal([pts[a],pts[b],pts[c]]),d=furthest(p=>Math.abs(dot(N,sub(p,pts[a]))));
  if(Math.abs(dot(N,sub(pts[d],pts[a])))<.02)fail('顶点接近同一平面，无法形成有厚度的凸体。');
  const first=new Set([a,b,c,d]),mid=K.avg([...first].map(i=>pts[i]));
  function create(i,j,k){
   const m=cross(sub(pts[i],pts[j]),sub(pts[k],pts[j])),size=len(m);
   if(size<.000001)return null;
   const v=mul(m,1/size),flip=dot(v,sub(mid,pts[i]))>0;
   const f=flip?mul(v,-1):v;
   return {id:flip?[k,j,i]:[i,j,k],n:f,d:dot(f,pts[i]),size}
  }
  let faces=[[a,b,c],[b,c,d],[a,b,d],[a,c,d]].map(t=>create(...t));
  for(let k=0;k<n;k++){
   if(first.has(k))continue;
   const horizon=new Map(),kept=[];
   for(const face of faces){
    if(dot(face.n,pts[k])-face.d<=.00001){kept.push(face);continue}
    for(let j=0;j<3;j++){
     const x=face.id[j],y=face.id[(j+1)%3],id=Math.min(x,y)*n+Math.max(x,y);
     if(horizon.has(id))horizon.delete(id);else horizon.set(id,[x,y])
    }
   }
   for(const [x,y] of horizon.values()){const f=create(x,y,k);if(f)kept.push(f)}
   faces=kept
  }
  const distinct=[];
  for(const f of faces.sort((a,b)=>b.size-a.size)){
   if(distinct.some(g=>dot(f.n,g.n)>.99999998&&f.id.every(i=>Math.abs(dot(pts[i],g.n)-g.d)<.002)))continue;
   if(pts.some(p=>dot(p,f.n)-f.d>.005))fail('所选点的凸包不稳定，请增大窄角或对齐网格。');
   distinct.push(f)
  }
  if(distinct.length<4||distinct.length>128)fail('重建后需有 4–128 个有效平面，请简化选区。');
  return distinct
 }
 // Interpolate source texture coordinates at three corresponding vertices.
 // A single planar affine texture cannot represent a general non-affine quad.
 function fitAnchors(a,src,dst){
  const x=sub(dst[1],dst[0]),y=sub(dst[2],dst[0]),n=cross(x,y),k=dot(n,n);
  const data=src.map(p=>uv(a,p)),r=a.slice();
  for(let m=0;m<2;m++){
   const du=data[1][m]-data[0][m],dv=data[2][m]-data[0][m];
   const grad=mul(add(mul(cross(y,n),du),mul(cross(n,x),dv)),1/k);
   if(len(grad)<1e-8)return null;
   r.splice(m*4,4,...unit(grad),data[0][m]-dot(grad,dst[0]));r[9+m]=1/len(grad);
  }
  return validAxes(r,normal(dst))?r:null
 }
 function makeHull(pts,originals,faces,locked,strict,welded=null){
  const out=facets(pts).map(f=>{
   const tri=f.id.map(i=>pts[i]),before=f.id.map(i=>originals[i]);
   const wi=welded?f.id.indexOf(pts.length-1):-1;
   // Shared input vertices are stronger evidence than similar normals after a rotation.
   let stamp=null,best=-Infinity;
   for(const src of faces){
    const onFace=p=>Math.abs(dot(src.n,p)-src.d)<.02;
    const count=before.filter((p,i)=>i===wi?welded.some(onFace):onFace(p)).length;
    const score=count*3+dot(src.n,f.n);
    if(score>best){stamp=src;best=score}
   }
   if(wi>=0){
    // Different faces can meet the weld at different source texels.
    const anchors=welded.filter(p=>Math.abs(dot(stamp.n,p)-stamp.d)<.02);
    if(anchors.length)before[wi]=anchors.find(p=>len(sub(p,tri[wi]))<.001)||K.avg(anchors)
   }
   let axes=stamp.axes;
   if(locked&&before.some((p,j)=>len(sub(p,tri[j]))>.00001))axes=fitAnchors(axes,before,tri)||axes;
   if(!validAxes(axes,f.n))axes=I.axes(tri);
   return I.line(tri,stamp.tex,axes)
  });
  const g=checked(out),result=E.vertices(g);
  if(pts.some(p=>g.fs.some(f=>dot(f.n,p)-f.d>.03)))fail('重建误差过大，几何已保留。');
  if(strict&&(result.length!==pts.length||pts.some(p=>!result.some(q=>len(sub(p,q))<.06))))fail('移动会导致顶点消失、面退化或产生凹陷。请缩短位移，或先分割物体。');
  return out
 }
 function vertices(it,ids,fn,locked=api.uvLock){
  if(it.point||!ids.length||typeof fn!=='function')fail('请至少选择一个顶点。');
  const prev=E.vertices(it.g);
  if(prev.length>96)fail('此物体超过 96 个顶点，请先分块。');
  const moved=new Set(ids);
  if([...moved].some(i=>!Number.isInteger(i)||i<0||i>=prev.length))fail('顶点编号不在当前物体内。');
  const pts=prev.map((p,j)=>moved.has(j)?fn(p.slice(),j):p);
  if(pts.some((p,j)=>pts.some((q,k)=>k<j&&len(sub(p,q))<.05)))fail('两个顶点重合，请保留间距。');
  return makeHull(pts,prev,it.g.fs,locked,true)
 }
 function weld(it,ids,target=null,locked=api.uvLock){
  if(!it||it.point||!Array.isArray(ids))fail('请选择一个实体固体，再勾选至少两个顶点。');
  const prev=E.vertices(it.g),pick=new Set(ids);
  if(prev.length>96)fail('此物体超过 96 个顶点，请先分块。');
  if(pick.size<2)fail('焊接至少需要两个不同的顶点。');
  if([...pick].some(i=>!Number.isInteger(i)||i<0||i>=prev.length))fail('顶点编号无效，请重新选择。');
  if(target!==null&&!pick.has(target))fail('请选择已勾选的顶点作为焊接位置。');
  const sources=[...pick].map(i=>prev[i]),retained=prev.filter((_,i)=>!pick.has(i));
  if(retained.length<3)fail('焊接后至少需要四个不共面的顶点，请少选几个。');
  const dest=target===null?K.avg(sources):prev[target];
  if(retained.some(p=>len(sub(p,dest))<.05))fail('焊接位置与未选顶点重合，请调整所选顶点。');
  const pts=[...retained,dest];
  const rows=makeHull(pts,pts,it.g.fs,locked,true,sources);
  return {rows,dest,count:pts.length}
 }
 function volume(g){
  let sum=0;const inside=K.avg(E.vertices(g));
  for(const f of g.fs){const p=f.poly;
   for(let j=1;j<p.length-1;j++)sum+=Math.abs(dot(sub(p[0],inside),cross(sub(p[j],inside),sub(p[j+1],inside))))/6
  }
  return sum
 }
 function merge(list){
  if(list.length<2||list.some(i=>i.point||i.e!==list[0].e))fail('请至少选择两个同属世界、或同属一个实体的 Brush。');
  const pts=[];
  for(const it of list)for(const p of E.vertices(it.g)){
   if(!pts.some(q=>len(sub(p,q))<.01))pts.push(p);
   if(pts.length>256)fail('一次合并最多处理 256 个不同顶点，请分批操作。')
  }
  const rows=makeHull(pts,pts,list.flatMap(i=>i.g.fs),false,false);
  return {rows,volume:volume(I.geo(rows)),sum:list.reduce((s,it)=>s+volume(it.g),0)}
 }
 function applyMerge(list,rows,inherit){
  const e=list[0].e,indices=list.map(i=>i.bi).sort((a,b)=>b-a);
  if(inherit)inherit(rows,list[0].lines);
  for(const k of indices)e.solids.splice(k,1);
  e.solids.splice(indices.at(-1),0,rows);
  return rows
 }
 function fitFace(f,w,h,nx=1,ny=1){
  const a=f.axes.slice();
  for(const [j,k,W,times] of [[0,9,w,nx],[4,10,h,ny]]){
   if(!(W>0&&times>0&&times<=1024))fail('如需贴合，请将重复次数设在 0 至 1024 之间。');
   const values=f.poly.map(p=>dot(p,a.slice(j,j+3))),lo=Math.min(...values),hi=Math.max(...values);
   if(!(hi-lo>.0001))fail('有表面的 UV 轴退化，请先重置纹理轴。');
   a[k]=(hi-lo)/(W*times)*(a[k]<0?-1:1);
   a[j+3]=-(a[k]>0?lo:hi)/a[k];
  }
  return a
 }
 function scaleTexture(a,from,to){
  const r=a.slice();
  for(const [j,k,x] of [[3,9,'w'],[7,10,'h']]){
   if(!from?.[x]||!to?.[x])fail('等比例替换需要原贴图和目标贴图的尺寸，请导入 WAD。');
   r[j]*=to[x]/from[x];r[k]*=from[x]/to[x]
  }
  return r
 }
 function wrapAxes(src,dst){
  // Hinge the source plane around the common edge onto the target plane.
  const v=cross(src.n,dst.n),c=Math.max(-1,Math.min(1,dot(src.n,dst.n))),s=len(v);
  if(s<.000001)return src.axes.slice();
  const N=mul(v,1/s),p=mul(add(mul(cross(dst.n,v),src.d),mul(cross(v,src.n),dst.d)),1/(s*s)),a=src.axes.slice();
  for(const [j,k] of [[0,9],[4,10]]){
   const old=src.axes.slice(j,j+3),dir=add(add(mul(old,c),mul(cross(N,old),s)),mul(N,dot(N,old)*(1-c)));
   a.splice(j,3,...dir);a[j+3]+=dot(sub(old,dir),p)/a[k]
  }
  return a
 }
 function align(f,t,mode){
  if(!t)fail('请先导入当前纹理。');
  const a=f.axes.slice();
  for(const [j,W] of [[0,t.w],[1,t.h]]){
   const vals=f.poly.map(p=>uv(a,p)[j]),lo=Math.min(...vals),hi=Math.max(...vals);
   if(mode==='center')a[4*j+3]+=W*.5-(lo+hi)*.5;
   else if(mode==='start')a[4*j+3]-=lo;
   else if(mode==='end')a[4*j+3]+=W-hi;
  }
  return a
 }
 function textures(list,filter,options,lookup){
  const o=options,jobs=[];let count=0;
  for(const it of list){
   if(it.point)continue;
   let n=0;const rows=it.g.fs.map((f,k)=>{
    if(!filter(f,k,it))return f.line;
    let a=f.axes.slice(),t=f.tex;const old=lookup(t);
    switch(o.mode){
     case 'fit':if(!old)fail('缺少纹理 '+t+'，请先导入配套 WAD。');a=fitFace(f,old.w,old.h,o.x,o.y);break;
     case 'center':case 'start':case 'end':a=align(f,old,o.mode);break;
     case 'reset':a=I.axes(f.points);break;
     case 'paste':case 'wrap':
      if(!o.clip)fail('请先在 3D 里点选来源面，复制其纹理轴。');
      a=o.mode==='wrap'?wrapAxes(o.clip,f):o.clip.axes.slice();if(o.withTexture)t=o.clip.tex;break;
     case 'replace':if(t!==o.from)return f.line;t=o.to;if(o.keepScale)a=scaleTexture(a,old,lookup(t));break;
     case 'null':if(['SKY','ORIGIN','CLIP','AAATRIGGER','NULL','SKIP','HINT'].includes(f.tex)||f.tex.startsWith('!'))return f.line;t='NULL';break;
     default:fail('未知的贴图操作。')
    }
    if(!validAxes(a,f.n))fail('有目标面与所复制的纹理轴平行。请换用“沿折角展开”或“重置纹理轴”。');
    const row=I.line(f.points,t,a);
    if(row!==f.line){count++;n++}return row
   });
   if(n){checked(rows);jobs.push({it,rows})}
  }
  return {count,jobs}
 }
 const api={matrix,affine,affineRows,cut,applyCuts,merge,applyMerge,vertices,weld,volume,uv,fitFace,wrapAxes,scaleTexture,validAxes,textures,uvLock:true};
 return api
})();
