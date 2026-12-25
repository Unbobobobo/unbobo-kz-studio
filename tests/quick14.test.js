'use strict';
const assert=require('node:assert/strict');
const {Build:B,IO:I,QuickTools14:Q,K:S,KZ115,Advanced:A}=require('../boot');
const doc=[I.ent()];
const add=(p,hi,m='KB_TILE')=>doc[0].solids.push(B.block(p,hi,'KB_SIDE',m));
add([0,0,0],[128,64,32]);add([256,0,0],[384,64,32],'UKS_AMBER');
add([512,0,-32],[768,128,32]);add([0,96,0],[64,224,32]);add([0,256,32],[128,320,64]);
doc.push(B.point('light',[0,0,32]),B.point('info_player_start',[128,0,32]),B.point('light',[192,0,48]));
const items=B.flatten(doc),before=I.rawMap(doc),source=items[0];
const match=(keys,texture)=>Q.find(items,source,keys,texture);
assert.deepEqual(match([]),[]);
assert.deepEqual(match(['size']),[0,1,4]);
assert.deepEqual(match(['shape']),[0,1,2,4]);
assert.deepEqual(match(['level','shape']),[0,1,2]);
assert.deepEqual(match(['size','level','texture'],'kb_tile'),[0]);
assert.deepEqual(match(['texture'],'KB_SIDE'),[0,1,2,3,4]);
assert.equal(Q.textures(source)[0],'KB_TILE');
assert.deepEqual(Q.find(items,items[5],['type']),[5,7]);
assert.deepEqual(Q.find(items,items[5],['level']),[5,6]);
assert.deepEqual(Q.find(items,items[5],['size']),[]);
assert.deepEqual(Q.find(items.filter(i=>i.id!==1),source,['size']),[0,4]);
assert.deepEqual(match(['notACondition']),[]);
const slope=B.copy(doc);B.split(B.flatten(slope)[0],[0,1,2],[0,0],[128,64],'KB_SIDE');
const cut=B.flatten(slope);
assert.notEqual(Q.shape(cut[0].g),Q.shape(cut[1].g));
assert.notEqual(Q.shape(cut[0].g),Q.shape(source.g));
assert.equal(Q.shape(I.geo(source.lines.slice().reverse())),Q.shape(source.g));
const clip=Q.capture(items.slice(0,2)),original=JSON.stringify(clip);
const moved=(at,n)=>B.flatten([{kv:{classname:'worldspawn'},solids:Q.paste(clip,at,n,16)}]);
for(const lock of [true,false]){
 A.uvLock=lock;
 const list=moved([512,256,27],[0,0,1]);
 assert.deepEqual(B.bounds(list).lo,[320,224,27]);assert.equal(list[1].g.lo[0]-list[0].g.lo[0],256);
 assert.deepEqual(list[0].g.fs.map(f=>f.tex),source.g.fs.map(f=>f.tex));
 assert.equal(B.bounds(moved([0,0,128],[0,0,-1])).hi[2],128);
 assert.equal(B.bounds(moved([24,0,0],[-1,0,0])).hi[0],24);
 const unit=Math.sqrt(.5),tilted=moved([0,0,64],[0,unit,unit]);
 assert(Math.abs(Math.min(...tilted.flatMap(i=>i.g.fs.flatMap(f=>f.poly.map(p=>p[1]+p[2]))))-64)<.002)
}
assert.equal(JSON.stringify(clip),original);assert.equal(I.rawMap(doc),before);
assert.throws(()=>Q.capture([items[5]]));assert.throws(()=>moved([4095,0,0],[1,0,0]));
assert.throws(()=>moved([0,0,0],[0,0,0]));
const lidu=I.readMAP(S.rebuild(S.initial()).text).all,all=B.flatten(lidu),one=all.find(Q.isDoor),raw=I.rawMap(lidu);
assert.equal(Q.find(all,one,['type']).length,71);
assert.equal(Q.find(all,one,['bhop']).length,62);
assert.equal(Q.find(all,one,['bhop','size']).length,15);
assert(!Q.choices(one,false).includes('bhop'));
for(const patch of [{targetname:'bridge'},{master:'button'},{target:'lamp'},{dmg:'10'},{spawnflags:'1'},{health:'40'},{angles:'0 0 0'}]){
 const linked={...one,e:{...one.e,kv:{...one.e.kv,...patch}}};
 assert(!Q.isDoor(linked));assert(!Q.choices(linked).includes('bhop'));
 assert.deepEqual(Q.find([one,linked],one,['bhop']),[one.id])
}
assert.throws(()=>Q.capture([one]));
assert.equal(I.rawMap(lidu),raw);
console.log('选相似与粘贴通过 · 组合条件、顶高、朝向、纹理、点实体、斜面粘贴、UV、原图 62 台及 15 块同规格跳台');
