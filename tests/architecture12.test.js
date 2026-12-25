'use strict';
const assert=require('node:assert/strict');
const {Architecture12:A,Build:B,Advanced,IO,NativeIO,EditTools,Diagnostics,SpatialIndex:X,SolidKit:K,K:S}=require('../boot');
const close=(p,q,eps=.004)=>Math.hypot(...K.sub(p,q))<eps;
const near=(a,b,eps=.001)=>assert.ok(Math.abs(a-b)<eps,a+' ≠ '+b);
const origin=[0,0,0],line=[origin,[384,0,0]],knee=[...line,[384,384,0]];
const slash=[[17,130,64],[267,330,64],[600,104,64]];
function check(pts,opts,roundtrip=true){
 const input=JSON.stringify([pts,opts]);
 const out=A.preview(pts,opts),doc=[IO.ent()];
 assert.equal(input,JSON.stringify([pts,opts]));
 assert.ok(out.blocks.length&&out.solids.length===out.blocks.length);
 assert.equal(out.centers.length,out.blocks.length);
 assert.deepEqual(A.preview(pts,opts).blocks,out.blocks);
 near(out.length,pts.slice(1).reduce((n,b,i)=>n+Math.hypot(b[0]-pts[i][0],b[1]-pts[i][1]),0));
 doc[0].solids.push(...out.blocks);
 const verify=map=>{
  const items=B.flatten(map);assert.equal(items.length,out.solids.length);
  assert.deepEqual(Diagnostics.geometry(items),[]);
  for(const [i,it] of items.entries()){
   const g=it.g,ref=out.solids[i],v=EditTools.vertices(g);
   assert.equal(v.length,8);
   assert.ok(Advanced.volume(g)>0&&g.fs.every(f=>f.poly.length===4&&Advanced.validAxes(f.axes,f.n)));
   assert.ok(g.fs.every(f=>f.tex===(opts.mat||'KB_TILE').toUpperCase()));
   assert.ok(close(g.center,out.centers[i]));
   for(const p of EditTools.vertices(ref))assert.ok(v.some(q=>close(p,q)),p+' 在回读后丢失');
   near(Advanced.volume(g),Advanced.volume(ref),Math.max(.02,Advanced.volume(ref)*.0002))
  }
 };
 verify(doc);
 for(const [i,g] of out.solids.entries())assert.ok(!out.solids.slice(0,i).some(o=>X.overlap(g,o)),'发现内部穿插');
 if(roundtrip){
  verify(IO.readMAP(IO.rawMap(doc)).all);
  for(const ext of ['rmf','jmf'])verify(IO.parseFile('building.'+ext,NativeIO.write(ext,doc,{})).all)
 }
 return out
}
function plane(g,h){
 const match=g.fs.some(f=>h.fs.some(t=>JSON.stringify(t.points)===JSON.stringify(f.points.slice().reverse())));
 assert.ok(match,'相邻固体缺少严格共面的反向切面')
}
for(const mode of ['stairs','rail','arcade']){
 const shape={kind:mode,mat:'kb_side'};
 check(slash,shape);check(slash.slice().reverse(),shape);check(knee,shape);
 for(const [pts,rule] of [[[],/两个/],[[origin],/两个/],[[origin,[0,0,0]],/水平/],[[origin,[0,3,NaN]],/坐标/],[[origin,[0,1]],/坐标/],
  [[origin,Array(3)],/坐标/],[Array(65).fill(origin),/64/],[[origin,[4096,0,0]],/范围/],[[origin,[256,0,0],origin],/转角/],
  [[[0,0,4095],[128,0,4095]],/范围/],[[origin,[256,256,0],[0,256,0],[256,0,0]],/相交/]])
  assert.throws(()=>A.preview(pts,shape),rule);
 for(const key of ['width','depth','height',mode==='stairs'?'rise':'spacing'])for(const val of [NaN,8191,'24',Infinity,null])
  assert.throws(()=>A.preview(line,{...shape,[key]:val}),/8190/);
 for(const mat of ['','AAATRIGGER','CLIP','a b',S.MARK,'ab"cd','//test',null,'1234567890123456'])
  assert.throws(()=>A.preview(line,{kind:mode,mat}),/纹理/);
 assert.throws(()=>A.preview([origin,[2048,0,0]],{...shape,...(mode==='stairs'?{depth:2}:{spacing:4})}),/256/)
}
const steps=check(line,{kind:'stairs'});
assert.equal(steps.blocks.length,12);
steps.solids.forEach((g,i)=>{
 near(g.lo[0],i*32);near(g.hi[0],(i+1)*32);near(g.lo[2],0);near(g.hi[2],16+i*12);
 if(i)plane(steps.solids[i-1],g)
});
const bends=check(knee,{kind:'stairs',rise:-8,height:8});
assert.equal(bends.blocks.length,24);near(bends.solids[0].hi[2],192);near(bends.solids.at(-1).hi[2],8);
plane(bends.solids[11],bends.solids[12]);
near(bends.solids.reduce((s,g)=>s+K.area(g.fs[0].poly),0),96*768);
const sloped=check([[0,0,0],[256,0,64],[256,256,-8]],{kind:'rail',height:80,width:12,depth:8});
assert.equal(sloped.blocks.length,14);
near(sloped.solids[1].lo[2],72);near(sloped.solids[1].hi[2],112);
plane(sloped.solids[0],sloped.solids[1]);plane(sloped.solids[1],sloped.solids[3]);
near(sloped.solids.at(-1).lo[2],-8);
const arch=check(line,{kind:'arcade'});
assert.equal(arch.blocks.length,19);
near(arch.solids[0].size[0],24);near(arch.solids[0].size[1],32);
for(const [i,g] of arch.solids.entries()){
 if(i)plane(arch.solids[i-1],g);
 near(g.hi[2],192);
 if(i>0&&i<9)near(g.lo[2],96+Math.min(Math.sin(Math.PI*(i-1)/8),Math.sin(Math.PI*i/8))*84)
}
const freeSpace={lo:[26,-14,0],hi:[166,14,95]};
assert.ok(!arch.solids.some(g=>X.overlap(g,freeSpace)));
for(const kind of ['stairs','arcade'])assert.throws(()=>A.preview([origin,[192,0,1]],{kind}),/基准高度/);
assert.throws(()=>A.preview(line,{kind:'ramp'}),/请选择/);
assert.throws(()=>A.preview(line,{kind:'rail',depth:10}),/横杆/);
assert.throws(()=>A.preview(line,{kind:'rail',height:15}),/栏高/);
assert.throws(()=>A.preview([origin,[6,0,0]],{kind:'rail'}),/柱间/);
assert.throws(()=>A.preview([origin,[24,0,0]],{kind:'arcade'}),/净宽/);
assert.throws(()=>A.preview([origin,[36,0,0],[36,200,0]],{kind:'stairs'}),/挤压/);
assert.throws(()=>A.preview([origin,[300,0,0],[300,80,0],[0,80,0]],{kind:'stairs'}),/挤压|穿插/);
assert.equal(check([origin,[1024,0,0]],{kind:'stairs',depth:4,height:1,rise:0},false).blocks.length,256);
console.log('建筑细节通过 · 转折台阶、随坡双杆护栏、八段连拱门、共享切面、实体预算与 MAP/JMF/RMF 回读');
if(process.argv[2]==='--vhlt'){
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
 const bin=path.resolve(process.argv[3]),dir=fs.mkdtempSync(path.join(os.tmpdir(),'uks-architecture-')),name='architecture12';
 try{
  const doc=[IO.ent()],plans=[
   check([[-480,-320,0],[-160,-320,0],[-160,-104,0]],{kind:'stairs'}),
   check([[0,-320,0],[336,-320,96],[432,-96,64]],{kind:'rail'}),
   check([[-416,128,0],[-32,128,0],[352,272,0]],{kind:'arcade'})
  ];
  for(const r of plans)doc[0].solids.push(...r.blocks);
  B.room(doc);
  fs.writeFileSync(path.join(dir,'studio.wad'),S.wad([...S.lib([121,153,162]),S.sealTexture]));
  fs.writeFileSync(path.join(dir,name+'.map'),IO.signed(doc).text.replace(/\r?\n/g,'\r\n'));
  for(const [exe,...args]of [['hlcsg','-nowadtextures'],['hlbsp'],['hlvis','-fast'],['hlrad','-bounce','1']]){
   const executable=path.join(bin,process.platform==='win32'?exe+'_x64.exe':exe);
   const proc=cp.spawnSync(executable,['-threads','4',...args,name],{cwd:dir,encoding:'utf8',timeout:60000});
   if(proc.error)throw proc.error;
   assert.equal(proc.status,0,exe+' '+proc.stdout.slice(-2000)+proc.stderr);
   assert.ok(!fs.existsSync(path.join(dir,name+'.err')));
   assert.doesNotMatch(proc.stdout,/\bleaked\b|\bLEAK\b|\bError:/i)
  }
  const bsp=fs.readFileSync(path.join(dir,name+'.bsp'));
  assert.equal(bsp.readInt32LE(0),30);assert.ok(bsp.includes(S.MARK)&&bsp.readInt32LE(8+8*8)>0);
  const first=bsp.readInt32LE(4+3*8),bytes=bsp.readInt32LE(8+3*8),verts=[];
  for(let i=first;i<first+bytes;i+=12)verts.push([0,4,8].map(k=>bsp.readFloatLE(i+k)));
  for(const [j,plan] of plans.entries()){
   const vertices=plan.solids.flatMap(g=>EditTools.vertices(g));
   const kept=vertices.filter(p=>verts.some(q=>close(p,q,.05)));
   assert.ok(kept.length>vertices.length*.3,'BSP 缺失第 '+(j+1)+' 组建筑顶点')
  }
  console.log('建筑细节 VHLT 编译通过 · BSP v30 已核对台阶、斜护栏和连拱门几何、光照与署名')
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
