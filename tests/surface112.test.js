'use strict';
const assert=require('node:assert/strict');
const {Build:B,Advanced:A,IO:I,EditTools:E,SpatialIndex:SI,Surface112:M,K:S,SolidKit:K,NativeIO:N,Diagnostics:D}=require('../boot');
const close=(p,q,e=.002)=>p.length===q.length&&p.every((x,i)=>Math.abs(x-q[i])<e);
const vec=(p,q,e)=>assert.ok(close(p,q,e),p+' ≠ '+q);
const map=(...boxes)=>{const d=[I.ent()];for(const box of boxes)B.fill(d,box);return d};
function checked(f,a,b,h,host,roundtrip=true){
 const before=JSON.stringify(f),r=M.preview(f,a,b,h,'kb_side'),{lines,g}=r;
 assert.equal(JSON.stringify(f),before);assert.equal(lines.length,6);assert.equal(I.geo(lines),g);
 assert.equal(E.vertices(g).length,8);
 vec(g.fs[0].n,f.n);vec(g.fs[1].n,f.n.map(x=>-x));
 if(f.points)assert.deepEqual(g.fs[1].points,f.points.slice().reverse());
 if(host)assert.equal(SI.overlap(host,g),false,'source brush intersects extrusion');
 const volume=Math.abs((b[0]-a[0])*(b[1]-a[1])*h);
 const doc=map();doc[0].solids.push(lines);
 const check=d=>{
  const list=B.flatten(d);assert.equal(list.length,1);assert.deepEqual(D.geometry(list),[]);
  const q=list[0].g;
  assert.ok(Math.abs(A.volume(q)-volume)<Math.max(.003,volume*.0001));
  for(const p of E.vertices(g))assert.ok(E.vertices(q).some(v=>close(p,v)),p+' missing in readback');
  for(const p of q.fs)assert.ok(p.tex==='KB_SIDE'&&A.validAxes(p.axes,p.n))
 };
 check(doc);
 if(roundtrip){
  check(I.readMAP(I.rawMap(doc)).all);
  for(const ext of ['jmf','rmf'])check(I.parseFile('test.'+ext,N.write(ext,doc,{})).all)
 }
 return r
}
const level=M.frame(null,[310,152,-16]);
vec(level.origin,[0,0,-16]);vec(M.uv(level,[24.8,-14,-40],8),[24,-16]);vec(M.uv(level,[24.8,-14,-40]),[24.8,-14]);
vec(M.point(level,[24,-16],20),[24,-16,4]);
const base=checked(level,[-16,-80],[48,96],24);
vec(base.g.lo,[-16,-80,-16]);vec(base.g.hi,[48,96,8]);
for(const [a,b] of [[[48,96],[-16,-80]],[[-16,96],[48,-80]],[[48,-80],[-16,96]]])
 assert.deepEqual(M.preview(level,a,b,24,'KB_SIDE').lines,base.lines);
checked(level,[-4095,4094],[-4094,4095],1);
const cube=map([-96,-96,-96,192,192,192]),original=I.rawMap(cube),host=B.flatten(cube)[0].g;
for(const face of host.fs){
 const f=M.frame(face);vec(K.cross(f.u,f.v),face.n);
 const a=[-48,-24],b=[48,24];
 vec(M.uv(f,M.point(f,a,14)),a);vec(M.uv(f,M.point(f,b,-7)),b);
 if(Math.abs(f.n[2])===1)vec(f.u,[1,0,0]);else vec(f.v,[0,0,1]);
 checked(f,a,b,32,host);
 const flush=checked(f,[-96,-96],[96,96],24,host,false);
 assert.ok(K.dot(f.n,K.sub(flush.g.center,host.center))>96);
 assert.throws(()=>M.preview(f,[-96,-96],[97,96],8),/边界/);
 assert.equal(M.footprint(f,[20,20],[20,22]).length,4)
}
assert.equal(I.rawMap(cube),original);
const ramp=map([100,120,0,128,160,80]);
A.applyCuts(A.cut(B.flatten(ramp),[0,2,1],[100,16],[228,72],'KB_SIDE','right'));
const slope=B.flatten(ramp)[0].g,sloped=M.frame(slope.fs.at(-1));
assert.ok(sloped.v[2]>0);vec(K.cross(sloped.u,sloped.v),sloped.n);
const rampBlock=checked(sloped,[-224,112],[-160,176],32,slope);
const oblique=map([-96,-96,-96,192,192,192]);
for(const [axis,angle]of [[1,22.5],[2,38],[0,12.25]]){
 A.affine(B.flatten(oblique),A.matrix('rotate',axis,angle),[0,0,0]);
 const g=B.flatten(oblique)[0].g;
 for(const face of g.fs){
  const f=M.frame(face);vec(K.cross(f.u,f.v),face.n);
  checked(f,[-32,-32],[32,32],12,g);
  if(Math.abs(f.n[2])<.99999)assert.ok(f.v[2]>0)
 }
}
// Both drawn endpoints are within this triangle. One of the OTHER corners
// lands outside it, which an AABB or diagonal-only test would miss.
const poly=[[0,0,8],[128,0,8],[0,128,8]],tri={n:[0,0,2],d:16,poly};
for(const loop of [poly,poly.slice().reverse()]){
 const f=M.frame({...tri,poly:loop});vec(f.origin,[0,0,8]);
 checked(f,[0,0],[64,64],1);
 assert.throws(()=>M.preview(f,[12,100],[100,12],8),/边界/)
}
const trap=M.frame({n:[0,0,1],d:0,poly:[[0,0,0],[160,0,0],[100,100,0],[0,100,0]]});
assert.throws(()=>M.preview(trap,[152,4],[20,90],8),/边界/);
assert.throws(()=>M.frame({n:[0,0,0],d:0,poly}),/退化/);
assert.throws(()=>M.frame({...tri,poly:poly.slice(1)}),/轮廓/);
assert.throws(()=>M.frame({...tri,poly:[...poly,[0,0,8]]}),/退化/);
assert.throws(()=>M.frame({...tri,d:15}),/共面/);
assert.throws(()=>M.frame({...tri,poly:[[0,0,8],[64,0,8],[12,12,8],[0,64,8]]}),/不凸/);
assert.throws(()=>M.frame(null,[0,0,NaN]),/无效/);
assert.throws(()=>M.uv(level,[1,2,3],-2),/网格/);
for(const [a,b,h,pattern]of [
 [[0,0],[0,3],32,/矩形/],[[0,0],[4,.3],32,/矩形/],[[1,2],[4,5],0,/高度/],
 [[1,2],[4,5],-1,/高度/],[[1,2],[4,5],NaN,/高度/],[[NaN,2],[4,5],1,/无效/],
 [[1,2],[4,5],4112,/范围/],[[-4096,2],[4,5],1,/范围/]
])assert.throws(()=>M.preview(level,a,b,h),pattern);
for(const tex of ['','a b','a\nb','1234567890123456','ORIGIN','BEVELBRUSH',S.MARK,null])
 assert.throws(()=>M.preview(level,[0,0],[8,8],8,tex),/纹理/);
console.log('3D 贴面建造通过 · 自由工作面、六向与斜面、反向拖绘、网格投影、四角越界、接触无穿插、MAP/JMF/RMF 回读');
if(process.argv[2]==='--vhlt'){
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
 const bin=path.resolve(process.argv[3]),dir=fs.mkdtempSync(path.join(os.tmpdir(),'uks-surface112-')),name='surface';
 try{
  const doc=map([400,0,0,128,128,128]),g=B.flatten(doc)[0].g;
  const wall=checked(M.frame(g.fs[3]),[32,32],[96,96],48,g);
  const ceiling=checked(M.frame(g.fs[1]),[432,-96],[496,-32],32,g);
  doc[0].solids.push(wall.lines,ceiling.lines,...ramp[0].solids,rampBlock.lines,base.lines);
  B.room(doc);
  fs.writeFileSync(path.join(dir,'studio.wad'),S.wad([...S.lib([121,153,162]),S.sealTexture]));
  fs.writeFileSync(path.join(dir,name+'.map'),I.signed(doc).text.replace(/\r?\n/g,'\r\n'));
  for(const [exe,...args]of [['hlcsg','-nowadtextures'],['hlbsp'],['hlvis','-fast'],['hlrad','-bounce','1']]){
   const tool=path.join(bin,process.platform==='win32'?exe+'_x64.exe':exe);
   const proc=cp.spawnSync(tool,['-threads','4',...args,name],{cwd:dir,encoding:'utf8',timeout:60000});
   if(proc.error)throw proc.error;
   assert.equal(proc.status,0,exe+' '+proc.stdout.slice(-1800)+proc.stderr);
   assert.ok(!fs.existsSync(path.join(dir,name+'.err')));
   assert.doesNotMatch(proc.stdout,/\bleaked\b|\bLEAK\b|\bError:/i)
  }
  const data=fs.readFileSync(path.join(dir,name+'.bsp'));assert.equal(data.readInt32LE(0),30);
  assert.ok(data.includes(S.MARK)&&data.readInt32LE(8+8*8)>0);
  const start=data.readInt32LE(4+3*8),size=data.readInt32LE(8+3*8),vertices=[];
  for(let i=start;i<start+size;i+=12)vertices.push([0,4,8].map(k=>data.readFloatLE(i+k)));
  for(const r of [base,wall,ceiling,rampBlock])for(const p of r.g.fs[0].poly)
   assert.ok(vertices.some(v=>close(p,v,.025)),p+' missing in BSP');
  console.log('3D 贴面建造 VHLT BSP v30 实编译通过 · 水平工作面、墙面、天花板、斜面，已验证顶点、光照与署名')
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
