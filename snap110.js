// One immutable 3D spatial index serves all four viewports. Projected features
// are computed only for brushes under the pointer and cached weakly by shape.
const Snap110=(()=>{
 'use strict';
 const {dot,cross,sub,avg}=SolidKit,cache=new WeakMap(),EPS=.00001;
 const valid=n=>Number.isFinite(n),magnitude=v=>Math.hypot(...v);
 const clean=p=>p.map(v=>+v.toFixed(6)),key=p=>p.map(v=>Math.round(v*100000)).join(',');
 function projection(g,[u,v,w]){
  let list=cache.get(g);if(!list)cache.set(g,list=[]);
  if(list[w])return list[w];
  const fixed=[],segments=[],seen=new Set(),edges=new Set(),project=p=>[p[u],p[v]];
  function push(kind,pos){
   const k=kind+key(pos);if(!seen.has(k)){seen.add(k);fixed.push({kind,pos})}
  }
  for(const f of g.fs){
   if(f.poly.length<3)continue;
   if(Math.abs(f.n[w])>.00001)push('face',project(avg(f.poly)));
   const poly=f.poly.map(project);
   for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length];push('vertex',a);
    const dx=b[0]-a[0],dy=b[1]-a[1],sq=dx*dx+dy*dy;
    if(sq<EPS**2)continue;
    const tag=[key(a),key(b)].sort().join('/');
    if(!edges.has(tag)){
     edges.add(tag);push('mid',[(a[0]+b[0])/2,(a[1]+b[1])/2]);
     segments.push({a,dx,dy,sq})
    }
   }
  }
  return list[w]={fixed,segments}
 }
 // Test the cross-section by separating axes in the face plane. Disjoint
 // polygons do not snap even when their infinite planes are parallel.
 function footprints(a,b){
  if(a.poly.length<3||b.poly.length<3)return false;
  for(const f of [a,b]){
   for(let i=0;i<f.poly.length;i++){
    const p=f.poly[i],q=f.poly[(i+1)%f.poly.length],axis=cross(sub(q,p),a.n);
    if(magnitude(axis)<EPS)continue;
    const t=dot(axis,p),sign=dot(axis,sub(avg(f.poly),p))>=0?1:-1;
    const other=f===a?b:a;
    if(other.poly.every(v=>(dot(axis,v)-t)*sign< -EPS))return false
   }
  }
  return true
 }
 function create(items){
  const tree=SpatialIndex.create(items,it=>!it.point&&it.g?.fs?.length);
  function nearest(axes,p,radius,allow=()=>true){
   if(!Array.isArray(p)||p.length!==2||!p.every(valid)||!valid(radius)||radius<=0)return null;
   const [u,v,w]=axes,lo=[-1e5,-1e5,-1e5],hi=[1e5,1e5,1e5];
   lo[u]=p[0]-radius-EPS;lo[v]=p[1]-radius-EPS;hi[u]=p[0]+radius+EPS;hi[v]=p[1]+radius+EPS;
   const candidates=tree.query({lo,hi});
   let best=null,bestScore=Infinity;
   function compare(kind,pos,it){
    const dx=p[0]-pos[0],dy=p[1]-pos[1],sq=dx*dx+dy*dy;
    // Prefer explicit anchors to the segment directly beneath them.
    const factor=kind==='edge'?.68:1;
    if(sq>radius*radius*factor*factor)return;
    const score=Math.sqrt(sq)/radius+({vertex:0,mid:.03,face:.05,edge:1.06})[kind];
    if(score>=bestScore)return;
    bestScore=score;best={kind,pos:clean(pos),it,distance:Math.sqrt(sq)}
   }
   for(const it of candidates){
    if(!allow(it))continue;
    const {fixed,segments}=projection(it.g,[u,v,w]);
    for(const f of fixed)compare(f.kind,f.pos,it);
    if(bestScore===0)break;
    if(bestScore<1.06)continue;
    for(const {a,dx,dy,sq} of segments){
     const t=((p[0]-a[0])*dx+(p[1]-a[1])*dy)/sq;
     if(t<=0||t>=1)continue;
     compare('edge',[a[0]+t*dx,a[1]+t*dy],it)
    }
   }
   return best
  }
  function distance(it,face,raw,threshold,allow=()=>true){
   if(!it||!face||face.poly?.length<3||!valid(raw)||!valid(threshold)||threshold<0||!raw)return null;
   const {n,d}=face,lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
   for(const p of face.poly)for(let k=0;k<3;k++){
    const x=p[k]+n[k]*raw,gap=Math.abs(n[k])*threshold+.001;
    lo[k]=Math.min(lo[k],x-gap);hi[k]=Math.max(hi[k],x+gap)
   }
   let best=null,diff=Infinity;
   for(const other of tree.query({lo,hi})){
    if(other===it||other.id===it.id||!allow(other))continue;
    for(const f of other.g.fs){
     if(Math.abs(dot(n,f.n))<1-1e-10||f.poly.length<3)continue;
     const dx=dot(f.poly[0],n)-d,err=Math.abs(dx-raw);
     if(err>threshold+EPS||err>=diff||Math.abs(dx)<1-EPS||Math.sign(dx)!==Math.sign(raw))continue;
     if(f.poly.some(p=>Math.abs(dot(p,n)-d-dx)>.001)||!footprints(face,f))continue;
     best=+dx.toFixed(6);diff=err
    }
   }
   return best
  }
  return {nearest,distance}
 }
 return {create}
})();
