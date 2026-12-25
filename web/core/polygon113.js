// A closed loop lies entirely in a Surface112 frame. Only its topology is
// quantized for SolidKit's integer predicates. Keep the original coordinates
// when generating planes so a sloping face can snap to its exact vertices.
const Polygon113=(()=>{
 'use strict';
 const K=SolidKit,M=Surface112,{dot,sub,cross}=K,{add}=Studio;
 const fail=m=>{throw Error(m)},len=p=>Math.hypot(...p),mul=(p,d)=>p.map(x=>x*d);
 const vector=(p,n)=>Array.isArray(p)&&p.length===n&&p.every(Number.isFinite);
 const outside=p=>p.some(x=>!Number.isFinite(x)||Math.abs(x)>4095+1e-7);
 const small=()=>fail('轮廓的边或夹角过小，请拉开相邻顶点。');
 function check(f,pts){
  if(!f||![f.origin,f.u,f.v,f.n].every(p=>vector(p,3))||!Array.isArray(f.edges)||
     [f.u,f.v,f.n].some(v=>Math.abs(len(v)-1)>1e-6)||len(sub(cross(f.u,f.v),f.n))>1e-6)
   fail('工作面无效，请重新选择。');
  if(!Array.isArray(pts)||pts.length<3)fail('请至少放置三个轮廓点。');
  if(pts.length>97)fail('单个轮廓最多 96 个点，请分段制作。');
  if(!pts.every(p=>vector(p,2)))fail('轮廓点坐标无效，请重新放置。');
  const loop=pts.map(p=>p.slice());
  if(len(sub(loop[0],loop.at(-1)))<1e-7)loop.pop();
  if(loop.length<3)fail('请至少放置三个不同的轮廓点。');
  if(loop.length>96)fail('单个轮廓最多 96 个点，请分段制作。');
  for(let i=0;i<loop.length;i++){
   const p=loop[i],q=M.point(f,p);
   if(loop.some((r,j)=>j<i&&len(sub(r,p))<1e-7))fail('轮廓有重合点，请移动或删除第 '+(i+1)+' 个点。');
   if(outside(q))fail('轮廓超出 ±4095 u 编辑范围，请移动顶点。');
   if(f.edges.some(e=>dot(e.inside,sub(q,e.p))<-.001))fail('第 '+(i+1)+' 个点超出所选面的边界，请调整轮廓。');
   if(len(sub(p,loop[(i+1)%loop.length]))<1-1e-7)fail('相邻轮廓点至少相隔 1 u，请移开或删除重合点。')
  }
  // A midpoint picked on a slope may differ from the exact line by a few
  // ulps. Remove it before integer projection, but reject a folded edge.
  for(let i=0;i<loop.length&&loop.length>=3;){
   const a=loop[(i+loop.length-1)%loop.length],b=loop[i],c=loop[(i+1)%loop.length];
   const u=sub(b,a),v=sub(c,b);
   if(Math.abs(u[0]*v[1]-u[1]*v[0])>1e-7*(len(u)+len(v))){i++;continue}
   if(dot(u,v)<0)fail('轮廓边发生回折，请移动顶点。');
   loop.splice(i,1);i=0
  }
  if(loop.length<3)small();
  // Do not let quantization move a vertex from one side of a nearly
  // incident edge to the other. SolidKit checks the remaining crossings.
  for(let i=0;i<loop.length;i++){
   const a=loop[i],b=loop[(i+1)%loop.length],ab=sub(b,a),d=dot(ab,ab);
   for(const q of loop){
    if(q===a||q===b)continue;
    const aq=sub(q,a),k=K.clamp(dot(aq,ab)/d,0,1);
    if(len(sub(aq,mul(ab,k)))<.002)fail('轮廓自交或边距过小，请移开靠近另一条边的点。')
   }
  }
  // Coordinates on a plane through the nearest point to world zero are
  // bounded by sqrt(3)*4095. At 1024 units of precision, cross products and
  // sums over 96 vertices remain below Number.MAX_SAFE_INTEGER.
  const lookup=new Map(),fixed=loop.map(p=>{
   const key=p.map(x=>Math.round(x*1024));lookup.set(key,p);return key
  });
  const parts=K.divide(fixed).map(poly=>poly.map(q=>lookup.get(q)));
  const area=Math.abs(K.area(loop));
  if(area<4-1e-7)fail('轮廓面积应至少为 4 平方 u，请放大轮廓。');
  if(parts.some(p=>!K.convex(p))||Math.abs(parts.reduce((s,p)=>s+K.area(p),0)-area)>.00001)
   fail('轮廓过于接近共线或相交，请调整顶点间距。');
  return {parts,area}
 }
 function preview(f,pts,height,mat='KB_TILE'){
  const {parts,area}=check(f,pts);
  if(!Number.isFinite(height)||height<1)fail('向外拉出的厚度至少为 1 u。');
  if(typeof mat!=='string'||!/^[!-~]{1,15}$/.test(mat)||/[()\[\]"\\]/.test(mat))fail('请选择名称为 1–15 个有效字符的纹理。');
  const tex=IO.material(mat);
  if(tex===Studio.MARK||/^(?:ORIGIN|BOUNDINGBOX|BEVEL|BEVELBRUSH)$/.test(tex))fail('请选择普通建造纹理。');
  const a=M.point(f,pts[0]),b=M.point(f,pts[0],height);
  if(outside(b))fail('拉伸后超出 ±4095 u 编辑范围，请减小厚度。');
  // Every component shares one pair of cap planes. The lower plane uses the
  // exact reversed source plane, so no sliver is cut from the original face.
  const cap=(v,p,w)=>[add(p,mul(v,512)),p,add(p,mul(w,512))];
  const top=IO.line(cap(f.u,b,f.v),tex);
  const bottom=IO.line(f.points?f.points.slice().reverse():cap(f.v,a,f.u),tex);
  const edges=new Map(),blocks=[],solids=[];
  for(const poly of parts){
   const base=poly.map(p=>M.point(f,p)),roof=poly.map(p=>M.point(f,p,height));
   if(roof.some(outside))fail('拉伸后超出 ±4095 u 编辑范围，请减小厚度。');
   const sides=base.map((p,i)=>{
    const j=(i+1)%base.length,edge=sub(base[j],p),length=len(edge);
    if(length<.1)small();
    // Reuse a shared diagonal in reverse, including its defining points.
    const key=poly[i]+'|'+poly[j],back=poly[j]+'|'+poly[i];
    const plane=edges.get(key)||cap(mul(edge,1/length),p,f.n);
    edges.set(back,plane.slice().reverse());return IO.line(plane,tex)
   });
   const block=[top,bottom,...sides],g=IO.geo(block),verts=EditTools.vertices(g);
   const expect=K.area(poly)*height,volume=Advanced.volume(g);
   if(verts.length!==poly.length*2||g.fs.some((s,i)=>s.poly.length!==(i<2?poly.length:4)||!Advanced.validAxes(s.axes,s.n))||
      base.concat(roof).some(p=>!verts.some(q=>len(sub(p,q))<.001))||
      !Number.isFinite(volume)||Math.abs(volume-expect)>Math.max(.003,expect*.0001))small();
   if(solids.some(other=>SpatialIndex.overlap(g,other)))fail('拆分后出现重叠，请调整凹角或简化轮廓。');
   blocks.push(block);solids.push(g)
  }
  return {blocks,solids,parts,area}
 }
 return {check,preview}
})();
