'use strict';
const assert=require('node:assert/strict');
const {RefinePlan:F,Refine:R,Build:B,PlanGeometry:G,Wish:W,Spatial:P,SpatialIndex:X,
 Landscape:L,LandscapeText:T,Advanced:A,IO:I,K:S}=require('../boot');
const mat='KB_TILE',rock='UKS_SHALE',empty={items:[],selection:[],level:0,mat};
const json=JSON.stringify,copy=x=>JSON.parse(json(x));
const padsText='向右 4 个跳台，宽 72，深 72，每跳升 0，净距 96';
const wallsText='沿选中路线两侧生成层状岩壁，高 256，起伏 64，预留 80';
const build=(text,env=empty)=>{
 const spec=W.parse(text);return {...G.make(spec,env.selection,env.level,env.mat),spec}
};
const heights=p=>p.items.map(i=>i.g.hi[2]);
const sizes=(p,axis)=>p.items.map(i=>i.g.size[axis]);
const state=p=>json([p.blocks,p.scope,p.spec,p.offset,p.patches,p.changed,p.spatial,p.landscape]);
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-4,x+' != '+y);
function attempt(old,text,env=empty){
 const before=state(old),original=env.selection.map(i=>json(i.lines));
 try{
  const cmd=R.read(text);assert.ok(cmd,text);
  const out=F.next(old,cmd,env);
  assert.equal(out.plan.items.length,out.plan.blocks.length);
  out.plan.items.forEach((it,i)=>assert.deepEqual(it.lines,out.plan.blocks[i]));
  return out
 }finally{
  assert.equal(state(old),before,'previous preview changed on '+text);
  assert.deepEqual(env.selection.map(i=>json(i.lines)),original,'live selection changed on '+text)
 }
}
const next=(...args)=>attempt(...args).plan;
const reject=(plan,text,re,env)=>assert.throws(()=>attempt(plan,text,env),re,text);

// A relative follow-up inherits the last scope. A whole-row edit must reset it.
const first=build(padsText),second=next(first,'把第3个跳台抬高16'),third=next(second,'再抬高8');
assert.deepEqual(heights(second),[0,0,16,0]);
assert.deepEqual(heights(third),[0,0,24,0]);
assert.deepEqual(third.scope.indices,[3]);
for(const i of [0,1,3])assert.deepEqual(third.blocks[i],first.blocks[i]);
const raised=next(third,'全部抬高8');
assert.deepEqual(heights(raised),[8,8,32,8]);
assert.deepEqual(heights(next(raised,'再压低8')),heights(third));
reject(third,'净距改成144',/编号|全部/);
reject(third,'第5个跳台抬高8',/编号/);
reject(third,'只把左侧岩壁加高64',/分侧/);
reject(first,'第2个向左移97',/相交/);
assert.equal(next(first,'第2个向左移96').items[1].g.lo[0],first.items[0].g.hi[0]);
reject(first,'全部向上移4096',/4095/);
assert.equal(heights(next(first,'全部抬高4095'))[0],4095);
reject(first,'全部改成40个跳台',/4095/);
reject(first,'把第1个跳台加宽320',/相交/);
reject(first,'第2个向左移96，抬高8，再加高8',/多次/);

// Keep local width, depth, thickness and world translation through a fresh layout.
const widened=next(raised,'把第2到3个跳台加宽16，加厚8');
const shifted=next(widened,'再往前移8');
const turned=next(shifted,'全部改成6个跳台，方向改成向前，净距改成112，每跳升高8，改成交错');
assert.deepEqual(heights(turned),[16,24,56,40,48,56]);
assert.deepEqual(sizes(turned,1),[72,88,88,72,72,72]);
assert.deepEqual(sizes(turned,2),[24,32,32,24,24,24]);
assert.deepEqual(turned.items.map(i=>i.g.center[1]),[148,340,524,700,884,1068]);
assert.deepEqual(turned.items.map(i=>i.g.center[0]),[0,47,0,47,0,47]);
const wider=next(turned,'全部加宽16');
assert.deepEqual(sizes(wider,1),[88,104,104,88,88,88]);
const uniform=next(wider,'全部宽度改成80，板厚改成20');
assert.deepEqual(sizes(uniform,1),Array(6).fill(80));
assert.deepEqual(sizes(uniform,2),Array(6).fill(20));
assert.deepEqual(heights(uniform),heights(turned));
const regrown=next(next(uniform,'全部改成2个跳台'),'再加两个跳台');
assert.deepEqual(heights(regrown),[16,24,32,40],'discard overrides for removed pads');
assert.deepEqual(regrown.items.map(i=>i.g.center[1]),[152,352,536,728]);
const stairs=build('向后 4 级台阶，每级升高8，宽80，进深48，间距16');
const stairEdit=next(stairs,'第2级台阶加宽16，加深8');
assert.deepEqual(sizes(stairEdit,0),[80,96,80,80]);
assert.deepEqual(sizes(stairEdit,1),[48,56,48,48]);
assert.deepEqual(heights(next(stairEdit,'再抬高4')),[8,20,24,32]);
reject(stairEdit,'加厚8',/板厚/);
const anchor={...empty,selection:[first.items[0]],items:[first.items[0]],level:200};
const anchored=next(build(padsText,anchor),'全部净距改成64',anchor);
assert.equal(anchored.items[0].g.lo[0],first.items[0].g.hi[0]+64);
assert.equal(anchored.items[0].g.hi[2],first.items[0].g.hi[2]);

// Preview an existing mixed selection in click order. Check texture values on each
// original vertex against its translated counterpart, independently of the planner.
function entity(cls,x,kv={}){
 return {kv:{classname:cls,...kv},solids:[B.block([x,0,-24],[x+64,64,0],'KB_SIDE','UKS_ALLOY')]}
}
const doc=[I.ent(),entity('func_door',256,{targetname:'pad02',speed:'96',angles:'90 0 0'})];
B.fill(doc,[0,0,-24,64,64,24]);B.fill(doc,[128,0,-24,64,64,24]);B.fill(doc,[512,0,-24,64,64,24]);
const door=doc[1],face=I.geo(door.solids[0]).fs[0],axes=face.axes.slice();
axes[3]=17;axes[7]=-9;axes[9]=.5;axes[10]=2;
door.solids[0]=[I.line(face.points,face.tex,axes),...door.solids[0].slice(1)];
const source=I.rawMap(doc),items=B.flatten(doc),selection=[items[3],items[0],items[1]];
const env={...empty,items,selection},selected=F.selectedPlan(selection);
assert.deepEqual(selected.refineSelection,[3,0,1]);
assert.deepEqual([...selected.replacing],[3,0,1]);
assert.notEqual(selected.items[0].e,door);
assert.deepEqual(selected.items[0].g.fs[0].axes,axes);
const result=attempt(selected,'第1个向右移16，往前移8，抬高24',env),translated=result.plan;
assert.deepEqual(translated.changed,[0]);
assert.deepEqual(result.ctx.items.map(i=>i.id),[2]);
assert.equal(P.inspect(result.ctx,translated.items).blocked,false,'exclude originals when testing replacements');
const delta=[16,8,24];
for(const [j,f] of selection[0].g.fs.entries()){
 const moved=translated.items[0].g.fs[j];
 assert.equal(moved.tex,f.tex);
 for(const p of f.poly){
  const uv=A.uv(f.axes,p),now=A.uv(moved.axes,S.add(p,delta));
  now.forEach((n,k)=>near(n,uv[k]))
 }
}
const committed=copy(doc);
for(const k of translated.changed){
 const {ei,bi}=selection[k];committed[ei].solids[bi]=translated.blocks[k]
}
assert.deepEqual(committed[1].kv,door.kv);
assert.deepEqual(committed[0],doc[0]);
assert.deepEqual(B.flatten(committed)[3].g.center,S.add(selection[0].g.center,delta));
assert.equal(B.flatten(committed).length,items.length);
const back=next(translated,'再向左移16，向后移8，降低24',env);
assert.deepEqual(back.changed,[]);
assert.deepEqual(back.blocks,selected.blocks);
const range=next(selected,'第2到3个跳台抬高8',env);
assert.deepEqual(range.changed,[1,2]);
assert.deepEqual(heights(next(range,'再抬高8',env)),[0,16,16]);
assert.deepEqual(heights(next(range,'全部抬高8',env)),[8,16,16]);
reject(selected,'第2个向右移65',/相交/,env);
reject(selected,'全部向右移4096',/4095/,env);
reject(selected,'全部宽度改成128',/位移/,env);
reject(selected,'第1个右移8',/选区已变化/,{...env,selection:[...selection].reverse()});
const blocked=attempt(selected,'第1个向右移240',env);
assert.ok(P.inspect(blocked.ctx,blocked.plan.items).blocked,'other world geometry still participates');
A.uvLock=false;
try{
 const unlocked=next(selected,'第1个右移16，抬高8',env);
 assert.deepEqual(unlocked.items[0].g.fs.map(f=>f.axes),selection[0].g.fs.map(f=>f.axes))
}finally{A.uvLock=true}
assert.equal(I.rawMap(doc),source,'preview must not mutate live entities or UV axes');
for(const extra of [B.point('light',[0,0,0]),entity('trigger_multiple',0),entity('func_illusionary',0),
 entity('func_door',0,{origin:'0 0 0'}),{...entity('func_wall',0),solids:[...first.blocks]}])
 assert.throws(()=>F.selectedPlan([B.flatten([I.ent(),extra])[0]]),/普通实心|多块/);
for(const cls of ['func_door','func_button','func_plat','func_wall'])
 assert.equal(F.selectedPlan(B.flatten([I.ent(),entity(cls,0)])).blocks.length,1);
assert.throws(()=>F.selectedPlan([]),/1.*40/);
assert.throws(()=>F.selectedPlan(Array(41).fill(items[0])),/1.*40/);
const lidu=I.readMAP(S.rebuild(S.initial()).text).all,existing=B.flatten(lidu),realPad=existing[95];
assert.equal(realPad.cls,'func_door');
const oldMap=I.rawMap(lidu);
const movedPad=next(F.selectedPlan([realPad]),'再抬高8',{...empty,items:existing,selection:[realPad]});
near(movedPad.items[0].g.hi[2],realPad.g.hi[2]+8);
assert.equal(I.rawMap(lidu),oldMap);

// Compare actual brush sets in world space, independent of the placement order.
function side(plan,axis,sign,anchors){
 const bb=B.bounds(anchors),part=plan.items.filter(i=>sign*(i.g.center[axis]-bb.center[axis])>0);
 assert.ok(part.length>0);
 const bounds=B.bounds(part);
 return {height:Math.round(bounds.size[2]),gap:sign>0?bounds.lo[axis]-bb.hi[axis]:bb.lo[axis]-bounds.hi[axis],
  blocks:part.map(i=>i.lines)}
}
for(const [dir,axis,pos,neg,name,other,invalid] of [
 ['向右',1,'front','back','前方','后方','左侧'],['向前',0,'right','left','右侧','左侧','前方']
]){
 const route=next(build(padsText.replace('向右',dir)),'把第3个跳台抬高16');
 const anchors=route.items,ctx=P.context(anchors,anchors),local={...empty,selection:anchors,items:anchors};
 const request=T.read(wallsText),raw=P.place(ctx,request,rock,request.opts);
 const land={spec:{...request.spec,width:raw.spatial.placements[0].width},opts:request.opts,level:0,
  texture:rock,anchors:anchors.map(i=>i.id),fit:false};
 const original={...raw,landscape:land};
 const positive=p=>side(p,axis,1,anchors),negative=p=>side(p,axis,-1,anchors);
 const chosen=next(original,'只改'+name,local);
 assert.equal(chosen.scope.target,pos);assert.deepEqual(chosen.blocks,original.blocks);
 const a=next(chosen,'再高一点',local);
 assert.equal(positive(a).height,272);assert.deepEqual(negative(a),negative(original));
 const both=next(next(a,'全部',local),'再高一点',local);
 assert.equal(positive(both).height,288);assert.equal(negative(both).height,272);
 const edited=next(original,'只把'+name+'岩壁加高64',local);
 assert.equal(positive(edited).height,320);
 assert.deepEqual(negative(edited),negative(original));
 const lower=next(edited,'再压低16',local);
 assert.equal(positive(lower).height,304);
 assert.deepEqual(negative(lower),negative(original));
 const otherSide=next(lower,'只把'+other+'岩壁加高32',local);
 assert.equal(negative(otherSide).height,288);
 assert.deepEqual(positive(otherSide),positive(lower));
 const move=next(otherSide,'预留改成96',local);
 near(negative(move).gap,96);near(positive(move).gap,80);
 assert.deepEqual(positive(move),positive(lower));
 const higher=next(move,'全部加高16，预留增加16，净空改成160',local);
 assert.equal(positive(higher).height,320);assert.equal(negative(higher).height,304);
 near(positive(higher).gap,96);near(negative(higher).gap,112);
 assert.equal(P.inspect(P.context(anchors,anchors,160),higher.items).blocked,false);
 assert.equal(X.create(anchors).hits(higher.items).length,0);
 assert.deepEqual(higher.spatial.placements.map(p=>p.side),[pos,neg]);
 assert.equal(higher.spatial.variants[pos].opts.height,160);
 assert.equal(higher.spatial.variants[neg].opts.height,160);
 reject(edited,invalid+'岩壁加高32',/已有侧面|只在/,local);
 reject(edited,name+'净空改成160',/整条路线/,local);
 reject(edited,'全部移到右侧',/独立调整/,local);
 reject(edited,'第1个抬高8',/编号/,local);
 reject(edited,'全部向上移32',/参考面/,local);
 // Project JSON and MAP must recover both the variant recipes and actual brush order.
 const blocks=[...route.blocks,...higher.blocks],members=higher.blocks.map((_,i)=>i+anchors.length);
 const row={...higher.landscape,members,fingerprint:T.fingerprint(higher.blocks)};
 const project=copy({meta:{landscapes:[row]},source:I.rawMap([{kv:{classname:'worldspawn'},solids:blocks}])});
 const saved=B.flatten(I.readMAP(project.source).all),[record]=T.records(project.meta.landscapes,saved.length);
 assert.ok(record?.variants?.[pos]&&record.variants[neg]);
 assert.equal(T.fingerprint(record.members.map(id=>saved[id].lines)),record.fingerprint);
 const restored=record.anchors.map(id=>saved[id]),rebuildCtx=P.context(restored,restored,record.opts.height);
 const rebuilt=F.pair(rebuildCtx,record.variants,record.texture);
 assert.deepEqual(rebuilt.blocks,higher.blocks);
 assert.equal(T.fingerprint(rebuilt.blocks),record.fingerprint);
 const replacement={...rebuilt,landscape:record,replacing:new Set(record.members)};
 const changed=next(replacement,name+'岩壁加高16',{...local,items:saved,selection:[saved[members[0]]]});
 assert.deepEqual(negative(changed),negative(higher));assert.equal(positive(changed).height,336);
 assert.deepEqual(changed.replacing,replacement.replacing);
 const plain=P.read('沿选中路线两侧生成岩壁，高256，起伏64，预留80');
 const oldWalls=P.place(ctx,plain,rock),legacy=next(oldWalls,name+'岩壁加高64',{...local,mat:rock});
 assert.deepEqual(negative(legacy),negative(oldWalls));assert.equal(positive(legacy).height,320)
}

// A reshaped peak keeps every pinned cell (both drawn and generated) and the
// original base altitude, even if the editor's current construction plane changes.
const peak=T.read('山峰，宽 768，深 576，高 320，网格 96，中央留 192×192 的落脚平台，平台高 256');
peak.spec.edits[0]=96;
const recipe={...peak,anchors:[],texture:rock,level:64};
const mountain={...L.make(recipe.spec,[],64,rock),landscape:recipe};
const relief=next(mountain,'起伏改成128，换一个种子');
assert.deepEqual(relief.landscape.spec.edits,peak.spec.edits);
assert.equal(Object.keys(relief.landscape.spec.edits).length,10);
assert.notDeepEqual(relief.blocks,mountain.blocks);
assert.equal(B.bounds(relief.items).lo[2],64);
assert.ok(relief.items.some(i=>i.g.size[0]>=192&&i.g.size[1]>=192&&i.g.fs[0].n[2]>.99999&&i.g.hi[2]===320));
reject(relief,'网格改成64',/网格行列/);
reject(relief,'高度改成128',/笔触/);
reject(relief,'改成层状岩壁',/互换/);
reject(relief,'整体向右移16',/参考面/);
const combination={blocks:first.blocks,items:first.items,desc:'合并预览'};
const combo=next(combination,'整体右移16，抬高8');
assert.deepEqual(heights(combo),[8,8,8,8]);
assert.deepEqual(combo.items.map(i=>i.g.lo[0]),first.items.map(i=>i.g.lo[0]+16));
reject(combination,'全部加宽16',/整组移动/);
reject(combination,'全部向左移8190',/4095/);
console.log('连续修改方案通过 · 跳台与台阶重排、既有固体位移及 UV、选区顺序、双轴岩壁、工程重开、手绘地形、交叠和边界');

// Existing brushes and their copies are addressed as logical objects. An
// inward shell keeps a single ordinal even though the result has six brushes.
{
 const d=[I.ent()];
 for(const v of [[0,0,0,64,64,64],[0,128,16,64,64,64]])B.fill(d,v);
 const live=B.flatten(d),e={...empty,selection:live,items:live},initial=F.selectedPlan(live);
 const pre=I.rawMap(d);
 const th=next(initial,'把选中的跳台加厚 16，保持顶部高度不变。',e);
 assert.deepEqual(heights(th),[64,80]);assert.deepEqual(sizes(th,2),[80,80]);assert.deepEqual(th.changed,[0,1]);
 const top=next(th,'把这几块板子的顶面统一对齐。',e);
 assert.deepEqual(heights(top),[64,64]);assert.deepEqual(sizes(top,2),[80,80]);
 assert.deepEqual(heights(next(th,'顶面对齐到最高',e)),[80,80]);
 assert.deepEqual(heights(next(th,'顶面对齐到最低',e)),[64,64]);
 assert.deepEqual(heights(next(th,'第一个顶面对齐到第二个',e)),[80,80]);
 assert.deepEqual(heights(next(th,'顶面对齐到 Z=-32',e)),[-32,-32]);
 assert.deepEqual(next(initial,'顶面对齐到第一个',e).changed,[1]);
 assert.deepEqual(next(top,'顶面统一对齐',e).blocks,top.blocks);
 const copies=next(top,'沿 X 轴等距复制 8 个，间隔 128。',e);
 assert.equal(copies.slots.length,18);assert.equal(copies.items.length,18);
 assert.match(copies.note,/步距 128 u.*净距 64 u/);
 for(let j=0;j<18;j++)assert.deepEqual(copies.items[j].g.lo.map(n=>n+0),[128*Math.floor(j/2),128*(j%2),-16]);
 assert.deepEqual(copies.blocks.slice(0,2),top.blocks);
 const spaced=next(initial,'沿 -X 轴复制 2 个，净距 128',e);
 assert.deepEqual(spaced.items.map(it=>it.g.lo[0]+0),[0,0,-192,-192,-384,-384]);
 assert.match(spaced.note,/步距 192 u.*净距 128 u/);
 const slack=next(initial,'沿 Z 轴复制 2 组，净距 0',e);
 assert.deepEqual(heights(slack),[64,80,144,160,224,240]);
 const shells=next(copies,'把选中的墙体向内挖空，壁厚 16。',e);
 assert.equal(shells.slots.length,18);assert.equal(shells.blocks.length,108);
 assert.equal(json(shells.boxes),json(copies.boxes));
 assert.deepEqual(shells.slotOf.slice(0,12),[0,0,0,0,0,0,1,1,1,1,1,1]);
 for(const s of shells.slots){
  near(s.parts.reduce((n,p)=>n+A.volume(I.geo(p)),0),64*64*80-32*32*48);
  assert.equal(s.parts.length,6);
  for(let i=0;i<s.parts.length;i++)for(let j=0;j<i;j++)
   assert.equal(X.overlap(I.geo(s.parts[i]),I.geo(s.parts[j])),false)
 }
 const oneMore=next(shells,'把第3个抬高8',e);
 assert.equal(oneMore.boxes[2].hi[2],72);assert.equal(oneMore.boxes[3].hi[2],64);
 assert.equal(oneMore.slots[2].parts.length,6);
 assert.equal(json(next(oneMore,'第3个顶面对齐到第1个',e).boxes),json(copies.boxes));
 reject(initial,'沿 X 轴复制 3 个，步距 60',/相交/,e);
 reject(initial,'沿 X 轴复制 3 个，步距 2048',/4095/,e);
 reject(initial,'向内挖空，壁厚 32',/壁厚/,e);
 reject(shells,'再挖空，壁厚 8',/已经挖空/,e);
 reject(shells,'加厚 16',/已挖空/,e);
 reject(initial,'全部加厚16，向下移8',/一种操作/,e);
 reject(initial,'全部减薄64',/厚度/,e);
 reject(initial,'全部顶面对齐到第3个',/基准/,e);
 reject(initial,'第1个顶面统一对齐',/至少两个/,e);
 reject(copies,'沿 X 轴复制 40 份，步距 200',/256/,e);
 reject(first,'顶面对齐',/已有固体/);
 reject(first,'沿X轴复制3个，净距16',/已有固体/);
 assert.equal(I.rawMap(d),pre);
 F.commitSelection(oneMore,d,live);
 assert.deepEqual(d[0].solids,oneMore.blocks);
 assert.equal(I.readMAP(I.rawMap(d)).count,108);
 assert.throws(()=>F.commitSelection(oneMore,d,live),/选区已变化/)
}
{
 const d=[I.ent(),entity('func_button',128,{targetname:'btn',target:'door'}),entity('func_door',256,{targetname:'door',speed:'128'})];
 B.fill(d,[0,0,-24,64,64,24]);
 const live=B.flatten(d),e={...empty,selection:live,items:live},base=F.selectedPlan(live);
 const row=next(base,'沿 Y 轴复制 2 组，步距 128',e);
 assert.deepEqual(row.changed,[3,4,5,6,7,8]);
 const shell=next(row,'把第2到3个向内挖空，壁厚8',e);
 assert.equal(shell.slots[1].parts.length,6);
 assert.equal(shell.slots[5].parts.length,1);
 const chain=next(shell,'第5到6个沿 Z 轴复制 1 份，净距 32',e);
 assert.equal(d.length,3);
 F.commitSelection(chain,d,live);
 assert.equal(d.length,9);assert.equal(d[0].solids.length,3);
 assert.equal(new Set(d.slice(1).map(e=>e.kv.targetname)).size,8);
 for(let i=1;i<d.length;i+=2){
  assert.equal(d[i].kv.target,d[i+1].kv.targetname);assert.equal(d[i+1].kv.speed,'128');
  assert.equal(d[i].solids.length,i===1?6:1)
 }
 const saved=I.readMAP(I.rawMap(d));assert.equal(saved.count,chain.blocks.length);
 assert.equal(saved.all.length,9)
}
{
 const d=[I.ent()];B.fill(d,[0,0,0,128,128,64]);
 A.affine(B.flatten(d),A.matrix('rotate',0,15),[64,64,32]);
 const list=B.flatten(d),e={...empty,selection:list,items:list},base=F.selectedPlan(list);
 reject(base,'加厚 16',/水平顶面/,e);
 reject(base,'顶面对齐到 Z=32',/水平顶面/,e)
}
console.log('已有几何文字追改通过 · 保持顶部、对齐、阵列、挖空、续改、实体引用、MAP 回读和越界拦截');
