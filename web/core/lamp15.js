// A lamp is one non-solid brush model. Only its paired light entity illuminates
// the room. This module never edits a document or uses the active material.
const Lamp15=(()=>{
 'use strict';
 const {dot,sub}=SolidKit,{frame,uv,point,preview}=Surface112;
 const near=(a,b)=>Math.hypot(...sub(a,b)),within=p=>Array.isArray(p)&&p.length===3&&p.every(n=>Number.isFinite(n)&&Math.abs(n)<=4095);
 const worlds=new WeakMap(),planes=new WeakMap();
 // Width, height, base depth, lens depth, casing, lens layout.
 const profiles={
  jungle:[26,20,4,4,'UKS_LIME','single'],
  camp:[20,28,5,5,'UKS_DECK','single'],
  factory:[64,20,4,3,'UKS_ALLOY','rows'],
  mine:[32,16,6,4,'KB_SIDE','single'],
  ruins:[30,30,6,3,'UKS_SANDSTONE','single'],
  city:[48,14,3,3,'UKS_ALLOY','single'],
  park:[42,22,4,4,'UKS_AMBER','pair']
 };
 function index(items){
  // A flattened item list is immutable. Do not cache by document, which
  // survives edits, or by numeric id, which changes when an entity is deleted.
  if(!worlds.has(items))worlds.set(items,SpatialIndex.create(items,it=>
   !it.point&&(JumpLab.solid(it)||it.cls==='func_illusionary'||it.cls==='func_ladder')));
  return worlds.get(items)
 }
 function supports(it){
  if(it.cls!=='worldspawn'&&it.cls!=='func_detail'&&it.cls!=='func_wall')return [];
  const {g}=it;
  if(!planes.has(g)){
   const out=[];
   for(const f of g.fs){
    if(f.poly.length<3||!Paint114.allowed(f.tex)||/^(?:[{+]|UKS_LIGHT$)/i.test(f.tex))continue;
    const kind=f.n[2]<-.965?'ceiling':Math.abs(f.n[2])<.005?'wall':null;
    if(!kind)continue;
    try{out.push({f:frame(f),kind})}catch{/* A malformed face cannot support a lamp. */}
   }
   planes.set(g,out)
  }
  return planes.get(g)
 }
 // Move the proposed centre inside the face, allowing for the four corners
 // of the housing. A clipped corner cannot be treated as an AABB support.
 function anchor(f,centre,w,h){
  let [x,y]=uv(f,centre).map(Math.round);
  const edges=f.edges.map(({inside,p})=>{
   const a=dot(inside,f.u),b=dot(inside,f.v);
   return [a,b,dot(inside,sub(p,f.origin))+w*Math.abs(a)+h*Math.abs(b)+1]
  });
  for(let i=0;i<5;i++){
   let ok=true;
   for(const [a,b,k] of edges){
    const d=k-a*x-b*y;
    if(d>1e-5){x+=a*d;y+=b*d;ok=false}
   }
   if(ok)return [x,y]
  }
  return edges.every(([a,b,k])=>a*x+b*y>=k-.001)?[x,y]:null
 }
 const around=(p,r)=>({lo:p.map(n=>n-r),hi:p.map(n=>n+r)});
 // Clip the finite segment against every convex solid, including sloped cuts.
 // The light must face open air both towards the target and towards its lens.
 function clear(tree,a,b){
  const d=sub(b,a),box={lo:a.map((n,j)=>Math.min(n,b[j])-.01),hi:a.map((n,j)=>Math.max(n,b[j])+.01)};
  for(const {g} of tree.query(box)){
   let lo=0,hi=1;
   for(const f of g.fs){
    const t=f.d-dot(f.n,a),v=dot(f.n,d);
    if(Math.abs(v)<1e-8){if(t<0){lo=2;break}}
    else if(v>0)hi=Math.min(hi,t/v);
    else lo=Math.max(lo,t/v);
    if(lo>hi)break
   }
   if(hi>lo+1e-6)return false
  }
  return true
 }
 function make(site,profile,id,tree,placed){
  const {f,kind,at,pos,base,hostId,drop}=site,[w,h,depth,glass,tex,layout]=profile;
  const pair=layout==='pair',twins=pair||layout==='rows';
  const panel=(surface,[x,y],du,dv,z,t)=>preview(surface,[x-du,y-dv],[x+du,y+dv],z,t);
  // Tall halls may use a vertical pendant. Attach the stem to the exact
  // original plane and place the housing flush underneath its lower cap.
  const stem=drop?panel(f,at,2,2,drop,'KB_SIDE'):null;
  const mount=stem?{...f,origin:point(f,[0,0],drop),points:stem.g.fs[0].points}:f;
  const body=panel(mount,at,w/2,h/2,depth,tex),face=frame(body.g.fs[0]),mid=uv(face,base);
  const parts=stem?[stem,body]:[body];
  const r=w/2-3,s=h/2-3;
  for(const k of twins?[-1,1]:[0]){
   const c=[mid[0]+(pair?k*(r+1)/2:0),mid[1]+(!pair?k*(s+1)/2:0)];
   parts.push(panel(face,c,pair?(r-1)/2:r,layout==='rows'?(s-1)/2:s,glass,'UKS_LIGHT'))
  }
  for(const {g} of parts){
   if(!within(g.lo)||!within(g.hi)||g.lo[2]<site.floor+82)return null;
   if(tree.query(g).some(it=>SpatialIndex.overlap(g,it.g)))return null;
   for(const prior of placed)if(prior?.entity?.solids?.some(b=>SpatialIndex.overlap(g,IO.geo(b))))return null
  }
  const entity=IO.ent('func_illusionary');
  Object.assign(entity.kv,{rendermode:'0',renderamt:'255',zhlt_lightflags:'0',_minlight:'0.65',_uks_fixture:'1',_uks_lightid:id});
  entity.solids=parts.map(p=>p.lines);
  return {pos,entity,kind,base,normal:f.n.slice(),hostId,drop}
 }
 function fit(items,proposedPos,target,preset,options={}){
  if(!Array.isArray(items)||!items.length||!within(proposedPos)||!within(target))return null;
  const id=String(options?.id||'lamp');
  if(id.length>128||/["\x00-\x1f]/.test(id))return null;
  const tree=index(items),placed=Array.isArray(options?.placed)?options.placed:[];
  const profile=Object.hasOwn(profiles,preset)?profiles[preset]:profiles.factory;
  const [w,h,depth,glass]=profile,sites=[],aim=target.slice();aim[2]+=3;
  const distance=depth+glass+20;
  const zone=around(proposedPos,217);
  if(options?.pendant!==false)zone.hi[2]+=328;
  for(const it of tree.query(zone)){
   for(const {f,kind} of supports(it)){
    const dist=dot(f.n,sub(proposedPos,f.origin));
    const hanging=options?.pendant!==false&&f.n[2]< -1+1e-12&&dist>=distance+96;
    const drop=hanging?Math.floor(dist-distance):0;
    if(dist<.01||drop>512||!hanging&&dist>216||dot(f.n,sub(aim,f.origin))<distance+drop+3)continue;
    const preferred=proposedPos.slice();
    if(kind==='wall')preferred[2]=Math.max(preferred[2],target[2]+84+h/2);
    const at=anchor(f,preferred,w/2,h/2);
    if(!at)continue;
    const pos=point(f,at,distance+drop).map(n=>+n.toFixed(4));
    const move=near(pos,proposedPos),reach=near(aim,pos);
    if(!within(pos)||move>188||reach>340||pos[2]-target[2]<68||pos[2]-target[2]>288)continue;
    if(placed.some(p=>within(p?.pos)&&near(p.pos,pos)<48))continue;
    const base=point(f,at);
    sites.push({f,kind,at,pos,base,drop,hostId:it.id,floor:target[2],score:move+reach*.12+(kind==='wall'?9:0)+(drop?60+drop*.18:0)})
   }
  }
  sites.sort((a,b)=>a.score-b.score||a.hostId-b.hostId);
  for(const site of sites.slice(0,24)){
   const {f,at,pos}=site,space=around(pos,4);
   if(tree.query(space).some(it=>SpatialIndex.overlap(space,it.g)))continue;
   if(!clear(tree,pos,aim)||!clear(tree,pos,point(f,at,.5)))continue;
   try{
    const result=make(site,profile,id,tree,placed);
    if(result)return result
   }catch{/* Unsupported or imprecise planes fall back to the next surface. */}
  }
  return null
 }
 return {fit}
})();
