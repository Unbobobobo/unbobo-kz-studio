// Lighting probes for the editable map. An edge means two surfaces share a
// plausible open passage. It is not a promise that the jump can be completed.
const Route15=(()=>{
 'use strict';
 const {dot,avg}=SolidKit,limit=768,eps=.001;
 const kindRank={start:5,finish:5,landing:5,spawn:4,bhop:4,slide:3,platform:3,floor:1};
 const tools=/^(?:SKY|CLIP|PLAYERCLIP|NULL|NODRAW|AAATRIGGER|ORIGIN|HINT|SKIP|BEVEL|SOLIDHINT|UKS_LIGHT|UKS_UNBOBO|!.*)$/i;
 const lift=(p,h)=>[p[0],p[1],p[2]+h];
 const dist2=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2;
 const bounds=(a,b)=>({lo:a.map((x,j)=>Math.min(x,b[j])-eps),hi:a.map((x,j)=>Math.max(x,b[j])+eps)});
 // Intersect the actual convex half-spaces, rather than treating a diagonal
 // brush's enclosing box as a solid wall.
 function crossing(g,a,b){
  let enter=0,leave=1;
  for(const f of g.fs){
   const da=dot(f.n,a)-f.d,db=dot(f.n,b)-f.d;
   if(da>eps&&db>eps)return false;
   if(da<=eps&&db<=eps)continue;
   const t=da/(da-db);
   if(da>eps)enter=Math.max(enter,t);else leave=Math.min(leave,t);
   if(enter>=leave)return false
  }
  return true
 }
 function surface(it,f){
  return f.n[2]>=.18&&f.poly.length>=3&&!tools.test(f.tex)&&
    (/^(worldspawn|func_(wall|detail|plat|train|conveyor|wall_toggle))$/i.test(it.cls)||
     it.cls==='func_door'&&!(+it.e.kv.dmg)&&!it.e.kv.master&&!it.e.kv.targetname)
 }
 function at(it,f,x,y){
  const z=(f.d-x*f.n[0]-y*f.n[1])/f.n[2],p=[x,y,z];
  return it.g.fs.every(q=>dot(q.n,p)<=q.d+eps)?p:null
 }
 function faceInfo(f){
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  let area=0,perimeter=0;
  for(const [i,a] of f.poly.entries()){
   const b=f.poly[(i+1)%f.poly.length];
   for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],a[j]);hi[j]=Math.max(hi[j],a[j])}
   area+=a[0]*b[1]-a[1]*b[0];perimeter+=Math.hypot(a[0]-b[0],a[1]-b[1])
  }
  return {size:hi.map((v,j)=>v-lo[j]),area:Math.abs(area)/2,width:Math.abs(area)/Math.max(perimeter,eps)}
 }
 // Use a face-aligned grid. World X/Y sampling can miss most of a long,
 // diagonally placed slide even when its bounding rectangle is very large.
 function sampleGrid(f,take){
  let width=0,u,v;
  for(const [i,a] of f.poly.entries()){
   const b=f.poly[(i+1)%f.poly.length],x=b[0]-a[0],y=b[1]-a[1],w=Math.hypot(x,y);
   if(w>width){width=w;u=[x/w,y/w];v=[-u[1],u[0]]}
  }
  if(!width)return;
  function axis(dir){
   const projected=f.poly.map(p=>p[0]*dir[0]+p[1]*dir[1]),lo=Math.min(...projected),length=Math.max(...projected)-lo;
   const rise=(dir[0]*f.n[0]+dir[1]*f.n[1])/f.n[2],count=Math.min(8,Math.max(1,Math.ceil(length*Math.hypot(1,rise)/352)));
   return Array.from({length:count},(_,j)=>lo+length*(j+.5)/count)
  }
  const px=axis(u),py=axis(v);
  for(const x of px)for(const y of py)take(x*u[0]+y*v[0],x*u[1]+y*v[1])
 }
 function scan(items,{ids=null}={}){
  const chosen=ids==null?null:new Set(ids),warnings=[],probes=[];
  const world=items.filter(JumpLab.solid),spatial=SpatialIndex.create(world,()=>true),box=Build.bounds(world);
  const hazards=SpatialIndex.create(items,it=>!it.point&&/^(trigger_teleport|trigger_hurt)$/.test(it.cls)&&!it.e.kv.master);
  let capped=false,tests=0,budget=0;
  function query(q,index=spatial){
   if(budget>800000){capped=true;return []}
   const list=index.query(q);budget+=list.length;
   return list
  }
  function blocked(a,b,ignore){
   return query(bounds(a,b)).some(it=>it!==ignore&&crossing(it.g,a,b))
  }
  // Keep coordinates on the face. The centre of a standing hull on a ramp
  // must be lifted by its uphill corner before testing the surrounding space.
  function probe(it,f,p,kind){
   if(!p||p.some(x=>!Number.isFinite(x)||Math.abs(x)>4095)||++tests>18000||budget>800000)return null;
   const h=16*(Math.abs(f.n[0])+Math.abs(f.n[1]))/f.n[2],z=p[2]+h;
   const hull={lo:[p[0]-16,p[1]-16,z+.01],hi:[p[0]+16,p[1]+16,z+72]};
   if(hull.hi[2]>4095||query(hull).some(o=>o!==it&&SpatialIndex.overlap(o.g,hull))||
      query(hull,hazards).some(o=>SpatialIndex.overlap(o.g,hull)))return null;
   const eye=lift(p,40+h);
   const covered=eye[2]<box.hi[2]&&blocked(eye,[eye[0],eye[1],box.hi[2]+1],it);
   if(budget>800000)return null;
   return {id:it.id,p,kind,priority:kindRank[kind],eye,covered}
  }
  // Anchor the start/finish next to the front of the button. Spawn origins
  // and return targets are player centres, often several units off the floor.
  function anchor(mark,kind){
   const timer=kind==='start'||kind==='finish',[cx,cy,cz]=mark.g.center;
   const offsets=timer?[]:[[0,0]];
   if(timer){
    for(const margin of [20,39]){
     const dx=mark.g.size[0]/2+margin,dy=mark.g.size[1]/2+margin;
     offsets.push([dx,0],[-dx,0],[0,dy],[0,-dy],[dx,dy],[-dx,dy],[dx,-dy],[-dx,-dy])
    }
   }
   let best=null,distance=Infinity;
   for(const [u,v] of offsets){
    const x=cx+u,y=cy+v;
    if(u*u+v*v>distance)continue;
    for(const it of query(bounds([x,y,cz-256],[x,y,cz+8]))){
     if(chosen&&!chosen.has(it.id))continue;
     for(const f of it.g.fs){
      if(!surface(it,f)||f.n[2]<.7)continue;
      const p=at(it,f,x,y);
      if(!p||p[2]>cz+8||p[2]<cz-256)continue;
      const d=u*u+v*v+(p[2]+36-cz)**2;
      if(d>=distance)continue;
      const next=probe(it,f,p,kind);
      if(!next||blocked(next.eye,mark.g.center,mark))continue;
      best=next;distance=d
     }
    }
   }
   if(best&&!probes.some(q=>q.kind===kind&&dist2(q.p,best.p)<96**2&&!blocked(q.eye,best.eye)))probes.push(best)
  }
  const anchors=[];
  for(const it of items){
   const kind=it.point?(it.cls==='info_teleport_destination'?'landing':/^info_player_(start|deathmatch|vip)$/.test(it.cls)?'spawn':''):KZ115.timer(it.e);
   if(kind)anchors.push({it,kind})
  }
  anchors.sort((a,b)=>kindRank[b.kind]-kindRank[a.kind]);
  for(const {it,kind} of anchors){
   if(tests>4000||probes.length>=limit||budget>800000){capped=true;break}
   anchor(it,kind)
  }
  const faces=[];
  for(const it of world){
   if(chosen&&!chosen.has(it.id))continue;
   const bhop=KZ115.independentDoor(it)&&it.g.size[2]>Number(it.e.kv.lip||0);
   for(const f of it.g.fs){
    if(!surface(it,f))continue;
    const info=faceInfo(f),[w,d,rise]=info.size,steep=f.n[2]<.7;
    if(!chosen&&!bhop){
     // Thin wall caps, trims, bevels and the outside of a room ceiling.
     if(info.width<11.5||info.area<420||steep&&(rise<26||info.area<1300))continue;
     if(!steep&&it.g.size[2]>160&&Math.min(w,d)<48)continue;
     if(!steep&&box.size[2]>88&&w>box.size[0]*.58&&d>box.size[1]*.58&&
        it.g.lo[2]>box.lo[2]+box.size[2]*.55&&it.g.size[2]<96)continue
    }
    const kind=steep?'slide':bhop?'bhop':info.area>115000||Math.max(w,d)>580?'floor':'platform';
    faces.push({it,f,info,kind})
   }
  }
  faces.sort((a,b)=>kindRank[b.kind]-kindRank[a.kind]);
  for(const {it,f,info,kind} of faces){
   if(probes.length>=limit*3||tests>18000||budget>800000){capped=true;break}
   const center=avg(f.poly),[w,d,rise]=info.size,initial=probes.length;
   const take=p=>{const candidate=probe(it,f,p,kind);if(candidate)probes.push(candidate);return !!candidate};
   // Long slides and broad floors need several samples, especially if the
   // central ray falls in a pillar or the pit below a sequence of jumps.
   if(kind==='floor'||kind==='slide'&&Math.max(w,d,rise)>300){
    sampleGrid(f,(x,y)=>take(at(it,f,x,y)))
   }
   if(probes.length===initial&&!take(center)){
    // Retry inside the polygon, never on an exposed edge of a top face.
    for(const v of f.poly.slice(0,8))if(take(v.map((x,j)=>center[j]+.56*(x-center[j]))))break
   }
  }
  // A sealed room has a ceiling above its playable space, including SKY.
  // Open works in progress must still return points when no roof exists.
  const covered=probes.filter(p=>p.covered).length;
  const enclosed=covered>=3&&covered>=probes.length*.58&&probes.some(q=>q.covered&&q.priority>=4);
  const candidates=probes.filter(q=>!enclosed||chosen||q.covered||q.priority>=4);
  candidates.sort((a,b)=>b.priority-a.priority);
  const picked=[];
  for(const q of candidates){
   if(picked.length===limit){capped=true;break}
   const clearance=q.kind==='floor'?128:q.kind==='platform'?40:0;
   if(clearance&&picked.some(other=>dist2(q.p,other.p)<clearance*clearance&&!blocked(q.eye,other.eye)))continue;
   picked.push(q)
  }
  const edges=[],links=new Set(),degree=picked.map(()=>0);
  for(let i=0;i<picked.length&&budget<=800000;i++){
   const a=picked[i],neighbors=[];
   for(let j=0;j<picked.length;j++){
    if(i===j)continue;
    const b=picked[j],dz=Math.abs(b.p[2]-a.p[2]);
    if(dz>(a.kind==='slide'||b.kind==='slide'?336:152))continue;
    const dx=b.p[0]-a.p[0],dy=b.p[1]-a.p[1],r=dx*dx+dy*dy;
    if(r>420**2||r<1)continue;
    neighbors.push({j,dx,dy,r,d:r+dz*dz})
   }
   // A nearer neighbour in the same direction supersedes distant probes.
   // Different directions remain available at a bend or a branch.
   neighbors.sort((a,b)=>a.d-b.d);
   const rays=[];
   for(const n of neighbors.slice(0,24)){
    if(rays.length===5||budget>800000)break;
    if(rays.some(r=>n.dx*r.dx+n.dy*r.dy>.78*Math.sqrt(n.r*r.r)))continue;
    const b=picked[n.j];
    if(blocked(a.eye,b.eye)||budget>800000)continue;
    rays.push(n);
    const lo=Math.min(i,n.j),hi=Math.max(i,n.j);
    if(links.has(lo*limit+hi))continue;
    links.add(lo*limit+hi);edges.push([lo,hi]);degree[lo]++;degree[hi]++
   }
  }
  // Disconnected floor-only islands in a jump course are commonly pit
  // bottoms and decorative roof caps. Keep unanchored wings with platforms
  // or slides, and keep all floors in ordinary maps and manual selections.
  const nearRoute=new Set(),adj=picked.map(()=>[]);
  for(const [i,j] of edges){adj[i].push(j);adj[j].push(i)}
  const course=!chosen&&picked.some(q=>['bhop','start','finish','landing'].includes(q.kind));
  for(let i=0;i<picked.length;i++)if(!course||picked[i].kind!=='floor')nearRoute.add(i);
  for(const i of nearRoute)for(const j of adj[i])nearRoute.add(j);
  const points=[],idsOut=new Map();
  for(const [i,{id,p,kind,priority}] of picked.entries()){
   if(!nearRoute.has(i))continue;
   idsOut.set(i,points.length);
   points.push({id,p,kind,priority:chosen?Math.max(3,priority):degree[i]>=3?Math.min(5,priority+1):priority})
  }
  const routes=edges.filter(([i,j])=>idsOut.has(i)&&idsOut.has(j)).map(([i,j])=>[idsOut.get(i),idsOut.get(j)]);
  if(capped||budget>800000||tests>18000)warnings.push('路线采样已达到本次上限，请分区选择固体后再布光。');
  if(!points.length)warnings.push(chosen?'选区里没有净空足够的可用落脚面。':'没有找到可用落脚面，请选择需要照亮的跳台或地面。');
  return {points,edges:routes,warnings}
 }
 return {scan}
})();
