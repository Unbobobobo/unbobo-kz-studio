'use strict';
const assert=require('node:assert/strict');
const {Build:B,IO:I,NativeIO:N,K:S,Advanced:A,KZRead:Z,KZ16:K,read}=require('../boot');
const CT='info_player_start',T='info_player_deathmatch',DEST='info_teleport_destination';
const fresh=(width=600)=>{
 const d=[I.ent()];B.fill(d,[-width/2,-width/2,-16,width,width,16]);return d
};
const spot=(x,y,z,k=CT,kv={})=>B.point(k,[x,y,z],kv);
const plan=(d,options={},id=0)=>{
 const items=B.flatten(d),before=JSON.stringify(d);
 try{return K.spawn(d,items,items[id],options)}
 finally{assert.equal(JSON.stringify(d),before)}
};
const issues=(d,o)=>{const items=B.flatten(d),before=JSON.stringify(d),out=K.audit(d,items,o);
 for(const a of out)if(a.id!=null)assert.ok(items[a.id]&&a.title&&a.detail);assert.equal(JSON.stringify(d),before);
 return out.map(a=>a.title).join('|')};
const okay=d=>assert.equal(issues(d,{kz:false}),'');
const trigger=(k,x,y,z=1)=>({kv:{classname:'trigger_teleport',target:k},solids:[B.block([x-20,y-20,z],[x+20,y+20,z+24],'AAATRIGGER')]});
const lidu=I.readMAP(read('orig/ubo_hb_lidu.map')).all;
assert.equal(issues(lidu),'未识别补血设施');
const d=fresh();
d.push(spot(10,20,40),spot(80,20,40,T),spot(-50,20,4,DEST,{targetname:'home'}),trigger('home',-90,-90));
B.fill(d,[-32,-118,66,64,96,24]);
const answer=plan(d,{yaw:-90});assert.equal(answer.why,'');assert.equal(answer.need,15);assert.equal(answer.existing,1);assert.ok(answer.skip.length);
assert.equal(answer.entities.length,15);assert.ok(answer.entities.every(e=>e.kv.classname===CT&&e.kv.angles==='0 270 0'&&e.kv.origin.endsWith(' 40')));
d.push(...answer.entities);okay(d);
assert.throws(()=>plan(d),/已达目标/);
assert.throws(()=>plan(d,{target:33}),/总数/);
assert.throws(()=>plan(d,{step:31}),/间距/);
assert.throws(()=>plan(d,{yaw:NaN}),/朝向/);
assert.throws(()=>plan(d,{anchor:[2,3,400]}),/顶面/);
assert.throws(()=>plan(d,{},2),/静态地板/);
assert.equal(plan(d,{target:18,step:32,anchor:[175,66,0]}).places.length,2);
assert.equal(plan(fresh(32),{target:1}).places.length,1);
assert.ok(plan(fresh(30),{target:1}).why);
const tilted=fresh(240);A.affine(B.flatten(tilted),A.matrix('rotate',2,45),[0,0,0]);
const grid=plan(tilted,{target:10});assert.ok(!grid.why);
for(const p of grid.places)assert.ok(grid.top.planes.every(n=>n.n[0]*p[0]+n.n[1]*p[1]<=n.d-n.r+.001));
A.affine(B.flatten(tilted),A.matrix('rotate',0,15),[0,0,0]);assert.throws(()=>plan(tilted),/水平/);
const low=fresh();B.fill(low,[-300,-300,75,600,600,30]);assert.ok(plan(low).why);low.push(spot(0,0,40));assert.match(issues(low),/站立净空不足/);
const side=fresh();B.fill(side,[15,-50,0,20,100,100]);side.push(spot(0,0,40),spot(120,80,40),spot(130,80,40));
assert.match(issues(side),/净空不足.*重叠/);assert.equal(K.audit(side,undefined,{limit:1}).length,1);assert.equal(K.audit(side,undefined,{limit:0}).length,0);
const holes=fresh();holes.push(spot(0,0,40),spot(32,0,40),spot(0,32,0,DEST));okay(holes);
holes.push(spot(400,800,76,DEST,{targetname:'mark'}));assert.match(issues(holes),/地面/);
holes.push(spot(0,0,4,DEST,{targetname:'self'}),trigger('self',0,0));assert.match(issues(holes),/循环回传/);
holes.push({kv:{classname:CT,origin:'bad'},solids:[]});assert.match(issues(holes),/坐标无效/);
const healworld=fresh();B.fill(healworld,[-200,10,2,74,80,36]);
const h=B.flatten(healworld),before=JSON.stringify(healworld),hp=K.heal(healworld,[h[1]],100);
const surface=K.heal(healworld,[h[1]],100,true);
assert.deepEqual(surface.remove,[]);assert.deepEqual(I.geo(surface.entities[0].solids[0]).size,[74,80,24]);
assert.equal(I.geo(surface.entities[0].solids[0]).lo[2],38);
assert.throws(()=>K.heal([...healworld,...surface.entities],[h[1]],200,true),/重叠/);
assert.equal(JSON.stringify(healworld),before);assert.equal(hp.remove[0],h[1]);assert.equal(hp.entities[0].kv.dmg,'-100');
assert.ok(I.geo(hp.entities[0].solids[0]).fs.every(f=>f.tex==='AAATRIGGER'));
assert.throws(()=>K.heal(healworld,[h[0],h[0]],10),/重复/);
for(const v of [0,.5,NaN,Infinity,10000,'100'])assert.throws(()=>K.heal(healworld,[h[1]],v),/强度/);
healworld[0].solids.pop();healworld.push(...hp.entities);
assert.equal(issues(healworld),'');assert.ok(K.healing({classname:'func_door',dmg:'-5'}));assert.ok(!K.healing({classname:'func_door',dmg:'5'}));
const hh=B.flatten(healworld)[1];hh.e.kv.targetname='station';
assert.throws(()=>K.heal(healworld,[hh],100),/已经/);
assert.equal(K.heal(healworld,[hh],40).entities[0].kv.targetname,'station');
hh.e.kv.spawnflags='8';assert.match(issues(healworld),/排除/);assert.throws(()=>K.heal(healworld,[hh],70),/排除/);
hh.e.kv.spawnflags='2';assert.match(issues(healworld),/关闭/);
hh.e.kv.spawnflags='0';hh.e.kv.dmg='25';assert.throws(()=>K.heal(healworld,[hh],50),/不会被改写/);
hh.e.kv.dmg='-100';healworld.push(...plan(healworld).entities);
B.room(healworld);assert.equal(issues(healworld),'');
for(const project of [I.readMAP(I.rawMap(healworld)).all,...['rmf','jmf'].map(ext=>I.parseFile('kz16.'+ext,N.write(ext,healworld,{})).all)]){
 assert.equal(project.filter(e=>e.kv.classname===CT).length,16);
 assert.equal(project.filter(e=>K.healing(e.kv)).length,1);
 assert.equal(issues(project),'')
}
console.log('KZ 基础设施通过 · 网格补位、地板裁切、完整站立净空、重叠/回传/离地、负值回血、MAP/RMF/JMF 往返');
if(process.argv[2]==='--vhlt'){
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'uks-kz16-')),name='kz16',bin=path.resolve(process.argv[3]);
 try{
  const lib=new Map([...S.lib([121,153,162]),S.sealTexture].map(t=>[t.name,t]));
  fs.writeFileSync(path.join(dir,'studio.wad'),S.wad([...lib.values()]));
  fs.writeFileSync(path.join(dir,name+'.map'),I.signed(healworld).text.replace(/\r?\n/g,'\r\n'));
  for(const [exe,...args]of [['hlcsg','-nowadtextures'],['hlbsp'],['hlvis','-fast'],['hlrad','-bounce','1']]){
   const result=cp.spawnSync(path.join(bin,process.platform==='win32'?exe+'_x64.exe':exe),['-threads','4',...args,name],{cwd:dir,encoding:'utf8',timeout:60000});
   if(result.error)throw result.error;
   assert.equal(result.status,0,exe+' '+result.stdout.slice(-2300)+result.stderr);
   assert.ok(!fs.existsSync(path.join(dir,name+'.err')));assert.doesNotMatch(result.stdout,/\bleaked?\b|\bLEAK\b|\bError:/i)
  }
  const bsp=fs.readFileSync(path.join(dir,name+'.bsp')),report=Z.bsp(bsp);
  assert.equal(report.ct,16);assert.equal(report.heal,1);assert.equal(report.classes.trigger_hurt,1);assert.ok(report.hasLight&&bsp.includes(S.MARK));
  console.log('KZ 设施 VHLT 实测通过 · BSP 含 16 个 CT 出生点、1 个回血区、光照与署名')
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
