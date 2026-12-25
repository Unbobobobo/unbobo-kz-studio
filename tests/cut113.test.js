'use strict';
const assert=require('node:assert/strict');
const {Build:B,Advanced:A,IO:I,CutPlane113:C,Surface112:F,K:S,SolidKit:K,EditTools:E,NativeIO:N,Diagnostics:D,SpatialIndex:X}=require('../boot');
const cube=()=>{const d=[I.ent()];B.fill(d,[-96,-96,-96,192,192,192],'KB_TILE');return d};
const near=(p,q,e=.002)=>Math.hypot(...K.sub(p,q))<e;
const d=cube(),source=I.rawMap(d);
function check(it,j,a,b){
 const before=JSON.stringify(it),p=C.preview(it,j,a,b,'kb_side'),rev=C.preview(it,j,b,a,'KB_SIDE');
 assert.equal(JSON.stringify(it),before);
 assert(!X.overlap(...p.solids));assert.equal(p.solids.length,2);
 assert.equal(C.job(p).pieces.length,2);assert.equal(C.job(p,'left').pieces[0],p.pieces[0]);assert.equal(C.job(p,'right').pieces[0],p.pieces[1]);
 const total=A.volume(it.g);
 assert(Math.abs(p.solids.reduce((sum,g)=>sum+A.volume(g),0)-total)<total*1e-5);
 for(const [i,g]of p.solids.entries()){
  const side=i?-1:1,cap=g.fs.at(-1);
  assert.equal(cap.tex,'KB_SIDE');assert.equal(cap.poly.length,p.section.length);
  assert(Math.abs(K.dot(cap.n,it.g.fs[j].n))<.00001);assert(K.dot(cap.n,p.left)*side<-.99999);
  assert(g.fs.slice(0,-1).every(f=>it.lines.includes(f.line)));
  assert(E.vertices(g).every(v=>K.dot(K.sub(v,p.start),p.left)*side>=-.0001));
  assert(Math.abs(A.volume(rev.solids[1-i])-A.volume(g))<total*.000001)
 }
 const doc=[I.ent()];doc[0].solids=p.pieces;
 const read=q=>{
  const items=B.flatten(q);assert.equal(items.length,2);assert.deepEqual(D.geometry(items),[]);
  items.forEach(({g},k)=>{
   assert(g.fs.every(f=>A.validAxes(f.axes,f.n)));assert(g.fs.some(f=>f.tex==='KB_SIDE'));
   const verts=E.vertices(g);for(const v of E.vertices(p.solids[k]))assert(verts.some(q=>near(v,q,.008)))
  })
 };
 read(I.readMAP(I.rawMap(doc)).all);
 for(const ext of ['rmf','jmf'])read(I.parseFile('cut.'+ext,N.write(ext,doc,{})).all);
 return p
}
for(const [axis,angle]of [[0,0],[1,24],[2,17.5],[0,6.75]]){
 A.affine(B.flatten(d),A.matrix('rotate',axis,angle),[0,0,0]);
 const it=B.flatten(d)[0];
 for(let i=0;i<it.g.fs.length;i++)check(it,i,[-80,-32],[64,8])
}
const doc=cube(),it=B.flatten(doc)[0],j=it.g.fs.findIndex(face=>face.n[2]>.99);
const split=check(it,j,[-80,0],[96,0]);assert.equal(split.solids[0].lo[1]||0,0);assert.equal(split.solids[1].hi[1]||0,0);
const diagonal=check(it,j,[96,96],[-96,-96]);assert(diagonal.solids.every(g=>g.fs.length===5));
assert.equal(I.rawMap(doc),source);
for(const [a,b,m]of [[[4,4],[4,4],/太短/],[[-40,96],[40,96],/边缘/],[[8,160],[66,160],/边缘/],[[0,0],[4,NaN],/无效/]]){
 assert.throws(()=>C.preview(it,j,a,b,'KB_SIDE'),m)
}
for(const tex of ['','a b','x\nxx',null,'ORIGIN','BEVEL',S.MARK])assert.throws(()=>C.preview(it,j,[0,8],[8,0],tex),/纹理/);
assert.throws(()=>C.preview(it,100,[0,0],[0,8],'KB_TILE'),/固体/);
assert.throws(()=>C.job(split,'no'),/保留侧/);
assert.throws(()=>C.preview({point:true},j,[0,0],[0,8],'KB_TILE'),/固体/);
const e=I.ent('func_wall');e.kv.targetname='wall';e.solids=doc[0].solids.splice(0);doc.push(e);
const owner=B.flatten(doc)[0],job=C.job(C.preview(owner,j,[-64,0],[64,0],'KB_SIDE')),tags=[];
A.applyCuts([job],(line,old)=>tags.push([line,old]));
assert.equal(e.solids.length,2);assert.deepEqual(e.solids,job.pieces);
assert.equal(tags.length,2);assert(tags.every(([line,old])=>old===owner.lines&&e.solids.includes(line)));
assert(B.flatten(doc).every(item=>item.e===e&&item.e.kv.targetname==='wall'));
assert.throws(()=>A.applyCuts([job]),/变更/);
console.log('3D 切割通过 · 六面与任意角度、方向与保留侧、无缝截面、原面 UV、实体归属、MAP/JMF/RMF 回读');
if(process.argv[2]==='--vhlt'){
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
 const bin=path.resolve(process.argv[3]),dir=fs.mkdtempSync(path.join(os.tmpdir(),'uks-cut113-')),name='cut113';
 try{
  const map=cube();
  A.affine(B.flatten(map),A.matrix('rotate',0,20),[0,0,0]);
  const target=B.flatten(map)[0],index=target.g.fs.findIndex(face=>face.n[2]>.9);
  const cut=C.preview(target,index,[-80,-32],[80,32],'KB_SIDE');
  A.applyCuts([C.job(cut,'right')]);B.room(map);
  fs.writeFileSync(path.join(dir,'studio.wad'),S.wad([...S.lib([121,153,162]),S.sealTexture]));
  fs.writeFileSync(path.join(dir,name+'.map'),I.signed(map).text.replace(/\r?\n/g,'\r\n'));
  for(const [exe,...args]of [['hlcsg','-nowadtextures'],['hlbsp'],['hlvis','-fast'],['hlrad','-bounce','1']]){
   const tool=path.join(bin,process.platform==='win32'?exe+'_x64.exe':exe);
   const proc=cp.spawnSync(tool,['-threads','4',...args,name],{cwd:dir,encoding:'utf8',timeout:60000});
   if(proc.error)throw proc.error;
   assert.equal(proc.status,0,exe+' '+proc.stdout.slice(-1800)+proc.stderr);
   assert(!fs.existsSync(path.join(dir,name+'.err')));
   assert.doesNotMatch(proc.stdout,/\bleaked\b|\bLEAK\b|\bError:/i)
  }
  const data=fs.readFileSync(path.join(dir,name+'.bsp'));assert.equal(data.readInt32LE(0),30);
  assert.ok(data.includes(S.MARK)&&data.readInt32LE(8+8*8)>0);
  const start=data.readInt32LE(4+3*8),size=data.readInt32LE(8+3*8),vertices=[];
  for(let i=start;i<start+size;i+=12)vertices.push([0,4,8].map(k=>data.readFloatLE(i+k)));
  for(const p of cut.section)assert(vertices.some(v=>near(p,v,.05)),p+' missing in BSP');
  console.log('3D 切割 VHLT BSP v30 实编译通过 · 斜面切除左侧，已核对切面顶点、灯光和署名')
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
