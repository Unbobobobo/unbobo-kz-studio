// World-axis transform preview and commit for the 3D gizmo.
// Preview and commit share the same Valve 220 plane and UV transformation.
const Transform170=(()=>{
 'use strict';
 const fail=s=>{throw Error(s)};
 const plans=new WeakMap(),applied=new WeakSet();
 const identity=()=>[[1,0,0],[0,1,0],[0,0,1]];
 const xyz=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
 const inside=p=>p.every(v=>Number.isFinite(v)&&Math.abs(v)<=4095.01);

 function checkSelection(list){
  if(!Array.isArray(list)||!list.length)fail('请先选择要变换的对象。');
  const seen=new Set();
  for(const it of list){
   if(!it||!it.e||!it.e.kv||!it.g)fail('选区包含无效对象，请重新选择。');
   if(it.point){
    if(it.ei===0||!Array.isArray(it.e.solids)||it.e.solids.length||!xyz(it.g.center))
     fail('点实体数据无效，请重新选择。');
    if(seen.has(it.e))fail('选区包含重复对象，请重新选择。');
    seen.add(it.e);
   }else{
    if(!Array.isArray(it.e.solids)||!Array.isArray(it.lines)||it.e.solids[it.bi]!==it.lines||
       !Array.isArray(it.g.fs)||!it.g.fs.length)
     fail('所选固体已变更，请重新选择。');
    if(seen.has(it.lines))fail('选区包含重复对象，请重新选择。');
    seen.add(it.lines);
   }
  }
 }

 function checkOptions(op){
  if(!op||typeof op!=='object')fail('缺少变换参数。');
  const kind=op.kind;
  if(!['move','rotate','scale'].includes(kind))fail('不支持的几何变换类型。');
  const lock=op.lock==null?!!Advanced.uvLock:op.lock;
  if(typeof lock!=='boolean')fail('UV 锁定选项需为布尔值。');
  let matrix=identity(),translation=[0,0,0];
  if(kind==='move'){
   if(!xyz(op.delta))fail('位移需为三个有限数值。');
   translation=op.delta.slice();
  }else if(kind==='rotate'){
   if(![0,1,2].includes(op.axis)||!Number.isFinite(op.amount))
    fail('旋转轴或角度无效，请选择 X、Y 或 Z 轴并输入有限角度。');
   matrix=Advanced.matrix('rotate',op.axis,op.amount);
  }else{
   const f=op.factors;
   if(!Array.isArray(f)||f.length!==3||!f.every(Number.isFinite))
    fail('缩放倍数需为三个有限数值。');
   for(const v of f){
    if(!(v>0))fail('缩放倍数必须大于 0。');
    if(v>100)fail('缩放倍数需大于 0 且不超过 100。');
   }
   matrix=[[f[0],0,0],[0,f[1],0],[0,0,f[2]]];
  }
  return {kind,lock,matrix,translation};
 }

 function pivotOf(op,list){
  if(op.origin==null)return Build.bounds(list).center.slice();
  if(!xyz(op.origin))fail('变换中心需为三个有限数值。');
  return op.origin.slice();
 }

 function pointPreview(it,coord){
  const p=String(coord).trim().split(/\s+/).map(Number);
  if(!xyz(p)||!inside(p))fail('变换后的点实体坐标无效，请重新操作。');
  return {...it,g:{lo:p.slice(),hi:p.slice(),size:[0,0,0],center:p,fs:[]}};
 }

 function plan(list,op){
  checkSelection(list);
  const {kind,lock,matrix,translation}=checkOptions(op);
  const origin=pivotOf(op,list);
  const changes=Advanced.affineRows(list,matrix,origin,lock,translation);
  const items=list.map((it,i)=>{
   if(it.point)return pointPreview(it,changes[i]);
   const rows=changes[i],g=IO.geo(rows);
   if(kind==='scale'&&g.size.some(v=>v<1-1e-6))
    fail('缩放后每个方向至少需要 1 u，请增大缩放倍数。');
   return {...it,lines:rows,g};
  });
  const result={
   items,
   box:Build.bounds(items),
   kind,origin:origin.slice(),lock,matrix,translation
  };
  plans.set(result,{
   source:list.slice(),
   kind,
   before:list.map(it=>it.point?{origin:it.e.kv.origin}:{lines:it.lines})
  });
  return result;
 }

 function checkResultSolid(rows,kind){
  if(!Array.isArray(rows)||!rows.length)fail('变换结果无效，请重新操作。');
  let g;
  // Use a fresh array so a cached geometry cannot hide edited preview rows.
  try{g=IO.geo(rows.slice())}catch(err){fail('变换结果无效 · '+err.message)}
  if(g.fs.some(f=>f.poly.length<3||!Advanced.validAxes(f.axes,f.n)))
   fail('变换结果包含退化面或无效纹理轴，请重新操作。');
  if([...g.lo,...g.hi].some(v=>!Number.isFinite(v)||Math.abs(v)>4095.01))
   fail('变换后超出 ±4095 u 范围，请调整位移、角度或倍数。');
  if(kind==='scale'&&g.size.some(v=>v<1-1e-6))
   fail('缩放后每个方向至少需要 1 u，请增大缩放倍数。');
  return g;
 }

 function apply(plan){
  if(!plan||!Array.isArray(plan.items)||!plans.has(plan))
   fail('变换计划无效，请重新操作。');
  if(applied.has(plan))fail('该变换计划已经应用，请重新操作。');
  const meta=plans.get(plan),source=meta.source,items=plan.items;
  if(source.length!==items.length||source.length!==meta.before.length)
   fail('变换计划已损坏，请重新操作。');

  // Validate every target and every result before the first write.
  const writes=[];
  for(let i=0;i<source.length;i++){
   const it=source[i],out=items[i],before=meta.before[i];
   if(!it||!out)fail('变换计划已损坏，请重新操作。');
   if(it.point){
    if(out.point!==true||!out.g||!xyz(out.g.center))
     fail('变换结果无效，请重新操作。');
    if(!it.e||!it.e.kv||!Array.isArray(it.e.solids)||it.e.solids.length)
     fail('所选点实体已变更，请重新变换。');
    if(it.e.kv.origin!==before.origin)
     fail('所选点实体已变更，请重新变换。');
    const p=out.g.center;
    if(!inside(p))fail('变换后坐标应在 ±4095 u 内，请调整位移、角度或倍数。');
    writes.push({point:true,e:it.e,origin:IO.V(p),hadOrigin:Object.prototype.hasOwnProperty.call(it.e.kv,'origin'),oldOrigin:before.origin});
   }else{
    if(it.point||!Array.isArray(it.e.solids)||it.e.solids[it.bi]!==before.lines)
     fail('所选固体已变更，请重新变换。');
    const rows=out.lines;
    checkResultSolid(rows,meta.kind);
    writes.push({point:false,it,rows,old:before.lines});
   }
  }

  // All validation passed; commit through the normal solid write-back path.
  const done=[];
  try{
   for(const w of writes){
    if(w.point){
     w.e.kv.origin=w.origin;
     done.push(w);
    }else{
     const bi=w.it.bi;
     Build.change(w.it,w.rows);
     done.push({point:false,it:w.it,rows:w.rows,old:w.old,bi});
    }
   }
  }catch(err){
   for(const w of done.reverse()){
    if(w.point){
     if(w.hadOrigin)w.e.kv.origin=w.oldOrigin;else delete w.e.kv.origin;
    }else{
     w.it.e.solids[w.bi]=w.old;
    }
   }
   throw err;
  }
  applied.add(plan);
  return plan.items;
 }

 return {plan,apply};
})();
