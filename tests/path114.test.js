'use strict';
const assert=require('node:assert/strict');
const {Path114:P,Advanced:A,Build:B,IO:I,EditTools:E,SpatialIndex:X,SolidKit:K,K:S,NativeIO:N,Diagnostics:D}=require('../boot');
const near=(n,t,eps=.003)=>assert.ok(Math.abs(n-t)<=eps,n+' ≠ '+t);
const close=(p,q,eps=.003)=>Math.hypot(...K.sub(p,q))<eps;
function check(points,options={},roundtrip=true){
 const before=JSON.stringify([points,options]);
 const r=P.preview(points,options),doc=[I.ent()];
 assert.equal(JSON.stringify([points,options]),before);
 assert.equal(r.blocks.length,r.solids.length);
 assert.ok(r.blocks.length>0);
 near(r.length,points.slice(1).reduce((s,p,i)=>s+Math.hypot(p[0]-points[i][0],p[1]-points[i][1]),0));
 const wall=options.kind==='wall',pillar=options.kind==='pillar';
 const height=options.height??(wall?128:pillar?144:24),width=options.width??(wall?16:pillar?32:96),depth=options.depth??(pillar?32:96);
 const target=width*height*(wall?r.length:depth*r.blocks.length);
 assert.equal(r.centers.length,wall?points.length-1:r.blocks.length);
 doc[0].solids.push(...r.blocks);
 for(const [j,g] of r.solids.entries()){
  assert.equal(g,I.geo(r.blocks[j]));assert.ok(g.fs[0].n[2]>0&&g.fs[1].n[2]<0);
  if(wall)assert.ok(g.fs.length===5||g.fs.length===6);
  else{
   assert.equal(g.fs.length,6);
   assert.ok(close(K.avg(g.fs[1].poly),r.centers[j]));
   near(g.size[2],height)
  }
  assert.ok(!r.solids.slice(0,j).some(other=>X.overlap(g,other)),'内部出现重叠')
 }
 function verify(d){
  const items=B.flatten(d);assert.deepEqual(D.geometry(items),[]);assert.equal(items.length,r.solids.length);
  const volume=items.reduce((s,it)=>s+A.volume(it.g),0);
  near(volume,target,Math.max(.004,target*.0001));
  for(const [j,{g}] of items.entries()){
   assert.ok(g.fs.every(f=>f.tex===(options.mat??'KB_TILE').toUpperCase()&&A.validAxes(f.axes,f.n)));
   const v=E.vertices(g),wanted=E.vertices(r.solids[j]);assert.equal(v.length,wanted.length);
   for(const p of wanted)assert.ok(v.some(q=>close(p,q)),p+' 顶点丢失')
  }
 }
 verify(doc);
 if(roundtrip){
  verify(I.readMAP(I.rawMap(doc)).all);
  for(const ext of ['rmf','jmf'])verify(I.parseFile('path.'+ext,N.write(ext,doc,{})).all)
 }
 return r
}
const O=[0,0,0],straight=[O,[384,0,0]],turn=[O,[192,0,24],[192,256,8]];
const base=check(straight);
assert.deepEqual(base.centers,[O,[192,0,0],[384,0,0]]);
assert.deepEqual(base.solids[0].size,[96,96,24]);
const rise=check(turn,{kind:'platform',width:32,depth:80,spacing:96,rise:8,mat:'kb_side',orient:true});
assert.deepEqual(rise.centers,[O,[96,0,20],[192,0,40],[192,96,42],[192,192,44]]);
assert.deepEqual(rise.solids.map(g=>g.size),[[80,32,24],[80,32,24],[32,80,24],[32,80,24],[32,80,24]]);
const fixed=check(turn,{width:32,depth:80,spacing:96,rise:-8,orient:false});
for(const g of fixed.solids)assert.deepEqual(g.size,[80,32,24]);
assert.deepEqual(fixed.centers.at(-1),[192,192,-20]);
const corner=check([O,[160,0,32],[160,144,50]],{kind:'pillar',spacing:128});
assert.deepEqual(corner.centers,[O,[128,0,25.6],[160,96,44]]);
assert.deepEqual(corner.solids[0].size,[32,32,144]);
const rotated=check([[128,-384,0],[512,-96,48]],{width:48,depth:96,spacing:120,rise:4,mat:'kb_side'});
assert.ok(close(rotated.centers.at(-1),[512,-96,64]));assert.equal(rotated.solids.length,5);
assert.ok(close(rotated.solids[0].size,[105.6,96,24]));
check([O,[96,0,0]],{spacing:96}); // face contact is allowed
check([O,[16,0,0]],{spacing:8,rise:24}); // stacked but no volume overlap
assert.equal(check([O,[1,0,0]],{}).blocks.length,1);
assert.equal(check([O,[255,0,0]],{spacing:1,width:1,height:1,depth:1},false).blocks.length,256);
const wall={kind:'wall',width:16,height:128};
const bends=check([O,[256,0,0],[256,256,0],[512,256,0]],wall);
assert.equal(bends.blocks.length,3);
assert.deepEqual(bends.centers,[[128,0,0],[256,128,0],[384,256,0]]);
function shared(g,h){
 const match=g.fs.find(f=>h.fs.some(o=>JSON.stringify(o.points)===JSON.stringify(f.points.slice().reverse())));
 assert.ok(match,'相邻墙体没有共用完全相反的侧面');
 return match
}
const miter=shared(bends.solids[0],bends.solids[1]);shared(bends.solids[1],bends.solids[2]);
for(const p of [[248,8,0],[264,-8,0],[248,8,128],[264,-8,128]])assert.ok(miter.poly.some(q=>close(q,p)));
const loop=[O,[256,0,0],[256,256,0],[0,256,0],O];
for(const pts of [loop,loop.slice().reverse()]){
 const r=check(pts,wall);assert.equal(r.blocks.length,4);shared(r.solids[0],r.solids[3])
}
const ring=Array.from({length:64},(_,i)=>[Math.cos(i*Math.PI/32)*1024,Math.sin(i*Math.PI/32)*1024,0]);
assert.equal(check([...ring,ring[0]],wall,false).blocks.length,64);
assert.throws(()=>P.preview([...ring,[0,0,0]],wall),/64/);
const slope=check([[0,512,0],[256,512,64],[256,768,32]],wall);
assert.equal(slope.blocks.length,4);
shared(slope.solids[0],slope.solids[1]);shared(slope.solids[2],slope.solids[3]);
assert.equal(check([O,[144,144,64]],wall).blocks.length,1);
const zig=check([[0,-600,0],[128,-680,0],[400,-608,0],[448,-608,32]],{...wall,mat:'kb_side',width:24,height:64});
check([[0,0,0],[125,95,12],[275,160,42],[300,300,16],[0,0,0]],wall);
check([O,[300,0,0]],{...wall,rise:1,spacing:0,depth:0}); // inactive controls must not affect walls
check([[0,0,-4095],[384,0,-4095]],{height:1},false);
for(const [points,options,pattern] of [
 [[],{},/两个/],[[O],{},/两个/],[[O,[1,2]],{},/坐标/],[[O,[2,NaN,4]],{},/坐标/],
 [[O,[0,0,64]],{},/水平/],[[O,[.5,0,0]],wall,/水平/],[[O,[4096,0,0]],{},/范围/],
 [[O,[4090,0,0]],{spacing:4090},/范围/],[straight,{rise:2050},/范围/],
 [[O,[0,64,0],O],wall,/转角/],[[O,[0,8,0],[256,8,0]],wall,/转角/],
 [[O,[256,256,0],[256,0,0],[0,256,0]],wall,/穿插/],
 [[O,[256,0,0],O],{spacing:128},/重叠/],[straight,{spacing:64},/重叠/],
 [straight,{spacing:1},/256/],[straight,{kind:'tree'},/请选择/],
 [Array.from({length:65},(_,i)=>[i*32,0,0]),{},/64/]
])assert.throws(()=>P.preview(points,options),pattern);
for(const name of ['height','depth','width','spacing','rise'])for(const value of [Infinity,NaN,8191,-8191,'12',null])
 assert.throws(()=>P.preview(straight,{[name]:value}),/8190/);
for(const mat of ['','ORIGIN','a b','1234567890ABCDEF','ab"cd',S.MARK,null,'//abc'])
 assert.throws(()=>P.preview(straight,{mat}),/纹理/);
console.log('3D 路径通过 · 等距平台、立柱与升降、转向、闭合斜接墙、坡段拆分、穿插拦截和 MAP/JMF/RMF 回读');
if(process.argv[2]==='--vhlt'){
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
 const bin=path.resolve(process.argv[3]),dir=fs.mkdtempSync(path.join(os.tmpdir(),'uks-path114-')),name='path114';
 try{
  const doc=[I.ent()],posts=check([[-400,-200,0],[-400,312,0]],{kind:'pillar'});
  const linked=require('../boot').Construction12.preview({
   kind:'road',mat:'KB_TILE',pts:[[-1024,-128,0],[-704,-128,32],[-704,192,32]],
   linkedTop:{edge:'left',width:16,height:128,mat:'SKY'}
  });
  doc[0].solids.push(...linked.blocks);
  for(const r of [bends,rotated,posts,zig,slope])doc[0].solids.push(...r.blocks);
  B.room(doc);
  fs.writeFileSync(path.join(dir,'studio.wad'),S.wad([...S.lib([121,153,162]),S.sealTexture]));
  fs.writeFileSync(path.join(dir,name+'.map'),I.signed(doc).text.replace(/\r?\n/g,'\r\n'));
  for(const [exe,...args]of [['hlcsg','-nowadtextures'],['hlbsp'],['hlvis','-fast'],['hlrad','-bounce','1']]){
   const tool=path.join(bin,process.platform==='win32'?exe+'_x64.exe':exe);
   const proc=cp.spawnSync(tool,['-threads','4',...args,name],{cwd:dir,encoding:'utf8',timeout:60000});
   if(proc.error)throw proc.error;
   assert.equal(proc.status,0,exe+' '+proc.stdout.slice(-2000)+proc.stderr);
   assert.ok(!fs.existsSync(path.join(dir,name+'.err')));
   assert.doesNotMatch(proc.stdout,/\bleaked\b|\bLEAK\b|\bError:/i)
  }
  const data=fs.readFileSync(path.join(dir,name+'.bsp'));
  assert.equal(data.readInt32LE(0),30);assert.ok(data.includes(S.MARK)&&data.readInt32LE(8+8*8)>0);
  const start=data.readInt32LE(4+3*8),size=data.readInt32LE(8+3*8),vertices=[];
  for(let i=start;i<start+size;i+=12)vertices.push([0,4,8].map(k=>data.readFloatLE(i+k)));
  for(const r of [bends,rotated,posts,zig,slope])for(const g of r.solids)for(const p of g.fs[0].poly)
   assert.ok(vertices.some(v=>close(p,v,.025)),p+' missing in BSP');
  assert.ok(data.includes(Buffer.from('SKY\0')),'Missing SKY wall');
  assert.ok(vertices.some(v=>v[0]<-640&&v[2]>130&&v[2]<200),'Missing linked upper wall');
  console.log('3D 路径 VHLT 实编译通过 · 旋转平台、立柱、折墙和斜墙，BSP v30 顶点、光照与署名已核对')
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
