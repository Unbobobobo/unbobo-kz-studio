'use strict';
const assert=require('node:assert/strict');
const {Polygon113:P,Surface112:M,Advanced:A,Build:B,IO:I,EditTools:E,SpatialIndex:X,SolidKit:K,K:S,NativeIO:N,Diagnostics:D}=require('../boot');
const map=(...blocks)=>{const d=[I.ent()];for(const b of blocks)B.fill(d,b);return d};
const close=(p,q,eps=.003)=>Math.hypot(...K.sub(p,q))<eps;
const rect=[[0,0],[96,0],[96,64],[0,64]],L=[[0,0],[96,0],[96,32],[32,32],[32,96],[0,96]];
const C=[[-80,-80],[80,-80],[80,-32],[0,-32],[0,32],[80,32],[80,80],[-80,80]];
const pent=[[-48,-32],[40,-48],[64,16],[8,64],[-48,48]];
function check(f,pts,height,host=null,roundtrip=true){
 const before=JSON.stringify([f,pts]);
 const r=P.preview(f,pts,height,'kb_side');
 assert.equal(JSON.stringify([f,pts]),before);assert.deepEqual(P.check(f,pts).parts,r.parts);
 assert.equal(r.blocks.length,r.solids.length);assert.equal(r.parts.length,r.solids.length);
 const targetArea=Math.abs(K.area(pts));assert.ok(Math.abs(r.area-targetArea)<1e-6);
 const doc=map();doc[0].solids.push(...r.blocks);
 for(const [j,g] of r.solids.entries()){
  assert.equal(I.geo(r.blocks[j]),g);assert.equal(g.fs.length,r.parts[j].length+2);
  assert.ok(K.convex(r.parts[j])&&K.area(r.parts[j])>0);assert.ok(close(g.fs[0].n,f.n));
  assert.ok(close(g.fs[1].n,f.n.map(x=>-x)));
  if(host){assert.deepEqual(g.fs[1].points,f.points.slice().reverse());assert.ok(!X.overlap(g,host),'solid intersects source')}
  assert.ok(!r.solids.slice(0,j).some(other=>X.overlap(g,other)),'internal overlap')
 }
 const verify=d=>{
  const list=B.flatten(d);assert.deepEqual(D.geometry(list),[]);assert.equal(list.length,r.parts.length);
  const volume=list.reduce((sum,it)=>sum+A.volume(it.g),0),expected=targetArea*height;
  assert.ok(Math.abs(volume-expected)<Math.max(.004,expected*.0001),volume+' != '+expected);
  for(const [j,it] of list.entries()){
   assert.ok(it.g.fs.every(face=>face.tex==='KB_SIDE'&&A.validAxes(face.axes,face.n)));
   const verts=E.vertices(it.g);assert.equal(verts.length,2*r.parts[j].length);
   for(const p of r.parts[j])for(const h of [0,height])
    assert.ok(verts.some(q=>close(q,M.point(f,p,h))),'missing prism corner')
  }
 };
 verify(doc);
 if(roundtrip){
  verify(I.readMAP(I.rawMap(doc)).all);
  for(const ext of ['rmf','jmf'])verify(I.parseFile('check.'+ext,N.write(ext,doc,{})).all)
 }
 return r
}
const floor=M.frame(),deck=check(floor,L,32);
assert.equal(deck.solids.length,2);assert.equal(deck.area,5120);
assert.equal(check(floor,pent,8).blocks.length,1);
assert.equal(check(floor,[...rect,rect[0]],1).blocks.length,1);
assert.equal(check(floor,[[0,0],[48,0],...rect.slice(1)],12).blocks[0].length,6);
assert.equal(check(floor,[...C].reverse(),24).area,20480);
assert.equal(check(floor,C.map(p=>p.map(x=>x/Math.PI)),16).solids.length,3);
const ring=Array.from({length:96},(_,i)=>[280*Math.cos(i*Math.PI/48),280*Math.sin(i*Math.PI/48)]);
assert.equal(check(floor,ring,16,null,false).blocks.length,1);
const hole=B.flatten(map([40,40,4,48,48,24]))[0].g;
assert.ok(!deck.solids.some(g=>X.overlap(g,hole)),'notch was filled');
const shared=deck.solids[0].fs.slice(2).find(face=>deck.solids[1].fs.some(o=>close(o.n,face.n.map(x=>-x))&&Math.abs(face.d+o.d)<1e-5));
assert.ok(shared&&deck.solids[1].fs.some(o=>JSON.stringify(o.points)===JSON.stringify(shared.points.slice().reverse())));
const cube=map([-128,-128,-128,256,256,256]);
for(const axis of [-1,1,2,0]){
 if(axis!==-1)A.affine(B.flatten(cube),A.matrix('rotate',axis,[12.25,22.5,38][axis]),[0,0,0]);
 const host=B.flatten(cube)[0].g;
 for(const face of host.fs){
  const f=M.frame(face);check(f,C,32,host);check(f,pent,1,host,false);
  const perimeter=face.poly.map(v=>M.uv(f,v)),mid=K.avg([perimeter[0],perimeter[1]]);
  check(f,[perimeter[0],mid,...perimeter.slice(1)],12,host,false)
 }
}
const ramp=map([320,0,0,128,160,80]);
A.applyCuts(A.cut(B.flatten(ramp),[0,2,1],[320,16],[448,72],'KB_SIDE','right'));
const slope=B.flatten(ramp)[0].g,sloped=M.frame(slope.fs.at(-1));
const shape=L.map(([x,y])=>[x-128,y+320]);
const rampDeck=check(sloped,shape,24,slope);
const tri=M.frame({n:[0,0,1],d:0,poly:[[0,0,0],[128,0,0],[0,128,0]]});
assert.equal(check(tri,[[0,0],[128,0],[0,128]],24).blocks.length,1);
assert.throws(()=>P.preview(tri,rect,8),/边界/);
for(const [pts,pattern] of [
 [[],/至少/],[[[0,0],[8,0],[8,0]],/重合/],
 [[[0,0],[8,0],[8,8],[0,8],[8,0]],/重合|自交/],
 [[[0,0],[10,10],[10,0],[0,10]],/自交/],
 [[[0,0],[10,0],[10,10],[4,0],[0,10]],/自交/],
 [[[0,0],[8,0],[4,0],[0,8]],/回折/],
 [[[.00048,.00048],[96.00048,.00139],[96,32],[32,32],[32,.00061],[0,64]],/自交/],
 [[[0,0],[8,0],[4,0]],/回折/],[[[0,0],[1,0],[1,1]],/面积/],
 [[[0,0],[.5,0],[64,64],[0,64]],/1 u/],
 [[[0,0],[16,0],[16,NaN]],/无效/],[[[0,0],[16,0],[16,4096]],/范围/],
 [Array.from({length:97},(_,j)=>[j*2,0]),/96/]
])assert.throws(()=>P.preview(floor,pts,24),pattern);
assert.throws(()=>P.preview(null,rect,16),/工作面/);
for(const h of [Infinity,NaN,0,-1,.75])assert.throws(()=>P.preview(floor,L,h),/厚度/);
for(const t of ['','ORIGIN','a b','1234567890ABCDEF','ab"cd',S.MARK,null])assert.throws(()=>P.preview(floor,L,16,t),/纹理/);
assert.throws(()=>P.preview(M.frame(null,[0,0,4095]),L,1),/范围/);
check(M.frame(null,[0,0,-4095]),rect,1,null,false);
console.log('3D 多边形通过 · 凸凹轮廓、斜面与反向绘制、贴面精度、共享切面、轮廓校验和 MAP/JMF/RMF 回读');
if(process.argv[2]==='--vhlt'){
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
 const bin=path.resolve(process.argv[3]),dir=fs.mkdtempSync(path.join(os.tmpdir(),'uks-poly113-')),name='poly113';
 try{
  const doc=map([-400,-96,-96,192,192,192]),host=B.flatten(doc)[0].g;
  const wall=check(M.frame(host.fs.find(f=>f.n[0]>.99)),C,48,host);
  const ceiling=check(M.frame(host.fs.find(f=>f.n[2]<-.99)),pent.map(([x,y])=>[x-304,y]),16,host);
  doc[0].solids.push(...deck.blocks,...wall.blocks,...ceiling.blocks,...ramp[0].solids,...rampDeck.blocks);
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
  for(const plan of [deck,wall,ceiling,rampDeck])for(const g of plan.solids)for(const p of g.fs[0].poly)
   assert.ok(vertices.some(v=>close(p,v,.025)),p+' missing in BSP');
  console.log('3D 多边形 VHLT 实编译通过 · 凹形平台、墙面、顶棚和斜面，BSP v30 顶点、光照与署名已核对')
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
