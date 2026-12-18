// A preview is immutable. Only the editor's Apply action may replace document brushes.
// Never keep an entity from the live scene as the owner of a translated preview.
const RefinePlan=(()=>{
 'use strict';
 const B=Build,P=Spatial,L=Landscape,R=Refine,X=SpatialIndex;
 const fail=s=>{throw Error(s)};
 const flatten=solids=>B.flatten([{kv:{classname:'worldspawn'},solids}]);
 const zero=[0,0,0],add=(a,b)=>a.map((v,i)=>v+b[i]);
 const sequence=s=>['stairs','platforms'].includes(s?.kind);
 const moveKeys=['dx','dy','dz'];
 const shifted=(blocks,delta)=>{
  if(!delta.some(Boolean))return blocks;
  const out=blocks.slice();B.move(flatten(out),delta);return out
 };
 const invalidBounds=list=>{const g=B.bounds(list);return [...g.lo,...g.hi].some(x=>!Number.isFinite(x)||Math.abs(x)>4095.00001)};
 function checkSelf(list,old){
  for(let i=0;i<list.length;i++)for(let j=0;j<i;j++){
   if(old&&list[i].lines===old[i].lines&&list[j].lines===old[j].lines)continue;
   if(X.overlap(list[i].g,list[j].g)&&!(old&&X.overlap(old[i].g,old[j].g)))
    fail('第 '+(j+1)+' 和第 '+(i+1)+' 个固体会相交。请减小位移、缩小尺寸或增加净距。')
  }
 }
 function selectable(selection){
  return selection.length>0&&selection.length<=40&&!selection.some(i=>!i||!JumpLab.solid(i)||
   !['worldspawn','func_wall','func_door','func_button','func_plat'].includes(i.cls)||i.ei&&(i.e.solids.length!==1||i.e.kv.origin))
 }
 function selectedPlan(selection){
  if(!selectable(selection))fail('请选择 1–40 个普通实心固体。多块组成的实体、带独立原点的机关和触发区请用原编辑工具。');
  const blocks=selection.map(i=>i.lines),ids=selection.map(i=>i.id);
  return {blocks,items:flatten(blocks),refineSelection:ids,replacing:new Set(ids),changed:[]}
 }
 function resolve(plan,cmd){
  const scope=cmd.explicitTarget?{target:cmd.target,indices:cmd.indices}:plan.scope||{target:'all'};
  const {target,indices}=scope;
  if(target==='indices'){
   if(!plan.refineSelection&&!sequence(plan.spec))fail('只有跳台、台阶或已选固体可以按编号修改。');
   if(!indices?.length||indices.some(k=>!Number.isInteger(k)||k<1||k>plan.blocks.length))
    fail('当前共有 '+plan.blocks.length+' 个固体，请使用 1 到 '+plan.blocks.length+' 以内的编号。')
  }else if(target!=='all'&&!plan.spatial?.placements.some(p=>p.side===target)){
   const choices=plan.spatial?.placements.map(p=>P.labels[p.side]).join('、');
   fail(choices?'当前只在'+choices+'有构件。请按世界坐标指定已有侧面。':'当前预览没有分侧。可按编号修改跳台，或明确写“全部”修改整组。')
  }
  return scope
 }
 // Rebuild a split pair from independent, serializable recipes. For local changes,
 // reuse the untouched brushes exactly, including face texture coordinates.
 function pair(ctx,variants,mat,previous=null,target='all'){
  const sides=ctx.primary?['right','left']:['front','back'];
  const placements=[],blocks=[];
  for(const side of sides){
   const part=variants[side];
   if(!part||part.opts?.side!==side||part.spec?.kind!=='wall'&&part.spec?.kind!=='terrain'&&part.spec?.kind!=='arch')
    fail('独立侧面的参数与参考方向不匹配，请重新选择路线。');
   if(previous&&side!==target&&target!=='all'){
    const rows=previous.spatial.placements,k=rows.findIndex(p=>p.side===side);
    if(k<0)fail('找不到另一侧的预览，请重新生成。');
    const start=rows.slice(0,k).reduce((a,p)=>a+p.count,0);
    placements.push(rows[k]);blocks.push(...previous.blocks.slice(start,start+rows[k].count))
   }else{
    const one=P.place(ctx,{spec:part.spec,options:part.opts,fit:false},mat,part.opts);
    placements.push(one.spatial.placements[0]);blocks.push(...one.blocks)
   }
  }
  const first=variants[sides[0]],opts={...first.opts,side:'both'},list=flatten(blocks);
  if(P.inspect(ctx,list,undefined,1).blocked)fail('双侧构件与周围固体或路线净空冲突，请调整预留。');
  return {blocks,items:list,desc:P.kinds[first.spec.kind]+' · '+blocks.length+' 个 Brush',
   spatial:{placements,options:opts,request:{spec:first.spec,options:opts,fit:false},variants,
    protected:ctx.pads.length,neighbors:ctx.neighbors.length,nearby:ctx.near.length,links:Math.max(0,ctx.pads.length-1)}}
 }
 function positions(old,cmd,delta,scope,selection){
  if(cmd.ops.length)fail('文字修改选区仅支持位移，例如“第 2 个向右移 16”或“全部抬高 8”。');
  if(!delta.some(Boolean))fail('请指定非零位移。');
  if(selection.length!==old.refineSelection.length||selection.some((i,k)=>i.id!==old.refineSelection[k]))
   fail('选区已变化，请重新选择。');
  const ids=scope.indices?.map(k=>k-1)||old.blocks.map((_,i)=>i);
  const blocks=old.blocks.slice(),list=flatten(blocks);
  B.move(ids.map(k=>list[k]),delta);
  const updated=flatten(blocks);checkSelf(updated,old.items);
  const changed=blocks.flatMap((x,i)=>x===selection[i].lines||x.join('\n')===selection[i].lines.join('\n')?[]:[i]);
  return {...old,blocks,items:updated,changed}
 }
 function steps(old,cmd,delta,scope,selection,level,mat){
  const local=scope.target==='indices',base=old.spec;
  const patches=(old.patches||[]).map(v=>v&&({...v}));
  let spec=base,offset=old.offset||zero;
  if(local){
   if(cmd.ops.some(o=>!['width','depth','thickness'].includes(o.key)))
    fail('按编号可调整宽度、进深、跳台厚度和位置。修改净距、数量或方向请在指令前加“全部”。');
   for(const id of scope.indices){
    const i=id-1,patch=patches[i]||{},current={...base,...patch};
    const revised=cmd.ops.length?R.change(current,{},cmd).spec:current;
    const result={...patch,offset:add(patch.offset||zero,delta)};
    for(const op of cmd.ops)result[op.key]=revised[op.key];
    patches[i]=result
   }
  }else{
   if(cmd.ops.length)spec=R.change(base,{},cmd).spec;
   offset=add(offset,delta);
   patches.length=Math.min(patches.length,spec.count);
   // Absolute, whole-row dimensions supersede local overrides. Relative changes
   // apply to each existing size, so a wide landing remains wider than its peers.
   for(const patch of patches)if(patch)for(const op of cmd.ops)if(Object.hasOwn(patch,op.key)){
    if(op.mode==='set')delete patch[op.key];
    else patch[op.key]=R.change({...base,...patch},{},{ops:[op]}).spec[op.key]
   }
  }
  const out=PlanGeometry.make(spec,selection,level,mat);
  const u=spec.direction.endsWith('X')?0:1,stairs=spec.kind==='stairs';
  const blocks=out.items.map((it,i)=>{
   const patch=patches[i]||{},d=add(offset,patch.offset||zero);
   if(!d.some(Boolean)&&patch.width==null&&patch.depth==null&&patch.thickness==null)return it.lines;
   const lo=add(it.g.lo,d),hi=add(it.g.hi,d);
   for(const [axis,key] of [[u,stairs?'depth':'width'],[1-u,stairs?'width':'depth']]){
    if(patch[key]!=null){
     lo[axis]=Math.round((lo[axis]+hi[axis]-patch[key])/2);hi[axis]=lo[axis]+patch[key]
    }
   }
   if(patch.thickness!=null)lo[2]=hi[2]-patch.thickness;
   return B.block(lo,hi,'KB_SIDE',mat)
  });
  const list=flatten(blocks);checkSelf(list);
  return {...out,spec,blocks,items:list,patches,offset}
 }
 function next(old,command,env){
  const {items,selection,mat}=env,level=Number(env.level),land=old.landscape;
  if(!command)fail('请输入修改要求，例如“再高一点”或“宽度改成 256”。');
  const scope=resolve(old,command),{target}=scope;
  const historySpec=land?.spec||old.spec||old.spatial?.request.spec;
  const mobile=old.refineSelection||sequence(old.spec);
  const ops=command.ops.map(o=>mobile&&o.key==='height'&&o.mode==='add'?{...o,key:'dz'}:o);
  if(new Set(ops.map(o=>o.key)).size!==ops.length)fail('同一参数出现多次，请只保留一个修改值。');
  const delta=moveKeys.map(k=>ops.find(o=>o.key===k)?.value||0);
  const cmd={ops:ops.filter(o=>!moveKeys.includes(o.key))};
  const world=old.replacing?items.filter(i=>!old.replacing.has(i.id)):items;
  const anchors=land?land.anchors.map(id=>items[id]):old.refineSelection?[]:selection;
  let ctx,plan;
  if(command.scopeOnly){
   const height=old.spatial?.options.height||land?.opts.height||128;
   return {plan:{...old,scope},ctx:P.context(world,anchors,height),box:B.bounds([...old.items,...anchors])}
  }
  if(old.refineSelection)plan=positions(old,cmd,delta,scope,selection);
  else if(sequence(old.spec))plan=steps(old,cmd,delta,scope,selection,level,mat);
  else if(!historySpec){
   if(cmd.ops.length||!delta.some(Boolean))fail('组合建造暂时只支持整组移动，例如“整体抬高 16”。');
   const blocks=shifted(old.blocks,delta);
   plan={blocks,items:flatten(blocks),desc:old.desc,...(old.vision?{vision:old.vision,offset:add(old.offset||zero,delta)}:{})}
  }else{
   const spatial=old.spatial,material=land?.texture||mat;
   const base=spatial?{...historySpec,width:spatial.placements[0].width}:historySpec;
   const opts=land?.opts||spatial?.options||{...P.settings,side:'center'};
   const two=spatial?.placements.length===2,perSide=two&&(target!=='all'||spatial.variants);
   const offset=add(old.offset||zero,delta);
   const change=(s,o)=>cmd.ops.length?R.change(s,o,cmd):{spec:s,opts:o};
   if((land||spatial||cmd.ops.some(o=>o.key==='side'))&&offset.some(Boolean))
    fail('工坊和空间构件按参考面放置。请用“加高 16”调整高度，或用“预留改成 96”调整距离。');
   let revised;
   if(perSide){
    if(cmd.ops.some(o=>o.key==='side'))fail('两侧已独立调整。请分别指定已有侧面，或回退到分侧前再改方位。');
    if(target!=='all'&&cmd.ops.some(o=>o.key==='air'))fail('上方净空保护整条路线，请写“全部净空改成 160”。');
    const variants={};
    for(const p of spatial.placements){
     const prev=spatial.variants?.[p.side]||{spec:{...base,width:p.width},opts:{...opts,side:p.side}};
     variants[p.side]=target==='all'||target===p.side?change(prev.spec,prev.opts):prev
    }
    const first=variants[spatial.placements[0].side];
    revised={spec:first.spec,opts:{...first.opts,side:'both'}};
    ctx=P.context(world,anchors,revised.opts.height);
    plan=pair(ctx,variants,material,old,target)
   }else{
    revised=change(base,opts);
    const {spec,opts:options}=revised;
    if(options.side!=='center'){
     ctx=P.context(world,anchors,options.height);
     // Resolve auto only on request. Later changes stay on the side the user saw.
     const fixed=options.side==='auto'&&spatial?.placements.length===1&&!cmd.ops.some(o=>o.key==='side')?
      {...options,side:spatial.placements[0].side}:options;
     plan=P.place(ctx,{spec,options:fixed,fit:false},material,fixed);
     revised.opts=fixed
    }else if(land)plan=L.make(spec,anchors,land.level,material);
    else{
     const built=PlanGeometry.make(spec,anchors,level,material),blocks=shifted(built.blocks,offset);
     plan={...built,spec,blocks,items:flatten(blocks),offset}
    }
   }
   if(land){
    const variants=plan.spatial?.variants;
    const draft={...land,...revised,fit:false,...(variants?{variants}:{})};
    plan={...plan,landscape:draft,replacing:old.replacing,workshopText:old.workshopText}
   }
  }
  if(invalidBounds(plan.items))fail('修改后超出 ±4095 u 编辑边界，请缩小尺寸或减少位移。');
  if(world.length+plan.items.length>45000)fail('修改后超过 45000 个物体，请减少数量或增大网格。');
  if(!ctx)ctx=P.context(world,anchors,land?.opts.height||128);
  return {plan:{...plan,scope},ctx,box:B.bounds([...plan.items,...anchors])}
 }
 return {next,selectedPlan,selectable,pair,sequence}
})();
