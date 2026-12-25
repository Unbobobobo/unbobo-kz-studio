// Spatial queries for an immutable Build.flatten snapshot. Geometry and scene
// objects are read only. Visibility and selection never affect collision tests.
const SpatialIndex=(()=>{
 'use strict';
 const EPS=1e-6,zero=[0,0,0],xyz=[[1,0,0],[0,1,0],[0,0,1]],shapes=new WeakMap();
 const {sub,cross,dot}=SolidKit;
 const vector=v=>v?.length===3&&Number.isFinite(v[0])&&Number.isFinite(v[1])&&Number.isFinite(v[2]);
 function intersects(a,b,d){
  for(let i=0;i<3;i++){
   if(a.hi[i]+d[i]<=b.lo[i]+EPS||a.lo[i]+d[i]>=b.hi[i]-EPS)return false
  }
  return true
 }
 function addAxis(list,v){
  const l=Math.hypot(...v);
  if(l<1e-10)return;
  const n=v.map(x=>x/l);
  // Parallel and opposite directions represent the same separating axis.
  if(!list.some(u=>Math.abs(dot(u,n))>1-1e-14))list.push(n)
 }
 function shape(g){
  let cached=shapes.get(g);
  if(cached)return cached;
  // Plain {lo,hi} is also accepted for temporary clearance volumes.
  const box=!g.fs?.length||g.fs.every(f=>f.n.filter(x=>Math.abs(x)>1e-10).length===1);
  if(box)cached={box,axes:xyz,edges:xyz};
  else{
   const verts=[],axes=[],edges=[];
   for(const f of g.fs){
    if(f.poly.length<3)continue;
    addAxis(axes,f.n);
    for(let i=0;i<f.poly.length;i++){
     const p=f.poly[i];
     if(!verts.some(q=>Math.abs(p[0]-q[0])<EPS&&Math.abs(p[1]-q[1])<EPS&&Math.abs(p[2]-q[2])<EPS))verts.push(p);
     addAxis(edges,sub(f.poly[(i+1)%f.poly.length],p))
    }
   }
   cached={box,verts,axes,edges}
  }
  shapes.set(g,cached);
  return cached
 }
 function span(s,g,n){
  if(s.box){
   let low=0,high=0;
   for(let i=0;i<3;i++){
    low+=n[i]*(n[i]<0?g.hi[i]:g.lo[i]);
    high+=n[i]*(n[i]<0?g.lo[i]:g.hi[i])
   }
   return [low,high]
  }
  let low=Infinity,high=-Infinity;
  for(const v of s.verts){
   const t=dot(n,v);
   low=Math.min(low,t);high=Math.max(high,t)
  }
  return [low,high]
 }
 function exact(a,b,d){
  const first=shape(a),second=shape(b);
  if(first.box&&second.box)return true;
  function apart(n){
   const [p,q]=span(first,a,n),[r,s]=span(second,b,n),t=dot(d,n);
   return q+t<=r+EPS||p+t>=s-EPS
  }
  // AABB axes were already tested. Remaining face normals and edge pairs
  // are both required for slanted, rotated, and clipped solids in 3D.
  if(!first.box&&first.axes.some(apart)||!second.box&&second.axes.some(apart))return false;
  for(const e of first.edges)for(const f of second.edges){
   const n=cross(e,f),l=Math.hypot(...n);
   if(l>1e-10&&apart([n[0]/l,n[1]/l,n[2]/l]))return false
  }
  return true
 }
 function overlap(a,b,offset=zero){
  if(!vector(offset))throw Error('空间检查的偏移需要三个有效坐标。');
  if(!intersects(a,b,offset))return false;
  for(let k=0;k<3;k++)if(a.hi[k]-a.lo[k]<=EPS||b.hi[k]-b.lo[k]<=EPS)return false;
  return exact(a,b,offset)
 }
 // Median-split AABB tree. Large room shells stay in one leaf instead of
 // occupying thousands of cells. A new snapshot gets its own tree.
 function branch(list){
  if(!list.length)return null;
  const node=Build.bounds(list);
  if(list.length<=8){node.items=list;return node}
  const axis=node.size.indexOf(Math.max(...node.size));
  list.sort((a,b)=>(a.g.lo[axis]+a.g.hi[axis])-(b.g.lo[axis]+b.g.hi[axis]));
  const mid=list.length>>1;
  node.left=branch(list.slice(0,mid));node.right=branch(list.slice(mid));
  return node
 }
 function visit(node,bounds,offset,callback){
  if(!node||!intersects(bounds,node,offset))return false;
  if(node.items){
   for(const item of node.items)if(intersects(bounds,item.g,offset)&&callback(item))return true;
   return false
  }
  return visit(node.left,bounds,offset,callback)||visit(node.right,bounds,offset,callback)
 }
 function create(items,filter=JumpLab.solid){
  const solids=items.filter(filter);
  const root=branch(solids);
  function query(bounds){
   const candidates=[];
   if(!vector(bounds?.lo)||!vector(bounds?.hi))throw Error('空间查询需要有效的最小和最大坐标。');
   for(let k=0;k<3;k++)if(bounds.hi[k]-bounds.lo[k]<=EPS)return candidates;
   visit(root,bounds,zero,it=>{candidates.push(it);return false});
   return candidates.sort((a,b)=>a.id-b.id)
  }
  function hits(planItems,offset=zero,limit=12){
   if(!vector(offset))throw Error('空间检查的偏移需要三个有效坐标。');
   const result=[],seen=new Set();
   if(!(limit>=1)||!root)return result;
   for(const p of planItems){
    if(!JumpLab.solid(p))continue;
    if(visit(root,p.g,offset,it=>{
     if(seen.has(it.id)||!exact(p.g,it.g,offset))return false;
     seen.add(it.id);result.push(it);
     return result.length>=limit
    }))break
   }
   return result
  }
  return {query,hits}
 }
 return {create,overlap}
})();
