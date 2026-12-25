'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const A=require('../web/core/assets.js');
function tga(rle=false){
 const b=Buffer.alloc(rle?22:30);
 b[2]=rle?10:2;b[12]=b[14]=2;b[16]=24;
 if(rle)b.set([131,1,2,3],18);else b.set([255,0,0,0,255,0,0,0,255,0,100,200],18);
 return b
}
function sprite(){
 const b=Buffer.alloc(42+768+2*24);
 b.write('IDSP');b[4]=2;b[8]=2;b[12]=3;b[20]=2;b[24]=2;b[28]=2;
 b.writeUInt16LE(256,40);b.set([255,0,0,0,255,0,0,0,255],42);
 for(let j=0;j<2;j++){const o=810+j*24;b.writeInt32LE(-1,o+4);b[o+8]=1;b[o+12]=2;b[o+16]=2;b.set([j,1,2,255],o+20)}
 return b
}
function pak(entries){
 const dir=12+entries.reduce((n,[,data])=>n+data.length,0);
 const b=Buffer.alloc(dir+64*entries.length);b.write('PACK');b.writeInt32LE(dir,4);b.writeInt32LE(entries.length*64,8);
 let p=12;
 entries.forEach(([name,data],j)=>{
  const pos=dir+j*64;b.write(name,pos);b.writeInt32LE(p,pos+56);b.writeInt32LE(data.length,pos+60);b.set(data,p);p+=data.length
 });
 return b
}
function model(){
 // One skinned triangle under an identity bone, deliberately unaligned tables.
 const b=Buffer.alloc(1512);b.write('IDST');b.writeInt32LE(10,4);
 const int=(o,n)=>b.writeInt32LE(n,o),flt=(o,n)=>b.writeFloatLE(n,o);
 int(72,b.length);int(140,1);int(144,244);int(244+32,-1);flt(244+64,12);
 int(180,1);int(184,356);int(192,1);int(196,1);int(200,436);int(204,1);int(208,438);
 b.write('test',356);int(356+68,2);int(356+72,2);int(356+76,740);
 int(438+64,1);int(438+68,1);int(438+72,514);
 int(514+72,1);int(514+76,626);int(514+80,3);int(514+84,646);int(514+88,649);int(514+92,1);int(514+96,685);int(514+100,686);
 int(626,1);int(630,698);
 flt(661,12);flt(677,12);flt(694,1);
 b[698]=3;b[708]=1;b[716]=2;b[712]=2;b[722]=2;
 b.set([0,1,2,3],740);b.set([255,0,0,0,255,0,0,0,255],744);
 return b
}
if(require.main===module){
 const T=A.readTGA(tga());assert.equal(T.w,2);assert.deepEqual(Array.from(T.rgba.slice(0,8)),[255,0,0,255,200,100,0,255]);
 const R=A.readTGA(tga(true));assert.deepEqual(Array.from(R.rgba.slice(12)),[3,2,1,255]);
 const spr=A.readSPR(sprite());assert.equal(spr.frames.length,2);assert.equal(spr.frames[0].rgba[15],0);assert.deepEqual(Array.from(spr.frames[1].rgba.slice(0,4)),[0,255,0,255]);
 const mdl=A.readMDL(model());assert.equal(mdl.triangles,1);assert.equal(mdl.textures.length,1);
 assert.deepEqual(Array.from(mdl.parts[0].models[0].meshes[0].positions),[12,0,0,24,0,0,12,12,0]);
 const pack=pak([['models/a.mdl',model()],['sprites/T.spr',sprite()],['../x.tga',tga()],['.\\gfx\\env\\maprt.TGA',tga()],['user.txt',Buffer.from('ignore')]]);
 const parsed=A.readPAK(pack);assert.equal(parsed.total,5);assert.equal(parsed.entries.length,3);
 assert.deepEqual(parsed.entries.map(e=>A.decode(e.path,e.bytes).kind),['mdl','spr','tga']);
 for(const invalid of ['../unsafe','a/../unsafe','/abs','C:\\base','\\\\UNC\\a','a//b'])assert.equal(A.normalPath(invalid),'');
 for(const [read,b] of [[A.readSPR,sprite()],[A.readTGA,tga()],[A.readTGA,tga(true)],[A.readMDL,model()],[A.readPAK,pack]]){
  for(const n of [0,1,13,Math.floor(b.length*.7),b.length-1])assert.throws(()=>read(b.subarray(0,n)));
  for(const n of [0,1,5,9,24,40,72,224,698,716])if(n<b.length-4){
   const mutated=Buffer.from(b);mutated.writeInt32LE(0x7fffffff,n);
   try{read(mutated)}catch(e){assert(!(e instanceof RangeError),'parser leaked DataView RangeError')}
  }
 }
 const huge=sprite();huge.writeInt32LE(65535,20);assert.throws(()=>A.readSPR(huge));
 const broken=model();broken.writeInt32LE(0,244+32);assert.throws(()=>A.readMDL(broken),/骨骼/);
 const badIndex=model();badIndex.writeInt16LE(52,716);assert.throws(()=>A.readMDL(badIndex),/索引/);
 const badPacket=tga(true);badPacket[18]=255;assert.throws(()=>A.readTGA(badPacket),/尺寸/);
 for(const name of process.argv.slice(2)){
  const asset=A.decode(name.split('/').pop(),fs.readFileSync(name));
  console.log(name,asset.kind,asset.triangles,asset.textures?.length)
 }
 console.log('MDL / SPR / TGA / PAK 解析与异常数据测试通过。')
}
module.exports={tga,sprite,pak,model};
