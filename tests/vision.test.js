'use strict';
// Synthetic source pixels are generated in memory so these tests also run
// offline on clean Windows source builds. Optional --vhlt tests real BSPs.
const assert=require('node:assert/strict');
const {Vision:V,Build:B,IO:I,Advanced:A,NativeIO:N,SpatialIndex:X,K:S}=require('../boot');
const ink=[34,44,61,255],paper=[248,249,251,255],red=[211,30,47,255];
const all=blocks=>[{kv:{classname:'worldspawn'},solids:blocks}];
function fill(img,x,y,w,h,rgba){
 for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)img.data.set(rgba,(j*img.width+i)*4);
 return img
}
function image(width,height,rgba=paper){
 return fill({width,height,data:new Uint8ClampedArray(width*height*4)},0,0,width,height,rgba)
}
const close=(a,b,tolerance=1e-5)=>assert.ok(Math.abs(a-b)<tolerance,a+' != '+b);
const anchor=B.flatten(all([B.block([160,160,20],[240,220,48],'KB_SIDE')]));
const anchorBefore=JSON.stringify(anchor);
function check(plan){
 const {blocks,items}=plan,doc=all(blocks);
 assert.ok(blocks.length===items.length&&blocks.length>0&&blocks.length<=2048);
 for(const [i,{g}] of items.entries()){
  assert.ok(g.fs.every(f=>f.poly.length>=3&&A.validAxes(f.axes,f.n)&&f.points.flat().every(Number.isInteger)));
  assert.ok(A.volume(g)>0);
  for(let j=0;j<i;j++)assert.ok(!X.overlap(g,items[j].g),'intersecting brushes')
 }
 assert.equal(I.readMAP(I.rawMap(doc)).count,blocks.length);
 for(const ext of ['jmf','rmf']){
  const data=N.write(ext,doc,{});
  assert.equal(I.parseFile('vision.'+ext,data).count,blocks.length)
 }
}
const source=image(160,96);
fill(source,10,10,10,54,ink);fill(source,20,54,36,10,ink);
fill(source,80,16,64,64,[19,74,124,255]);fill(source,88,24,48,48,paper);
fill(source,0,0,2,2,ink);fill(source,150,4,7,7,[0,0,0,0]);
const originalBytes=source.data.slice(),traced=V.analyze(source,{mode:'plan'});
assert.equal(traced.regions.length,2);
assert.strictEqual(traced.regions[0].area,900);
assert.ok(traced.regions[0].rects.length===2&&traced.regions[1].rects.length===4);
assert.ok(traced.palette.some(c=>c.join(',')==='19,74,124'));
assert.deepEqual(traced.regions[0].rgb,ink.slice(0,3));
assert.deepEqual(source.data,originalBytes);
assert.deepEqual(V.analyze(source),traced);
assert.equal(V.analyze(source,{minArea:4}).regions.length,3);
assert.equal(V.analyze(source,{threshold:50}).regions.length,1);
const floor=V.make(traced,{width:800,height:96,level:-16,materials:['KB_TRIM','KB_TILE']},[],'KB_ROCK');
check(floor);
const b=B.bounds(floor.items);
assert.deepEqual(b.lo,[-350,-160,-16]);assert.deepEqual(b.hi,[320,190,80]);
assert.equal(floor.items.filter(item=>item.g.fs.every(f=>f.tex==='KB_TRIM')).length,2);
assert.equal(floor.items.filter(item=>item.g.fs.every(f=>f.tex==='KB_TILE')).length,4);
close(floor.items.reduce((v,it)=>v+A.volume(it.g),0),(900+64*64-48*48)*25*96);
const covers=([x,y])=>floor.items.some(({g})=>x>g.lo[0]&&x<g.hi[0]&&y>g.lo[1]&&y<g.hi[1]);
assert.ok(!covers([160,0])&&!covers([-220,80])&&covers([-330,80]),'hole and L recess remain open');
const unfilled=V.make(traced,{width:800,height:96,level:15,exclude:[0],materials:['KB_TRIM','KB_TILE']},anchor,'KB_ROCK');
assert.equal(unfilled.blocks.length,4);assert.ok(unfilled.items.every(it=>it.g.fs[0].tex==='KB_TILE'));
assert.deepEqual(B.bounds(unfilled.items).lo,[200,30,48]);
assert.equal(JSON.stringify(anchor),anchorBefore);
const inverse=image(30,30,[4,3,2,255]);fill(inverse,5,8,15,9,paper);
assert.equal(V.analyze(inverse,{invert:true}).regions[0].area,135);
const empty=V.analyze(image(10,10));
assert.deepEqual(empty.regions,[]);assert.throws(()=>V.make(empty),/轮廓/);
assert.throws(()=>V.analyze(image(10,10,[50,50,50,0])),/透明/);
const line=image(320,160);
for(let j=0;j<160;j++)fill(line,j+45,j,4,1,ink);
const rough=V.analyze(line,{detail:8}),fine=V.analyze(line,{detail:32});
assert.ok(rough.regions[0].rects.length>1&&rough.regions[0].rects.length<fine.regions[0].rects.length);
check(V.make(rough,{width:1024,height:48}));
const pins=image(200,100);
for(const [x,y]of [[25,65],[80,20],[164,48]])fill(pins,x-4,y-4,8,8,red);
fill(pins,130,14,7,7,[176,150,128,255]);fill(pins,100,45,10,10,[244,10,0,0]);
fill(pins,96,13,1,2,red);
const marks=V.analyze(pins,{mode:'markers'});
assert.equal(marks.regions.length,3);
assert.deepEqual(marks.regions.map(r=>r.cx),[.125,.4,.82]);
assert.deepEqual(V.analyze(pins,{mode:'markers',order:'-y'}).regions.map(r=>r.cy),[.65,.48,.2]);
const platforms=V.make(marks,{width:1000,height:24,step:-12,markerSize:64,materials:['KB_TILE',undefined,'KB_TRIM']},[],'KB_ROCK');
check(platforms);
assert.deepEqual(platforms.items.map(it=>it.g.center),[[-375,-75,12],[-100,150,0],[320,10,-12]]);
assert.deepEqual(platforms.items.map(it=>it.g.fs[0].tex),['KB_TILE','KB_ROCK','KB_TRIM']);
const reversed=V.make(marks,{width:1000,height:24,step:40,order:'-x',exclude:new Set([1]),materials:['KB_TILE','','KB_TRIM']});
assert.deepEqual(reversed.items.map(it=>it.g.center),[[320,10,12],[-375,-75,52]]);
assert.deepEqual(reversed.items.map(it=>it.g.fs[0].tex),['KB_TRIM','KB_TILE']);
assert.throws(()=>V.make(marks,{width:128,markerSize:160}),/重叠/);
assert.throws(()=>V.make(marks,{exclude:[0,1,2]}),/至少/);
assert.throws(()=>V.make(marks,{step:129}),/升降/);
assert.throws(()=>V.make(marks,{order:'z'}),/方向/);
assert.throws(()=>V.make(marks,{width:1024,level:4090,height:64}),/4095/);
const topo=image(192,128);
for(let y=0;y<128;y++)for(let x=0;x<192;x++){
 const l=Math.round(255*Math.max(0,1-Math.hypot((x-64)/92,(y-32)/96)));
 fill(topo,x,y,1,1,[l,l,l,255])
}
const elevated=V.analyze(topo,{mode:'height',detail:12});
const low=V.analyze(topo,{mode:'height',detail:12,invert:true});
const {nx,ny,values}=elevated.grid;
assert.equal(nx,12);assert.equal(ny,8);assert.equal(values.length,13*9);
values.forEach((v,k)=>close(v+low.grid.values[k],1));
const hill=V.make(elevated,{width:768,height:168,level:-12},[],'KB_ROCK');
check(hill);
assert.ok(hill.blocks.some(b=>b.length===5)&&hill.blocks.length<nx*ny*2);
assert.ok(hill.items.every(it=>it.g.fs[0].n[2]>0&&Math.abs(it.g.lo[2]+12)<1e-5));
assert.ok(hill.items.every(it=>it.g.fs[0].axes.join()===hill.items[0].g.fs[0].axes.join()));
const tops=hill.items.flatMap(it=>it.g.fs[0].poly);
const highest=tops.reduce((best,p)=>best[2]>p[2]?best:p);
close(highest[0],-128);close(highest[1],128);
const projectedArea=hill.items.reduce((s,it)=>{
 const p=it.g.fs[0].poly;
 return s+Math.abs(p.reduce((v,a,i)=>{const b=p[(i+1)%p.length];return v+a[0]*b[1]-b[0]*a[1]},0))/2
},0);
close(projectedArea,768*512);
for(const [v,expected] of [[255,96],[0,4]]){
 const flat=V.make(V.analyze(image(64,32,[v,v,v,255]),{mode:'height'}),{width:320,height:96,level:25},anchor);
 assert.equal(flat.blocks.length,1);
 assert.deepEqual(B.bounds(flat.items).size,[320,160,expected]);assert.deepEqual(B.bounds(flat.items).lo,[40,110,48])
}
const extreme=image(100,28);
for(let j=0;j<28;j++)for(let i=0;i<100;i++)if((i>>2^j>>2)&1)fill(extreme,i,j,1,1,[0,0,0,255]);
assert.throws(()=>V.make(V.analyze(extreme,{mode:'height',detail:32}),{width:128,height:1024}),/高差/);
const transparent=image(32,32,[255,255,255,0]);fill(transparent,8,8,16,16,ink);
assert.ok(!V.analyze(transparent,{mode:'height',invert:true}).grid.values[0]);
const crowded=image(64,64);
for(let y=0;y<64;y+=3)for(let x=0;x<64;x+=3)fill(crowded,x,y,1,1,ink);
assert.throws(()=>V.analyze(crowded,{minArea:1}),/256/);
assert.throws(()=>V.analyze({width:1024,height:1,data:new Uint8ClampedArray(4)}),/像素/);
for(const params of [{mode:'bad'},{threshold:300},{invert:1},{detail:7},{minArea:101}])assert.throws(()=>V.analyze(source,params));
for(const params of [{width:127},{height:1025},{level:1.1},{exclude:[7]}])assert.throws(()=>V.make(traced,params));
assert.throws(()=>V.make({...elevated,grid:{...elevated.grid,values:[1,2]}}),/采样/);
assert.equal(JSON.stringify(anchor),anchorBefore);
console.log('参考图识别通过 · 连通轮廓、孔洞、透明通道、红点顺序、网格高度、分区材质与 MAP/JMF/RMF 回读。');
if(process.argv[2]==='--vhlt'){
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
 const bin=path.resolve(process.argv[3]),dir=fs.mkdtempSync(path.join(os.tmpdir(),'uks-vision-'));
 try{
  fs.writeFileSync(path.join(dir,'studio.wad'),S.wad([...S.lib([128,155,180]),S.sealTexture]));
  for(const [name,plan] of Object.entries({vision_plan:floor,vision_pins:platforms,vision_relief:hill})){
   const doc=all(plan.blocks.slice());B.room(doc);
   fs.writeFileSync(path.join(dir,name+'.map'),I.signed(doc).text.replace(/\r?\n/g,'\r\n'));
   for(const [exe,...extra] of [['hlcsg','-nowadtextures'],['hlbsp'],['hlvis','-fast'],['hlrad','-bounce','1']]){
    const f=path.join(bin,process.platform==='win32'?exe+'_x64.exe':exe);
    const q=cp.spawnSync(f,['-threads','4',...extra,name],{cwd:dir,encoding:'utf8',timeout:60000});
    if(q.error)throw q.error;
    assert.equal(q.status,0,exe+' '+name+' '+q.stdout.slice(-1800)+q.stderr);
    assert.ok(!fs.existsSync(path.join(dir,name+'.err')),exe+' reported an error')
   }
   const data=fs.readFileSync(path.join(dir,name+'.bsp'));
   assert.equal(data.readInt32LE(0),30);assert.ok(data.includes('UKS_UNBOBO'));
   console.log(name,'BSP v30',data.length)
  }
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
