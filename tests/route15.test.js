'use strict';
const assert=require('node:assert/strict');
const {K:S,IO:I,Build:B,Advanced:A,Route15:R,SolidKit:K,KZ115}=require('../boot');

function check(doc,ids=null){
 const map=I.rawMap(doc),items=B.flatten(doc),r=R.scan(items,{ids});
 assert.equal(I.rawMap(doc),map);
 assert.deepEqual(R.scan(items,{ids}),r);
 for(const {p,id,kind,priority} of r.points){
  assert(items[id]&&!items[id].point&&(!ids||ids.includes(id)));
  assert(p.length===3&&p.every(Number.isFinite)&&priority>=1&&priority<=5);
  assert(['platform','slide','bhop','spawn','start','finish','floor','landing'].includes(kind));
  const g=items[id].g;
  assert(g.fs.some(f=>f.n[2]>0&&Math.abs(K.dot(p,f.n)-f.d)<.001));
  assert(g.fs.every(f=>K.dot(p,f.n)<=f.d+.001))
 }
 const unique=new Set();
 for(const [i,j] of r.edges){
  assert(i>=0&&i<j&&j<r.points.length&&!unique.has(i+','+j));unique.add(i+','+j)
 }
 return r
}
const box=(doc,d,t)=>B.fill(doc,d,t);
assert(check([I.ent()]).warnings.length);
const route=[I.ent()];
for(const [x,y] of [[0,0],[192,0],[384,0],[192,192]])box(route,[x,y,0,64,64,32]);
route.push(B.point('light',[32,32,120]));
const clear=check(route);
assert.equal(clear.points.length,4);
assert.deepEqual(new Set(clear.edges.filter(e=>e.includes(1)).flat()),new Set([0,1,2,3]));
assert.deepEqual(check(route,[0,1]).points.map(p=>p.id),[0,1]);
assert.deepEqual(check(route,[]).points,[]);
assert.deepEqual(check(route,[4]).points,[]);
// A wall remains a visibility blocker even when it is not selected.
box(route,[105,-48,-32,12,180,240]);
assert.deepEqual(check(route,[0,1]).edges,[]);
const blocked=[I.ent()];
box(blocked,[0,0,-16,64,64,16]);box(blocked,[-32,-32,66,128,128,24]);
assert.equal(check(blocked,[0]).points.length,0);
blocked[0].solids.pop();
box(blocked,[0,0,72,64,64,24]);
assert.equal(check(blocked,[0]).points.length,1);
const blockedMiddle=[I.ent()];
box(blockedMiddle,[0,0,0,208,208,16]);box(blockedMiddle,[96,96,16,16,16,160]);
const offset=check(blockedMiddle,[0]);
assert.equal(offset.points.length,1);assert.notEqual(offset.points[0].p[0],104);
const tools=[I.ent()];
for(const [i,tex] of ['SKY','NULL','CLIP','HINT','AAATRIGGER','ORIGIN','UKS_LIGHT','UKS_UNBOBO'].entries())box(tools,[i*96,0,0,64,64,16],tex);
assert.equal(check(tools).points.length,0);
const room=[I.ent()];B.room(room,false);
const ordinary=check(room);
assert(ordinary.points.some(q=>q.kind==='spawn')&&ordinary.points.some(q=>q.kind==='floor'));
assert(ordinary.points.every(q=>q.id===0));
// Do not light the reset volume or the healing door as a bhop platform.
const pit=[I.ent()];
box(pit,[-320,-128,-32,640,256,32]);
function brush(cls,lo,hi,kv,tex='KB_TILE'){return {kv:{classname:cls,...kv},solids:[B.block(lo,hi,tex)]}}
pit.push(brush('trigger_teleport',[-320,-128,0],[320,128,8],{target:'home'},'AAATRIGGER'),
 brush('func_door',[-32,-32,8],[32,32,80],{angles:'90 0 0',lip:'2'}),
 brush('func_door',[192,-32,16],[256,32,80],{angle:'-2',dmg:'-1000',targetname:'hp'}));
assert.deepEqual(check(pit).points.map(q=>[q.kind,q.id]),[['bhop',2]]);
// Rotate a long slide about the vertical axis. Keep probes on its true plane,
// including parts of the strip far from the AABB centre.
const slope=[I.ent()];
box(slope,[0,-512,0,96,1024,160]);
B.split(B.flatten(slope)[0],[0,2,1],[0,0],[96,160],'KB_TILE');
const ramp=B.flatten(slope).find(it=>it.g.fs.some(f=>f.n[2]>.1&&f.n[2]<.7));
slope[0].solids=[ramp.lines];A.affine(B.flatten(slope),A.matrix('rotate',2,43),[0,0,0]);
const diagonal=check(slope);
assert(diagonal.points.length>=3&&diagonal.points.every(q=>q.kind==='slide'));
assert(Math.hypot(...K.sub(diagonal.points[0].p,diagonal.points.at(-1).p))>600);
const lidu=I.readMAP(S.rebuild(S.initial()).text).all,all=B.flatten(lidu),result=check(lidu);
const grouped=kind=>result.points.filter(q=>q.kind===kind);
assert.equal(grouped('bhop').length,62);
assert.deepEqual(grouped('bhop').map(q=>q.id).sort((a,b)=>a-b),all.filter(KZ115.independentDoor).map(it=>it.id));
for(const k of ['start','finish','spawn'])assert.equal(grouped(k).length,1);
assert.equal(grouped('landing').length,8);
assert(grouped('slide').length>2&&result.edges.length>60);
assert(result.points.every(q=>q.p[2]<-540));
assert.deepEqual(result.warnings,[]);
// Large maps remain bounded and a manual subset can still reach late ids.
const many=[I.ent()];
for(let j=0;j<820;j++)box(many,[(j%40)*96,Math.floor(j/40)*96,0,48,48,16]);
const capped=check(many);
assert.equal(capped.points.length,768);assert(capped.warnings.length);
assert.deepEqual(check(many,[818,819]).points.map(q=>q.id),[818,819]);
console.log('布光路线通过 · 静态分支、遮挡、净空、斜坡、出生区、回传、选区和采样上限，示例 62 个独立下沉台及起终点');
