'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const {K:S,IO:I,Build:B,Starter,SceneTools,TexLab}=require('./boot');
const {version}=require('./desktop/package.json');
const harness={b:()=>null,S,I,SceneTools,Blob,TextEncoder,window:{},bad:m=>{throw Error(m)},sceneMeta:{},file:'example'};
vm.runInNewContext(fs.readFileSync('save16_ui.js','utf8')+'\nthis.Save16=Save16;',harness);
const tools=harness.Save16;
const lib=new Map(Starter.library().map(t=>[t.name,t]));
const doc=[I.ent()];B.fill(doc,[0,0,-32,96,128,32]);
const meta={groups:[],name:'山岭 · 工作区'};
const file=tools.snapshot(doc,lib,'test_map',meta,version,true),obj=JSON.parse(file);
assert.equal(I.readMAP(obj.source).count,1);
assert.deepEqual(obj.meta,meta);
assert.equal(file,JSON.stringify({editor:'UKS',appVersion:version,schemaVersion:2,name:'test_map',meta,source:I.rawMap(doc),library:S.bytesTo64(S.wad([...lib.values()]))}));
assert.deepEqual(I.readWAD(S.base64ToBytes(obj.library)).items.map(t=>t.name),[...lib.keys()]);
for(const n of [0,1,2,3,24575,24576,24577,49154]){
 const view=Buffer.alloc(n+20).subarray(9,9+n);
 for(let i=0;i<n;i++)view[i]=(i*97+28)&255;
 const encoded=S.bytesTo64(view);
 assert.equal(encoded,view.toString('base64'));
 assert.deepEqual(S.base64ToBytes(encoded),new Uint8Array(view))
}
assert.equal(JSON.parse(tools.snapshot([I.ent()],new Map(),'empty',{},version,true)).library,'');
const huge=bytes=>new Map([['BIG',{bytes:{byteLength:bytes}}]]);
assert.throws(()=>tools.guard(doc,huge(96*1024*1024)),/128 MiB/);
assert.throws(()=>tools.snapshot(doc,huge(96*1024*1024-128),'large',meta,version),/128 MiB/);
assert.throws(()=>tools.check(doc,{size:32001}),/32,000/);
assert.throws(()=>tools.check([{solids:[Array(129)]}],lib),/4 到 128/);
const faceLimit=Array(30000).fill(doc[0].solids[0]);
assert.equal(tools.check([{solids:faceLimit}],new Map()),0);
assert.throws(()=>tools.guard([{solids:[...faceLimit,faceLimit[0]]}],lib),/18 万/);
assert.throws(()=>tools.snapshot([I.ent(),I.ent('worldspawn')],lib,'bad',{},version,true),/worldspawn/);
assert.throws(()=>tools.snapshot(doc,lib,'bad',{paths:[{}]},version,true),/路径节点/);
harness.sceneMeta={sky16:{name:'山'.repeat(512)},texSources16:{WALL:'brick.wad'}};
assert.throws(()=>tools.guard(doc,huge(96*1024*1024-1200)),/128 MiB/);
harness.sceneMeta={};
const badTex=new Map(lib);badTex.set('NO_TEXTURE',{name:'NO_TEXTURE',bytes:new Uint8Array(9)});
assert.throws(()=>tools.snapshot(doc,badTex,'bad',{},version,true),/纹理块长度|校验失败/);
const unrepresentable=B.point('light',[0,0,96],{constructor:'cannot round-trip'});
assert.throws(()=>tools.snapshot([...doc,unrepresentable],lib,'bad',{},version,true),/constructor.*读回/);
const props=B.point('light',[0,0,96],{spawnflags:'257',custom165:'  keep = me  '});
assert.deepEqual(I.readMAP(JSON.parse(tools.snapshot([...doc,props],lib,'flags',{},version,true)).source).all[1].kv,props.kv);
const sample=I.readMAP(fs.readFileSync('orig/ubo_hb_lidu.map','utf8')).all;
const usedTextures=new Set(B.flatten(sample).flatMap(b=>b.g.fs.map(side=>side.tex)));
const sampleLib=new Map(S.lib([121,153,162]).filter(t=>usedTextures.has(t.name)).map(t=>[t.name,t]));
assert.equal(sampleLib.size,usedTextures.size);
assert.equal(I.readMAP(JSON.parse(tools.snapshot(sample,sampleLib,'ubo_hb_lidu',{},version,true)).source).count,173);
console.log('PASS 工程容量、重读、中文元数据、WAD 及几何上限，拒绝异常固体和纹理。');

// Opt in to a full-size WAD and JSON round trip without slowing every desktop build.
if(process.argv.includes('--large')){
 const pixels=new Uint8ClampedArray(512*512*4);
 for(let i=0;i<512*512;i++)pixels.set([i&255,(i>>9)&255,(i>>6)&255,255],4*i);
 const base=TexLab.make(pixels,{width:512,height:512,seam:'none'}),large=new Map();
 for(let i=0;i<256;i++){
  const t=TexLab.rename(base,'LARGE_'+i);
  t.bytes[40]=i;
  large.set(t.name,t)
 }
 const MiB=1024*1024;
 const json=tools.snapshot(doc,large,'large',meta,version,true),projectSize=Buffer.byteLength(json);
 assert(projectSize>110*MiB&&projectSize<128*MiB);
 const reopened=JSON.parse(json);
 assert.equal(reopened.source,I.rawMap(doc));
 assert.equal(I.readMAP(reopened.source).count,1);
 assert.deepEqual(reopened.meta,meta);
 const bytes=S.base64ToBytes(reopened.library);
 assert(bytes.length>82*MiB&&bytes.length<90*MiB);
 const reread=I.readWAD(bytes);
 assert.equal(reread.skipped,0);
 assert.equal(reread.items.length,large.size);
 for(const t of reread.items)assert.deepEqual(t,large.get(t.name));
 console.log('PASS '+reread.items.length+' × 512² 纹理逐字节校验，WAD '+(bytes.length/MiB).toFixed(2)+' MiB，工程 '+(projectSize/MiB).toFixed(2)+' MiB。')
}
