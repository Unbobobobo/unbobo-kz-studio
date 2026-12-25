'use strict';
const assert=require('node:assert/strict');
const {K:S,IO:I,Build:B,Advanced:A,JumpLab:J,SpatialIndex:X}=require('../boot');
function boxes(...specs){
 const doc=[I.ent()];
 for(const v of specs)B.fill(doc,v);
 return B.flatten(doc)
}
const def=[0,0,0,64,64,64],cube=boxes(def)[0];
const negative=boxes([-128,-256,-96,64,64,64]),index=X.create(negative);
const delta=[-128,-256,-96];
assert.deepEqual(index.hits([cube]),[]);
assert.deepEqual(index.hits([cube],delta),negative);
assert.deepEqual(index.hits([cube,cube],delta),negative);
assert.deepEqual(index.hits([cube],delta,0),[]);
assert.deepEqual(index.query({lo:[-120,-224,-60],hi:[-100,-192,-36]}),negative);
assert.deepEqual(index.query({lo:[-64,-256,-96],hi:[0,-192,-32]}),[]);
assert.deepEqual(index.query({lo:[-96,-240,-64],hi:[-96,-200,-32]}),[]);
assert.deepEqual(X.create([]).hits([cube]),[]);
assert.throws(()=>index.hits([cube],[NaN,0,0]),/偏移/);
assert.throws(()=>index.query({lo:[],hi:[]}),/坐标/);
assert.ok(X.overlap(cube.g,cube.g));
assert.ok(X.overlap(cube.g,cube.g,[63.99,0,0]));
assert.ok(X.overlap(cube.g,{lo:[30,30,30],hi:[34,34,34]}));
for(const d of [[64,0,0],[0,-64,64],[64,64,64],[-64,-64,-64],[0,0,64.5]]){
 assert.ok(!X.overlap(cube.g,cube.g,d));
 assert.equal(X.create([cube]).hits([cube],d).length,0)
}
// Clipping through a diagonal gives two adjacent wedges with identical AABBs.
const cut=[I.ent()];B.fill(cut,def);
B.split(B.flatten(cut)[0],[0,2,1],[0,0],[64,64],'KB_ROCK');
const [upper,lower]=B.flatten(cut);
assert.deepEqual(upper.g.lo,lower.g.lo);assert.deepEqual(upper.g.hi,lower.g.hi);
assert.equal(X.overlap(upper.g,lower.g),false);
assert.equal(X.overlap(upper.g,lower.g,[0,0,-1]),true);
assert.equal(X.overlap(upper.g,lower.g,[0,0,1]),false);
assert.equal(X.overlap(upper.g,{lo:[56,0,0],hi:[64,8,8]}),false);
assert.equal(X.overlap(upper.g,{lo:[0,0,56],hi:[8,8,64]}),true);
assert.deepEqual(X.create([upper]).hits([lower]),[]);
assert.deepEqual(X.create([upper]).hits([lower],[0,0,1]),[upper]);
// Two rotated rods with overlapping face-normal projections. Only the
// edge-cross-edge separating axis rejects a false intersection here.
function rod(axis){
 const d=[I.ent()];B.fill(d,[-64,-5,-5,128,10,10]);
 A.affine(B.flatten(d),A.matrix('rotate',axis,45),[0,0,0]);
 return B.flatten(d)[0].g
}
const rod1=rod(2),rod2=rod(1);
assert.equal(X.overlap(rod1,rod2),true);
assert.equal(X.overlap(rod1,rod2,[0,0,28]),false);
assert.equal(X.overlap(rod2,rod1,[0,0,-28]),false);
// Account for physical entities even if a user has hidden them.
const cls=['worldspawn','func_door','func_wall','trigger_once','trigger_teleport','func_water','func_illusionary','func_ladder','func_friction'];
const scene=B.flatten([...cls.map(classname=>({kv:{classname},solids:[cube.lines]})),B.point('light',[12,12,12]),
 ...['AAATRIGGER','!water','ORIGIN','SKIP','HINT'].map(tex=>({kv:{classname:'worldspawn'},solids:[B.block([0,0,0],[32,32,32],tex)]}))]);
scene[1].hidden=true;
const si=X.create(scene);
assert.deepEqual(si.query(cube.g).map(it=>it.cls),cls.slice(0,3));
assert.deepEqual(si.hits([cube]).map(it=>it.cls),cls.slice(0,3));
assert.equal(si.hits([cube],[0,0,0],2).length,2);
assert.deepEqual(si.hits(scene.slice(3)),[]);
// Compare against a brute-force scan of the original project, and ensure
// building the index or translating a test candidate never edits either input.
const sample=I.readMAP(S.rebuild(S.initial()).text).all,original=I.rawMap(sample);
const objects=B.flatten(sample),ids=objects.map(v=>v.id),live=X.create(objects);
const sorted=a=>a.map(it=>it.id).sort((a,b)=>a-b);
for(const it of objects.filter(J.solid).filter((_,i)=>i%5===0)){
 const d=[-13,17,-8];
 assert.deepEqual(sorted(live.hits([it],d,Infinity)),sorted(objects.filter(x=>J.solid(x)&&X.overlap(it.g,x.g,d))));
 assert.ok(live.query(it.g).includes(it))
}
assert.equal(I.rawMap(sample),original);assert.deepEqual(objects.map(v=>v.id),ids);
assert.deepEqual(cube.g.hi,[64,64,64]);assert.deepEqual(delta,[-128,-256,-96]);
// Count AABB reads instead of asserting timing on a particular CPU.
let probes=0;
const large=Array.from({length:16384},(_,i)=>{
 const x=(i%128-64)*32,y=((i>>7)-64)*32,lo=[x,y,0],hi=[x+16,y+16,16];
 return {id:i,cls:'worldspawn',g:{fs:cube.g.fs,get lo(){probes++;return lo},get hi(){probes++;return hi}}}
});
const map=X.create(large);probes=0;
const found=map.query({lo:[1,1,1],hi:[8,8,8]});
assert.equal(found.length,1);assert.equal(found[0].id,64*128+64);
assert.ok(probes<250,'spatial query scanned too many bounds: '+probes);
console.log('空间索引检查通过，含斜面、旋转边交叉轴、接触、隐藏实体、偏移、原图及 16,384 个物体的空间查询。');
