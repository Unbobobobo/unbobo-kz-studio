// A one-jump predictor, using a swept axis-aligned player hull and static convex MAP brushes.
// Assumes a fixed command step. Does not run engine code, operate the game, or generate input.
const JumpLab=(()=>{
 'use strict';
 const EPS=1e-7,H=16,rad=Math.PI/180;
 const defaults={speed:250,wish:250,aa:10,gravity:800,vz:Math.sqrt(2*800*45),fps:100,
   retreat:8,lateral:0,yaw:0,strategy:'coast',stance:'stand',duckMs:200,swap:4,sync:100};
 const fail=s=>{throw Error(s)},dot=SolidKit.dot,cross=SolidKit.cross,sub=SolidKit.sub,add=Studio.add;
 const len=v=>Math.hypot(...v),mul=(v,s)=>v.map(x=>x*s),unit=v=>mul(v,1/len(v));
 const step=(p,d,t)=>p.map((v,i)=>v+t*d[i]),xy=v=>v.slice(0,2),lerp=(p,q,t)=>step(p,sub(q,p),t);
 const hullCache=new WeakMap(),axes=[[1,0,0],[0,1,0],[0,0,1]];
 function solid(it){
   return !it.point&&!(['func_group','func_detail','worldspawn'].includes(it.cls)&&Number(it.e?.kv?.zhlt_noclip))&&!/^(?:trigger_|func_(?:illusionary|water|ladder|friction|buyzone|escapezone|bomb_target|hostage_rescue|vip_safetyzone|grenadecatch|weaponcheck)$)/i.test(it.cls||'')&&
     !it.g.fs.every(f=>/^(?:AAATRIGGER|ORIGIN|HINT|SKIP|!.*)$/i.test(f.tex))
 }
 function platform(it){
   if(!it||!solid(it))fail('请选择两个有碰撞的实体块或世界 Brush。');
   const face=it.g.fs.find(f=>f.n[2]>1-1e-8&&f.poly.length>=3&&f.poly.every(p=>Math.abs(p[2]-it.g.hi[2])<.01));
   if(!face)fail('目前起点和落点都需要水平顶面。仅有斜面或尖顶的物体无法作为跳台。');
   const poly=face.poly.map(xy),center=SolidKit.avg(poly);
   const tests=[[1,0],[-1,0],[0,1],[0,-1]];
   for(const [j,p]of poly.entries()){
    const d=sub(poly[(j+1)%poly.length],p);if(len(d)<.0001)continue;
    let n=unit([d[1],-d[0]]);if(dot(n,sub(center,p))>0)n=mul(n,-1);
    tests.push(n)
   }
   const planes=tests.map(n=>({n,d:Math.max(...poly.map(p=>dot(n,p))),r:H*(Math.abs(n[0])+Math.abs(n[1]))}));
   return {it,center,poly,z:it.g.hi[2],planes}
 }
 function margin(top,p,padded=true){
  return Math.min(...top.planes.map(f=>f.d+(padded?f.r:0)-dot(f.n,p)))
 }
 function interval(top,src,direction,padded=true){
   let lo=-Infinity,hi=Infinity;
   for(const q of top.planes){
    const d=q.d+(padded?q.r:0)-dot(q.n,src),rate=dot(q.n,direction);
    if(Math.abs(rate)<EPS){if(d<-EPS)return null}
    else if(rate>0)hi=Math.min(hi,d/rate);else lo=Math.max(lo,d/rate)
   }
   return lo<=hi+EPS?[lo,hi]:null
 }
 // Separating axes for a convex brush against a box are the two sets of face
 // normals plus all edge/box-axis cross products. Intersect their time intervals.
 function hull(g){
   if(hullCache.has(g))return hullCache.get(g);
   const set=new Map(),points=[];
   function include(v){
    if(len(v)<1e-7)return;
    let n=unit(v);if(n.find(x=>Math.abs(x)>EPS)<0)n=mul(n,-1);
    set.set(n.map(x=>Math.round(x*1e7)).join(','),n)
   }
   axes.forEach(include);
   for(const f of g.fs){
    include(f.n);
    for(let j=0;j<f.poly.length;j++){
     const p=f.poly[j],e=sub(f.poly[(j+1)%f.poly.length],p);points.push(p);
     for(const a of axes)include(cross(e,a))
    }
   }
   const sides=[];
   for(const n of set.values()){
    const d=points.map(p=>dot(p,n)),r=H*(Math.abs(n[0])+Math.abs(n[1]));
    sides.push({n,lo:Math.min(...d)-r,hi:Math.max(...d)+r,z:Math.abs(n[2])})
   }
   hullCache.set(g,sides);return sides
 }
 function sweep(g,start,end,half){
   const move=sub(end,start);
   for(let j=0;j<3;j++){
    const size=j===2?half:H;
    if(Math.max(start[j],end[j])+size<g.lo[j]-EPS||Math.min(start[j],end[j])-size>g.hi[j]+EPS)return null
   }
   let enter=-Infinity,exit=Infinity,normal=null;
   for(const f of hull(g)){
    const lo=f.lo-half*f.z,hi=f.hi+half*f.z,a=dot(start,f.n),v=dot(move,f.n);
    if(Math.abs(v)<EPS){
     // Parallel travel on an exactly touching plane does not constitute penetration.
     if(a<=lo+EPS||a>=hi-EPS)return null;
     continue
    }
    const first=((v>0?lo:hi)-a)/v,last=((v>0?hi:lo)-a)/v;
    if(first>enter+EPS||Math.abs(first-enter)<=EPS&&f.z>Math.abs(normal?.[2]||0)){
     enter=first;normal=v>0?mul(f.n,-1):f.n
    }
    exit=Math.min(exit,last);
    if(enter>=exit-EPS||enter>1+EPS||exit<=EPS)return null
   }
   if(exit<=EPS||enter>1+EPS||exit<=enter+EPS)return null;
   return {t:Math.max(0,Math.min(1,enter)),normal:normal||[0,0,0],inside:enter<-EPS}
 }
 function options(p){
   const v={...defaults,...p};
   for(const [k,label,min,max] of [
    ['speed','起跳水平速度',0,4000],['vz','起跳竖直速度',1,1500],['wish','移动输入速度',0,1000],
    ['aa','空中加速系数',0,1000],['gravity','重力',50,5000],['fps','帧率',10,500],
    ['retreat','起跳退量',0,8190],['lateral','起跳横移',-4095,4095],['yaw','起跳偏角',-180,180],
    ['duckMs','收腿时刻',0,5000],['swap','换向帧数',1,500],['sync','加速帧占比',0,100]
   ])if(!Number.isFinite(v[k])||v[k]<min||v[k]>max)fail(label+'需在 '+min+' 至 '+max+' 之间。');
   if(!Number.isInteger(v.swap))fail('换向帧数需要是整数。');
   if(!['stand','duck','crouch'].includes(v.stance)||!['coast','alternate','aim','brake'].includes(v.strategy))fail('请选择有效的起跳方式和加速策略。');
   return v
 }
 function airVelocity(vel,p,frame,destination,cur){
   const enabled=Math.floor((frame+1)*p.sync/100)>Math.floor(frame*p.sync/100);
   if(!enabled||p.strategy==='coast'||!p.aa||!p.wish)return vel;
   const speed=len(vel),theta=speed?Math.atan2(vel[1],vel[0]):Math.atan2(destination[1]-cur[1],destination[0]-cur[0]);
   const optimal=StrafeMath.solve({speed,wish:p.wish,aa:p.aa,fps:p.fps});
   let sign=Math.floor((frame+Math.floor(p.swap/2))/p.swap)%2?-1:1;
   if(p.strategy==='aim'){
    const to=sub(destination,xy(cur));sign=vel[0]*to[1]-vel[1]*to[0]>=0?1:-1
   }
   if(p.strategy==='brake'&&speed<=optimal.accel)return [0,0];
   const angle=theta+(p.strategy==='brake'?Math.PI:sign*(optimal.bestAngle||0)*rad);
   const input=[Math.cos(angle),Math.sin(angle)],gain=Math.max(0,Math.min(optimal.accel,optimal.limit-dot(vel,input)));
   return step(vel,input,gain)
 }
 function simulate(list,from,to,config={}){
   const p=options(config),a=platform(from),b=platform(to),diff=sub(b.center,a.center);
   if(from===to||len(diff)<.01)fail('起点与落点在俯视图中重合，请改选两个不同的跳台。');
   const dir=unit(diff),side=[-dir[1],dir[0]],line=step(a.center,side,p.lateral);
   const ra=interval(a,line,dir),rb=interval(b,line,dir),bareA=interval(a,line,dir,false),bareB=interval(b,line,dir,false);
   if(!ra)fail('起跳横移超出跳台，请减小横移。');
   const start=step(line,dir,ra[1]-p.retreat),launchMargin=margin(a,start);
   if(launchMargin<-.001)fail('起跳退量超出跳台，请减小退量。');
   if(p.retreat===0||launchMargin<EPS)fail('起跳中心恰好在碰撞边界上。请至少向内退 0.01 u 并避开侧边。');
   const heading=Math.atan2(dir[1],dir[0])+p.yaw*rad,dt=1/p.fps;
   let vel=[p.speed*Math.cos(heading),p.speed*Math.sin(heading)],vz=p.vz;
   let half=p.stance==='crouch'?18:36,cur=[...start,a.z+half],time=0,peak=0,travel=0;
   const dz=b.z-a.z;
   const possible=list.filter(solid);
   const path=[];
   const addPoint=()=>{const foot=[cur[0],cur[1],cur[2]-half],height=2*half;peak=Math.max(peak,foot[2]-a.z);path.push({foot,height,time,speed:len(vel)})};
   addPoint();
   function done(status,hit=null){
    const point=path.at(-1).foot,end=xy(point),relative=dot(sub(end,line),dir);
    return {status,hit:hit?.id??null,hitClass:hit?.cls||'',path,time,peak,travel,start:xy(start),end,
      launchMargin,launchCenterMargin:margin(a,start,false),landingMargin:margin(b,end),landingCenterMargin:margin(b,end,false),
      gap:bareA&&bareB?bareB[0]-bareA[1]:null,needed:rb?rb[0]-(ra[1]-p.retreat):null,
      remaining:rb?rb[0]-relative:null,overshoot:rb?relative-rb[1]:null,
      dz,speed:len(vel),dir,origin:a.center,z0:a.z,z1:b.z,fromId:from.id,toId:to.id,
      startPoly:a.poly,endPoly:b.poly,options:p}
   }
   // Check standing space before a possible first-frame crouch.
   for(const it of possible){
     const contact=sweep(it.g,cur,cur,half);
     if(contact?.inside)return done('startBlocked',it)
   }
   const horizon=Math.min(10,Math.max(1.2,(p.vz+Math.sqrt(p.vz*p.vz+2*p.gravity*(Math.max(-dz,0)+96)))/p.gravity+.15));
   const steps=Math.ceil(horizon*p.fps);
   const bottom=Math.min(a.z,b.z)-1;
   // One conservative broad phase excludes distant solids for the whole flight.
   const bound=horizon*Math.sqrt(p.speed*p.speed+steps*Math.min(30,p.wish)**2)+H+2;
   const nearby=possible.filter(i=>i.g.hi[2]>=bottom&&i.g.lo[2]<=a.z+72+p.vz*p.vz/(2*p.gravity)+.1&&
     i.g.hi[0]>=start[0]-bound&&i.g.lo[0]<=start[0]+bound&&i.g.hi[1]>=start[1]-bound&&i.g.lo[1]<=start[1]+bound);
   for(let k=0;k<steps;k++){
    if(p.stance==='duck'&&half===36&&k*1000/p.fps+EPS>=p.duckMs){half=18;addPoint()}
    vel=airVelocity(vel,p,k,b.center,cur);
    const next=[cur[0]+vel[0]*dt,cur[1]+vel[1]*dt,cur[2]+vz*dt-.5*p.gravity*dt*dt];
    const fromFoot=cur[2]-half,toFoot=next[2]-half;
    // Stop at the descending target plane even if the player misses it horizontally.
    const desc=toFoot<fromFoot&&toFoot<=b.z+EPS&&fromFoot>=b.z-EPS;
    const event=desc?Math.max(0,Math.min(1,(fromFoot-b.z)/(fromFoot-toFoot))):1;
    let first=null;
    for(const it of nearby){
     const g=it.g;
     if(g.hi[0]+H<Math.min(cur[0],next[0])||g.lo[0]-H>Math.max(cur[0],next[0])||
        g.hi[1]+H<Math.min(cur[1],next[1])||g.lo[1]-H>Math.max(cur[1],next[1])||
        g.hi[2]<Math.min(fromFoot,toFoot)-EPS||g.lo[2]>Math.max(cur[2],next[2])+half+EPS)continue;
     const hit=sweep(g,cur,next,half);
     if(!hit||hit.t>event+EPS)continue;
     if(!first||hit.t<first.t-EPS||Math.abs(hit.t-first.t)<EPS&&it===to&&hit.normal[2]>.999)first={...hit,it}
    }
    const frac=first?first.t:event;
    cur=lerp(cur,next,frac);time=(k+frac)*dt;travel+=len(vel)*dt*frac;vz-=p.gravity*dt*frac;addPoint();
    if(first){
     if(first.inside)return done('startBlocked',first.it);
     const z=first.normal[2];
     if(first.it===to&&z>.999&&margin(b,xy(cur))>EPS)return done('landed',to);
     return done(z<-.7?'ceiling':z>.7?'otherFloor':first.it===to?'ledge':'wall',first.it)
    }
    if(desc){
     if(margin(b,xy(cur))>EPS)return done('landed',to);
     const pos=dot(sub(xy(cur),line),dir);
     return done(!rb?'lateral':pos<rb[0]-EPS?'short':pos>rb[1]+EPS?'long':'lateral')
    }
    if(vz<0&&toFoot<bottom&&peak<dz-EPS)return done('high')
   }
   return done(peak<dz-EPS?'high':'timeout')
 }
 return {simulate,defaults,options,platform,interval,margin,sweep,solid}
})();
