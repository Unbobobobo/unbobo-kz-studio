// A convex cutter is an intersection of inward half-spaces. Each step peels off
// a disjoint convex piece, passing only the interior on to the next plane.
// Preview never edits source rows. Commit uses those same checked output rows.
const Carve=(()=>{
 'use strict';
 const S=Studio,A=Advanced,I=IO,K=SolidKit,E=EditTools;
 const MAX_TARGETS=128,MAX_PARTS=1024,EPS=1e-5;
 const fail=m=>{throw Error(m)},id=it=>'#'+(it.id+1);
 const wholeMaterial=t=>/^(?:!|\*|CLIP|SKY$|AAATRIGGER$|CONTENT|CURRENT)/i.test(t);
 const protectedMaterial=t=>t===S.MARK||/^(?:ORIGIN|BOUNDINGBOX|BEVEL|BEVELBRUSH)$/i.test(t);
 const sides=(points,f)=>points.map(p=>K.dot(p,f.n)-f.d);
 const noOverlap=(a,b)=>a.lo.some((x,j)=>x>=b.hi[j]-EPS||a.hi[j]<=b.lo[j]+EPS);
 function check(g){
  if([...g.lo,...g.hi].some(x=>!Number.isFinite(x)||Math.abs(x)>4095.01))fail('几何超出 ±4095 u 范围。');
  // Reject open hulls and tiny duplicate edges that may pass a bounds-only check.
  const nodes=E.vertices(g),edges=new Map();
  for(const f of g.fs){
   if(f.poly.length<3||!A.validAxes(f.axes,f.n))fail('存在退化面或无效贴图轴。请先检查几何。');
   const ids=f.poly.map(p=>nodes.findIndex(q=>Math.hypot(...K.sub(p,q))<.01));
   for(let i=0;i<ids.length;i++){
    const a=ids[i],b=ids[(i+1)%ids.length];
    if(a<0||b<0||a===b)fail('出现过短的边。请将切刀移开一点。');
    const key=Math.min(a,b)*nodes.length+Math.max(a,b);
    edges.set(key,(edges.get(key)||0)+1)
   }
  }
  if(nodes.length<4||nodes.length-edges.size+g.fs.length!==2||[...edges.values()].some(n=>n!==2))
   fail('不能形成封闭的凸体。请避开与原有面或边几乎重合的位置。');
  return g
 }
 function validated(rows,budget){
  const n=rows.length;
  budget.cost+=n*(n-1)*(n-2)/6;
  if(budget.cost>2000000)fail('本次几何过于复杂，请简化切刀或分批挖孔。');
  return check(I.geo(rows))
 }
 function subtract(it,tool,mat,style,budget){
  const source=it.g;
  if(noOverlap(source,tool.g))return null;
  const vertices=E.vertices(source);
  if(tool.g.fs.some(f=>sides(vertices,f).every(x=>x>=-EPS)))return null;
  if(source.fs.some(f=>sides(budget.toolPts,f).every(x=>x>=-EPS)))return null;
  if(source.fs.some(f=>protectedMaterial(f.tex)))fail('不能挖开原点、包围盒、倒角辅助块或署名。');
  check(source);
  const initial=A.volume(source),pieces=[];
  const same=source.fs.every(f=>f.tex===source.fs[0].tex),uniform=same&&wholeMaterial(source.fs[0].tex);
  let core=source;
  for(const f of tool.g.fs){
   const d=sides(E.vertices(core),f),min=Math.min(...d),max=Math.max(...d);
   if(min>=-EPS)return null;
   if(max<=EPS)continue;
   if(min>-.032||max<.032)fail('切刀与边缘过近。请移动切刀或让切刀完全穿出。');
   const inside=[],outside=[];
   for(const face of core.fs){
    const side=sides(face.poly,f);
    if(side.some(t=>t< -EPS))inside.push(face.line);
    if(side.some(t=>t>  EPS))outside.push(face.line)
   }
   const tex=uniform?source.fs[0].tex:style==='tool'?f.tex:mat;
   if(protectedMaterial(tex))fail('请选择常规纹理作为切面材质。');
   const axes=!uniform&&style==='tool'?f.axes:undefined;
   inside.push(I.line(f.points,tex,axes));
   outside.push(I.line([...f.points].reverse(),tex,axes));
   core=validated(inside,budget);
   pieces.push(outside)
  }
  if(!pieces.length)return {covered:true};
  budget.parts+=pieces.length;
  if(budget.parts>MAX_PARTS)fail('结果超过 '+MAX_PARTS+' 块，请分批处理。');
  const solids=pieces.map(rows=>validated(rows,budget)),removed=A.volume(core);
  const total=solids.reduce((sum,g)=>sum+A.volume(g),removed);
  if(!Number.isFinite(total)||removed<=EPS||Math.abs(total-initial)>Math.max(.001,initial*.00001))
   fail('切割体积校验未通过。请调整切刀位置或简化轮廓。');
  return {it,pieces,solids,removed,uniform}
 }
 function preview(list,tool,mat,style='current'){
  if(!Array.isArray(list)||list.length<2||!list.includes(tool)||list.some(i=>!i||i.point||!i.lines))
   fail('请先选中要挖孔的固体，再按 Shift 追加选择一块凸固体作切刀。请勿混选点实体。');
  if(list.length>MAX_TARGETS+1)fail('一次最多选择 '+MAX_TARGETS+' 个目标和一块切刀。');
  if(new Set(list.map(i=>i.lines)).size!==list.length)fail('选区重复，请重新选择。');
  if(!['current','tool'].includes(style))fail('未知的切面材质选项。');
  if(style==='current')mat=I.material(mat);
  check(tool.g);
  if(tool.g.fs.some(f=>protectedMaterial(f.tex)))fail('原点、包围盒、倒角辅助块和署名不能用作切刀。');
  const budget={toolPts:E.vertices(tool.g),parts:0,cost:0},jobs=[],missed=[],covered=[];
  for(const it of list){
   if(it===tool)continue;
   try{
    const job=subtract(it,tool,mat,style,budget);
    if(!job)missed.push(it);else if(job.covered)covered.push(it);else jobs.push(job)
   }catch(e){fail('目标 '+id(it)+' · '+e.message)}
  }
  if(!jobs.length)fail(covered.length?'切刀完全包住了目标，已保留原物体。请缩小或更换切刀。':'切刀没有进入目标内部。请检查高度和深度，只接触表面不会挖孔。');
  return {tool,source:[...list],jobs,missed,covered,parts:budget.parts,
   removed:jobs.reduce((sum,j)=>sum+j.removed,0),canRemove:tool.ei===0||tool.e.solids.length>1}
 }
 function apply(plan,remove=false,inherit){
  const {source,jobs,tool,canRemove}=plan;
  if(!jobs.length||source.some(it=>it.e.solids[it.bi]!==it.lines))fail('预览对应的物体已经变化，请重新选择并预览。');
  if(remove&&(!canRemove||(tool.ei!==0&&tool.e.solids.length===1)))fail('切刀是实体中唯一的固体。请保留切刀，避免删除整个实体。');
  const todo=[...jobs];
  if(remove)todo.push({it:tool,pieces:[]});
  // No edits until all inputs have been verified, including elements that missed.
  // Descending indices keep multiple cuts in one entity and cutter deletion stable.
  const refs=[];
  for(const {it,pieces} of jobs)for(const rows of pieces){inherit?.(rows,it.lines);refs.push(rows)}
  for(const {it,pieces} of todo.sort((a,b)=>b.it.bi-a.it.bi))it.e.solids.splice(it.bi,1,...pieces);
  return refs
 }
 return {preview,apply,MAX_TARGETS,MAX_PARTS}
})();
