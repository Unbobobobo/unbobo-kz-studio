'use strict';
const assert=require('node:assert/strict');
const {Cliff12:C,Advanced:A,IO:I,Build:B,EditTools:E,NativeIO:N,SpatialIndex:X,Diagnostics:D,SolidKit:K,K:S}=require('../boot');
const near=(a,b,t=.001)=>assert.ok(Math.abs(a-b)<t,a+' ≠ '+b);
const vertices=g=>E.vertices(g),distance=(a,b)=>Math.hypot(...K.sub(a,b));
function check(points,options={},again=true){
 const original=JSON.stringify([points,options]),r=C.preview(points,options);
 assert.equal(JSON.stringify([points,options]),original);
 assert.equal(r.blocks.length,r.solids.length);assert.equal(r.solids.length,r.centers.length);
 assert.ok(r.blocks.length&&r.blocks.length<=C.LIMIT);
 const doc=[I.ent()];doc[0].solids.push(...r.blocks);
 near(r.length,points.slice(1).reduce((s,p,j)=>s+Math.hypot(...K.sub(p,points[j]).slice(0,2)),0));
 for(const [i,g] of r.solids.entries()){
  assert.equal(g,I.geo(r.blocks[i]));
  assert.equal(g.fs[0].n[2]>0&&g.fs[1].n[2]<0,true);
  assert.ok(A.volume(g)>0);
  assert.ok(!r.solids.slice(0,i).some(h=>X.overlap(h,g)),'穿插 #'+i);
  for(const p of vertices(g))assert.ok(g.fs.every(f=>K.dot(p,f.n)<=f.d+.0001))
 }
 function verify(data,eps){
  const items=B.flatten(data);
  assert.equal(items.length,r.blocks.length);assert.deepEqual(D.geometry(items),[]);
  for(const [i,it] of items.entries()){
   assert.ok(it.g.fs.every(f=>A.validAxes(f.axes,f.n)&&f.tex===(options.mat??'KB_ROCK').toUpperCase()));
   const vs=vertices(it.g),wanted=vertices(r.solids[i]);assert.equal(vs.length,wanted.length);
   for(const p of wanted)assert.ok(vs.some(q=>distance(p,q)<eps),'顶点回读差异 '+p);
   near(A.volume(it.g),A.volume(r.solids[i]),Math.max(.01,A.volume(r.solids[i])*.0005))
  }
 }
 verify(doc,.0001);
 if(again){
  verify(I.readMAP(I.rawMap(doc)).all,.0001);
  for(const ext of ['rmf','jmf'])verify(I.parseFile('wall.'+ext,N.write(ext,doc,{})).all,.006)
 }
 return r
}
const base=[[0,0,0],[512,0,0]],turn=[[0,0,0],[384,0,32],[384,384,12]];
const flat=check(base,{roughness:0,width:48,side:'left',height:160,mat:'kb_side'});
near(flat.solids.reduce((s,g)=>s+A.volume(g),0),512*48*160);
assert.ok(flat.solids.every(g=>g.lo[1]===80&&g.hi[1]===128));
const steps=check(base,{height:224,rightHeight:128,gap:96,clearance:96,heights:[0,48]}),all=steps.solids;
assert.ok(all.every(g=>g.hi[0]<=208+.001||g.lo[0]>=304-.001));
assert.ok(all.every(g=>g.lo[1]>=96-.001||g.hi[1]<=-96+.001));
near(Math.max(...all.filter(g=>g.center[1]>0).map(g=>g.hi[2])),272);
near(Math.max(...all.filter(g=>g.center[1]<0).map(g=>g.hi[2])),176);
assert.deepEqual(check(base,{side:'left',seed:9},false).blocks,C.preview(base,{side:'left',seed:9}).blocks);
assert.notDeepEqual(C.preview(base,{seed:9}).blocks,C.preview(base,{seed:5}).blocks);
const plain=C.preview(base),soft=C.preview(base,{rightRoughness:0});
assert.deepEqual(plain.blocks.filter((_,i)=>plain.centers[i][1]>0),soft.blocks.filter((_,i)=>soft.centers[i][1]>0));
assert.equal(soft.solids.filter(g=>g.center[1]<0).length,4);
for(const style of ['layered','broken','sheer']){
 const r=check(turn,{style,heights:[-8,40,0],rightHeight:160});
 assert.ok(r.solids.every(g=>g.fs.some(f=>Math.abs(f.n[2])>.001&&Math.abs(f.n[2])<.99999)));
 for(const sign of [1,-1]){
  const corner=[384-sign*168,sign*168,32];
  assert.ok(r.solids.filter(g=>vertices(g).some(p=>distance(p,corner)<.001)).length>=2,'转角未在相邻两段中共用');
 }
 const end=check([[0,0,-32],[310,140,64],[512,515,0]],{style,side:'right',gap:88});
 assert.ok(end.solids.length>0)
}
const joint=check([[0,0,0],[320,0,0],[320,320,0]],{roughness:0,spacing:320});
for(const i of [0,2])assert.ok(joint.solids[i].fs.some(f=>joint.solids[i+1].fs.some(t=>JSON.stringify(t.points)===JSON.stringify(f.points.slice().reverse()))));
check([[-192,-64,-128],[0,16,-96],[224,80,-24],[464,48,0]],{style:'broken',gap:128});
for(const [pts,opts,message]of [
 [[],{},/至少/],[[[0,0,NaN],base[1]],{},/坐标/],[[base[0],[0,0,12]],{},/过短/],
 [[base[0],base[1],base[0]],{},/转角/],[[base[0],[256,256,0],[0,256,0],[256,0,0]],{},/相交/],
 [[[0,0,0],[64,0,0],[64,256,0]],{},/转角/],
 [[[0,0,0],[640,0,0],[640,512,0],[0,512,0],[0,200,0],[400,200,0]],{side:'left',style:'sheer'},/转角|穿插|净空/],
 [[[0,0,0],[640,0,0],[640,512,0],[0,512,0],[0,184,0]],{side:'left',style:'sheer'},/净空/],
 [[[4000,0,0],[4000,512,0]],{},/范围/],[[[0,0,3920],[512,0,3930]],{},/范围/],
 [base,{gap:506},/开口/],[base,{side:'inside'},/左侧/],[base,{style:'foam'},/层状/],
 [base,{heights:[1]},/数量/],[base,{heights:[null,1]},/数量/],[base,{heights:[0,-256]},/节点/],
 [base,{rightHeight:NaN},/右侧/],[base,{height:0},/高度/],[base,{width:0},/基厚/],[base,{spacing:4},/岩段/],
 [base,{seed:-1},/种子/],[base,{seed:1.5},/种子/],[base,{roughness:-2},/起伏/],[base,{clearance:-2},/预留/],
 [[[-3000,0,0],[3000,0,0]],{spacing:64},/256/],[Array.from({length:65},(_,i)=>[i*20,0,0]),{},/64/]
])assert.throws(()=>C.preview(pts,opts),message);
for(const mat of ['','AAATRIGGER','ORIGIN','SKY','CLIP','!WATER','AB CD','NAME"','1234567890123456',S.MARK,null])
 assert.throws(()=>C.preview(base,{mat}),/纹理/);
console.log('路径岩壁通过 · 斜接、三种岩层、净空、独立左右高与起伏、开口、节点高度、预算、自交和 MAP/JMF/RMF 回读');
if(process.argv[2]==='--vhlt'){
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
 const bin=path.resolve(process.argv[3]),dir=fs.mkdtempSync(path.join(os.tmpdir(),'uks-cliff12-')),name='cliff12';
 try{
  const doc=[I.ent()];
  const plans=[
   C.preview([[-416,-416,0],[0,-416,0],[0,-32,0]],{style:'layered',clearance:96,rightHeight:192}),
   C.preview([[-560,240,0],[0,320,32],[400,320,0]],{style:'broken',heights:[0,48,0],side:'left',gap:96}),
   C.preview([[440,-512,16],[488,-24,64]],{style:'sheer',side:'right',height:320}),
   require('../boot').Path114.preview([[-360,-416,0],[-40,-416,0]],{kind:'platform',width:64,depth:64,spacing:160})
  ];
  for(const r of plans)doc[0].solids.push(...r.blocks);
  B.room(doc);
  fs.writeFileSync(path.join(dir,'studio.wad'),S.wad([...S.lib([121,153,162]),S.sealTexture]));
  fs.writeFileSync(path.join(dir,name+'.map'),I.signed(doc).text.replace(/\r?\n/g,'\r\n'));
  for(const [exe,...args]of [['hlcsg','-nowadtextures'],['hlbsp'],['hlvis','-fast'],['hlrad','-bounce','1']]){
   const tool=path.join(bin,process.platform==='win32'?exe+'_x64.exe':exe);
   const proc=cp.spawnSync(tool,['-threads','4',...args,name],{cwd:dir,encoding:'utf8',timeout:60000});
   if(proc.error)throw proc.error;
   assert.equal(proc.status,0,exe+' '+proc.stdout.slice(-2400)+proc.stderr);
   assert.ok(!fs.existsSync(path.join(dir,name+'.err')));
   assert.doesNotMatch(proc.stdout,/\bleaked\b|\bLEAK\b|\bError:/i)
  }
  const data=fs.readFileSync(path.join(dir,name+'.bsp'));
  assert.equal(data.readInt32LE(0),30);assert.ok(data.includes(S.MARK)&&data.includes('KB_ROCK')&&data.readInt32LE(8+8*8)>0);
  const start=data.readInt32LE(4+3*8),size=data.readInt32LE(8+3*8),vs=[];
  for(let i=start;i<start+size;i+=12)vs.push([0,4,8].map(k=>data.readFloatLE(i+k)));
  for(const r of plans){
   const top=Math.max(...r.solids.map(g=>g.hi[2])),crown=r.solids.flatMap(vertices).filter(p=>Math.abs(p[2]-top)<.01);
   assert.ok(crown.some(p=>vs.some(q=>distance(p,q)<.1)),'BSP 顶部轮廓缺失 '+crown[0])
  }
  console.log('路径岩壁 VHLT 实编译通过 · 开口、升降、三种岩壁与平台合编，BSP v30 顶点、纹理、光照与署名已核对')
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
