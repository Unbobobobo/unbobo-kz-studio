'use strict';
const assert=require('node:assert/strict');
const {Landscape:L,IO:I,Build:B,Advanced:A,SpatialIndex:X,NativeIO:N}=require('../boot');
const profiles=Object.keys(L.profiles),near=(a,b,eps=1e-5)=>assert.ok(Math.abs(a-b)<eps,a+' != '+b);
const all=blocks=>[{kv:{classname:'worldspawn'},solids:blocks}];
const levels=new Set();
const anchor=B.flatten(all([B.block([-124,100,20],[-100,140,95],'KB_TILE')]));
const before=JSON.stringify(anchor);
function validate(result){
 const {field:f,blocks,items}=result,faces=L.cells(f),wall=f.kind==='wall';
 assert.equal(blocks.length,items.length);assert.equal(faces.length,blocks.length);
 assert.ok(blocks.length>0&&blocks.length<=1024);
 const parsed=I.readMAP(I.rawMap(all(blocks)));
 assert.equal(parsed.count,items.length);
 let area=0,volume=0;
 const grid=k=>[f.xs[k%(f.nx+1)],f.ys[Math.floor(k/(f.nx+1))],f.h[k]];
 for(const [index,ids] of faces.entries()){
  const geom=items[index].g,front=geom.fs[0];
  assert.equal(front.tex,'KB_ROCK');assert.equal(geom.fs.length,ids.length+2);
  assert.ok(geom.fs.slice(1).every(face=>face.tex==='KB_SIDE'));
  assert.ok(geom.fs.every(face=>face.poly.length>=3&&A.validAxes(face.axes,face.n)&&face.points.flat().every(Number.isInteger)));
  assert.ok(A.volume(geom)>0);
  // Each cell is a vertical or horizontal prism with a planar sloped cap.
  // Integrate the individual surface triangles independently of the MAP planes.
  const a=grid(ids[0]);let expected=0;
  for(let t=1;t<ids.length-1;t++){
   const b=grid(ids[t]),c=grid(ids[t+1]);
   const triangle=((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))/2;
   assert.ok(triangle>0);area+=triangle;
   expected+=triangle*(a[2]+b[2]+c[2])/3
  }
  volume+=expected;near(A.volume(geom),expected,.001);
  for(let k=0;k<index;k++)assert.ok(!X.overlap(geom,items[k].g),'prisms overlap');
  assert.deepEqual(front.axes,items[0].g.fs[0].axes,'discontinuous surface texture projection')
 }
 assert.equal(area,f.width*(wall?f.height:f.depth));
 near(items.reduce((sum,it)=>sum+A.volume(it.g),0),volume,.01);
}
const shape=(profile,params={})=>({...L.defaults(profile),sideMat:'KB_SIDE',...params});
assert.deepEqual(profiles,['peak','ridge','valley','mesa','hills','layered','broken']);
for(const profile of profiles){
 const spec=shape(profile),f=L.field(spec),wall=f.kind==='wall';
 assert.deepEqual(f,L.field(spec));
 assert.notDeepEqual(f.h,L.field({...spec,seed:spec.seed+1}).h);
 assert.ok(f.h.every(v=>Number.isInteger(v)&&v>=f.min&&v<=f.max));
 if(wall)assert.ok(f.h.every(v=>v>=spec.depth&&v<=spec.depth+spec.amplitude));
 else assert.equal(Math.max(...f.h),spec.height);
 assert.ok(f.nx>1&&f.ny>1&&f.nx*f.ny<=512);
 levels.add(f.h.join(','));
 const built=L.make(spec,[],32,'KB_ROCK');
 validate(built);
 assert.deepEqual(built.blocks,L.make(spec,[],32,'KB_ROCK').blocks);
 const r=B.bounds(built.items);near(r.lo[2],32);near(r.hi[2],32+spec.height);
 near(r.size[0],spec.width);near(r.size[1],wall?Math.max(...f.h):spec.depth);
 const fine=L.field({...spec,width:3072,height:2048,depth:wall?1024:2048,step:32,seed:999999,amplitude:640});
 assert.ok(fine.nx<=32&&fine.ny<=32&&fine.nx*fine.ny<=512);
 assert.equal(fine.xs.at(-1),3072);assert.equal(fine.ys.at(-1),2048);
 const tiny=shape(profile,{width:64,depth:wall?8:64,height:16,step:256,amplitude:0,seed:0});
 validate(L.make(tiny,[],0,'KB_ROCK'))
}
assert.equal(levels.size,7);
// Extremely coarse grids and strong warping must still have a continuous valley.
for(const depth of [64,96,128,160,192])for(const seed of [0,47,53,1223,10058,999999]){
 const f=L.field(shape('valley',{width:64,depth,step:32,height:16,amplitude:640,seed}));
 const at=(x,y)=>f.h[y*(f.nx+1)+x];
 for(let x=0;x<=f.nx;x++)for(const y of [Math.floor(f.ny/2),Math.ceil(f.ny/2)]){
  assert.ok(at(x,y)<Math.min(at(x,0),at(x,f.ny)),'valley floor cut off by warped sample')
 }
}
for(const profile of ['mesa','broken'])for(const direction of ['+X','-X','+Y','-Y']){
 const wall=profile==='broken',spec=shape(profile,{direction,width:427,depth:wall?43:291,height:251,step:62});
 const plan=L.make(spec,anchor,999,'KB_ROCK'),r=B.bounds(plan.items),along=direction.endsWith('X')?0:1;
 validate(plan);
 near(r.lo[2],95);near(r.size[along],427);near(r.size[1-along],wall?Math.max(...plan.field.h):291);
 near(r.center[along],anchor[0].g.center[along]+(direction.startsWith('+')?-.5:.5));
 if(wall){
  const expected={'+X':[0,-1,0],'-X':[0,1,0],'+Y':[1,0,0],'-Y':[-1,0,0]}[direction];
  for(const it of plan.items)assert.ok(it.g.fs[0].n.reduce((v,n,i)=>v+expected[i]*n,0)>0)
 }else{
  for(const it of plan.items)assert.ok(it.g.fs[0].n[2]>0)
 }
}
assert.equal(JSON.stringify(anchor),before);
for(const profile of ['ridge','layered']){
 const s=shape(profile),f=L.field(s),baseline=f.h.slice(),index=(i,j)=>j*(f.nx+1)+i;
 const x=3,y=2,k=index(x,y);
 assert.ok(L.paint(f,'flatten',x,y,1,16,88));
 for(let j=y-1;j<=y+1;j++)for(let i=x-1;i<=x+1;i++)assert.equal(f.h[index(i,j)],88);
 assert.equal(L.paint(f,'flatten',x,y,1,16,88),false);
 assert.ok(L.paint(f,'raise',x,y,0,37));assert.equal(f.h[k],125);
 assert.ok(L.paint(f,'smooth',x,y,0));assert.ok(f.h[k]>88&&f.h[k]<125);
 assert.ok(L.paint(f,'lower',x,y,0,2048));assert.equal(f.h[k],f.min);
 assert.equal(L.paint(f,'lower',x,y,0,1),false);
 assert.ok(L.paint(f,'raise',x,y,0,2048));assert.equal(f.h[k],f.max);
 assert.equal(L.paint(f,'raise',-1,y,1),false);
 const resumed=L.field({...s,edits:JSON.parse(JSON.stringify(f.edits))});
 assert.deepEqual(resumed.h,f.h);
 const p=L.make({...s,edits:f.edits},[],0,'KB_ROCK');validate(p);
 for(const ext of ['jmf','rmf']){
  const bytes=N.write(ext,all(p.blocks),{});
  assert.equal(I.parseFile('sculpt.'+ext,bytes).count,p.items.length)
 }
 assert.ok(L.paint(f,'restore',x,y,1));
 assert.deepEqual(f.h,baseline);assert.deepEqual(f.original,baseline);assert.deepEqual(f.edits,{});
 assert.equal(L.paint(f,'restore',x,y,1),false);
 assert.ok(L.paint(f,'flatten',0,0,4,0,111));assert.equal(f.h[0],111);
 assert.ok(L.paint(f,'restore',0,0,4));assert.deepEqual(f.h,baseline);
 assert.deepEqual(resumed.h,p.field.h);
 assert.throws(()=>L.paint(f,'unknown',2,2),/笔刷/);
 assert.throws(()=>L.paint(f,'flatten',2,2,0,0,7),/整平/);
 assert.throws(()=>L.paint(f,'raise',2,2,5),/半径/)
}
{
 const a=shape('peak'),f=L.field(a);L.paint(f,'flatten',4,3,1,16,112);
 const mid=L.field({...a,seed:2576,edits:f.edits});
 assert.deepEqual(L.field({...a,edits:mid.edits}).h,f.h);
 assert.equal(Object.keys(mid.edits).length,9);
 const k=41;mid.h[k]=mid.original[k];mid.edits[k]=mid.original[k];
 assert.equal(L.paint(mid,'restore',5,4,0),true);assert.equal(Object.hasOwn(mid.edits,k),false)
}
// Fully coplanar regions may collapse into one editable brush, also on odd dimensions.
for(const kind of ['peak','layered']){
 const s=shape(kind,{width:453,height:277,step:43}),f=L.field(s);
 s.edits=Object.fromEntries(f.h.map((_,k)=>[k,99]));
 const p=L.make(s);validate(p);assert.equal(p.blocks.length,1)
}
for(const [params,re] of [
 [{profile:'invalid'},/类型/],[{profile:['peak']},/类型/],[{kind:'wall'},/类型/],
 [{direction:'-Z'},/方向/],[{width:63},/宽度/],[{depth:63},/进深/],[{height:15},/高度/],
 [{seed:1000000},/种子/],[{amplitude:641},/起伏/],[{step:31},/网格/],[{step:32.5},/网格/],
 [{edits:{100000:99}},/笔触/],[{edits:{0:8.2}},/笔触/],[{edits:{1:321}},/笔触/],[{edits:[]},/笔触/]
])assert.throws(()=>L.make(shape('peak',params)),re);
assert.throws(()=>L.make(shape('layered',{depth:7})),/基厚/);
assert.throws(()=>L.make(shape('layered',{depth:1025})),/基厚/);
assert.throws(()=>L.make(shape('peak'),[],4000),/4095/);
assert.throws(()=>L.make(shape('peak'),[],NaN),/起面/);
console.log('地形工坊通过，含七种地貌、四向生成、笔刷与还原、共面合并、凸体体积和 MAP/JMF/RMF 回读。');

// Optional integration run, independent of the unit tests and project directory.
// node tests/landscape.test.js --vhlt /path/to/bin
if(process.argv[2]==='--vhlt'){
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
 const S=require('../boot').K,win=process.platform==='win32';
 if(!process.argv[3])throw Error('请在 --vhlt 后指定含四个 VHLT 工具的目录。');
 const bin=path.resolve(process.argv[3]),dir=fs.mkdtempSync(path.join(os.tmpdir(),'uks-landscape-'));
 console.log('VHLT',dir);
 fs.writeFileSync(path.join(dir,'studio.wad'),S.wad([...S.lib([121,153,162]),S.sealTexture]));
 for(const profile of profiles){
  const name='test_'+profile,doc=all(L.make(shape(profile)).blocks);
  B.room(doc);fs.writeFileSync(path.join(dir,name+'.map'),I.signed(doc).text.replace(/\r?\n/g,'\r\n'));
  for(const [exe,...args] of [['hlcsg','-nowadtextures'],['hlbsp'],['hlvis','-fast'],['hlrad','-bounce','1','-chart']]){
   const file=path.join(bin,win?exe+'_x64.exe':exe);
   const run=cp.spawnSync(file,['-threads','4',...args,name],{cwd:dir,encoding:'utf8',timeout:60000});
   if(run.error)throw run.error;
   assert.equal(run.status,0,exe+' '+name+' '+run.stdout.slice(-1600)+run.stderr);
   for(const line of (run.stdout+'\n'+run.stderr).split('\n'))if(/error|warning|leak|outside/i.test(line))console.warn(name,exe,line)
  }
  const data=fs.readFileSync(path.join(dir,name+'.bsp'));
  assert.equal(data.readInt32LE(0),30);assert.ok(data.includes('UKS_UNBOBO'));
  console.log(name,'BSP v30',data.length)
 }
}
