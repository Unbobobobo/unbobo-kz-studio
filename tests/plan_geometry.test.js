'use strict';
const assert=require('node:assert/strict');
const {PlanGeometry:P,Build:B,IO:I,Advanced:A}=require('../boot');
const defaults={
 kind:'stairs',direction:'+X',count:4,width:96,depth:48,height:128,rise:4,
 gap:0,amplitude:96,seed:47,stagger:false
};
const make=(options={},selection=[],level=0)=>P.make({...defaults,...options},selection,level,'KB_TILE');
const vec=v=>v.map(n=>+n.toFixed(4));
const size=preview=>vec(B.bounds(preview.items).size);
function validate(preview){
 assert.equal(preview.items.length,preview.blocks.length);
 const map=I.rawMap([{kv:{classname:'worldspawn'},solids:preview.blocks}]);
 assert.equal(I.readMAP(map).count,preview.blocks.length);
 for(const {g} of preview.items){
  assert.ok(A.volume(g)>0);
  assert.ok(g.fs.every(f=>f.poly.length>=3));
  assert.ok([...g.lo,...g.hi].every(v=>Number.isFinite(v)&&Math.abs(v)<=4095.000001))
 }
}
const anchor=B.flatten([{kv:{classname:'worldspawn'},solids:[B.block([0,16,-12],[128,80,40],'KB_ROCK')]}]);
const before=JSON.stringify(anchor);
for(const direction of ['+X','-X','+Y','-Y']){
 const u=direction.endsWith('X')?0:1,v=1-u;
 const [lead,trail]=direction.startsWith('+')?['lo','hi']:['hi','lo'];
 for(const kind of ['stairs','platforms']){
  const stairs=kind==='stairs';
  const built=make({direction,kind,rise:stairs?4:-16,gap:32,...(stairs?{}:{thickness:14})},anchor,177);
  assert.equal(built.items.length,4);
  for(const [i,{g}] of built.items.entries()){
   const prior=i?built.items[i-1]:anchor[0];
   assert.equal(Math.abs(g[lead][u]-prior.g[trail][u]),stairs&&!i?0:32);
   assert.equal(g.size[u],stairs?48:96);
   assert.equal(g.size[v],stairs?96:48);
   assert.equal(g.hi[2],40+(i+1)*(stairs?4:-16));
   if(stairs)assert.equal(g.lo[2],24);
   else assert.equal(g.size[2],14);
   assert.equal(g.fs.find(f=>f.n[2]>.99).tex,'KB_TILE')
  }
  validate(built)
 }
}
assert.equal(JSON.stringify(anchor),before);
assert.deepEqual(size(make()),[192,96,32]);
const stepsDown=make({rise:-16,gap:10},[],128);
assert.deepEqual(stepsDown.items.map(it=>it.g.hi[2]),[112,96,80,64]);
assert.deepEqual(size(stepsDown),[222,96,64]);
assert.deepEqual(size(make({kind:'platforms',rise:0,gap:88})),[648,48,24]);
for(const thickness of [4,512]){
 const pad=make({kind:'platforms',count:1,thickness});
 assert.deepEqual(size(pad),[96,48,thickness]);
 validate(pad)
}
const terrain={kind:'terrain',width:640,depth:448};
const legacy=make(terrain);
assert.deepEqual(size(legacy),[640,448,92]);
assert.equal(legacy.blocks.length,61);
assert.deepEqual(make({...terrain,height:480}).blocks,legacy.blocks);
for(const targetHeight of [8,128,481,2048]){
 const spec={...terrain,targetHeight,direction:'-Y'};
 const preview=make(spec,[],64);
 assert.deepEqual(size(preview),[448,640,targetHeight]);
 assert.deepEqual(preview.blocks,make(spec,[],64).blocks);
 const grid=new Map();
 for(const {g} of preview.items){
  const surface=g.fs.find(f=>f.n[2]>0);
  for(const p of surface.poly){
   const [x,y,z]=vec(p),key=x+','+y;
   assert.ok(z>=68&&z<=64+targetHeight);
   if(grid.has(key))assert.equal(z,grid.get(key));
   grid.set(key,z)
  }
 }
 assert.equal(grid.size,8*6);
 validate(preview)
}
assert.deepEqual(size(make({...terrain,targetHeight:64,amplitude:0})),[640,448,64]);
const wall=make({kind:'wall',width:640,depth:96,height:320});
assert.deepEqual(size(wall),[640,120,320]);
assert.equal(wall.blocks.length,39);
validate(wall);
const arch=make({kind:'arch',width:384,depth:80,height:368,direction:'+Y'});
assert.deepEqual(size(arch),[80,384,368]);
validate(arch);
for(const [options,message] of [
 [{kind:'platforms',thickness:3},/跳台厚度/],
 [{kind:'platforms',thickness:513},/跳台厚度/],
 [{kind:'platforms',thickness:8.5},/跳台厚度/],
 [{...terrain,targetHeight:7},/地形总高/],
 [{...terrain,targetHeight:2049},/地形总高/],
 [{...terrain,targetHeight:NaN},/地形总高/],
 [{count:0},/数量/],[{width:0},/宽度/],[{gap:513},/净距/],
 [{direction:'-Z'},/方向/],[{kind:'other'},/类型/],
 [{kind:'platforms',count:40,gap:512},/4095/]
])assert.throws(()=>make(options),message);
assert.throws(()=>make({...terrain,targetHeight:512},[],3584),/4095/);
assert.throws(()=>make({},[],NaN),/起面/);
console.log('智能建造几何检查通过，覆盖四向间距、升降、跳台厚度、地形总高及 MAP 回读。');
