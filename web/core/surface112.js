// Rectangular construction on a picked brush face or the user's horizontal
// workplane. A preview is a complete, independent set of Valve 220 planes.
const Surface112=(()=>{
 'use strict';
 const {sub,dot,cross,avg}=SolidKit,{add}=Studio;
 const fail=s=>{throw Error(s)},mul=(v,t)=>v.map(x=>x*t),len=v=>Math.hypot(...v);
 const unit=v=>len(v)>1e-9?mul(v,1/len(v)):fail('所选面已退化，请换一个面。');
 const vec=(p,k=3)=>Array.isArray(p)&&p.length===k&&p.every(Number.isFinite);
 const xyz=[[1,0,0],[0,1,0],[0,0,1]],z=xyz[2],EPS=.001;
 function frame(face,origin=[0,0,0]){
  if(!face){
   if(!vec(origin))fail('水平工作面位置无效。');
   return {origin:[0,0,origin[2]],u:[1,0,0],v:[0,1,0],n:[0,0,1],poly:null,points:null,edges:[]}
  }
  if(!vec(face.n)||!Number.isFinite(face.d)||!Array.isArray(face.poly)||face.poly.length<3||!face.poly.every(p=>vec(p)))
   fail('所选面缺少有效轮廓，请换一个面。');
  const n=unit(face.n),d=face.d/len(face.n),poly=face.poly.map(p=>p.slice());
  if(poly.some(p=>Math.abs(dot(n,p)-d)>EPS))fail('所选面轮廓不共面，请换一个面。');
  // On a wall U runs horizontally, V goes upward. The plane foot anchors the
  // grid in world space, so starting another stroke does not shift the grid.
  const horizontal=cross(z,n),u=unit(len(horizontal)>1e-6?horizontal:sub(xyz[0],mul(n,n[0]))),v=cross(n,u);
  const mid=avg(poly),edges=poly.map((p,i)=>{
   let inside=unit(cross(n,sub(poly[(i+1)%poly.length],p)));
   if(dot(inside,sub(mid,p))<0)inside=mul(inside,-1);
   if(dot(inside,sub(mid,p))<1e-7||poly.some(q=>dot(inside,sub(q,p))< -EPS))
    fail('所选面轮廓退化或不凸，请换一个面。');
   return {inside,p}
  });
  let points=null;
  if(face.points!=null){
   if(!Array.isArray(face.points)||face.points.length!==3||!face.points.every(p=>vec(p)&&Math.abs(dot(n,p)-d)<EPS))
    fail('所选面的定义点无效。');
   points=face.points.map(p=>p.slice());
   const normal=unit(cross(sub(points[0],points[1]),sub(points[2],points[1])));
   if(dot(normal,n)<1-1e-8)fail('所选面的定义点与朝向不符。')
  }
  return {origin:mul(n,d),u,v,n,poly,points,edges}
 }
 function uv(f,p,grid=0){
  if(!vec(p)||!Number.isFinite(grid)||grid<0)fail('投影位置或网格间距无效。');
  const r=sub(p,f.origin);
  return [f.u,f.v].map(axis=>{const t=dot(axis,r);return (grid?Math.round(t/grid)*grid:t)||0})
 }
 function point(f,p,height=0){
  if(!vec(p,2)||!Number.isFinite(height))fail('矩形坐标或高度无效。');
  return add(add(f.origin,mul(f.u,p[0])),add(mul(f.v,p[1]),mul(f.n,height)))
 }
 function footprint(f,a,b){
  if(!vec(a,2)||!vec(b,2))fail('拖动起点或终点无效。');
  const x=Math.min(a[0],b[0]),y=Math.min(a[1],b[1]),X=Math.max(a[0],b[0]),Y=Math.max(a[1],b[1]);
  return [[x,y],[X,y],[X,Y],[x,Y]].map(p=>point(f,p))
 }
 // Long in-plane vectors limit rounding error when writing sloped MAP faces.
 function plane(n,p){
  let i=0;
  for(let j=1;j<3;j++)if(Math.abs(n[j])<Math.abs(n[i]))i=j;
  const u=unit(cross(xyz[i],n)),v=cross(n,u);
  return [add(p,mul(u,128)),p,add(p,mul(v,128))]
 }
 function preview(f,a,b,height,mat='KB_TILE'){
  const base=footprint(f,a,b),w=Math.abs(a[0]-b[0]),l=Math.abs(a[1]-b[1]);
  if(w<1||l<1)fail('请拖出宽、长至少为 1 u 的矩形。');
  if(!Number.isFinite(height)||height<1)fail('向外拉出的高度至少为 1 u。');
  if(f.edges.some(({inside,p})=>base.some(q=>dot(inside,sub(q,p))< -EPS)))
   fail('矩形超出所选面的边界，请缩小矩形或换一个面。');
  const top=base.map(p=>add(p,mul(f.n,height))),expected=base.concat(top);
  if(expected.flat().some(x=>!Number.isFinite(x)||Math.abs(x)>4095+1e-7))fail('新固体超出 ±4095 u 范围，请缩小矩形或高度。');
  if(typeof mat!=='string'||!/^[!-~]{1,15}$/.test(mat)||/[()\[\]"\\]/.test(mat))
   fail('请选择名称为 1–15 个有效字符的纹理。');
  const tex=IO.material(mat);
  if(tex===Studio.MARK||/^(?:ORIGIN|BOUNDINGBOX|BEVEL|BEVELBRUSH)$/.test(tex))fail('请选择普通建造纹理。');
  // Reuse the exact reversed plane on the contact side. Recomputing it from
  // rounded corners could produce a microscopic overlap with the host solid.
  const bottom=f.points?f.points.slice().reverse():plane(mul(f.n,-1),base[0]);
  const sides=[mul(f.v,-1),f.u,f.v,mul(f.u,-1)];
  const lines=[plane(f.n,top[0]),bottom,...sides.map((n,i)=>plane(n,base[i]))].map(pts=>IO.line(pts,tex));
  const g=IO.geo(lines),vertices=EditTools.vertices(g),volume=Advanced.volume(g);
  if(vertices.length!==8||g.fs.some(face=>face.poly.length!==4||!Advanced.validAxes(face.axes,face.n))||
     expected.some(p=>!vertices.some(q=>len(sub(p,q))<EPS))||!Number.isFinite(volume)||
     Math.abs(volume-w*l*height)>Math.max(.003,w*l*height*.0001))
   fail('新固体精度不足或表面异常，请调整网格或高度。');
  return {lines,g}
 }
 return {frame,uv,point,footprint,preview}
})();
