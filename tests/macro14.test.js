'use strict';
const assert=require('node:assert/strict');
const {Macro14:M,Advanced:A,Build:B,IO,K:Studio,KZ115,Dimension14}=require('../boot');
const create=(texture='KB_TILE')=>{
 const d=[IO.ent(),IO.ent('func_wall')];
 B.fill(d,[0,0,0,128,96,32],texture);
 d[1].solids.push(B.block([240,0,0],[368,96,32],texture));
 d[1].kv.targetname='keep_entity';return d
};
const demo=[
 {kind:'bevel',mode:'vertical',amount:16,mat:'KB_SIDE'},
 {kind:'inset',scope:'top',amount:8,mat:'KB_SIDE'},
 {kind:'paint',scope:'top',mat:'UKS_AMBER'},
 {kind:'paint',scope:'walls',mat:'KB_SIDE'}
];
const recipe=M.entry({name:' 工业平台 ',steps:demo,extra:1});
assert.equal(recipe.name,'工业平台');assert.equal(recipe.extra,undefined);
assert.deepEqual(M.library([JSON.parse(JSON.stringify(recipe))]),[recipe]);
assert.throws(()=>M.library([recipe,recipe]),/重复/);
assert.throws(()=>M.entry({name:' ',steps:demo}));
assert.throws(()=>M.read([{kind:'unsafe'}]));
assert.throws(()=>M.read(Array(33).fill(demo[0])));
for(const row of [{kind:'paint',scope:'xp',mat:'CLIP'},{kind:'paint',scope:'all',mat:'UKS_UNBOBO'},{kind:'move',delta:[Infinity,0,0]},{kind:'move',delta:[0,0,0]},{kind:'split',axis:3,count:2,mat:'KB_TILE'},{kind:'bevel',mode:'edge',amount:3,mat:'KB_TILE'}])assert.throws(()=>M.step(row));
{
 const d=create(),list=B.flatten(d),before=IO.rawMap(d);
 const p=M.preview(list,demo);
 assert.equal(p.changed,true);assert.equal(p.jobs.length,2);assert.equal(p.parts,18);
 assert.equal(IO.rawMap(d),before);
 for(const g of p.solids){
  for(const f of g.fs){
   if(f.n[2]>.999)assert.equal(f.tex,'UKS_AMBER');
   else if(Math.abs(f.n[2])<.001)assert.equal(f.tex,'KB_SIDE')
  }
 }
 A.applyCuts(p.jobs);
 assert.equal(d[1].kv.targetname,'keep_entity');assert.equal(d[1].solids.length,9);
 assert.equal(B.flatten(IO.readMAP(IO.rawMap(d)).all).length,18);
 assert.throws(()=>M.preview(list,demo),/变更/);
}
{
 const d=create(),list=B.flatten(d);
 const ops=[
  {kind:'inset',scope:'top',amount:8,mat:'KB_SIDE'},
  {kind:'push',scope:'top',amount:-4,pick:[0],lock:true},
  {kind:'paint',scope:'top',mat:'UKS_AMBER',pick:[0]}
 ];
 const p=M.preview(list,ops);
 assert.equal(p.parts,10);
 for(const j of p.jobs){
  assert.equal(j.solids[0].hi[2],28);
  assert(j.solids.slice(1).every(g=>g.hi[2]===32&&g.fs.every(f=>f.tex!=='UKS_AMBER')));
  assert(j.solids[0].fs.find(f=>f.n[2]>.99).tex==='UKS_AMBER')
 }
 assert.throws(()=>M.preview(list,[ops[0],{...ops[1],pick:[9]}]),/分块/);
}
{
 const d=create(),list=B.flatten(d),it=list[0],before=IO.rawMap(d);
 const p=M.preview([it],[{kind:'move',delta:[4,5,6],lock:true},{kind:'rotate',axis:2,amount:90,lock:true},{kind:'resize',axis:0,amount:88,mode:'center',lock:true}]);
 assert.equal(IO.rawMap(d),before);
 const q=B.flatten(d);B.move([q[0]],[4,5,6]);B.rotate([B.flatten(d)[0]],[0,1]);
 const expected=Dimension14.preview(B.flatten(d)[0],0,88,'center',true);
 assert.deepEqual(p.solids[0].size,expected.g.size);assert.deepEqual(p.solids[0].center,expected.g.center);
 for(const [j,f]of p.solids[0].fs.entries())assert.deepEqual(f.axes,expected.g.fs[j].axes)
}
{
 const d=create(),list=B.flatten(d),before=IO.rawMap(d);
 const mat='KB_SIDE';
 const p=M.preview(list,[{kind:'split',axis:0,count:3,mat},{kind:'extrude',scope:'top',amount:8,mat,lock:true}]);
 assert.equal(p.parts,12);
 assert.equal(M.preview(list,[{kind:'paint',scope:'walls',mat:'KB_TILE'}]).changed,false);
 const q=M.preview(list,[{kind:'paint',scope:'xp',mat}]);
 for(const g of q.solids)assert.equal(g.fs.filter(f=>f.tex===mat).length,1);
 assert.deepEqual(q.solids[0].fs.map(f=>f.axes),list[0].g.fs.map(f=>f.axes));
 for(const texture of ['SKY','AAATRIGGER','CLIP'])assert.throws(()=>M.preview(B.flatten(create(texture)),demo),/特殊|工具/);
 assert.throws(()=>M.preview(list,demo,()=>false),/缺少纹理/);
 assert.throws(()=>M.preview(list,[...demo,{kind:'move',delta:[4000,0,0]}]),/第 5 步/);
 assert.throws(()=>M.preview(list,[{kind:'inset',scope:'top',amount:1000,mat}]),/第 1 步/);
 assert.equal(IO.rawMap(d),before);
 const pt=B.point('light',[0,0,72],{});assert.throws(()=>M.preview(B.flatten([...d,pt]),demo),/点实体/);
}
{
 const doc=IO.readMAP(Studio.rebuild(Studio.initial()).text).all;
 const doors=B.flatten(doc).filter(it=>it.cls==='func_door'&&KZ115.down(it.e.kv));
 const before=IO.rawMap(doc),keys=doors.map(it=>({...it.e.kv}));
 assert.equal(doors.length,62);
 const platform=[{kind:'inset',amount:8,scope:'top',mat:'KB_SIDE'},
  {kind:'bevel',mode:'top',amount:4,pick:[0],mat:'KB_SIDE'},
  {kind:'paint',scope:'walls',mat:'KB_SIDE'},{kind:'paint',scope:'top',mat:'KB_TILE'}];
 assert.equal(M.preview(doors,platform).parts,310);
 assert.equal(IO.rawMap(doc),before,'批量内缩和中心倒角预览不能修改原图');
 const q=M.preview(doors,[{kind:'bevel',mode:'top',amount:2,mat:'KB_SIDE'},...platform.slice(-2)]);
 assert.equal(q.parts,62);A.applyCuts(q.jobs);
 assert.deepEqual(doors.map(it=>it.e.kv),keys);
 const after=B.flatten(IO.readMAP(IO.rawMap(doc)).all).filter(it=>it.cls==='func_door'&&KZ115.down(it.e.kv));
 assert.equal(after.length,62);
 assert(after.every(it=>it.e.solids.length===1&&it.g.fs.some(f=>f.n[2]>.999&&f.tex==='KB_TILE')));
}
console.log('操作录制通过 · 多步建模、分块、轴向贴图、锚定尺寸、变换、UV、实体归属、MAP 回读与失效检查');
