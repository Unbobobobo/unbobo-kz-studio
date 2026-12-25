'use strict';
// Run from the UKS source root. All images, prompts and WAD entries are
// created in memory; there is no image API request in this test.
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {TexSet:T,TexLab:L,K:S,IO:I}=require('../boot');
const digest=a=>createHash('sha256').update(a).digest('hex');
const brief='废弃矿井，青灰冷调，边角旧化，黄铜点缀';
const roles=['wall','floor','rock','metal','wood','pad'];
assert.deepEqual(T.roles.map(r=>r.id),roles);
assert.deepEqual(T.roles.map(r=>r.category),['brick','tile','stone','metal','wood','pad']);
assert.deepEqual(T.palette('青灰搭配黄铜点缀'),{base:[90,116,126],accent:[207,156,72]});
assert.deepEqual(T.palette('主色 #425bCe，辅色 #eFc961'),{base:[66,91,206],accent:[239,201,97]});
const ref=new Uint8ClampedArray(256*256*4);
for(let i=0;i<ref.length;i+=4){
 ref.set(i<ref.length/8?[236,195,68,255]:i<ref.length/4?[255,255,255,0]:[86,97,122,255],i)
}
const before=digest(ref);
assert.notDeepEqual(T.palette(brief,ref),T.palette(brief));
assert.deepEqual(T.palette('#112233，#556677',ref),{base:[17,34,51],accent:[85,102,119]});
assert.deepEqual(T.palette('遗迹',ref),{base:[86,97,122],accent:[236,195,68]});
assert.deepEqual(T.palette('遗迹',new Uint8ClampedArray(ref.length)),T.palette('遗迹'));
assert.match(T.prompt('pad','遗迹',ref),/#56617A、辅色 #ECC344/);
assert.throws(()=>T.prompt('constructor','示例'),/用途/);
assert.throws(()=>T.local('invalid',brief),/用途/);
assert.throws(()=>T.local('wall',brief,NaN),/随机种子/);
assert.throws(()=>T.local('wall',brief,0,ref.subarray(1)),/参考图/);
const textures=[],hashes=new Set(),used=new Set(),prompts=new Set();
for(const {id,label,category} of T.roles){
 const p=T.prompt(id,brief);
 assert.ok(p.includes(brief)&&p.includes(label)&&p.includes('#577583')&&p.includes('#CF9C48'));
 prompts.add(p);
 const image=T.local(id,brief,31),hash=digest(image);
 assert.ok(image instanceof Uint8ClampedArray&&image.length===256*256*4);
 assert.equal(L.seamScore(image,256,256),0);
 assert.equal(hash,digest(T.local(id,brief,31)));
 assert.notEqual(hash,digest(T.local(id,brief,32)));
 hashes.add(hash);
 const shade=new Set();
 for(let i=0;i<image.length;i+=4){
  assert.equal(image[i+3],255);
  shade.add(image[i+1])
 }
 assert.ok(shade.size>65,'The '+id+' surface has a full range of local detail');
 const name=L.autoName('MINE',category,used);used.add(name);
 const t=L.make(image,{name,seam:'none'});
 assert.equal(L.seamScore(S.textureRGBA(t),256,256),0);
 textures.push(t)
}
assert.equal(hashes.size,roles.length);
assert.equal(prompts.size,roles.length);
const result=I.readWAD(S.wad(textures));
assert.equal(result.skipped,0);
assert.equal(result.items.length,roles.length);
for(const [i,t] of result.items.entries()){
 assert.equal(t.name,textures[i].name);
 assert.equal(digest(t.bytes),digest(textures[i].bytes))
}
const flat=T.local('wall','古城',22),tinted=T.local('wall','古城',22,ref);
assert.notEqual(digest(flat),digest(tinted));
assert.equal(before,digest(ref));
assert.notEqual(digest(T.local('wall','小砖')),digest(T.local('wall','大砖')));
assert.notEqual(digest(T.local('wood','竖向纹理')),digest(T.local('wood','横向纹理')));
assert.notEqual(digest(T.local('metal','崭新')),digest(T.local('metal','生锈')));
console.log('成套纹理检查通过 · 六种结构、统一主辅色、参考图取色、平铺边缘、随机种子、在线描述和 WAD3 回读。');
