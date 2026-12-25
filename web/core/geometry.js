/* Brush Lab — integer geometry for Valve 220 / GoldSrc. One unit = one map unit. */
const SolidKit=(()=>{
'use strict';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const sub=(a,b)=>a.map((x,i)=>x-b[i]), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d];
const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const eq=(a,b)=>a[0]===b[0]&&a[1]===b[1];
const area=p=>p.reduce((s,a,i)=>{let b=p[(i+1)%p.length];return s+a[0]*b[1]-a[1]*b[0]},0)/2;
const between=(a,b,c)=>!turn(a,b,c)&&dot(sub(b,a),sub(b,c))<=0;
function intersects(a,b,c,d){
  return (turn(a,b,c)*turn(a,b,d)<0&&turn(c,d,a)*turn(c,d,b)<0)||
    between(a,c,b)||between(a,d,b)||between(c,a,d)||between(c,b,d)
}
function clean(poly){
  let p=poly.slice(),k=0;
  while(p.length>2&&(k=p.findIndex((b,i)=>between(p[(i+p.length-1)%p.length],b,p[(i+1)%p.length])))>=0)p.splice(k,1);
  return area(p)<0?p.reverse():p
}
function validate(p){
  if(p.length<3)throw Error('请至少放置三个轮廓点。');
  if(p.length>96)throw Error('单个轮廓最多 96 个点，请分段制作。');
  const n=p.length;
  for(let i=0;i<n;i++){
    if(p.some((a,j)=>j!==i&&eq(p[i],a)))throw Error('轮廓有重合点，请移开或删除其中一点。');
    const a=p[i],b=p[(i+1)%n],c=p[(i+2)%n];
    if(!turn(a,b,c)&&!between(a,b,c))throw Error('轮廓边发生回折，请移动顶点。');
    for(let j=i+2;j<n;j++){
      if(i===0&&j===n-1)continue;
      if(intersects(a,b,p[j],p[(j+1)%n]))throw Error('轮廓自交，请调整交叉的边。');
    }
  }
  if(Math.abs(area(p))<4)throw Error('轮廓面积太小。')
}
function convex(p){return p.every((a,i)=>turn(a,p[(i+1)%p.length],p[(i+2)%p.length])>0)}
function join(a,b){
  for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++){
    if(!eq(a[i],b[(j+1)%b.length])||!eq(a[(i+1)%a.length],b[j]))continue;
    let c=[];
    for(let k=1;k<a.length;k++)c.push(a[(i+k)%a.length]);
    for(let k=1;k<b.length;k++)c.push(b[(j+k)%b.length]);
    c=clean(c);
    if(c.length>=3&&convex(c)&&area(c)===area(a)+area(b))return c;
  }
}
function divide(poly){
  validate(poly);
  let p=clean(poly);
  if(convex(p))return [p];
  const parts=[];
  while(p.length>3){
    let best=-1,score=-1;
    for(let i=0;i<p.length;i++){
      const a=p[(i+p.length-1)%p.length],b=p[i],c=p[(i+1)%p.length],t=turn(a,b,c);
      if(t<=0||p.some(q=>q!==a&&q!==b&&q!==c&&turn(a,b,q)>=0&&turn(b,c,q)>=0&&turn(c,a,q)>=0))continue;
      const quality=t/(1+dot(sub(c,a),sub(c,a)));
      if(quality>score){score=quality;best=i}
    }
    if(best===-1)throw Error('无法稳定拆分。请放宽狭小夹角。');
    parts.push([p[(best+p.length-1)%p.length],p[best],p[(best+1)%p.length]]);
    p.splice(best,1);
  }
  if(area(p)>0)parts.push(p);
  merge:while(true){
    for(let i=0;i<parts.length;i++)for(let j=i+1;j<parts.length;j++){
      const ab=join(parts[i],parts[j]);if(!ab)continue;
      parts[i]=ab;parts.splice(j,1);continue merge;
    }
    break
  }
  if(parts.some(p=>!convex(p))||parts.reduce((s,p)=>s+area(p),0)!==Math.abs(area(poly)))throw Error('分割面积校验失败。');
  return parts
}
function genNoise(a,b,seed){
  let n=Math.imul(a,1597334677)^Math.imul(b,3812015801)^Math.imul(seed,1103515245);
  n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);return ((n^(n>>>16))>>>0)/4294967296
}
function noise(x,y,s){
  let u=Math.floor(x),v=Math.floor(y),dx=x-u,dy=y-v;
  dx=dx*dx*(3-2*dx);dy=dy*dy*(3-2*dy);
  const a=(i,j)=>genNoise(u+i,v+j,s);
  return (a(0,0)*(1-dx)+a(1,0)*dx)*(1-dy)+(a(0,1)*(1-dx)+a(1,1)*dx)*dy
}
function regen(s){
  const {nx,ny,seed,base,amp}=s;
  s.h=Array.from({length:(nx+1)*(ny+1)},(_,k)=>{
    if(s.pins[k]&&Number.isFinite(s.h[k]))return s.h[k];
    const i=k%(nx+1),j=Math.floor(k/(nx+1)),u=i/nx,v=j/ny;
    const lump=noise(i*.36+2.2,j*.41+1.2,seed),grain=genNoise(i,j,seed+77);
    let r;
    if(s.kind==='wall')r=.44*noise(i*.62+v*.42,j*.23+1.4,seed+9)+.31*lump+.15*grain+.10*(1-v);
    else r=.60*Math.max(0,1-Math.hypot((u-.51)*1.6,(v-.63)*1.5))+.27*lump+.13*grain;
    return clamp(base+Math.round(amp*clamp((r-.1)*1.12,0,1)/4)*4,4,2048)
  });
  return s
}
function flatZone(s){
  const x=Math.floor(s.nx/2),y=Math.floor(s.ny/2);
  for(let j=y-1;j<=y+1;j++)for(let i=x-1;i<=x+1;i++){
    const k=j*(s.nx+1)+i;s.h[k]=s.target;s.pins[k]=true
  }
}
const profiles={
  arch:[[0,0],[80,0],[80,176],[88,224],[112,256],[144,280],[192,288],[240,280],[272,256],[296,224],[304,176],[304,0],[384,0],[384,368],[0,368]],
  cornice:[[0,0],[208,0],[208,32],[240,64],[272,64],[272,96],[304,96],[320,112],[320,144],[0,144]],
  ledge:[[0,64],[64,0],[304,0],[416,64],[416,176],[288,176],[288,288],[96,288],[0,224]],
  stairs:[[0,0],[384,0],[384,192],[320,192],[320,160],[256,160],[256,128],[192,128],[192,96],[128,96],[128,64],[64,64],[64,32],[0,32]]
};
function initial(kind){
  const arch=kind==='arch',wall=kind==='wall';
  const s={kind,axis:kind==='terrain'?'xy':'xz',origin:[0,0,0],front:arch?'KB_TRIM':'KB_ROCK',side:'KB_SIDE',scale:1,
    nx:wall?10:10,ny:wall?7:8,step:96,seed:3721,base:wall?32:40,amp:wall?192:304,
    target:wall?112:192,delta:24,radius:1,pins:{},h:[],profile:'arch',poly:profiles.arch.map(p=>p.slice()),snap:8,depth:80};
  if(!arch){regen(s);if(!wall)flatZone(s)}
  return s
}
function point(s,u,v,h){
  let a=s.axis==='xy'?[u,v,h]:s.axis==='xz'?[u,-h,v]:[h,u,v];
  return a.map((x,k)=>x+s.origin[k])
}
const avg=p=>p[0].map((_,k)=>p.reduce((v,a)=>v+a[k],0)/p.length);
function solid(s,vs,tag){
  const lo=vs.map(([x,y])=>point(s,x,y,0)),hi=vs.map(([x,y,h])=>point(s,x,y,h)),mid=avg(lo.concat(hi)),faces=[];
  function face(p,role){
    let n=cross(sub(p[0],p[1]),sub(p[2],p[1]));
    if(dot(n,sub(p[0],mid))<0){p=[...p].reverse();n=n.map(v=>-v)}
    const mag=Math.hypot(...n);
    if(!mag||!Number.isFinite(mag))throw Error('发现零面积面。');
    if(p.some(v=>Math.abs(dot(n,sub(v,p[0])))>.0001))throw Error('发现非共面顶点。');
    faces.push({p,n:n.map(v=>v/mag),role,tex:role==='top'?s.front:s.side,tag})
  }
  face(hi,'top');face(lo,'back');
  for(let i=0;i<vs.length;i++){const j=(i+1)%vs.length;face([lo[i],lo[j],hi[j],hi[i]],'edge')}
  return faces
}
function geometry(s){
  let blocks=[];
  if(s.kind==='arch'){
    blocks=divide(s.poly).map((p,i)=>solid(s,p.map(([x,y])=>[x,y,s.depth]),i+1));
  }else{
    const {nx,ny,step:d,h,pins}=s;
    let P=k=>[(k%(nx+1))*d,Math.floor(k/(nx+1))*d,h[k]];
    const emit=idx=>blocks.push(solid(s,idx.map(P),idx.every(k=>pins[k])?1:0));
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
      let a=j*(nx+1)+i,b=a+1,c=b+nx+1,e=a+nx+1;
      if(h[a]+h[c]===h[b]+h[e])emit([a,b,c,e]);
      else if(Math.abs(h[a]-h[c])<Math.abs(h[b]-h[e])||(Math.abs(h[a]-h[c])===Math.abs(h[b]-h[e])&&(i+j)%2)){emit([a,b,c]);emit([a,c,e])}
      else{emit([a,b,e]);emit([b,c,e])}
    }
  }
  return blocks
}
function visible(blocks){
  const seen=new Map();
  for(const face of blocks.flat()){
    let key=face.p.map(a=>a.join(',')).sort().join('|');
    if(seen.has(key))seen.delete(key);else seen.set(key,face);
  }
  return Array.from(seen.values())
}
function bounds(blocks){
  const p=blocks.flat().flatMap(f=>f.p);
  return [Math.min,Math.max].map(fn=>[0,1,2].map(k=>fn(...p.map(v=>v[k]))))
}
function toText(blocks,scale=1){
  return blocks.map(fs=>['{',...fs.map(({n,p,tex})=>{
    if(!/^[A-Za-z0-9_!~{}.+@#-]{1,15}$/.test(tex))throw Error('纹理名应为 1–15 个英文字符，不带路径或空格。');
    if(!p.every(q=>q.every(v=>Number.isInteger(v)&&Math.abs(v)<=4095)))throw Error('有顶点越出 ±4095 u，请减小尺寸或调整原点。');
    const [a,b,c]=n.map(Math.abs);
    const [u,v]=c>=a&&c>=b?['1 0 0','0 -1 0']:a>=b?['0 1 0','0 0 -1']:['1 0 0','0 0 -1'];
    return p.slice(0,3).map(q=>'( '+q.join(' ')+' )').join(' ')+' '+tex+' [ '+u+' 0 ] [ '+v+' 0 ] 0 '+scale+' '+scale;
  }),'}'].join('\r\n')).join('\r\n')
}
function world(brushes,wad='brushlab.wad'){
  if(!/^[\w.-]{1,96}\.wad$/i.test(wad))throw Error('请输入英文 WAD 文件名，含 .wad 后缀。');
  return ['{','"classname" "worldspawn"','"mapversion" "220"','"wad" "'+wad+';"',brushes,'}',''].join('\r\n')
}
function load(s){
  const integer=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b, bad=()=>{throw Error('工程参数无效，请选择由本工具保存的 JSON。')};
  if(!s||!['terrain','wall','arch'].includes(s.kind)||!['xy','xz','yz'].includes(s.axis))bad();
  if(!Array.isArray(s.origin)||s.origin.length!==3||!s.origin.every(x=>integer(x,-4095,4095)))bad();
  if(![.25,.5,1,2,4].includes(s.scale)||![4,8,16,32,64].includes(s.snap))bad();
  const rules={nx:[2,20],ny:[2,20],step:[16,256],base:[4,512],amp:[0,640],seed:[0,999999],target:[4,2048],delta:[1,256],radius:[0,4],depth:[4,2048]};
  for(const k in rules)if(!integer(s[k],...rules[k]))bad();
  if(!Array.isArray(s.poly)||s.poly.length>96||!s.poly.every(p=>Array.isArray(p)&&p.length===2&&p.every(v=>integer(v,-4095,4095))))bad();
  if(!Array.isArray(s.h)||!s.pins||typeof s.pins!=='object'||(s.kind!=='arch'&&(s.h.length!==(s.nx+1)*(s.ny+1)||!s.h.every(v=>integer(v,4,2048)))))bad();
  if(![s.front,s.side].every(t=>typeof t==='string'&&/^[A-Za-z0-9_!~{}.+@#-]{1,15}$/.test(t)))bad();
  return s
}
return {initial,regen,flatZone,profiles,area,divide,convex,geometry,visible,bounds,toText,world,point,load,clamp,cross,dot,sub,avg};
})();
if(typeof module!=='undefined')module.exports=SolidKit;
