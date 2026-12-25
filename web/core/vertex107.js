// World-space vertex ownership is resolved before projection. A shared screen
// coordinate alone must never move the vertex of an unrelated selected brush.
const Vertex107=(()=>{
 'use strict';
 const E=EditTools,A=Advanced,B=Build,K=SolidKit,I=IO;
 const fail=s=>{throw Error(s)},dist=(a,b)=>Math.hypot(...K.sub(a,b));
 const EPS=.001;
 function topology(list){
  if(!list.length||list.some(it=>it.point))fail('请先选中一个或多个固体，选区不能含点实体。');
  const nodes=[],edges=[],cells=new Map(),pairs=new Map();
  function joint(p){
   const c=p.map(v=>Math.floor(v/EPS)),[x,y,z]=c;
   for(let i=x-1;i<=x+1;i++)for(let j=y-1;j<=y+1;j++)for(let k=z-1;k<=z+1;k++){
    const candidates=cells.get(i+','+j+','+k);
    if(candidates)for(const n of candidates)if(dist(n.p,p)<EPS)return n
   }
   const n={p,id:nodes.length,refs:[]},key=c.join(',');
   nodes.push(n);if(!cells.has(key))cells.set(key,[]);cells.get(key).push(n);
   return n
  }
  for(const it of list){
   const pts=E.vertices(it.g);
   if(pts.length>96)fail('固体 #'+(it.id+1)+' 超过 96 个顶点，请先分块。');
   const local=pts.map((p,index)=>{const n=joint(p);n.refs.push({it,index});return n});
   const seen=new Set();
   for(const face of it.g.fs){
    const loop=face.poly.map(p=>local[pts.findIndex(q=>dist(p,q)<.01)]);
    for(let j=0;j<loop.length;j++){
     const a=loop[j],b=loop[(j+1)%loop.length];
     if(!a||!b||a===b)fail('固体 #'+(it.id+1)+' 的边长过小，请调整几何。');
     const key=a.id<b.id?a.id+'-'+b.id:b.id+'-'+a.id;
     if(seen.has(key))continue;
     seen.add(key);
     if(!pairs.has(key)){const edge={a,b,count:0};edges.push(edge);pairs.set(key,edge)}
     pairs.get(key).count++;
    }
   }
  }
  return {list,nodes,edges}
 }
 // Group overlaid *handles* so the user can explicitly choose a depth layer.
 function project(top,[u,v,w]){
  const points=new Map(),lines=new Map(),byNode=[];
  for(const node of top.nodes){
   const pos=[node.p[u],node.p[v]],key=pos.map(c=>Math.round(c/EPS)).join(',');
   if(!points.has(key))points.set(key,{kind:'point',key:points.size,pos,options:[]});
   const h=points.get(key);h.options.push({nodes:[node],depth:node.p[w],links:node.refs.length});
   byNode[node.id]=h
  }
  for(const {a,b,count} of top.edges){
   const ha=byNode[a.id],hb=byNode[b.id];if(ha===hb)continue;
   const key=ha.key<hb.key?ha.key+'-'+hb.key:hb.key+'-'+ha.key;
   if(!lines.has(key))lines.set(key,{kind:'edge',pos:K.avg([ha.pos,hb.pos]),span:dist(ha.pos,hb.pos),options:[]});
   lines.get(key).options.push({nodes:[a,b],depth:(a.p[w]+b.p[w])/2,links:count});
  }
  const all=[...lines.values(),...points.values()];
  for(const h of all)h.options.sort((a,b)=>b.depth-a.depth||b.links-a.links);
  return all
 }
 function pick(top,h,{altKey,shiftKey}={}){
  const opts=h.options;
  if(altKey)return opts[0].nodes;
  if(shiftKey)return opts.at(-1).nodes;
  if(top.list.length===1&&h.kind==='point')return opts.flatMap(x=>x.nodes);
  // The common seam is normally the intended target in a multi-brush selection.
  return opts.reduce((a,b)=>a.links>=b.links?a:b).nodes
 }
 function owners(nodes){
  const targets=new Map();
  for(const n of nodes)for(const {it,index} of n.refs){
   if(!targets.has(it))targets.set(it,new Map());
   targets.get(it).set(index,n.p)
  }
  return targets
 }
 function preview(nodes,delta,locked=A.uvLock){
  if(!nodes.length||!Array.isArray(delta)||delta.length!==3||!delta.every(Number.isFinite))fail('顶点或位移无效，请重新拖动。');
  if(Math.hypot(...delta)<1e-6)return [];
  const jobs=[];
  for(const [it,targets] of owners(nodes)){
   try{
    const rows=A.vertices(it,[...targets.keys()],(p,j)=>Studio.add(targets.get(j),delta),locked);
    jobs.push({it,rows,g:I.geo(rows)})
   }catch(err){fail('固体 #'+(it.id+1)+' · '+err.message)}
  }
  return jobs
 }
 function apply(jobs){
  if(!jobs.length)fail('没有需要修改的顶点。');
  for(const {it,rows} of jobs){
   if(it.e.solids[it.bi]!==it.lines)fail('所选几何已经变化，请重新拖动。');
   I.geo(rows)
  }
  for(const {it,rows} of jobs)B.change(it,rows)
 }
 return {topology,project,pick,owners,preview,apply,weld:A.weld}
})();
