// Run from the source root: node qa/transform170_vhlt.cjs ../../vhlt-master/bin
// Disposable acceptance check for Transform170 using a small self-contained map.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const root=path.resolve(__dirname,'..'),arg=process.argv[2];
if(!arg){console.error('用法: node qa/transform170_vhlt.cjs <VHLT bin 目录>');process.exit(1)}
const bin=path.resolve(arg);
process.chdir(root);
if(!fs.existsSync(bin)){console.error('找不到 VHLT 目录: '+bin);process.exit(1)}
const {Build:B,IO:I,KZRead:Z,Light13:L,NativeIO:N,Transform170:T}=require('../boot');
const {compile}=require('../tests/model_light169.test.js');

const near=(a,b,e=.001)=>assert.ok(Math.abs(a-b)<=e,a+' ≠ '+b);
const vecNear=(a,b,e=.001)=>a.forEach((x,j)=>near(x,b[j],e));
const dist2=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
function makeDoc(){
 const d=[I.ent()];
 const add=(lo,hi,tex)=>d[0].solids.push(B.block(lo,hi,tex));
 // Sealed 512 x 512 x 192 room, 32 u thick shell.
 add([-288,-288,-32],[288,288,0],'KB_TILE');
 add([-288,-288,192],[288,288,224],'KB_TILE');
 add([-288,-288,0],[-256,288,192],'KB_SIDE');
 add([256,-288,0],[288,288,192],'KB_SIDE');
 add([-256,-288,0],[256,-256,192],'KB_SIDE');
 add([-256,256,0],[256,288,192],'KB_SIDE');
 const a=B.block([-128,-64,0],[-64,0,64],'KB_TILE');
 const b=B.block([-32,-64,0],[64,-16,32],'KB_SIDE');
 d[0].solids.push(a,b);
 const door={kv:{classname:'func_door',angles:'0 90 0',angle:'90',lip:'8',speed:'120',wait:'3',targetname:'qa_door170'},solids:[B.block([64,32,0],[112,80,96],'KB_SIDE')]};
 d.push(door,B.point('light',[0,0,144],{_light:'255 240 200 420'}),B.point('info_player_start',[0,-160,36],{angles:'0 90 0'}));
 return {d,moving:[a,b,door.solids[0]],door};
}

function run(dir){
 const {d:doc,moving:initial,door}=makeDoc();
 let moving=initial;
 function op(options){
  const list=B.flatten(doc).filter(it=>moving.includes(it.lines));
  assert.equal(list.length,3);
  const before=I.rawMap(doc),p=T.plan(list,options);
  assert.equal(I.rawMap(doc),before,'plan must not modify the document');
  assert.deepEqual(p.items.map(it=>it.id),list.map(it=>it.id));
  T.apply(p);
  moving=p.items.map(it=>it.lines);
  assert.notEqual(I.rawMap(doc),before);
  assert.equal(doc[1],door);
  assert.equal(door.kv.angles,'0 90 0');assert.equal(door.kv.angle,'90');
 }
 op({kind:'move',delta:[0,0,16],lock:true});            // axis move
 op({kind:'move',delta:[12,-8,0],lock:false});          // planar move
 op({kind:'rotate',axis:2,amount:27,lock:true});        // arbitrary angle
 op({kind:'scale',factors:[1.15,1,1],lock:true});       // single axis scale
 op({kind:'scale',factors:[.82,.82,.82],lock:true});    // uniform scale

 const expected=B.flatten(doc),expectedCount=expected.length;
 const expectedMoving=B.flatten(doc).filter(it=>moving.includes(it.lines));
 assert.equal(expectedMoving.length,3);
 function groups(list){
  const out=new Map();
  for(const it of list){
   const key=it.e.kv.classname+(it.e.kv.targetname?'#'+it.e.kv.targetname:'');
   if(!out.has(key))out.set(key,[]);
   out.get(key).push(it);
  }
  return out;
 }
 const want=groups(expected),wantSolids=expected.reduce((n,it)=>n+(it.point?0:1),0);
 function checkReadback(label,all,eps){
  const got=B.flatten(all),have=groups(got);
  assert.equal(all.length,doc.length,label+' entity count');
  assert.equal(got.reduce((n,it)=>n+(it.point?0:1),0),wantSolids,label+' solid count');
  assert.deepEqual([...have.keys()].sort(),[...want.keys()].sort(),label+' classes');
  for(const [key,aList] of want){
   const bList=have.get(key);
   assert.equal(bList.length,aList.length,label+' '+key+' item count');
   for(let i=0;i<aList.length;i++){
    const a=aList[i],b=bList[i];
    assert.equal(!!a.point,!!b.point,label+' point state');
    if(a.point)vecNear(b.g.center,a.g.center,eps);
    else{
     vecNear(b.g.lo,a.g.lo,eps);vecNear(b.g.hi,a.g.hi,eps);
     assert.ok(b.g.fs.every(f=>['KB_TILE','KB_SIDE'].includes(f.tex)),label+' texture');
    }
   }
  }
  const gd=got.find(it=>it.cls==='func_door');
  assert.ok(gd&&gd.e.solids.length===1,label+' door ownership');
  assert.equal(gd.e.kv.targetname,'qa_door170');
  assert.equal(gd.e.kv.angles,'0 90 0');assert.equal(gd.e.kv.angle,'90');
  const tex=new Set(got.flatMap(it=>it.point?[]:it.g.fs.map(f=>f.tex)));
  assert.deepEqual([...tex].sort(),['KB_SIDE','KB_TILE'],label+' built-in textures');
  assert.equal(got.find(it=>it.cls==='light').e.kv._light,'255 240 200 420',label+' light kv');
 }
 checkReadback('MAP',I.readMAP(I.rawMap(doc)).all,.002);
 for(const fmt of ['jmf','rmf']){
  const bytes=N.write(fmt,doc,{},()=>({w:128,h:128}));
  checkReadback(fmt.toUpperCase(),I.parseFile('transform170.'+fmt,bytes).all,.03);
 }

 const bsp=compile(dir,bin,doc);
 assert.equal(bsp.readInt32LE(0),30,'BSP v30');
 const info=Z.bsp(bsp),baked=L.baked(bsp);
 assert.equal(info.door,1);assert.equal(info.classes.func_door,1);
 assert.equal(info.classes.info_player_start,1);assert.equal(info.classes.worldspawn,1);
 assert.ok(info.classes.light>=1&&info.light>=1);
 assert.ok(info.hasLight&&info.hasVis,'compiled light and VIS lumps');
 assert.ok(baked.lit>0&&baked.faces>0&&baked.width>0&&baked.height>0);
 let bright=0,maxLight=0;
 for(let i=0;i<baked.pixels.length;i+=4){
  const sum=baked.pixels[i]+baked.pixels[i+1]+baked.pixels[i+2];
  maxLight=Math.max(maxLight,sum);if(sum>60)bright++;
 }
 assert.ok(maxLight>90&&bright>20,'baked light samples');

 const names=new Set(baked.groups.map(g=>g.name));
 assert.ok(names.has('KB_TILE')&&names.has('KB_SIDE'),'BSP textures');
 assert.ok(names.has('UKS_UNBOBO'),'signature texture in BSP');
 assert.ok(bsp.includes(Buffer.from('UKS_UNBOBO'))&&bsp.includes(Buffer.from('_uks_credit')),'signature entity data');

 const expectedDoor=expected.find(it=>it.cls==='func_door');
 const doorGroups=baked.groups.filter(g=>g.cls==='func_door');
 assert.ok(doorGroups.length&&doorGroups.every(g=>g.name==='KB_SIDE'),'door BSP texture');
 const dv=doorGroups[0].kv;
 assert.equal(dv.angles,'0 90 0');assert.equal(dv.targetname,'qa_door170');
 const bakedPts=[];
 for(const g of baked.groups)for(let i=0;i<g.vs.length;i+=3)
  bakedPts.push([g.vs[i],g.vs[i+1],g.vs[i+2]]);
 const doorLo=[Infinity,Infinity,Infinity],doorHi=doorLo.map(()=>-Infinity);
 for(const g of doorGroups)for(let i=0;i<g.vs.length;i+=3){
  for(let k=0;k<3;k++){doorLo[k]=Math.min(doorLo[k],g.vs[i+k]);doorHi[k]=Math.max(doorHi[k],g.vs[i+k])}
 }
 vecNear(doorLo,expectedDoor.g.lo,.15);vecNear(doorHi,expectedDoor.g.hi,.15);
 for(const it of expectedMoving){
  const corners=[];
  for(const f of it.g.fs)for(const p of f.poly){
   if(!corners.some(q=>dist2(q,p)<.001))corners.push(p);
  }
  for(const p of corners){
   const best=Math.min(...bakedPts.map(q=>dist2(q,p)));
   assert.ok(best<.12,'missing transformed BSP vertex '+p.map(x=>x.toFixed(2))+' nearest '+best.toFixed(3));
  }
 }
 console.log('PASS Transform170 VHLT acceptance · BSP v30',bsp.length,'bytes · entities',info.entities,'· door bbox/vertices · KB_TILE/KB_SIDE · UKS signature · light',bright,'samples · VIS');
}

const temp=fs.mkdtempSync(path.join(os.tmpdir(),'uks-transform170-'));
try{run(temp)}finally{fs.rmSync(temp,{recursive:true,force:true})}
