// Read-only lighting probes for external GoldSrc studio models. A BSP stores
// light samples on brush faces, not an atlas for every MDL. Sample below the
// entity origin once per instance. Never modify or retain the BSP's bytes.
const ModelLight169=(()=>{
 'use strict';
 const keys=new Set(['model','origin','classname','angles','angle','body','skin','scale','rendermode','renderamt','rendercolor','targetname','zhlt_copylight']);
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
 // Several CS 1.6 FGDs write a player mesh on invisible logic entities.
 // Keep those helpers in the workbench, not in the game-facing views.
 const helper=kv=>/^(?:info_player_start|info_player_deathmatch|info_teleport_destination|multi_manager)$/i.test(kv.classname||'');
 function position(text){
  const v=String(text||'0 0 0').trim().split(/\s+/).map(Number);
  return v.length===3&&v.every(n=>Number.isFinite(n)&&Math.abs(n)<=65536)?v:null
 }
 function register(targets,name,origin){
  if(!name||!origin)return;
  // Never pick an arbitrary entity if the same name points at two positions.
  if(!targets.has(name))targets.set(name,origin);
  else if(targets.get(name)?.some((x,i)=>x!==origin[i]))targets.set(name,null)
 }
 function targets(items){
  const map=new Map();
  for(const it of items)if(it.point&&it.e?.kv?.targetname)register(map,it.e.kv.targetname,it.g.center);
  return map
 }
 function lightOrigin(kv,origin,targets){
  const other=kv.zhlt_copylight&&targets.get(kv.zhlt_copylight);
  return other&&other.some((v,i)=>v!==origin[i])?other:null
 }
 function entities(text){
  // Braces may appear in quoted texture names and messages. Do not let those
  // swallow a subsequent entity. Keep only rendering keys, never file contents.
  const brushes=new Map(),models=[],named=new Map();
  let skipped=0,kv=null,key=null;
  for(const match of text.matchAll(/"([^"]*)"|[{}]/g)){
   if(match[0]==='{'){kv=Object.create(null);key=null;continue}
   if(!kv)continue;
   if(match[0]==='}'){
    const path=kv.model?.trim()||'';
    if(/^\*\d+$/.test(path))brushes.set(+path.slice(1),kv);
    else if(kv.targetname||/\.mdl$/i.test(path)){
     const origin=position(kv.origin);
     if(kv.origin&&named.size<32768)register(named,kv.targetname,origin);
     if(/\.mdl$/i.test(path)&&!helper(kv)){
      if(models.length>=4096||!Assets.normalPath(path)||!origin)skipped++;
      else{kv.model=path;models.push({kv,origin,probe:null})}
     }
    }
    kv=null;continue
   }
   if(key===null)key=match[1].toLowerCase();
   else{
    if(keys.has(key)&&match[1].length<=1024)kv[key]=match[1];
    key=null
   }
  }
  for(const m of models)m.lightOrigin=lightOrigin(m.kv,m.origin,named);
  return {brushes,models,skipped}
 }
 // A compact hierarchy over probe positions is much smaller than another
 // spatial index for every polygon. Non-overlapping floors are rejected once.
 function tree(points){
  const node={x0:Infinity,x1:-Infinity,y0:Infinity,y1:-Infinity,z1:-Infinity};
  for(const {origin:[x,y,z]} of points){
   node.x0=Math.min(x,node.x0);node.x1=Math.max(x,node.x1);
   node.y0=Math.min(y,node.y0);node.y1=Math.max(y,node.y1);node.z1=Math.max(z,node.z1)
  }
  if(points.length<=8){node.points=points;return node}
  const axis=node.x1-node.x0>node.y1-node.y0?0:1,mid=points.length>>1;
  points.sort((a,b)=>a.origin[axis]-b.origin[axis]);
  node.left=tree(points.slice(0,mid));node.right=tree(points.slice(mid));
  return node
 }
 function rgb(data,r,s,t){
  const u=clamp(s/16-r.startS,0,r.w-1),v=clamp(t/16-r.startT,0,r.h-1);
  const x=Math.floor(u),y=Math.floor(v),fx=u-x,fy=v-y;
  const a=r.addr+3*(y*r.w+x),du=x+1<r.w?3:0,dv=y+1<r.h?3*r.w:0;
  return [0,1,2].map(k=>{
   const j=a+k;
   return (data[j]*(1-fx)+data[j+du]*fx)*(1-fy)+(data[j+dv]*(1-fx)+data[j+dv+du]*fx)*fy
  })
 }
 function sample(models,rows,data){
  if(!models.length)return;
  const uniq=new Map();
  for(const m of models)for(const origin of [m.origin,m.lightOrigin]){
   if(!origin)continue;
   const k=origin.join(' ');
   if(!uniq.has(k))uniq.set(k,{origin,probe:null})
  }
  const root=tree([...uniq.values()]);
  // A one-unit contact bias covers rounded entity origins on sloped ground.
  const fuzz=.0001,above=1;
  // Bound work even for pathological stacks of overlapping triangles. Incomplete
  // probes get a clearly labelled neutral fallback, never a partial lower floor.
  let budget=10000000;
  function visit(n,a,b,c,det,x0,x1,y0,y1,z0,z1,r){
   if(--budget<0||n.x0>x1||n.x1<x0||n.y0>y1||n.y1<y0||n.z1+above<z0)return;
   if(!n.points){
    visit(n.left,a,b,c,det,x0,x1,y0,y1,z0,z1,r);
    visit(n.right,a,b,c,det,x0,x1,y0,y1,z0,z1,r);return
   }
   for(const m of n.points){
    const [x,y,z]=m.origin;
    if(x<x0||x>x1||y<y0||y>y1||z+above<z0||m.probe&&m.probe.z>=z1)continue;
    const dx=x-a[0],dy=y-a[1];
    const u=(dx*(c[1]-a[1])-dy*(c[0]-a[0]))/det,v=((b[0]-a[0])*dy-(b[1]-a[1])*dx)/det;
    if(u< -1e-6||v< -1e-6||u+v>1.000001)continue;
    const at=j=>a[j]+u*(b[j]-a[j])+v*(c[j]-a[j]);
    const height=at(2);
    if(height>z+above||m.probe&&m.probe.z>=height-fuzz)continue;
    m.probe={z:height,rgb:r?rgb(data,r,at(3),at(4)):[0,0,0]}
   }
  }
  outer:for(const {group,pts,rect,dark} of rows){
   // Ignore moving brushes, liquids without a lightmap and down-facing ceilings.
   if(group.model||!rect&&!dark)continue;
   const a=pts[0];
   for(let j=1;j<pts.length-1;j++){
    const b=pts[j],c=pts[j+1],det=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    if(det<1e-8)continue;
    visit(root,a,b,c,det,Math.min(a[0],b[0],c[0])-fuzz,Math.max(a[0],b[0],c[0])+fuzz,
     Math.min(a[1],b[1],c[1])-fuzz,Math.max(a[1],b[1],c[1])+fuzz,Math.min(a[2],b[2],c[2]),Math.max(a[2],b[2],c[2]),rect);
    if(budget<0)break outer
   }
  }
  for(const m of models){
   const redirected=budget>=0&&m.lightOrigin&&uniq.get(m.lightOrigin.join(' ')).probe;
   m.copied=!!redirected;
   m.probe=budget<0?null:redirected||uniq.get(m.origin.join(' ')).probe
  }
 }
 function tint(probe){
  // Same brightness curve as the brush atlas. Missing data and a real black
  // sample are different: neutral material preview vs. actual darkness.
  return probe?probe.rgb.map(x=>Math.pow(clamp(x,0,255)/188,1.8)):[.44,.44,.44]
 }
 return {entities,sample,tint,helper,targets,lightOrigin}
})();

