// Deterministic height fields. The sculpt view, the placement probe and the exported
// brushes share the same integer vertices and the same diagonal in each cell.
const Landscape=(()=>{
 'use strict';
 const B=Build,I=IO,{clamp}=SolidKit;
 const profiles=Object.freeze({peak:'山峰',ridge:'山脊',valley:'峡谷',mesa:'台地',hills:'丘陵',layered:'层状岩壁',broken:'碎裂岩壁'});
 const fail=m=>{throw Error(m)};
 function defaults(profile='peak'){
  if(typeof profile!=='string'||!Object.hasOwn(profiles,profile))fail('请选择有效的地形类型。');
  const wall=profile==='layered'||profile==='broken';
  return {profile,kind:wall?'wall':'terrain',width:768,depth:wall?64:576,height:wall?448:320,
   amplitude:wall?112:96,seed:47,step:96,direction:'+X'}
 }
 function integer(value,lo,hi,label){
  if(!Number.isInteger(value)||value<lo||value>hi)fail(label+'应为 '+lo+' 到 '+hi+' 之间的整数。');
  return value
 }
 const mix=(a,b,t)=>a+(b-a)*t;
 const ease=t=>t*t*(3-2*t),easeIn=(lo,hi,x)=>ease(clamp((x-lo)/(hi-lo),0,1));
 // Integer lattice hashes keep new samples stable when the mesh density changes.
 function hash(i,j,seed){
  let n=Math.imul(i,0x9e3779b1)^Math.imul(j,0x85ebca77)^Math.imul(seed,0xc2b2ae3d);
  n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);
  return ((n^(n>>>16))>>>0)/4294967296
 }
 function noise(x,y,seed){
  const i=Math.floor(x),j=Math.floor(y),u=ease(x-i),v=ease(y-j);
  return mix(mix(hash(i,j,seed),hash(i+1,j,seed),u),mix(hash(i,j+1,seed),hash(i+1,j+1,seed),u),v)
 }
 // Distance from a fracture line between two neighbouring rock masses.
 function facet(x,y,s){
  const a=Math.floor(x),b=Math.floor(y);
  let first=Infinity,second=Infinity,tint=0;
  for(let j=b-1;j<=b+1;j++)for(let i=a-1;i<=a+1;i++){
   const dx=i+.16+.68*hash(i,j,s)-x,dy=j+.16+.68*hash(i,j,s+1)-y;
   const d=dx*dx+dy*dy;
   if(d<first){second=first;first=d;tint=hash(i,j,s+2)}
   else if(d<second)second=d
  }
  return .68*clamp(1.58*(Math.sqrt(second)-Math.sqrt(first)),0,1)+.32*tint
 }
 function sample(p,u,v){
  const s=p.seed,rough=p.amplitude/(p.amplitude+.46*p.height);
  const bend=(noise(u*2.5,v*1.8,s+12)-.5)*rough;
  const x=u+.31*bend,y=v+.26*rough*(noise(u*1.7,v*2.2,s+13)-.5);
  const broad=noise(3.1*x,2.8*y,s),fine=noise(7.2*x,6.3*y,s+1);
  const detail=(broad-.5)*.64+(fine-.5)*.26+(noise(15*x,12*y,s+2)-.5)*.1;
  const crag=1-2*Math.abs(.5-noise(x*5.2+y*.52,y*4.4,s+4));
  const spur=rough*(1.2*detail+.33*(crag-.5));
  const line=.5+.32*rough*(noise(u*2.6,.35,s+6)-.5);
  const d=Math.abs(y-line);
  switch(p.profile){
   case 'peak':{
    const r=Math.hypot(1.84*(x-.5),1.96*(y-.5));
    return .03+Math.max(0,1-r)**1.22+spur*(1-.55*Math.min(1,r))
   }
   case 'ridge':
    return .05+Math.max(0,1-d*2.04)**1.6*(.64+.36*Math.sin(Math.PI*u))+spur*.87;
   case 'valley':{
    const bank=easeIn(.1,.42,d);
    return .055+bank*.83+spur*(.09+bank)
   }
   case 'mesa':{
    const r=Math.hypot(1.8*(x-.5),1.94*(y-.5))+.13*spur;
    const skirt=easeIn(.45,.84,r);
    return 1-.945*skirt+skirt*spur*.68
   }
   case 'hills':{
    const mound=(a,b,w,h)=>Math.exp(-(((x-a)/w)**2+((y-b)/h)**2));
    return .05+.7*mound(.24,.37,.22,.26)+.84*mound(.69,.65,.26,.25)+
     .4*mound(.76,.16,.24,.15)+.37*mound(.16,.87,.23,.18)+spur*.66
   }
   case 'layered':{
    const band=v*3.35+.22*noise(u*2.4,v,s+24)+.1*u;
    const strata=.5+.5*Math.cos(2*Math.PI*band);
    return .06+.46*easeIn(.07,.85,strata)+.25*noise(u*3,v*1.6,s+9)+.13*(1-v)+.10*fine
   }
   case 'broken':
    return .04+.54*facet(4.1*x,3.2*y,s+16)+.22*broad+.13*fine+.07*(1-v)
  }
 }
 function field(spec){
  if(!spec||typeof spec.profile!=='string'||!Object.hasOwn(profiles,spec.profile))fail('请选择有效的地形类型。');
  const base=defaults(spec.profile),p={...base,...spec},wall=p.kind==='wall';
  if(p.kind!==base.kind)fail('地形类型与岩壁模式不符。');
  if(!['+X','-X','+Y','-Y'].includes(p.direction))fail('地形方向应为 +X、−X、+Y 或 −Y。');
  integer(p.width,64,3072,'宽度');integer(p.height,16,2048,'高度');
  integer(p.depth,wall?8:64,wall?1024:2048,wall?'基厚':'进深');
  integer(p.amplitude,0,640,'起伏');integer(p.seed,0,999999,'种子');integer(p.step,32,256,'网格边长');
  const span=wall?p.height:p.depth;
  let nx=Math.max(2,Math.round(p.width/p.step)),ny=Math.max(2,Math.round(span/p.step));
  const scale=Math.max(1,nx/32,ny/32,Math.sqrt(nx*ny/512));
  nx=Math.max(2,Math.floor(nx/scale));ny=Math.max(2,Math.floor(ny/scale));
  const axis=(size,n)=>Array.from({length:n+1},(_,k)=>Math.round(k*size/n));
  const xs=axis(p.width,nx),ys=axis(span,ny),raw=[];
  for(const y of ys)for(const x of xs)raw.push(sample(p,x/p.width,y/span));
  // A narrow, strongly warped trough can fall between grid rows. Reserve a
  // continuous low strip and two raised banks before applying manual edits.
  if(p.profile==='valley')for(let i=0;i<=nx;i++){
   const edge=ny*(nx+1)+i;
   raw[i]=Math.max(.52,raw[i]);raw[edge]=Math.max(.52,raw[edge]);
   for(let j=Math.floor(ny/2);j<=Math.ceil(ny/2);j++){
    const k=j*(nx+1)+i;
    raw[k]=Math.min(.21,raw[k])
   }
  }
  const peak=Math.max(...raw),min=8,max=wall?2048:p.height;
  // Keep relief on a small construction grid to reduce near-coplanar wall
  // splits in the collision hulls. Sculpted points retain full unit precision.
  const grain=p.amplitude>=48?4:p.amplitude>=16?2:1;
  const original=raw.map(x=>wall?p.depth+Math.min(p.amplitude,grain*Math.round(p.amplitude*clamp(x,0,1)/grain)):
   min+Math.round((p.height-min)*clamp(x/peak,0,1)));
  const h=original.slice(),edits={};
  if(p.edits!==undefined){
   if(!p.edits||typeof p.edits!=='object'||Array.isArray(p.edits))fail('地形笔触数据无效，请重置笔触。');
   for(const [k,value] of Object.entries(p.edits)){
    if(!/^(?:0|[1-9]\d*)$/.test(k)||+k>=h.length)fail('笔触超出当前网格，请重置笔触。');
    integer(value,min,max,wall?'笔触厚度':'笔触高程');
    h[k]=edits[k]=value
   }
  }
  return {profile:p.profile,kind:p.kind,direction:p.direction,width:p.width,height:p.height,depth:p.depth,
   nx,ny,xs,ys,h,original,edits,min,max}
 }
 // One dab uses a snapshot so smoothing is independent of raster traversal.
 function paint(f,mode,i,j,radius=1,strength=24,target){
  if(!['raise','lower','flatten','smooth','restore'].includes(mode))fail('请选择有效的地形笔刷。');
  const {nx,ny,min,max,h,edits,original}=f;
  if(!Number.isInteger(i)||!Number.isInteger(j)||i<0||i>nx||j<0||j>ny)return false;
  integer(radius,0,4,'笔刷半径');
  if(mode==='raise'||mode==='lower')integer(strength,1,2048,'笔刷力度');
  if(mode==='flatten')integer(target,min,max,f.kind==='wall'?'整平厚度':'整平高度');
  const copy=mode==='smooth'?h.slice():null;
  let changed=false;
  for(let y=Math.max(0,j-radius);y<=Math.min(ny,j+radius);y++)for(let x=Math.max(0,i-radius);x<=Math.min(nx,i+radius);x++){
   const d=Math.hypot(i-x,j-y);
   if(d>radius+.5)continue;
   const k=y*(nx+1)+x,weight=1-(d/(radius+1))**2;
   let value=h[k];
   if(mode==='restore')value=original[k];
   else if(mode==='flatten')value=target;
   else if(mode==='smooth'){
    let total=0,sum=0;
    for(let v=Math.max(0,y-1);v<=Math.min(ny,y+1);v++)for(let u=Math.max(0,x-1);u<=Math.min(nx,x+1);u++){
     const w=(u===x?2:1)*(v===y?2:1);
     sum+=w*copy[v*(nx+1)+u];total+=w
    }
    value=Math.round(mix(value,sum/total,weight))
   }else value+=(mode==='raise'?1:-1)*Math.max(1,Math.round(strength*weight));
   value=clamp(value,min,max);
   // Manual elevations are pinned independently of the current seed. A subsequent
   // seed may generate this same value by chance; only Restore should unpin it.
   if(value===h[k]&&!(mode==='restore'&&Object.hasOwn(edits,k))&&
      !(mode==='flatten'&&!Object.hasOwn(edits,k)))continue;
   changed=true;h[k]=value;
   if(mode==='restore')delete edits[k];else edits[k]=value
  }
  return changed
 }
 // Merge adjacent fully planar grid cells only when all corner heights lie
 // on one integer plane, even if rounding made adjacent grid spacings differ.
 function cells(f){
  const {nx,ny,h,xs,ys}=f,stride=nx+1,used=new Uint8Array(nx*ny),result=[];
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
   if(used[j*nx+i])continue;
   const a=j*stride+i,b=a+1,d=a+stride,c=d+1;
   if(h[a]+h[c]!==h[b]+h[d]){
    const ac=Math.abs(h[a]-h[c]),bd=Math.abs(h[b]-h[d]);
    if(ac<bd||ac===bd&&(i+j)%2)result.push([a,b,c],[a,c,d]);
    else result.push([a,b,d],[b,c,d]);
    continue
   }
   const dx=xs[i+1]-xs[i],dy=ys[j+1]-ys[j];
   const onPlane=(u,v)=>(h[v*stride+u]-h[a])*dx*dy===
    (h[b]-h[a])*(xs[u]-xs[i])*dy+(h[d]-h[a])*(ys[v]-ys[j])*dx;
   let r=i+1,t=j+1;
   while(r<nx&&!used[j*nx+r]&&onPlane(r+1,j)&&onPlane(r+1,j+1))r++;
   down:while(t<ny){
    for(let u=i;u<=r;u++)if(!onPlane(u,t+1)||u<r&&used[t*nx+u])break down;
    t++
   }
   for(let v=j;v<t;v++)used.fill(1,v*nx+i,v*nx+r);
   result.push([a,j*stride+r,t*stride+r,t*stride+i])
  }
  return result
 }
 function make(spec,selection=[],level=0,mat='KB_ROCK'){
  const f=field(spec),wall=f.kind==='wall',box=B.bounds(selection),dir=f.direction;
  const center=selection.length?[box.center[0],box.center[1],box.hi[2]].map(Math.round):[0,0,level];
  if(!center.every(Number.isInteger))fail('地形起面或选区坐标无效，请使用整数。');
  const rotate=(x,y,z)=>dir==='-X'?[-x,-y,z]:dir==='+Y'?[-y,x,z]:dir==='-Y'?[y,-x,z]:[x,y,z];
  const point=(k,depth)=>{
   const u=f.xs[k%(f.nx+1)]-Math.round(f.width/2),v=f.ys[Math.floor(k/(f.nx+1))];
   const p=rotate(u,wall?Math.round(f.depth/2)-depth:v-Math.round(f.depth/2),wall?v:depth);
   const world=p.map((n,axis)=>n+center[axis]);
   if(world.some(x=>Math.abs(x)>4095))fail('地形超出 ±4095 u 编辑范围，请减小尺寸或调整位置。');
   return world
  };
  const base=f.h.map((_,k)=>point(k,0)),top=f.h.map((h,k)=>point(k,h));
  const side=spec.sideMat||mat;
  // All exposed facets use the same projected texture coordinates. Matching
  // grid edges therefore meet at the very same UV, also after a quarter turn.
  const uv=[...rotate(1,0,0),0,...(wall?[0,0,-1]:rotate(0,-1,0)),0,0,1,1];
  const blocks=cells(f).map(ids=>{
   const [a,b,c]=ids;
   // SolidKit and GoldSrc use (P0-P1) x (P2-P1), opposite of CCW normals.
   const lines=[I.line([top[a],top[c],top[b]],mat,uv),I.line([base[a],base[b],base[c]],side)];
   ids.forEach((k,n)=>lines.push(I.line([base[k],top[k],top[ids[(n+1)%ids.length]]],side)));
   return lines
  });
  const items=B.flatten([{kv:{classname:'worldspawn'},solids:blocks}]);
  if(items.some(it=>it.g.fs.some(face=>face.poly.length<3)))fail('地形存在无效几何面，请放宽网格或减小起伏。');
  const dims=B.bounds(items).size.map(n=>+n.toFixed(3)).join(' × ');
  return {blocks,items,field:f,desc:profiles[f.profile]+' · '+blocks.length+' 个 Brush　'+dims+' u　'+mat}
 }
 return {profiles,defaults,field,paint,cells,make}
})();
