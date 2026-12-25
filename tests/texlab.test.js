'use strict';
const assert=require('node:assert/strict');
const {TexLab:T,K:S,Build:B,IO:I}=require('../boot');
function pixels(w,h,f){
 const out=new Uint8ClampedArray(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)out.set(f(x,y),(y*w+x)*4);
 return out
}
function gradient(w,h){
 return pixels(w,h,(x,y)=>[255*x/(w-1),255*y/(h-1),35+(x+y)*145/(w+h-2),255])
}
function mip(t,level){
 const {w,h,bytes}=t,v=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
 const start=v.getUint32(24+4*level,true),pal=v.getUint32(36,true)+w*h/64+2;
 const width=w>>level,height=h>>level;
 return pixels(width,height,(x,y)=>{
  const p=pal+3*bytes[start+y*width+x];
  return [bytes[p],bytes[p+1],bytes[p+2],255]
 })
}
function verify(t,mustMatch){
 const {w,h,bytes,name}=t;
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
 assert.equal(new TextDecoder().decode(bytes.subarray(0,16)).split('\0')[0],name);
 assert.equal(view.getUint32(16,true),w);assert.equal(view.getUint32(20,true),h);
 let at=40;
 for(let j=0;j<4;j++){
  assert.equal(view.getUint32(24+4*j,true),at);
  at+=(w>>j)*(h>>j);
  const data=mip(t,j);
  if(!j)assert.deepEqual(S.textureRGBA(t),data);
  if(mustMatch)assert.equal(T.seamScore(data,w>>j,h>>j),0,name+' mip '+j+' has a visible border mismatch')
 }
 assert.equal(view.getUint16(at,true),256);assert.equal(bytes.length,at+772);
 assert.deepEqual(I.readWAD(S.wad([t])),{items:[t],skipped:0})
}
for(const name of ['a','Name_1','012345678901234','UKS_STONE01'])assert.ok(T.validName(name));
for(const name of [null,0,{},'','red brick','木板','A.B','1234567890123456','!WATER','+1LIFT','{GLASS','AAATRIGGER','SKY_WALL','env_sky','CLIP','NULL','ORIGIN','BEVEL','SKIP','hint03','SPLITFACE','SOLIDHINT','BOUNDINGBOX','CONTENTWATER','TRANSLUCENT','uks_unbobo']){
 assert.ok(!T.validName(name),String(name));
 assert.throws(()=>T.make(gradient(64,64),{width:64,height:64,name}),/纹理名/)
}
const used=new Set(['uks_brick01','UKS_BRICK02']);
assert.equal(T.autoName('UKS','brick',used),'UKS_BRICK03');
assert.equal(used.size,2);assert.equal(T.autoName('sky','metal'),'UKS_METAL01');
assert.equal(T.autoName('中文','other'),'UKS_TEX01');
assert.equal(T.autoName('UKS','pad'),'UKS_PAD01');
assert.equal(T.category('旧金属跳台.png'),'pad');
assert.equal(T.category('mine_pad02.bmp'),'pad');
assert.equal(T.autoName('env','stone'),'UKS_STONE01');
for(let i=0;i<104;i++){
 const name=T.autoName('Test-prefix-long','ground',used);
 assert.ok(T.validName(name)&&!used.has(name)&&name.endsWith(String(i+1).padStart(2,'0')));
 used.add(name)
}
for(const [file,id] of [['石墙.JPG','stone'],['wood_fine.png','wood'],['老旧砖墙.png','brick'],['北墙_砖墙4.webp','brick'],['地砖.png','tile'],['grass_moss.png','ground'],['steel_panel.png','metal'],['混凝土.jpg','concrete'],['other.png','other'],['C:\\wood\\tile.jpg','tile'],['sandstone.png','stone']])assert.equal(T.category(file),id,file);
for(const [text,id] of [['红砖','brick'],['木材','wood'],['岩石','stone'],['金属','metal'],['地砖','tile'],['混凝土','concrete']]){
 const source=B.procedural(text);
 assert.equal(T.category('IMG_0001.jpg',source,256,256),id,text);
 assert.equal(T.category('grass.jpg',source,256,256),'ground')
}
const clear=pixels(64,128,()=>[235,66,5,0]);
assert.equal(T.category('n.jpg',clear,64,128),'other');
const neutral=T.make(clear,{width:64,height:128});
assert.deepEqual([...mip(neutral,0).slice(0,4)],[116,116,116,255]);verify(neutral,true);
const bw=pixels(128,64,(x,y)=>(x+y)%2?[255,255,255,255]:[0,0,0,255]);
const checks=T.make(bw,{width:128,height:64,seam:'none',name:'checker'});
assert.equal(checks.name,'CHECKER');assert.deepEqual(mip(checks,0),bw);
for(let l=1;l<=3;l++)assert.ok(mip(checks,l).every((v,k)=>k%4===3?v===255:v===128));
verify(checks,false);
const copy=checks.bytes.slice(),renamed=T.rename(checks,'t_2');
assert.deepEqual(checks.bytes,copy);assert.notEqual(renamed.bytes,checks.bytes);
assert.equal(renamed.name,'T_2');assert.deepEqual(renamed.bytes.slice(16),checks.bytes.slice(16));verify(renamed,false);
assert.throws(()=>T.rename(checks,'SKY'),/纹理名/);assert.throws(()=>T.rename(S.sealTexture,'test'),/重命名/);
const demo=[];
for(const [w,h] of [[64,64],[64,512],[128,256],[256,256],[512,64],[512,512]]){
 const image=gradient(w,h),before=image.slice();
 const raw=T.make(image,{name:'raw',width:w,height:h,seam:'none'});
 const no=T.make(image,{name:'raw',width:w,height:h,strength:0});
 const half=T.make(image,{name:'fade',width:w,height:h,strength:50});
 const smooth=T.make(image,{name:'blend',width:w,height:h,strength:100});
 const mirror=T.make(image,{name:'mirror',width:w,height:h,seam:'mirror'});
 assert.deepEqual(before,image);assert.deepEqual(raw,no);
 verify(raw,false);verify(half,false);verify(smooth,true);verify(mirror,true);
 const score=t=>T.seamScore(mip(t,0),w,h);
 assert.ok(Math.abs(score(raw)-T.seamScore(image,w,h))<8,'raw edge colors should be retained');
 assert.ok(score(half)<score(raw)*.6&&score(half)>score(raw)*.4,'mid-strength blend must halve the edge mismatch');
 const rebuilt=mip(raw,0);
 const rms=Math.sqrt(image.reduce((sum,v,i)=>sum+(v-rebuilt[i])**2,0)/(w*h*3));
 assert.ok(rms<6,'unexpected quantization loss '+rms+' for '+w+'×'+h);
 const center=mip(smooth,0),mirrored=mip(mirror,0);
 let max=0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)for(let k=0;k<3;k++){
  const p=(y*w+x)*4+k;
  assert.equal(mirrored[p],mirrored[(y*w+w-1-x)*4+k]);
  assert.equal(mirrored[p],mirrored[((h-1-y)*w+x)*4+k]);
  if(x>=w/8&&x<w*7/8&&y>=h/8&&y<h*7/8)max=Math.max(max,Math.abs(image[p]-center[p]))
 }
 assert.ok(max<24,'blend should not create new edges in the middle');
 demo.push(T.rename(smooth,'UKS_T'+w+'_'+h))
}
assert.deepEqual(I.readWAD(S.wad(demo)),{items:demo,skipped:0});
for(const options of [{width:33},{height:128.5},{seam:'magic'},{strength:-1},{strength:NaN},{strength:101}]){
 assert.throws(()=>T.make(gradient(256,256),options))
}
assert.throws(()=>T.make(gradient(64,64)),/像素/);
assert.throws(()=>T.seamScore(new Uint8ClampedArray(3),1,1),/像素/);
assert.throws(()=>T.category('',clear,128,128),/像素/);
console.log('纹理工坊通过 · 分类与命名、保留名保护、接缝色差、矩形纹理、四级 mipmap、量化误差和 WAD3 批量回读。');
if(process.argv[2]==='--vhlt'){
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
 const bin=path.resolve(process.argv[3]),dir=fs.mkdtempSync(path.join(os.tmpdir(),'uks-texture-')),name='textures';
 try{
  fs.writeFileSync(path.join(dir,'studio.wad'),S.wad([...S.lib([128,155,180]),S.sealTexture,...demo]));
  const doc=[{kv:{classname:'worldspawn'},solids:demo.map((t,i)=>B.block([i*160,0,0],[i*160+128,128,48],t.name))}];
  B.room(doc);fs.writeFileSync(path.join(dir,name+'.map'),I.signed(doc).text.replace(/\r?\n/g,'\r\n'));
  for(const [exe,...extra] of [['hlcsg','-nowadtextures'],['hlbsp'],['hlvis','-fast'],['hlrad','-bounce','1']]){
   const f=path.join(bin,process.platform==='win32'?exe+'_x64.exe':exe);
   const q=cp.spawnSync(f,['-threads','4',...extra,name],{cwd:dir,encoding:'utf8',timeout:60000});
   if(q.error)throw q.error;
   assert.equal(q.status,0,exe+' '+name+' '+q.stdout.slice(-1800)+q.stderr);
   assert.ok(!fs.existsSync(path.join(dir,name+'.err')),exe+' reported an error')
  }
  const data=fs.readFileSync(path.join(dir,name+'.bsp'));assert.equal(data.readInt32LE(0),30);
  const lump=8+2*8,start=data.readInt32LE(lump-4),length=data.readInt32LE(lump);
  const textures=data.subarray(start,start+length),n=textures.readInt32LE(0);
  const names=new Map();
  for(let i=0;i<n;i++){
   const p=textures.readInt32LE(4+4*i);if(p<0)continue;
   names.set(textures.toString('ascii',p,p+16).split('\0')[0],p)
  }
  for(const t of [...demo,S.sealTexture]){
   const offset=names.get(t.name);assert.ok(offset>=0,t.name+' is not in BSP');
   assert.equal(textures.readUInt32LE(offset+16),t.w);assert.equal(textures.readUInt32LE(offset+20),t.h);
   for(let j=0;j<4;j++)assert.ok(textures.readUInt32LE(offset+24+4*j)>0,'Missing embedded mip')
  }
  console.log('VHLT BSP v30 · embedded',demo.length,'custom textures + UKS signature')
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
