'use strict';
const assert=require('node:assert/strict');
const {Build:B,IO:I,NativeIO:N,K:S,KZRead:Z,KZ115:P,read}=require('../boot');
const cls=(d,c)=>d.filter(e=>e.kv.classname===c);
const items=(d,c)=>B.flatten(d).filter(it=>it.cls===c);
const point='info_teleport_destination',trigger='trigger_teleport',door='func_door';
function checkPlan(d,sel,o){
 const original=JSON.stringify(d),saved=JSON.stringify(o);
 try{return P.plan(d,sel,o)}finally{
  assert.equal(JSON.stringify(d),original,'planning must not edit the source');
  assert.equal(JSON.stringify(o),saved,'planning must not edit the input')
 }
}
function apply(d,sel,o){
 const {remove,entities,notice}=checkPlan(d,sel,o);
 assert.ok(notice&&entities.length>0);
 const before=d.length;
 if(remove.length)assert.ok(remove.every((it,i)=>it===sel[i]));
 const refs=new Set(remove.map(it=>it.lines||it.e));
 for(let i=before-1;i>=0;i--){
  const e=d[i],count=e.solids.length;
  e.solids=e.solids.filter(b=>!refs.has(b));
  if(i&&(refs.has(e)||count&&!e.solids.length))d.splice(i,1)
 }
 d.push(...entities);
 return entities
}
function seed(){
 const d=[I.ent()];
 for(const box of [[-320,-32,-32,64,64,32],[-128,-32,-32,64,64,32],[64,-32,-32,64,64,32],
  [-384,128,0,24,24,24],[336,128,0,24,24,24],
  [-390,-96,-128,200,200,16],[-160,-96,-128,200,200,16],[64,-96,-128,200,200,16],
  [160,176,-16,96,96,16]])B.fill(d,box);
 return d
}
const d=seed(),solid=()=>items(d,'worldspawn'),bad=(list,opts,re)=>assert.throws(()=>checkPlan(d,list,opts),re);
for(const kind of ['bhop','start','finish','return'])bad([],{kind},/选择/);
bad([solid()[0],solid()[0]],{kind:'bhop'},/重复/);
bad([solid()[0],solid()[1]],{kind:'start'},/一块/);
bad([solid()[0]],{kind:'bhop',lip:32},/行程/);
for(const key of ['lip','speed','wait'])for(const value of [NaN,Infinity,null,-1,'100',1e10])bad([solid()[0]],{kind:'bhop',[key]:value},/数/);
bad([solid()[0]],{kind:'bhop',lip:0},/保留/);
bad([solid()[0]],{kind:'bhop',speed:0},/速度/);
const batch=solid().slice(0,3),made=apply(d,batch,{kind:'bhop'});
assert.equal(made.length,3);
made.forEach((e,i)=>{
 assert.equal(e.solids.length,1);assert.equal(e.solids[0],batch[i].lines);
 assert.deepEqual(e.kv,{classname:door,angles:'90 0 0',speed:'100',wait:'1',lip:'4',spawnflags:'0',dmg:'0'})
});
bad(batch,{kind:'bhop'},/已发生变化/);
bad(items(d,door),{kind:'bhop'},/无需重复/);
bad(items(d,door),{kind:'return',name:'home',create:true,origin:[200,0,36]},/回传区/);
made[1].kv.movesnd='24';
const changed=apply(d,items(d,door),{kind:'bhop',speed:180,wait:.75,lip:5});
assert.equal(changed[1].kv.movesnd,'24');
for(const e of changed)assert.equal(e.kv.wait,'0.75');
for(const kind of ['start','finish']){
 const [e]=apply(d,[solid()[0]],{kind});assert.equal(P.timer(e),kind);
 assert.equal(e.kv.spawnflags,'1');assert.equal(e.kv.wait,'3');assert.equal(e.kv.speed,'5');
 bad([solid()[0]],{kind},/已有/)
}
for(const [target,result] of [['counter_start','start'],['COUNTER_OFF','finish'],['counter_stop','finish'],['timer_finish','finish'],['start_fan',''],['turn_off_lights',''],['restart_custom','']]){
 for(const classname of ['func_button','func_rot_button'])assert.equal(P.timer({classname,target}),result)
}
assert.equal(P.timer({classname:'func_wall',target:'counter_start'}),'');
assert.equal(P.uniqueName(d),'uks_return_01');
const home=[208,224,8],route={kind:'return',create:true,name:'1',origin:home,yaw:-90};
for(const name of ['',null,'t"t','a b','bad\nname','a'.repeat(64),'counter_start'])bad([solid()[0]],{...route,name},/名称/);
const firstAreas=solid().slice(0,2);
const [one,two,landing]=apply(d,firstAreas,route);
assert.equal(one.kv.target,'1');assert.equal(two.kv.target,'1');
assert.equal(landing.kv.targetname,'1');assert.equal(landing.kv.angles,'0 270 0');
for(const e of [one,two])assert.ok(I.geo(e.solids[0]).fs.every(f=>f.tex==='AAATRIGGER'));
assert.ok(firstAreas.every(it=>it.lines.every(l=>l.includes('KB_TILE'))));
bad([solid()[0]],route,/已占用/);
bad([solid()[0]],{kind:'return',name:'nowhere'},/唯一/);
bad([solid()[0]],{...route,name:'other',origin:[80,0,-118]},/回传区/);
bad([solid()[0]],{...route,name:'other',origin:[200,216,-10]},/实心/);
const [third]=apply(d,[solid()[0]],{kind:'return',name:'1'});
const thirdRef=third.solids[0];third.kv.message='safe';assert.equal(third.kv.target,'1');
const [other]=apply(d,items(d,door),{kind:'landing',name:'uks_return_01',origin:[250,224,8],yaw:475});
assert.equal(other.kv.angles,'0 115 0');assert.equal(P.uniqueName(d),'uks_return_02');
const [relinked]=apply(d,[items(d,trigger)[2]],{kind:'return',name:'uks_return_01'});
assert.equal(relinked.kv.message,'safe');assert.equal(relinked.solids[0],thirdRef);
bad([items(d,trigger)[2]],{kind:'return',name:'uks_return_01'},/无需重复/);
landing.kv.message='preserved';
const move={kind:'landing',update:true,origin:home,yaw:180,name:'ignore_this'};
bad(items(d,point),move,/一个/);bad([items(d,point)[0]],{...move,origin:[-320,0,-120]},/回传区/);
const [moved]=apply(d,[items(d,point)[0]],move);assert.equal(moved.kv.targetname,'1');assert.equal(moved.kv.message,'preserved');
bad([],{kind:'light',origin:[170,180,-2]},/实心/);
for(const p of [[0,0,4096],[NaN,0,0],[0,4],[-Infinity,0,64],null])bad([],{kind:'light',origin:p},/坐标/);
for(const color of [[1,2],[-1,1,1],[0,256,0],[1,2,3.5],[1,null,3]])bad([],{kind:'light',origin:home,color},/颜色|光源/);
for(const brightness of [0,65536,NaN])bad([],{kind:'light',origin:home,brightness},/亮度/);
const lamp={kind:'light',origin:[0,220,180]};
const [white]=apply(d,[],lamp);assert.equal(white.kv._light,'255 255 255 400');white.kv._fade='1.25';
bad([],lamp,/重复/);
const [lit]=apply(d,items(d,'light'),{...lamp,update:true,brightness:740,color:[255,120,32]});
assert.equal(lit.kv._fade,'1.25');assert.equal(lit.kv._light,'255 120 32 740');
bad([items(d,'light')[0]],move,/同类|一个/);bad([items(d,'light')[0]],{kind:'bhop'},/点实体/);
assert.equal(cls(d,door).length,3);
{
 const sample=I.readMAP(read('orig/ubo_hb_lidu.map')).all,doors=items(sample,door);
 const vertical=doors.filter(it=>P.down(it.e.kv));
 assert.equal(doors.length,71);assert.equal(vertical.length,62);
 const planned=checkPlan(sample,vertical,{kind:'bhop',lip:4});
 assert.equal(planned.entities.length,62);assert.ok(planned.entities.every((e,i)=>e.kv.movesnd===vertical[i].e.kv.movesnd));
 assert.throws(()=>checkPlan(sample,doors,{kind:'bhop'}),/横移/);
 for(const m of ['start','finish'])assert.throws(()=>checkPlan(sample,items(sample,'worldspawn').slice(0,1),{kind:m}),/已有/);
 const tps=items(sample,trigger);
 const fresh=checkPlan(sample,[tps[0]],{kind:'return',name:tps[1].e.kv.target});
 assert.equal(fresh.entities[0].kv.target,tps[1].e.kv.target)
}
{
 const dummy=B.copy(d);
 dummy.push(B.point('info_target',[0,0,0],{targetname:'1',target:'uks_return_02'}));
 assert.equal(P.uniqueName(dummy),'uks_return_03');
 assert.throws(()=>checkPlan(dummy,[items(dummy,trigger)[0]],{kind:'return',name:'1'}),/唯一/);
 for(const props of [{target:'activate'},{spawnflags:'32'},{dmg:'-5'},{angles:'0 90 0'},{targetname:'paired'}]){
  const local=B.copy(d);Object.assign(cls(local,door)[0].kv,props);
  assert.throws(()=>checkPlan(local,items(local,door),{kind:'bhop'}),/独立/)
 }
 const local=B.copy(d);cls(local,trigger)[0].solids.push(B.block([0,0,-64],[32,32,-36],'AAATRIGGER'));
 assert.throws(()=>checkPlan(local,items(local,trigger),{kind:'return',name:'1'}),/多固体/)
}
B.room(d);
function verify(doc){
 assert.deepEqual(cls(doc,'func_button').map(e=>e.kv.target).sort(),['counter_off','counter_start']);
 const doors=cls(doc,door);assert.equal(doors.length,3);
 assert.ok(doors.every(e=>e.solids.length===1&&P.down(e.kv)&&e.kv.speed==='180'&&e.kv.lip==='5'&&e.kv.wait==='0.75'));
 assert.equal(doors.filter(e=>e.kv.movesnd==='24').length,1);
 const tps=cls(doc,trigger);assert.equal(tps.length,3);
 assert.ok(tps.every(e=>e.solids.length===1&&I.geo(e.solids[0]).fs.every(f=>f.tex==='AAATRIGGER')));
 assert.deepEqual(tps.map(e=>e.kv.target).sort(),['1','1','uks_return_01']);
 const goals=cls(doc,point);assert.equal(goals.length,2);
 const goal=goals.find(e=>e.kv.targetname==='1');assert.equal(goal.kv.origin,'208 224 8');assert.equal(goal.kv.angles,'0 180 0');
 assert.equal(cls(doc,'light').length,1);assert.equal(cls(doc,'light')[0].kv._light,'255 120 32 740')
}
verify(d);verify(I.readMAP(I.rawMap(d)).all);verify(I.readMAP(I.signed(d).text).all);
for(const ext of ['jmf','rmf'])verify(I.parseFile('kz115.'+ext,N.write(ext,d,{})).all);
console.log('KZ 基础实体通过 · 独立下沉台、计时按钮、回传配对与改绑、落点和点光源、lidu 实例及 MAP/JMF/RMF 回读');
if(process.argv[2]==='--vhlt'){
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
 const bin=path.resolve(process.argv[3]),dir=fs.mkdtempSync(path.join(os.tmpdir(),'uks-kz115-')),name='kz115';
 try{
  fs.writeFileSync(path.join(dir,'studio.wad'),S.wad([...S.lib([121,153,162]),S.sealTexture]));
  fs.writeFileSync(path.join(dir,name+'.map'),I.signed(d).text.replace(/\r?\n/g,'\r\n'));
  for(const [exe,...args]of [['hlcsg','-nowadtextures'],['hlbsp'],['hlvis','-fast'],['hlrad','-bounce','1']]){
   const tool=path.join(bin,process.platform==='win32'?exe+'_x64.exe':exe);
   const proc=cp.spawnSync(tool,['-threads','4',...args,name],{cwd:dir,encoding:'utf8',timeout:60000});
   if(proc.error)throw proc.error;
   assert.equal(proc.status,0,exe+' '+proc.stdout.slice(-2000)+proc.stderr);
   assert.ok(!fs.existsSync(path.join(dir,name+'.err')));
   assert.doesNotMatch(proc.stdout,/\bleaked?\b|\bLEAK\b|\bError:/i)
  }
  const b=fs.readFileSync(path.join(dir,name+'.bsp')),r=Z.bsp(b);
  assert.equal(b.readInt32LE(0),30);assert.ok(b.includes(S.MARK)&&r.hasLight);
  assert.deepEqual([r.door,r.starts,r.ends,r.tele,r.classes[point],r.zero.length],[3,1,1,3,2,0]);
  const start=b.readInt32LE(4),end=start+b.readInt32LE(8),lump=b.toString('ascii',start,end);
  const es=[...lump.matchAll(/\{([^{}]+)\}/g)].map(m=>Object.fromEntries([...m[1].matchAll(/"([^"]+)"\s*"([^"]*)"/g)].map(t=>t.slice(1))));
  const doors=es.filter(e=>e.classname===door);
  assert.equal(new Set(doors.map(e=>e.model)).size,3);
  assert.ok(doors.every(e=>P.down(e)&&e.lip==='5'&&e.speed==='180'&&e.wait==='0.75'));
  const targets=es.filter(e=>e.classname===point);
  for(const e of es.filter(e=>e.classname===trigger))assert.equal(targets.filter(g=>g.targetname===e.target).length,1);
  const lt=b.readInt32LE(4+8*8),len=b.readInt32LE(8+8*8);
  let red=false;for(let i=lt;i+2<lt+len;i+=3)if(b[i]>b[i+2]+35){red=true;break}
  assert(red,'the manually placed warm point light must contribute to the compiled lightmap');
  console.log('KZ 实体 VHLT 编译通过 · BSP v30 独立跳台模型、计时按钮、回传目标、灯光颜色及署名')
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
