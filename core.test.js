'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {K:S,IO:I,Build:B,EditTools:E,Starter}=require('./boot');
const map=I.parseFile('sample.map',new Uint8Array(fs.readFileSync('orig/ubo_hb_lidu.map')));
const state=S.initial(),scene=S.rebuild(state);
const wad=I.readWAD(S.mapWad(state,scene));
assert.equal(map.count,173);assert.equal(map.all.length,137);const names=new Set(wad.items.map(t=>t.name));
for(const b of S.original.brushes)for(const side of b.fs)assert.ok(names.has(side.tex),side.tex);
const stamp=I.signed(map.all);assert.deepEqual(stamp.plate.normal,[0,0,-1]);assert.equal(I.readMAP(stamp.text).count,173);
assert.equal(I.signed(I.readMAP(stamp.text).all).text.match(/ UKS_UNBOBO \[/g).length,1);
for(let k of ['攀爬','连跳','slide','综合']){const d=B.generated('8 跳，'+k+'，净距 88');assert.equal(d.filter(e=>e.kv.classname==='info_player_start').length,16)}
const doc=[I.ent()];B.fill(doc,[0,0,0,128,128,128]);const it=B.flatten(doc)[0];
assert.equal(E.hole(it,[0,1,2],[32,32],[96,96],'KB_TILE').length,4);assert.equal(E.hollow(it,16,'KB_ROCK').length,6);
assert.equal(E.vertices(I.geo(E.vertex(it,[0],[12,6,9]))).length,8);
assert.throws(()=>E.hollow(it,120,'KB_ROCK'));assert.throws(()=>I.readWAD(new Uint8Array(8)));
B.split(it,[0,1,2],[0,0],[128,128],'KB_SIDE');assert.deepEqual(B.flatten(doc).map(i=>i.g.fs.length),[5,5]);
const tex=Starter.library();assert.equal(I.readWAD(S.wad(tex)).items.length,8);
assert.equal(E.readFGD(fs.readFileSync('UKS-KZ.fgd','utf8')).roots.find(t=>t.name==='func_door').fields.find(f=>f.key==='spawnflags').options.length,4);
for(let path of process.argv.slice(2)){let r=I.parseFile(path,new Uint8Array(fs.readFileSync(path)));if(r.all)assert.equal(I.readMAP(I.rawMap(r.all)).count,r.count);console.log(path,r.format||'WAD3',r.count||r.items.length)}
console.log('UKS V'+require('./desktop/package.json').version+' core checks passed')
