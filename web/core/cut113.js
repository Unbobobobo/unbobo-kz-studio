// A screen stroke is resolved once in the picked face's local coordinates.
// Keep the original MAP rows (including texture axes) on all surviving faces.
const CutPlane113=(()=>{
 'use strict';
 const {dot,cross,sub,avg}=SolidKit,{add}=Studio;
 const fail=m=>{throw Error(m)},mul=(v,t)=>v.map(x=>x*t),len=v=>Math.hypot(...v);
 const modes=['both','left','right'];
 const keep=(side,i)=>side==='both'||side===modes[i+1];
 function preview(it,index,a,b,mat){
  if(!it||it.point||!it.lines||!it.g?.fs[index])fail('请选择一个可见的固体表面。');
  if(![a,b].every(p=>Array.isArray(p)&&p.length===2&&p.every(n=>Number.isFinite(n)&&Math.abs(n)<100000)))
   fail('切割点无效，请调整视角再试。');
  if(typeof mat!=='string'||!/^[!-~]{1,15}$/.test(mat)||/[()\[\]"\\]/.test(mat))fail('请选择名称有效的切面纹理。');
  const tex=IO.material(mat);
  if(tex===Studio.MARK||/^(?:ORIGIN|BOUNDINGBOX|BEVEL|BEVELBRUSH)$/.test(tex))fail('请为新切面选择普通纹理。');
  const f=Surface112.frame(it.g.fs[index]),start=Surface112.point(f,a),end=Surface112.point(f,b);
  const delta=sub(end,start),length=len(delta);
  if(length<.1)fail('切割线太短，请拉开两个端点。');
  const dir=mul(delta,1/length),left=cross(f.n,dir);
  const distance=p=>dot(sub(p,start),left),offsets=f.poly.map(distance);
  if(Math.max(...offsets)<=.04||Math.min(...offsets)>=-.04)fail('切线未穿过所点面的内部，请离开边缘。');
  // Anchor near the face center instead of using the end of a very long drag.
  // Reversing these exact points gives the other half a shared, gapless seam.
  const center=avg(f.poly),origin=sub(center,mul(left,distance(center)));
  const plane=[add(origin,mul(dir,256)),origin,add(origin,mul(f.n,256))];
  const caps=[plane,plane.slice().reverse()].map(p=>IO.line(p,tex));
  const pieces=caps.map(cap=>{
   const raw=Studio.brush(it.lines.concat(cap));
   const rows=raw.fs.filter(face=>face.poly.length>=3).map(face=>face.line);
   if(!rows.includes(cap))fail('切面退化，请稍微调整切线。');
   return rows
  });
  const solids=pieces.map(p=>IO.geo(p));
  for(const [i,g]of solids.entries()){
   const warning=Diagnostics.geometry([{g,id:0,ei:0}])[0];
   if(warning)fail(warning.why+'，请调整切线。');
   if(g.fs.some(face=>!Advanced.validAxes(face.axes,face.n)))fail('切割后纹理轴无效，请换个角度。');
   if(EditTools.vertices(g).some(p=>distance(p)*(i?1:-1)>.002||
     it.g.fs.some(face=>dot(face.n,p)-face.d>.002)))fail('切口太接近顶点，请稍微移动切线。')
  }
  const [l,r]=solids.map(g=>Advanced.volume(g)),volume=Advanced.volume(it.g);
  if(!(l>.001&&r>.001&&Math.abs(l+r-volume)<Math.max(.002,volume*.00005)))
   fail('切割精度不足，请稍微移动切线。');
  const section=solids[0].fs.find(face=>face.line===caps[0]).poly;
  return {it,index,start,end,left,dir,length,section,solids,pieces}
 }
 function job(plan,side='both'){
  if(!modes.includes(side))fail('请选择切割保留侧。');
  return {it:plan.it,pieces:plan.pieces.filter((_,i)=>keep(side,i))}
 }
 return {preview,job,keep}
})();
