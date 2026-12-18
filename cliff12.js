// A swept rock wall is a series of solid wedges, never a displaced render mesh.
// Consecutive segments share a miter. Their ledges share the same cap planes,
// even where both the ground and the height change at a bend.
const Cliff12=(()=>{
 'use strict';
 const {sub,dot,cross,avg,clamp}=SolidKit,{add}=Studio;
 const mul=(a,k)=>a.map(x=>x*k),mix=(a,b,t)=>a+(b-a)*t,lerp=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t));
 const sideways=d=>[-d[1],d[0],0],fail=m=>{throw Error(m)};
 const round=p=>p.map(x=>+x.toFixed(6)),len=p=>Math.hypot(...p),Z=[0,0,1];
 const LIMIT=256,EPS=1e-6;
 const tooMany=()=>fail('岩壁最多生成 256 块固体。请增大岩段长度、减少节点或分段建造。');
 const narrow=()=>fail('转角内侧空间不足，请拉开节点、放缓转角，或减小净空、基厚和起伏。');
 const fragile=()=>fail('岩壁形成过薄的切面，请减小起伏或高差，或调整岩段长度。');
 function range(n,lo,hi,what){
  if(!Number.isFinite(n)||n<lo||n>hi)fail(what+'应在 '+lo+'–'+hi+' u 之间。');
  return n
 }
 function hash(seed,i,j){
  let v=(Math.imul(seed+1,0x9e3779b1)^Math.imul(i+13,0x85ebca77)^Math.imul(j+9,0xc2b2ae3d))>>>0;
  v=Math.imul(v^(v>>>16),0x7feb352d);v=Math.imul(v^(v>>>15),0x846ca68b);
  return ((v^(v>>>16))>>>0)/4294967296
 }
 const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 function crosses(a,b,c,d){
  for(let k=0;k<2;k++)if(Math.max(a[k],b[k])<Math.min(c[k],d[k])-EPS||Math.max(c[k],d[k])<Math.min(a[k],b[k])-EPS)return false;
  const opposite=(u,v)=>Math.min(u,v)<=EPS&&Math.max(u,v)>=-EPS;
  return opposite(turn(a,b,c),turn(a,b,d))&&opposite(turn(c,d,a),turn(c,d,b))
 }
 // Test the whole footprint, including the thickness behind the visible
 // face. A return leg can pass through a wall on a *different* segment
 // even if none of the new brushes intersect each other.
 function distance2(p,a,b){
  const x=b[0]-a[0],y=b[1]-a[1],dx=p[0]-a[0],dy=p[1]-a[1];
  const t=clamp((dx*x+dy*y)/(x*x+y*y),0,1);
  return (dx-t*x)**2+(dy-t*y)**2
 }
 function corridor(foot,source,segments,clearance){
  const pad=clearance-EPS,limit=Math.max(0,pad)**2;
  const lo=[0,1].map(k=>Math.min(...foot.map(p=>p[k]))-pad);
  const hi=[0,1].map(k=>Math.max(...foot.map(p=>p[k]))+pad);
  for(const {a,b,idx} of segments){
   if(Math.abs(idx-source)<=1)continue;
   if([0,1].some(k=>Math.max(a[k],b[k])<lo[k]||Math.min(a[k],b[k])>hi[k]))continue;
   const encroaches=p=>{
    const d=foot.map((c,i)=>turn(c,foot[(i+1)%4],p));
    return Math.min(...d)>EPS||Math.max(...d)<-EPS
   };
   if(encroaches(a)||encroaches(b)||foot.some((c,i)=>{
    const d=foot[(i+1)%4];
    return crosses(a,b,c,d)||distance2(c,a,b)<limit||distance2(a,c,d)<limit||distance2(b,c,d)<limit
   }))fail('第 '+(source+1)+' 段岩壁侵入第 '+(idx+1)+' 段的预留净空，请拉开折返段或减小基厚和起伏。')
  }
 }
 // A gap in a straight segment has the specified width. Around bends, measure
 // its two ends by chainage on the centerline, then interpolate the miters.
 function route(points,gap){
  if(!Array.isArray(points)||points.length<2)fail('请至少放置两个岩壁节点。');
  if(points.length>64)fail('岩壁路径最多 64 个节点，请分段制作。');
  for(const p of points)if(!Array.isArray(p)||p.length!==3||![0,1,2].every(i=>Number.isFinite(p[i])&&Math.abs(p[i])<=4095))
   fail('节点坐标须在 ±4095 u 内。');
  const segments=[];let length=0;
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i],delta=sub(b,a),span=Math.hypot(delta[0],delta[1]);
   if(span<4-EPS)fail('第 '+i+' 段过短。相邻岩壁节点的水平距离至少为 4 u。');
   const dir=[delta[0]/span,delta[1]/span,0];
   for(let j=0;j<segments.length-1;j++)if(crosses(a,b,segments[j].a,segments[j].b))
    fail('第 '+(j+1)+' 段与第 '+i+' 段相交，岩壁需要不交叉的开放路径。');
   segments.push({a,b,dir,span,start:length,idx:i-1});length+=span
  }
  if(gap>length-8+EPS)fail('中部开口过宽，两端各需留下至少 4 u 的岩壁。');
  const miters=points.map((_,i)=>{
   const u=segments[i-1]?.dir,v=segments[i]?.dir;
   if(!u||!v)return sideways(u||v);
   const k=1+dot(u,v);if(k<.08)narrow();
   return mul(sideways(add(u,v)),1/k)
  });
  return {length,segments,miters}
 }
 function row(tri,inside,tex,uv){
  const n=cross(sub(tri[0],tri[1]),sub(tri[2],tri[1]));
  return IO.line(dot(n,sub(inside,tri[1]))>0?tri.slice().reverse():tri,tex,uv)
 }
 function preview(points,o={}){
  if(!o||typeof o!=='object'||Array.isArray(o))fail('岩壁参数无效。');
  const {side='both',style='layered',width=64,height=256,rightHeight=height,roughness=24,rightRoughness=roughness,
   clearance=80,spacing=128,seed=7,gap=0,heights,mat='KB_ROCK'}=o;
  if(!['both','left','right'].includes(side))fail('请选择左侧、右侧或两侧。');
  if(!['layered','broken','sheer'].includes(style))fail('请选择层状、碎裂或峭壁。');
  if(!Paint114.allowed(mat))fail('请选择普通岩石或墙面纹理。');
  const tex=IO.material(mat);
  range(width,8,1024,'基厚');range(height,16,4096,'岩壁高度');range(rightHeight,16,4096,'右侧高度');
  range(roughness,0,512,'起伏');range(rightRoughness,0,512,'右侧起伏');range(clearance,0,2048,'预留净空');
  range(spacing,32,1024,'岩段长度');range(gap,0,8190,'中部开口');
  if(!Number.isInteger(seed)||seed<0||seed>999999)fail('随机种子须为 0–999999 的整数。');
  const {length,segments,miters}=route(points,gap);
  if(heights!==undefined&&(!Array.isArray(heights)||heights.length!==points.length||
      !points.every((_,i)=>Number.isFinite(heights[i]))))fail('节点高度数量或数值无效，请逐点检查。');
  const blocks=[],solids=[],centers=[];
  const sides=side==='both'?[1,-1]:[side==='left'?1:-1];
  const gapStart=(length-gap)/2,gapEnd=gapStart+gap;
  for(const sign of sides){
   const high=points.map((p,i)=>range((sign===1?height:rightHeight)+(heights?.[i]??0),16,4096,'第 '+(i+1)+' 个节点的岩壁高度'));
   const amp=sign===1?roughness:rightRoughness,outer=clearance+width+amp;
   const layers=amp===0||style==='sheer'?1:Math.min(style==='layered'?4:3,Math.max(1,Math.floor(Math.min(...high)/24)));
   const random=(i,j)=>hash(seed+sign*3749,i,j);
   const fractions=Array.from({length:layers+1},(_,j)=>j===0?0:j===layers?1:(j+.42*(random(990,j)-.5))/layers);
   let serial=0;
   for(const s of segments){
    const {a,b,dir,span,start,idx}=s,n=mul(sideways(dir),sign);
    const parts=gap===0?[[0,1]]:[[0,clamp((gapStart-start)/span,0,1)],[clamp((gapEnd-start)/span,0,1),1]];
    const front=pointsAt(clearance),back=pointsAt(outer);
    function pointsAt(distance){
     return [add(a,mul(miters[idx],distance*sign)),add(b,mul(miters[idx+1],distance*sign))]
    }
    if(parts.every(([l,r])=>r-l<1e-9))continue;
    const usable=Math.min(dot(sub(front[1],front[0]),dir),dot(sub(back[1],back[0]),dir));
    if(usable<2-EPS)narrow();
    function station(t){
     const z=mix(a[2],b[2],t),h=mix(high[idx],high[idx+1],t);
     return {f:lerp(...front,t),b:lerp(...back,t),z,h}
    }
    for(const [l,r] of parts){
     if(r-l<1e-9)continue;
     if((r-l)*usable<1-EPS)fail('开口边缘过于靠近转角，请调整开口宽度或节点位置。');
     const count=Math.max(1,Math.min(Math.round(span*(r-l)/spacing),Math.floor(usable*(r-l)/10)));
     if(blocks.length+count*layers>LIMIT)tooMany();
     let a0=station(l);
     const end=station(r);
     corridor([a0.f,end.f,end.b,a0.b],idx,segments,clearance);
     for(let i=1;i<=count;i++){
      const b0=station(mix(l,r,i/count));
      const foot=[a0.f,b0.f,b0.b,a0.b],pivot=avg(foot);
      const cap=t=>foot.map((p,k)=>{
       const u=k===0||k===3?a0:b0;
       return round([p[0],p[1],u.z+t*u.h])
      });
      const levels=fractions.map(cap);
      if(levels.some(ps=>ps.some(p=>p.some(x=>!Number.isFinite(x)||Math.abs(x)>4095+EPS))))
       fail('岩壁超出 ±4095 u 范围，请减小高度、起伏或向内移动路径。');
      // A varying cross-section and a sloping cap do not share one plane.
      // Split the entire column along a fixed diagonal so every stratum
      // meets the next one, including the horizontal faces under ledges.
      const planar=levels.every(([p,q,r,t])=>{
       const normal=cross(sub(q,p),sub(r,p));return Math.abs(dot(normal,sub(t,p)))<1e-7*len(normal)
      });
      const facets=planar?[[0,1,2,3]]:len(sub(foot[0],foot[2]))<len(sub(foot[1],foot[3]))?
       [[0,1,2],[0,2,3]]:[[0,1,3],[1,2,3]];
      if(blocks.length+layers*facets.length>LIMIT)tooMany();
      for(let j=0;j<layers;j++){
       const low=levels[j],high=levels[j+1],all=low.concat(high);
       // A single oblique cutting plane spans both halves of a cell. Its
       // depth over all eight corners stays inside the reserved relief band,
       // so it cannot touch the corridor or break through the back wall.
       let face=null;
       if(amp>0){
        const d0=style==='layered'?.72*random(-1,j)+.28*random(serial,j):random(serial,j);
        const d1=style==='layered'?.72*random(-1,j)+.28*random(serial+1,j):random(serial+1,j);
        const midZ=avg(all)[2],zDiff=avg(high)[2]-avg(low)[2];
        const tangent=(d1-d0)/dot(sub(b0.f,a0.f),dir);
        const tilt=(style==='sheer'?.15:style==='layered'?.48:.94)*(random(serial,j+31)-.5)/zDiff;
        const signal=p=>tangent*dot(sub(p,pivot),dir)+tilt*(p[2]-midZ);
        const max=Math.max(...all.map(p=>Math.abs(signal(p))),.04);
        const bias=.18+.64*(d0+d1)/2,scale=amp*Math.min(.96,(Math.min(bias,1-bias)-.09)/max);
        const center=add(pivot,mul(n,clearance+amp*bias-dot(sub(pivot,a),n)));center[2]=midZ;
        const u=add(dir,mul(n,tangent*scale)),v=add(Z,mul(n,tilt*scale));
        face=[add(center,mul(u,128)),center,add(center,mul(v,128))].map(round)
       }
       for(const ids of facets){
        const bot=ids.map(k=>low[k]),top=ids.map(k=>high[k]);
        const inside=avg([low[2],low[3],high[2],high[3]]);
        const mid=avg([...bot,...top]);
        // Exact reverse point triples for every shared edge, independent of
        // top, bottom Z and which of the two sectors emitted it first.
        const tri=ps=>ps.slice(0,3);
        const rows=[row(tri(top),mid,tex),row(tri(bot),mid,tex)];
        for(let k=0;k<ids.length;k++){
         const i0=ids[k],i1=ids[(k+1)%ids.length];
         if(face&&i0<2&&i1<2)continue;
         let p=low[i0].slice(),q=low[i1].slice();p[2]=q[2]=0;
         if(p[0]>q[0]||p[0]===q[0]&&p[1]>q[1])[p,q]=[q,p];
         rows.push(row([p,q,add(p,[0,0,128])],mid,tex))
        }
        if(face)rows.push(row(face,inside,tex,[...dir,start-dot(a,dir),0,0,-1,0,0,1,1]));
        let g;
        try{g=IO.geo(rows)}catch{fragile()}
        const volume=Advanced.volume(g);
        if(g.fs.some(f=>f.poly.length<3||!Advanced.validAxes(f.axes,f.n))||
           !Number.isFinite(volume)||volume<1||Diagnostics.geometry([{g,id:0,ei:0}]).length)fragile();
        const verts=EditTools.vertices(g);
        if(verts.some(p=>dot(sub(p,a),n)<clearance-.0001||g.fs.some(f=>dot(p,f.n)>f.d+.0001)))fragile();
        if(solids.some(other=>SpatialIndex.overlap(g,other)))fail('岩壁发生穿插，请拉开折线、减小厚度或缩小起伏。');
        solids.push(g);blocks.push(rows);centers.push(g.center.slice())
       }
      }
      a0=b0;serial++
     }
    }
   }
  }
  if(!blocks.length)fail('没有可建造的岩壁，请缩小开口或拉长路径。');
  return {blocks,solids,centers,length}
 }
 return {preview,LIMIT}
})();
