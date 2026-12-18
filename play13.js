// Local preview of common KZ movement. Read only the current brush snapshot.
// Positions are player hull centres, not the eye or the bottom of the hull.
const Play13=(()=>{
 'use strict';
 const dt=.01,gravity=JumpLab.defaults.gravity,jumpVelocity=JumpLab.defaults.vz;
 const {dot,sub}=SolidKit;
 const limit=(v,min,max)=>Math.max(min,Math.min(max,v));
 const number=(n,fallback=0)=>Number.isFinite(+n)?+n:fallback;
 const vec=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
 const scale=(p,k)=>p.map(n=>n*k),lift=(p,d)=>[p[0],p[1],p[2]+d];
 const stepTo=(p,v,t)=>[p[0]+t*v[0],p[1]+t*v[1],p[2]+t*v[2]];
 const horizontal=v=>Math.hypot(v[0],v[1]);
 const groundPlane=n=>n[2]>=.7;
 const angle=k=>number(String(k.angles||'').trim().split(/\s+/)[1],number(k.angle))*Math.PI/180;
 function moving(it){
  if(it.point||it.cls!=='func_door'||it.e.solids.length!==1||!JumpLab.solid(it))return false;
  const k=it.e.kv;
  return KZ115.down(k)&&!+k.spawnflags&&!+k.health&&!+k.dmg&&!k.targetname&&!k.master&&!k.zhlt_usemodel&&
   Number.isFinite(Number(k.lip||0))&&it.g.size[2]>Number(k.lip||0)
 }
 function create(items){
  const world=items.filter(JumpLab.solid),bounds=Build.bounds(world),bottom=bounds.lo[2]-192;
  const doors=new Map(),offsets=new Map(),active=new Map(),targets=new Map();
  const spawns=items.filter(it=>it.point&&/^info_player_(?:start|deathmatch)$/.test(it.cls))
    .sort((a,b)=>(a.cls==='info_player_start'?0:1)-(b.cls==='info_player_start'?0:1));
  for(const it of items){
   if(it.point&&it.cls==='info_teleport_destination'&&it.e.kv.targetname){
    const key=it.e.kv.targetname;
    targets.set(key,targets.has(key)?null:it)
   }
   if(!moving(it))continue;
   const k=it.e.kv;
   const depth=limit(it.g.size[2]-number(k.lip),0,8190);
   doors.set(it.id,{it,depth,speed:limit(number(k.speed,100)||100,1,2000),wait:limit(number(k.wait,1),-1,3600)});
   offsets.set(it.id,0)
  }
  // The index encloses each platform's entire travel. Narrow phase tests
  // transform player coordinates back into the brush's original frame.
  const index=SpatialIndex.create(world.map(it=>{
   const d=doors.get(it.id);
   if(!d)return it;
   return {g:{lo:lift(it.g.lo,-d.depth),hi:it.g.hi},id:it.id,source:it}
  }),()=>true);
  const triggers=SpatialIndex.create(items,it=>!it.point&&it.cls==='trigger_teleport'&&!it.e.kv.master);
  let pos=[0,0,0],vel=[0,0,0],half=36,floor=null,yaw=0,pitch=0,jumps=0,elapsed=0,timer=null,running=false;
  let note='',until=0,initial=null,checkpoint=null,carry=0,nextTele=0,jumpHeld=false,useHeld=false,jumpEdge=false,useEdge=false;
  function tell(s){note=s;until=elapsed+2.2}
  function state(){
   return {eye:lift(pos,half===36?28:12),foot:lift(pos,-half),vel:vel.slice(),speed:horizontal(vel),
    ground:!!floor,duck:half===18,offsets,message:elapsed<until?note:'',yaw,pitch,jumpCount:jumps,hasSave:!!checkpoint,timer,running}
  }
  function box(a,b,h,r=16){
   const w=[r,r,h];
   return {lo:a.map((n,i)=>Math.min(n,b[i])-w[i]-.001),hi:a.map((n,i)=>Math.max(n,b[i])+w[i]+.001)}
  }
  function cast(a,b,h=half,omit=-1){
   let first=null;
   for(const obj of index.query(box(a,b,h))){
    if(obj.id===omit)continue;
    const it=obj.source||obj,z=offsets.get(it.id)||0;
    const hit=z?JumpLab.sweep(it.g,lift(a,-z),lift(b,-z),h):JumpLab.sweep(it.g,a,b,h);
    if(!hit)continue;
    if(hit.inside)return {...hit,it};
    if(!first||hit.t<first.t-1e-7||Math.abs(hit.t-first.t)<1e-7&&hit.normal[2]>first.normal[2])
     first={...hit,it}
   }
   return first
  }
  function contact(p,h,range=2){
   const q=cast(p,lift(p,-range),h);
   return q&&!q.inside&&groundPlane(q.normal)?{p:lift(p,-range*q.t),it:q.it}:null
  }
  function settle(range=2){
   const f=vel[2]<=0&&contact(pos,half,range);
   floor=f?.it||null;
   if(f){pos=f.p;vel[2]=0}
  }
  function snapshot(){
   return {pos:pos.slice(),vel:vel.slice(),half,floor,yaw,pitch,jumps,elapsed,timer,running,nextTele,
    active:[...active].map(([id,d])=>[id,{...d}])}
  }
  function restore(s,text){
   if(!s)throw Error('请先开始即时试跳。');
   ({half,floor,yaw,pitch,jumps,elapsed,timer,running,nextTele}=s);
   pos=s.pos.slice();vel=s.vel.slice();
   for(const id of active.keys())offsets.set(id,0);
   active.clear();
   for(const [id,d] of s.active){active.set(id,{...d});offsets.set(id,d.z)}
   carry=0;jumpHeld=useHeld=jumpEdge=useEdge=false;
   tell(text);return state()
  }
  // Spawn origins represent the hull centre. A camera may float well above
  // the course; look for the nearest walkable surface below it first.
  function findFloor(p,range,lifts=[0,18,36,64]){
   for(const z of lifts){
    const q=lift(p,z);
    if(cast(q,q,36))continue;
    const f=contact(q,36,range+z);
    if(f)return f
   }
   return null
  }
  function start(eye,dir,fromSpawn=false){
   if(!world.length)throw Error('请先建造一块可站立的固体，再开始试跳。');
   checkpoint=null;initial=null;active.clear();for(const id of offsets.keys())offsets.set(id,0);
   half=36;vel=[0,0,0];jumps=elapsed=nextTele=0;timer=null;running=false;
   const direction=vec(dir)?dir:[1,0,0],camera=vec(eye)?lift(eye,-28):null;
   yaw=Math.atan2(direction[1],direction[0]);
   pitch=Math.atan2(direction[2],horizontal(direction));
   let f=null,reason='从当前视角试跳';
   if(!fromSpawn&&camera)f=findFloor(camera,768);
   // A free editor camera outside a sealed level may face the roof, while
   // every spawn is indoors. Do not silently put the player on the roof.
   if(f&&spawns.length&&camera[2]>bounds.hi[2]&&f.p[2]-36>=bounds.hi[2]-.01)f=null;
   if(!f)for(const it of spawns){
    const s=findFloor(it.g.center,2048,[0,4,18,36]);
    if(!s)continue;
    f=s;yaw=angle(it.e.kv);pitch=0;reason='从出生点试跳';break
   }
   if(!f&&camera){
    // Wide editor framing can put the camera far beyond a small draft.
    // Try the sight line, then the closest suitable top near that line.
    const length=Math.hypot(...direction)||1,axis=scale(direction,1/length);
    for(let d=0;!f&&d<=4096;d+=64){
     const p=stepTo(camera,axis,d);
     if(p[2]<bottom&&axis[2]<=0)break;
     f=findFloor(p,16384,[0,36,72])
    }
    if(!f){
     const options=[];
     for(const it of world){
      const {hi,center}=it.g,q=[center[0],center[1],hi[2]+36],v=sub(q,camera);
      const along=Math.max(0,dot(v,axis));
      const score=Math.hypot(...sub(v,scale(axis,along)))+.12*along;
      options.push({q,score})
     }
     options.sort((a,b)=>a.score-b.score);
     for(const {q} of options.slice(0,96)){f=findFloor(q,512,[0]);if(f)break}
    }
    reason=fromSpawn?'没有可用出生点，已移到附近地面':'已移到视线附近的可站立表面'
   }
   if(!f)throw Error('找不到足够的站立空间。请移动到开阔地面上方，或添加有效出生点。');
   pos=f.p;floor=f.it;
   initial=snapshot();return restore(initial,reason)
  }
  function doorsTick(){
   if(floor&&doors.has(floor.id)&&!active.has(floor.id))active.set(floor.id,{z:0,up:false,wait:0});
   for(const [id,d] of active){
    const {it,depth,speed,wait}=doors.get(id);
    if(d.wait>0){d.wait=Math.max(0,d.wait-dt);continue}
    const z=d.up?Math.min(0,d.z+speed*dt):Math.max(-depth,d.z-speed*dt);
    const dz=z-d.z;
    // Riders follow a moving floor. A blocked return waits instead of
    // intersecting the hull or teleporting the player through a ceiling.
    if(floor===it){
     const next=lift(pos,dz),obstruction=cast(pos,next,half,id);
     if(obstruction){
      if(dz>=0)continue;
      pos=stepTo(pos,[0,0,dz],obstruction.t);floor=obstruction.it
     }else pos=next
    }else if(dz>0&&JumpLab.sweep(it.g,lift(pos,-d.z),lift(pos,-z),half))continue;
    offsets.set(id,z);d.z=z;
    if(d.up&&z===0)active.delete(id);
    else if(!d.up&&z===-depth){d.up=true;d.wait=wait<0?Infinity:wait}
   }
  }
  function duck(want){
   const h=want?18:36;
   if(h===half)return;
   const q=floor?lift(pos,h-half):pos;
   if(h<half||!cast(q,q,h)){pos=q;half=h}
  }
  function accelerate(input){
   if(floor){
    const speed=horizontal(vel),drop=Math.max(75,speed)*4*dt;
    if(speed>0){const f=Math.max(0,1-drop/speed);vel[0]*=f;vel[1]*=f}
   }
   const f=limit(number(input.forward),-1,1),r=limit(number(input.right),-1,1),norm=Math.hypot(f,r);
   if(!norm)return;
   const c=Math.cos(yaw),s=Math.sin(yaw),x=(c*f+s*r)/norm,y=(s*f-c*r)/norm;
   const wish=250*Math.min(1,norm)*(input.walk ? .52 : 1)*(half===18&&floor ? .34 : 1);
   const cap=floor?wish:Math.min(30,wish);
   const gain=limit(cap-vel[0]*x-vel[1]*y,0,wish*(floor?5:10)*dt);
   vel[0]+=gain*x;vel[1]+=gain*y
  }
  function slide(start,speed){
   let p=start,v=speed,left=dt,blocked=false;
   const planes=[];
   for(let i=0;i<5&&left>1e-8;i++){
    const q=stepTo(p,v,left),hit=cast(p,q);
    if(!hit){p=q;break}
    if(hit.inside){v=[0,0,0];break}
    if(hit.t>0)p=stepTo(p,v,left*hit.t);
    left*=1-hit.t;
    const n=hit.normal;
    if(!groundPlane(n))blocked=true;
    // On a walkable ramp keep ground speed in XY. Repeatedly clipping a
    // horizontal velocity into the plane would damp it every command tick.
    if(floor&&groundPlane(n))v=[v[0],v[1],-(n[0]*v[0]+n[1]*v[1])/n[2]];
    else if(n[2]>.9999&&v[2]<=0)v=[v[0],v[1],0];
    else v=stepTo(v,n,-Math.min(0,dot(v,n)));
    // A second non-parallel surface can constrain movement to their seam.
    if(planes.some(u=>dot(u,v)<-1e-6)){
     const line=SolidKit.cross(planes.at(-1),n),l2=dot(line,line);
     v=l2>1e-8?scale(line,dot(speed,line)/l2):[0,0,0];
     if(planes.some(u=>dot(u,v)<-1e-6))v=[0,0,0]
    }
    planes.push(n);
    if(dot(v,speed)<=1e-9){v=[0,0,0];break}
   }
   return {p,v,blocked}
  }
  function move(){
   const start=pos,wasGround=!!floor;
   if(!floor)vel[2]=Math.max(-2000,vel[2]-gravity*dt/2);
   let moved=slide(start,vel);
   if(wasGround&&moved.blocked&&horizontal(vel)>.01){
    // Compare normal slide with up-horizontal-down travel. A flat 18 u
    // step is allowed. A wall or a low overhang cannot be stepped through.
    const up=cast(start,lift(start,18));
    const rise=18*(up?up.t:1);
    if(rise>.01){
     const high=slide(lift(start,rise),vel),down=contact(high.p,half,rise+2);
     if(down&&down.p[2]-start[2]<=18.001&&horizontal(sub(down.p,start))>horizontal(sub(moved.p,start))+.0001)
      moved={p:down.p,v:[high.v[0],high.v[1],0]}
    }
   }
   pos=moved.p;vel=moved.v;
   if(!wasGround)vel[2]=Math.max(-2000,vel[2]-gravity*dt/2);
   // Running up a gentle slope should not launch the player at its crest.
   if(wasGround&&vel[2]>0)vel[2]=0;
   settle(wasGround?3:2)
  }
  function teleport(a,b){
   if(elapsed<nextTele)return;
   for(const it of triggers.query(box(a,b,half))){
    if(!JumpLab.sweep(it.g,a,b,half))continue;
    nextTele=elapsed+.2;
    const dest=targets.get(it.e.kv.target);
    if(!dest){tell('回传目标缺失或重名');return}
    // Destination origins sit at the player's feet, unlike spawn origins.
    const p=lift(dest.g.center,half+1);
    if(cast(p,p)){tell('回传落点净空不足');return}
    pos=p;vel=[0,0,0];yaw=angle(dest.e.kv);pitch=0;settle();tell('已回传');return
   }
  }
  function useTimer(){
   const from=lift(pos,half===36?28:12);
   const ray=[Math.cos(pitch)*Math.cos(yaw),Math.cos(pitch)*Math.sin(yaw),Math.sin(pitch)];
   let near=64,button=null;
   for(const obj of index.query(box(from,stepTo(from,ray,64),0,0))){
    const it=obj.source||obj,p=lift(from,-(offsets.get(it.id)||0));
    let a=0,b=near;
    for(const face of it.g.fs){
     const room=face.d-dot(face.n,p),rate=dot(face.n,ray);
     if(Math.abs(rate)<1e-7){if(room<0){b=-1;break}}
     else if(rate>0)b=Math.min(b,room/rate);
     else a=Math.max(a,room/rate);
     if(a>b)break
    }
    if(a<=b&&a<=near){near=a;button=it}
   }
   const kind=button&&KZ115.timer(button.e);
   if(kind==='start'){timer=0;running=true;tell('开始试跳计时')}
   else if(kind==='finish'&&running){running=false;tell('完成 · '+timer.toFixed(2)+' 秒')}
   else tell(kind==='finish'?'请先按起点按钮':'请靠近并对准计时按钮')
  }
  function step(input={},seconds=dt){
   if(!initial)throw Error('请先开始即时试跳。');
   yaw=number(input.yaw,yaw);pitch=limit(number(input.pitch,pitch),-Math.PI/2,Math.PI/2);
   jumpEdge=jumpEdge||!!input.jumpPulse||!!input.jump&&!jumpHeld;
   useEdge=useEdge||!!input.use&&!useHeld;
   jumpHeld=!!input.jump;useHeld=!!input.use;
   // Bound catch-up on window stalls. Keep short key presses until there
   // is at least one physics tick even on high-refresh displays.
   carry+=limit(number(seconds),0,.25);
   while(carry>=dt-1e-9){
    carry-=dt;elapsed+=dt;if(running)timer+=dt;
    if(useEdge)useTimer();useEdge=false;
    duck(!!input.duck);
    if(jumpEdge&&floor){vel[2]=jumpVelocity;floor=null;jumps++}
    jumpEdge=false;
    doorsTick();accelerate(input);
    const start=pos;
    move();teleport(start,pos);
    if(pos[2]<bottom||Math.max(Math.abs(pos[0]),Math.abs(pos[1]))>8192||!vec(pos))
     return restore(checkpoint||initial,checkpoint?'离开地图，已读点':'离开地图，已回到起点')
   }
   return state()
  }
  function save(){
   if(!initial)throw Error('请先开始即时试跳。');
   checkpoint=snapshot();tell('已存点');return state()
  }
  function load(){
   if(!checkpoint){tell('请先存点');return state()}
   return restore(checkpoint,'已读点')
  }
  return {start,step,save,load,reset:()=>restore(initial,'已重新开始试跳'),get state(){return state()}}
 }
 return {create,moving}
})();
