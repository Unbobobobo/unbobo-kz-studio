// Shared, deterministic Brush preview for local instructions and validated online plans.
// No document mutations here: applying a preview remains an explicit editor action.
const PlanGeometry=(()=>{
 'use strict';
 const B=Build,S=Studio,K=SolidKit;
 const names={wall:'岩壁',terrain:'地形',arch:'拱门',stairs:'台阶',platforms:'跳台'};
 const labels={
  width:'宽度',depth:'进深',height:'高度',count:'数量',rise:'每级或每跳的升降量',
  gap:'净距',amplitude:'起伏',seed:'种子',thickness:'跳台厚度',targetHeight:'地形总高'
 };
 function make(spec,selection,level,mat){
  if(!spec||!Object.hasOwn(names,spec.kind)||!['+X','-X','+Y','-Y'].includes(spec.direction))
   throw Error('建造类型或方向不支持。');
  const {kind,direction}=spec;
  function n(key,lo,hi){
   const value=spec[key];
   if(!Number.isInteger(value)||value<lo||value>hi)
    throw Error(labels[key]+'需为 '+lo+' 到 '+hi+' 之间的整数。');
   return value
  }
  const w=n('width',8,3072),d=n('depth',4,2048),h=n('height',8,2048);
  const count=n('count',1,40),rise=n('rise',-128,128),gap=n('gap',0,512);
  const amp=n('amplitude',0,640),seed=n('seed',0,999999);
  const box=B.bounds(selection),anchored=selection.length>0;
  const origin=anchored?[box.center[0],box.center[1],box.hi[2]].map(Math.round):[0,0,level];
  if(!origin.every(Number.isFinite))throw Error('起面或选区坐标无效。');
  const u=direction.endsWith('X')?0:1,v=1-u,sign=direction[0]==='+'?1:-1;
  let blocks=[];
  if(kind==='stairs'||kind==='platforms'){
   const stairs=kind==='stairs',length=stairs?d:w,side=stairs?w:d;
   const edge=anchored?(sign>0?box.hi[u]:box.lo[u]):0;
   const thickness=kind==='platforms'&&spec.thickness!==undefined?n('thickness',4,512):24;
   const floor=origin[2]+Math.min(0,rise*count)-16;
   for(let j=0;j<count;j++){
    const top=origin[2]+rise*(j+1),p=origin.slice(),size=[0,0,0];
    // Stairs start flush with the origin. A jump crosses its first gap right away.
    const distance=(stairs?0:gap)+j*(length+gap);
    p[u]=Math.round(edge+sign*distance-(sign<0?length:0));
    p[v]+=Math.round((spec.stagger&&j%2?side*.65:0)-side/2);
    p[2]=stairs?floor:top-thickness;
    size[u]=length;size[v]=side;size[2]=top-p[2];
    blocks.push(B.block(p,S.add(p,size),'KB_SIDE',mat))
   }
  }else{
   const s=K.initial(kind),terrain=kind==='terrain',arch=kind==='arch';
   if(arch){
    s.poly=s.poly.map(([x,z])=>[Math.round(x*w/384),Math.round(z*h/368)]);
    s.depth=d
   }else{
    s.nx=K.clamp(Math.round(w/96),2,20);
    s.ny=K.clamp(Math.round((terrain?d:h)/96),2,14);
    s.step=96;s.seed=seed;s.amp=amp;
    s.base=terrain?24:Math.max(12,d-amp/2);
    s.pins={};K.regen(s);
    // The legacy height field is mandatory even when no terrain height was requested.
    // Scale the shared grid first so adjacent cells agree and triangulation sees the final heights.
    if(terrain&&spec.targetHeight!==undefined){
     const target=n('targetHeight',8,2048),peak=Math.max(...s.h);
     s.h=s.h.map(z=>Math.max(4,Math.round(z*target/peak)))
    }
   }
   const width=s.nx*s.step,span=s.ny*s.step;
   function place(p){
    let x=arch?p[0]:Math.round(p[0]*w/width);
    let y=terrain?Math.round(p[1]*d/span):p[1];
    const z=arch||terrain?p[2]:Math.round(p[2]*h/span);
    x-=Math.round(w/2);y+=terrain?-Math.round(d/2):Math.round(d/2);
    if(direction==='-X'){x=-x;y=-y}
    else if(direction==='+Y'){[x,y]=[-y,x]}
    else if(direction==='-Y'){[x,y]=[y,-x]}
    return S.add([x,y,z],origin)
   }
   blocks=K.geometry(s).map(block=>block.map(f=>IO.line(f.p.slice(0,3).map(place),mat)))
  }
  const items=B.flatten([{kv:{classname:'worldspawn'},solids:blocks}]),bounds=B.bounds(items);
  if([...bounds.lo,...bounds.hi].some(x=>!Number.isFinite(x)||Math.abs(x)>4095+1e-6))
   throw Error('生成结果超出 ±4095 u，请减小尺寸或调整起点。');
  const dimensions=bounds.size.map(x=>+x.toFixed(3)).join(' × ');
  return {blocks,items,desc:names[kind]+' · '+blocks.length+' 个 Brush　'+dimensions+' u　'+mat+'　紫色为预览'}
 }
 return {make}
})();
