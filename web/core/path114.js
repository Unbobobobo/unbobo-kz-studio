// Reusable MAP brushes along a world-space polyline. Distances are measured
// in XY so changing a knot's elevation never shifts the layout of the run.
const Path114=(()=>{
 'use strict';
 const K=SolidKit,{dot,sub,cross}=K,{add}=Studio;
 const fail=m=>{throw Error(m)},mul=(p,t)=>p.map(x=>x*t),len=p=>Math.hypot(...p);
 const left=([x,y])=>[-y,x,0],outside=p=>p.some(x=>!Number.isFinite(x)||Math.abs(x)>4095+1e-7);
 const stepError=()=>fail('转角过急或墙段过短，请减小墙厚、拉开路径点或放缓转角。');
 function preview(points,options={}){
  if(!Array.isArray(points)||points.length<2)fail('请至少放置两个路径点。');
  // A closed wall repeats its first knot as a sentinel, not a 65th node.
  const loop=options?.kind==='wall'&&points.length===65&&Array.isArray(points[0])&&
   Array.isArray(points[64])&&points[0].every((v,j)=>v===points[64][j]);
  if(points.length>64&&!loop)fail('一条路径最多 64 个点，请分段制作。');
  for(const p of points){
   if(!Array.isArray(p)||p.length!==3||![0,1,2].every(i=>Number.isFinite(p[i])))fail('路径点坐标无效，请重新放置。');
   if(outside(p))fail('路径点超出 ±4095 u 编辑范围，请移动路径点。')
  }
  if(!options||typeof options!=='object')fail('路径参数无效。');
  const {kind='platform',mat='KB_TILE',orient=true,rise=0}=options;
  if(!['platform','pillar','wall'].includes(kind))fail('请选择平台、立柱或连续墙。');
  const wall=kind==='wall',pillar=kind==='pillar';
  const {width=wall?16:pillar?32:96,height=wall?128:pillar?144:24,depth=pillar?32:96,spacing=pillar?128:192}=options;
  const size=(v,label)=>{if(!Number.isFinite(v)||v<1||v>8190)fail(label+'应在 1–8190 u 之间。')};
  size(width,wall?'墙厚':'宽度');size(height,'高度');
  if(!wall){
   size(depth,'深度');size(spacing,'间距');
   if(!Number.isFinite(rise)||Math.abs(rise)>8190)fail('每步升降应在 ±8190 u 以内。')
  }
  if(typeof mat!=='string'||!/^[!-~]{1,15}$/.test(mat)||/[()\[\]"\\]/.test(mat)||mat.startsWith('//'))fail('请选择名称为 1–15 个有效字符的纹理。');
  const tex=IO.material(mat);
  if(tex===Studio.MARK||/^(?:ORIGIN|BOUNDINGBOX|BEVEL|BEVELBRUSH)$/.test(tex))fail('请选择普通建造纹理。');
  const segments=[],blocks=[],solids=[],centers=[],edges=new Map(),topEdge=[];
  let length=0;
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i],delta=sub(b,a),span=Math.hypot(delta[0],delta[1]);
   if(span<1-1e-7)fail('第 '+i+' 段的水平距离小于 1 u，请移开或删除重合点。');
   const dir=[delta[0]/span,delta[1]/span,0];
   segments.push({a,b,dir,span,start:length,delta});length+=span
  }
  function extrude(base,thickness=height,texture=tex){
   const roof=base.map(p=>add(p,[0,0,thickness]));
   if(base.some(outside)||roof.some(outside))fail('生成的固体超出 ±4095 u 编辑范围，请缩小尺寸、升降或移动路径。');
   // Vertical side planes on both sides of a miter or diagonal must be
   // exact opposites, including after serialization to MAP coordinates.
   const sides=base.map((p,j)=>{
    const q=base[(j+1)%base.length],tri=edges.get(p+'|'+q)||[q,p,add(p,[0,0,thickness])];
    edges.set(q+'|'+p,tri.slice().reverse());return IO.line(tri,texture)
   });
   const top=[roof[1],roof[0],roof[2]],bottom=[base[2],base[0],base[1]];
   const block=[IO.line(top,texture),IO.line(bottom,texture),...sides];
   const g=IO.geo(block),vertices=EditTools.vertices(g),expected=K.area(base)*thickness,volume=Advanced.volume(g);
   if(vertices.length!==2*base.length||g.fs.some((f,i)=>f.poly.length!==(i<2?base.length:4)||!Advanced.validAxes(f.axes,f.n))||
      base.concat(roof).some(p=>!vertices.some(q=>len(sub(p,q))<.001))||
      !Number.isFinite(volume)||Math.abs(volume-expected)>Math.max(.003,expected*.0001)||Diagnostics.geometry([{g,id:0,ei:0}]).length)
    fail('路径生成了过薄或退化的固体，请放宽转角、加长短边或减小高差。');
   if(solids.some(other=>SpatialIndex.overlap(g,other)))
    fail(wall?'墙体发生穿插，请调整路径或减小墙厚。':'生成的固体重叠，请增大间距、减小尺寸或调整转角。');
   blocks.push(block);solids.push(g)
  }
  if(wall){
   // Offset the centerline by half the wall width. At a bend both
   // adjoining segments use a single shared angle-bisecting cross section.
   const closed=len(sub(points[0],points.at(-1)))<1e-7;
   const sections=points.map((p,i)=>{
    const prev=(segments[i-1]||(closed&&segments.at(-1)))?.dir;
    const next=(segments[i]||(closed&&segments[0]))?.dir;
    let offset;
    if(prev&&next){
     const k=1+dot(prev,next);if(k<1e-7)stepError();
     offset=mul(left(add(prev,next)),width/(2*k))
    }else offset=mul(left(prev||next),width/2);
    return {l:add(p,offset),r:sub(p,offset)}
   });
   if(closed)sections[sections.length-1]=sections[0];
   const linked=options.linkedTop,upperFaces=[];
   const onLeft=linked&&UKSTypedCore.linkedPath.isLeft(points,linked.edge);
   if(linked)for(const section of sections)topEdge.push(add(onLeft?section.l:section.r,[0,0,height]));
   for(const [i,s] of segments.entries()){
    const {r:a,l:d}=sections[i],{r:b,l:c}=sections[i+1];
    if(dot(sub(b,a),s.dir)<.1||dot(sub(c,d),s.dir)<.1)stepError();
    centers.push(K.avg([s.a,s.b]));
    // With different endpoint elevations and differently angled miters,
    // the four corners need not share a plane. Split along a short diagonal.
    const n=cross(sub(b,a),sub(c,a));
    function support(base){
     extrude(base);
     if(linked)upperFaces.push(UKSTypedCore.linkedPath.roofStrip(
      base,sections[i],sections[i+1],onLeft,linked.width/width,height
     ))
    }
    if(Math.abs(dot(n,sub(d,a)))<=1e-8*len(n))support([a,b,c,d]);
    else if(len(sub(c,a))<=len(sub(d,b))){support([a,b,c]);support([a,c,d])}
    else{support([a,b,d]);support([b,c,d])}
   }
   for(const polygon of upperFaces)extrude(polygon,linked.height,linked.mat)
  }else{
   const count=Math.floor((length+1e-7)/spacing)+1;
   if(count>256)fail('一次最多生成 256 件，请增大间距或分段制作。');
   let j=0;
   for(let i=0;i<count;i++){
    const distance=i*spacing;
    while(j+1<segments.length&&distance>=segments[j+1].start-1e-7)j++;
    const s=segments[j],t=K.clamp((distance-s.start)/s.span,0,1);
    const p=add(s.a,mul(s.delta,t));p[2]+=rise*i;centers.push(p);
    const dir=orient?s.dir:[1,0,0],x=mul(dir,depth/2),y=mul(left(dir),width/2);
    extrude([sub(sub(p,x),y),sub(add(p,x),y),add(add(p,x),y),add(sub(p,x),y)])
   }
  }
  return {blocks,solids,centers,length,topEdge}
 }
 return {preview}
})();
