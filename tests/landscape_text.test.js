'use strict';
const assert=require('node:assert/strict');
const {LandscapeText:T,Landscape:L,Build:B,Spatial:P,IO:I,SpatialIndex:X}=require('../boot');
const read=text=>{const result=T.read(text);assert.ok(result,text);return result};
const peak='生成一座山峰，宽 768，深 576，高 320，起伏 96，网格 96，种子 47';
assert.deepEqual(read(peak).spec,L.defaults('peak'));
assert.equal(read('在选中跳台右侧放一面碎裂岩壁，预留 48').opts.side,'right');
assert.equal(read('做一座平顶山体，宽512，最高256，网格96').spec.profile,'mesa');
assert.equal(read('山脊，网格六十四，种子二十五').spec.step,64);
assert.equal(read('峡谷，宽 640，深 512，高 256，网格 64，种子 25').spec.seed,25);
assert.equal(read('丘陵，高精度').spec.step,48);
assert.equal(read('山丘，低精度').spec.step,160);
assert.equal(read('层状岩壁，基厚 72，起伏 24').spec.depth,72);
for(const text of ['岩壁，宽 640，高 320，起伏 96','向右 4 个跳台','10 跳，BHOP，台宽 72，净距 96，交错，岩壁',
 '12 跳，攀爬，台宽 112，净距 88，山体','沿选中路线两侧生成岩壁，高 256，起伏 64，预留 80','地形，宽 640，深 448，高 512，起伏 96'])
 assert.equal(T.read(text),null,text);
for(const text of ['山脊和山峰','峡谷，网格 8','山峰，种子 1000000','丘陵，种子 1.25','生成 5 个山峰',
 '山峰，宽 9000','峡谷，网格 64，低精度','删除山峰','山脊，左侧，右侧','山峰，中央留 4000×32 的平台',
 '山峰，中央留 64x64 的平台，平台高 999','层状岩壁，中央留 64x64 的平台','把山峰换成山脊','山峰 @ 0 0 0','山脊；丘陵'])
 assert.throws(()=>read(text),undefined,text);
for(const key of Object.keys(L.profiles)){
 const spec={...L.defaults(key),seed:701,step:72};
 for(const side of ['auto','center','both','left','right','front','back']){
  const opts={...P.settings,side};
  const parsed=read(T.describe(spec,opts));assert.deepEqual(parsed.spec,spec);assert.deepEqual(parsed.opts,opts)
 }
 for(const direction of ['+X','+Y','-X','-Y']){
  const p={...spec,direction};assert.deepEqual(read(T.describe(p,{side:'center'})).spec,p)
 }
}
const land=read(peak+'，中央留 192×192 的落脚平台，平台高 256');
assert.deepEqual(land.flat,{width:192,depth:192,height:256});
assert.equal(Object.keys(land.spec.edits).length,9);
const sculpted=L.make(land.spec,[],0,'UKS_SHALE');
assert.ok(sculpted.items.some(i=>i.g.size[0]>=192&&i.g.size[1]>=192&&i.g.fs[0].n[2]>.999999&&i.g.hi[2]===256));
const atLeast=read('山峰，中央留 128x128 的平台，平台高度 120');
assert.deepEqual(atLeast.flat,{width:192,depth:192,height:120});
const doc=[I.ent()];for(let k=0;k<4;k++)B.fill(doc,[k*168,-36,-24,72,72,24]);
const pads=B.flatten(doc),ctx=P.context(pads,pads),req=read('沿选中路线两侧生成层状岩壁，高 256，起伏 64，预留 80');
assert.equal(req.fit,true);
const dual=P.place(ctx,req,'UKS_SHALE',req.opts);
assert.equal(dual.spatial.placements.length,2);
assert.ok(dual.spatial.placements.every(q=>q.sideGap>=80&&q.width===576));
assert.equal(X.create(pads).hits(dual.items).length,0);
assert.equal(P.inspect(ctx,dual.items).blocked,false);
const blocks=dual.blocks,tag=T.fingerprint(blocks),items=B.flatten([{kv:{classname:'worldspawn'},solids:blocks}]);
const row={spec:req.spec,texture:'UKS_SHALE',opts:req.opts,level:0,fingerprint:tag,anchors:[],members:items.map(i=>i.id)};
assert.equal(T.records([row],items.length).length,1);
assert.equal(T.records([row],1).length,0);
assert.equal(T.records([{...row,anchors:[0]}],items.length).length,0);
assert.deepEqual(T.remap([row],items,items),[row]);
assert.deepEqual(T.remap([row],items,items.slice(1)),[]);
const moved=B.flatten([{kv:{classname:'worldspawn'},solids:[B.block([0,0,-128],[128,128,-96],'KB_TILE'),...blocks]}]);
assert.equal(T.remap([row],items,moved)[0].members[0],1);
const raw=I.rawMap([{kv:{classname:'worldspawn'},solids:blocks}]);
assert.equal(T.fingerprint(I.readMAP(raw).all[0].solids),tag);
assert.notEqual(T.fingerprint([blocks[0].map(line=>line.replace('UKS_SHALE','UKS_SANDSTONE')),...blocks.slice(1)]),tag);
console.log('地形指令、平台最小尺寸、自动选侧、工程记录、材质和双侧空间检查通过。');
