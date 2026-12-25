'use strict';
// The ordinary CS 1.6 palette extends the common GoldSrc definitions.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {EditTools:E,Build:B,IO:I,K:S,read}=require('../boot');
const base=E.readFGD(read('UKS-KZ.fgd')),extra=E.readFGD(read('UKS-CS16.fgd'));
assert.deepEqual(extra.warnings,[]);
const entries=[...base.roots,...extra.roots],defs=new Map(entries.map(e=>[e.name,e]));
assert.equal(defs.size,entries.length,'Ordinary definitions must not override the shared palette');
for(const e of extra.roots){
 for(const parent of e.bases)assert.equal(defs.get(parent)?.kind,'baseclass',parent);
 if(e.kind!=='baseclass')assert.match(e.desc,/[\u4e00-\u9fff]/);
}
const points=['info_player_start','info_player_deathmatch','info_bomb_target','hostage_entity','info_hostage_rescue','info_vip_start'];
const zones=['func_bomb_target','func_hostage_rescue','func_vip_safetyzone','func_escapezone','func_buyzone'];
const fields=name=>{const d=defs.get(name);return [...d.bases.flatMap(fields),...d.fields]};
const defaults=name=>Object.fromEntries(fields(name).filter(f=>f.def!=='').map(f=>[f.key,f.def]));
for(const id of points)assert.equal(defs.get(id)?.kind,'pointclass',id);
for(const id of zones){
 assert.equal(defs.get(id)?.kind,'solidclass',id);
 assert.equal(defaults(id).zhlt_invisible,'1');
}
const team=fields('func_buyzone').find(f=>f.key==='team');
assert.deepEqual(team.options.map(([k])=>k),['1','2']);
assert.equal(team.def,'');
for(const cls of ['info_bomb_target','info_hostage_rescue']){
 const doc=[I.ent(),B.point(cls,[160,8,-88],defaults(cls))];
 const e=I.readMAP(I.rawMap(doc)).all[1];
 assert.equal(e.kv.classname,cls);assert.equal(e.kv.origin,'160 8 -88');assert.equal(e.solids.length,0)
}
const authored=[I.ent(),B.point('info_player_deathmatch',[8,22,40])];
B.room(authored,false);
assert.equal(authored.filter(e=>e.kv.classname==='info_player_deathmatch').length,1);
assert.equal(authored[1].kv.origin,'8 22 40');
const kz=[I.ent()];B.room(kz);
assert.equal(kz.filter(e=>e.kv.classname==='info_player_start').length,16);
// An ordinary room protects existing solids and spawn space, without
// reserving a jump corridor across unrelated selected objects.
{
 const {Spatial:P}=require('../boot');
 const d=[I.ent(),B.point('info_player_start',[500,32,40]),B.point('info_player_deathmatch',[-500,32,40])];
 B.fill(d,[0,0,0,64,64,16]);B.fill(d,[256,0,0,64,64,16]);
 const list=B.flatten(d),anchors=list.slice(0,2),kz=P.context(list,anchors),regular=P.context(list,anchors,128,false);
 const inside=(x,z)=>B.flatten([{kv:{classname:'worldspawn'},solids:[B.block([x,22,z],[x+8,36,z+12],'KB_TILE')]}]);
 assert(P.inspect(kz,inside(124,24)).blocked);
 assert(!P.inspect(regular,inside(124,24)).blocked);
 assert(P.inspect(regular,inside(12,0)).blocked);
 assert(P.inspect(regular,inside(495,24)).blocked);
 assert(P.inspect(regular,inside(-505,24)).blocked);
 assert(!P.inspect(P.context(list,[],128,false),inside(12,24)).blocked);
}
const modes=[
 ['de','func_bomb_target'],['cs','func_hostage_rescue','hostage_entity'],
 ['as','func_vip_safetyzone','info_vip_start'],['es','func_escapezone']
];
function room(goal,person){
 const doc=[I.ent()];
 B.room(doc,false);
 const d=doc;
 if(person)d.push(B.point(person,[0,32,-88],defaults(person)));
 function area(cls,x,y,kv={}){
  d.push({kv:{classname:cls,...defaults(cls),...kv},solids:[B.block([x-64,y-64,-128],[x+64,y+64,0],'AAATRIGGER')]})
 }
 area(goal,0,208);area('func_buyzone',-544,-352,{team:'2'});area('func_buyzone',544,-352,{team:'1'});
 return d
}
function check(d,goal,person){
 const find=name=>d.filter(e=>e.kv.classname===name);
 for(const key of ['info_player_start','info_player_deathmatch',goal,...(person?[person]:[])])assert.equal(find(key).length,1,key);
 assert.equal(find('func_button').length,0);
 assert.deepEqual(find('func_buyzone').map(e=>e.kv.team).sort(),['1','2']);
 assert.equal(find(goal)[0].solids.length,1);
 assert.equal(find(goal)[0].kv.zhlt_invisible,'1')
}
function compile(name,source,goal,person){
 const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'uks-cs16-'));
 try{
  fs.writeFileSync(path.join(dir,name+'.map'),source.replace(/\r?\n/g,'\r\n'));
  fs.writeFileSync(path.join(dir,'studio.wad'),S.wad([...S.lib([121,153,162]),S.sealTexture]));
  for(const [tool,...args] of [['hlcsg','-nowadtextures'],['hlbsp'],['hlvis','-fast'],['hlrad','-bounce','1']]){
   const exe=path.resolve(process.argv[3],tool+(process.platform==='win32'?'_x64.exe':''));
   const p=require('node:child_process').spawnSync(exe,['-threads','4',...args,name],{cwd:dir,timeout:60000,encoding:'utf8'});
   if(p.error)throw p.error;
   assert.equal(p.status,0,tool+' '+p.stdout.slice(-1000)+p.stderr);
   assert.ok(!fs.existsSync(path.join(dir,name+'.err')));
   assert.doesNotMatch(p.stdout,/\bleak(?:ed)?\b|\bError:/i)
  }
  const b=fs.readFileSync(path.join(dir,name+'.bsp'));
  assert.equal(b.readInt32LE(0),30);
  const start=b.readInt32LE(4),end=start+b.readInt32LE(8);
  assert(start>=124&&end<=b.length);
  const lump=b.toString('ascii',start,end),records=lump.match(/\{[^{}]+\}/g)||[];
  const entities=cls=>records.filter(r=>r.includes('"classname" "'+cls+'"'));
  for(const key of ['info_player_start','info_player_deathmatch',goal,...(person?[person]:[])])assert.equal(entities(key).length,1,key);
  assert.match(entities(goal)[0],/"model" "\*\d+"/);
  assert.equal(entities('func_buyzone').length,2);
  assert.equal(entities('func_button').length,0);
  assert(b.includes('UKS_UNBOBO')&&b.readInt32LE(8+8*8)>0);
  console.log('VHLT BSP v30 通过 · '+name+' · '+goal+'、两队出生、购买区、光照及署名')
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
for(const [prefix,goal,person] of modes){
 const d=room(goal,person),source=I.signed(d).text;
 check(I.readMAP(I.rawMap(d)).all,goal,person);
 check(I.readMAP(source).all,goal,person);
 if(process.argv[2]==='--vhlt')compile(prefix+'_ukscheck',source,goal,person)
}
console.log('CS 1.6 普通地图通过 · 两队出生、9 种常用任务实体、区域属性、MAP 回读')
