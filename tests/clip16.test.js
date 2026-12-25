'use strict';
const assert=require('node:assert/strict');
const {Clip16:C,Build:B,IO:I,Advanced:A,K:S,Starter,TexLab,Construction12:P,SceneTools}=require('../boot');
const src=[I.ent()],lib=new Map(S.lib([121,153,162]).concat(Starter.library()).map(t=>[t.name,t])),lookup=n=>lib.get(n);
const tx=TexLab.rename(lookup('KB_TILE'),'FLOOR01');lib.set(tx.name,tx);
B.fill(src,[0,0,0,64,96,16],'FLOOR01');
src.push({kv:{classname:'trigger_teleport',target:'back'},solids:[B.block([80,0,0],[96,32,32],'KB_TILE'),B.block([96,0,0],[112,32,32],'KB_TILE')]});
src.push(B.point('info_teleport_destination',[0,0,64],{targetname:'back'}));
src.push(B.point('multi_manager',[48,0,64],{back:'2','back#1':'4'}));
src.push(B.point('light',[16,16,128],{_uks_lightid:'lit1'}));
src.push({kv:{classname:'func_illusionary',origin:'16 16 140',_uks_lightid:'lit1',_uks_fixture:'1'},solids:[B.block([8,8,128],[24,24,144],'KB_SIDE')]});
const items=B.flatten(src),base=I.rawMap(src);
const groups=[{name:'一组',kind:'group',id:1,parent:0,color:'#223344',members:[0,1,2,3]},{name:'回传',kind:'vis',id:2,parent:1,color:'#5599aa',members:[1,2,3]}];
const clip=C.capture(items.slice().reverse(),{groups},lookup,lib.keys());
assert.equal(clip.count,7);assert.equal(clip.groups.length,2);
assert.throws(()=>C.capture([],{},lookup));assert.throws(()=>C.capture([items[1]],{},lookup),/完整实体/);
const dest=[I.ent()];B.fill(dest,[-512,0,0,64,64,16],'KB_SIDE');
dest.push(B.point('info_target',[0,0,64],{targetname:'back'}),B.point('light',[0,0,100],{_uks_lightid:'lit1'}));
const destLib=new Map(lib);destLib.set('FLOOR01',TexLab.rename(lookup('KB_SIDE'),'FLOOR01'));
const target={groups:[{id:1,name:'一组',kind:'group',members:[0]}]};
const destBefore=I.rawMap(dest),state=JSON.stringify(clip.src),plan=(at,library=destLib)=>C.plan(clip,dest,target,n=>library.get(n),library.keys(),at);
for(const lock of [false,true]){
 A.uvLock=lock;
 const p=plan({delta:[128,16,32]});
 assert.deepEqual(p.indices,[1,4,5,6,7,8,9]);
 assert.deepEqual(p.groups[0].members,[1,4,5,6]);
 assert.equal(p.groups[0].id,2);assert.equal(p.groups[1].parent,2);assert.notEqual(p.groups[0].name,target.groups[0].name);
 assert.equal(p.entities[0].solids.length,2);
 assert.equal(p.entities[0].kv.target,p.entities[1].kv.targetname);
 assert.equal(p.entities[1].kv.targetname,'back_copy1');
 assert.equal(p.entities[2].kv.back_copy1,'2');assert.equal(p.entities[2].kv['back_copy1#1'],'4');
 assert.equal(p.entities[3].kv._uks_lightid,p.entities[4].kv._uks_lightid);assert.notEqual(p.entities[4].kv._uks_lightid,'lit1');
 assert.equal(p.entities[4].kv.origin,'144 32 172');
 assert.equal(p.entities[1].kv.origin,'128 16 96');
 assert.equal(p.imports.size,1);assert.equal(p.rename.get('FLOOR01'),'FLOOR01_P1');
 assert.equal(I.geo(p.world[0]).fs[0].tex,'FLOOR01_P1');
 assert.equal(I.readWAD(S.wad([...p.imports.values()])).items[0].name,'FLOOR01_P1');
 assert.equal(plan({delta:[0,0,0]},new Map([...destLib,...p.imports])).imports.size,0);
 const merged=B.copy(dest);merged[0].solids.push(...p.world);merged.push(...p.entities);
 assert.deepEqual(SceneTools.read({groups:p.groups},B.flatten(merged).length).groups,p.groups);
 assert.equal(I.readMAP(I.rawMap(merged)).all.length,8);
 const tilt=Math.SQRT1_2,t=plan({point:[0,0,64],normal:[tilt,0,tilt],grid:16});
 const vertices=B.flatten([{kv:{classname:'worldspawn'},solids:t.world},...t.entities]).flatMap(i=>i.g.fs.flatMap(f=>f.poly));
 assert.ok(Math.abs(Math.min(...vertices.map(p=>p[0]+p[2]))-64)<.002)
}
assert.equal(I.rawMap(src),base);assert.equal(I.rawMap(dest),destBefore);assert.equal(JSON.stringify(clip.src),state);
assert.throws(()=>plan({delta:[4096,0,0]}),/范围|越界|4095/);
assert.throws(()=>plan({point:[0,0,0],normal:[0,0,0],grid:16}),/平面/);
assert.throws(()=>plan({delta:[NaN,0,0]}),/无效/);
const one=C.capture([items[3]],{groups:[]},lookup);
assert.equal(C.plan(one,[I.ent()],{groups:[]},lookup,[],{point:[0,0,0],normal:[0,0,1],face:true}).entities[0].kv.origin,'0 0 16');
const missing=C.capture([items[0]],{groups:[]},()=>null);
assert.throws(()=>C.plan(missing,dest,target,()=>null,[],{delta:[0,0,0]}),/缺少/);
const config={kind:'platform',pts:[[0,0,0],[384,0,0]],mat:'KB_TILE'};
const blocks=P.preview(config).blocks,record=P.record(config,blocks.map((_,j)=>j),blocks);
const from=[I.ent()];from[0].solids=blocks;
const recipe=C.capture(B.flatten(from),{groups:[],constructions:[record]},lookup);
const paste=C.plan(recipe,dest,target,lookup,lib.keys(),{delta:[32,64,48]});
assert.deepEqual(paste.paths[0].pts,[[32,64,48],[416,64,48]]);
assert.deepEqual(paste.paths[0].members,[1,2,3]);
const copied=B.copy(dest);copied[0].solids.push(...paste.world);
assert.equal(P.read(paste.paths,B.flatten(copied)).length,1);
assert.equal(C.capture(B.flatten(from).slice(0,2),{groups:[],constructions:[record]},lookup).partial.length,1);
assert.equal(P.fingerprint(P.preview(paste.paths[0]).blocks),paste.paths[0].fingerprint,'reopen after translating a UV-locked path');
assert.throws(()=>C.capture(B.flatten(from),{groups:[],constructions:[{...record,params:{...record.params,width:32}}]},lookup),/不一致/);
assert.equal(I.rawMap(from),I.rawMap([{...I.ent(),solids:blocks}]));

function checkPathCopy(kind,doors,delta){
 const recipeConfig={kind,pts:[[0,0,0],[384,0,0]],mat:'FLOOR01',...(doors?{binding:'bhop'}:{})};
 const parts=P.preview(recipeConfig).blocks,original=[I.ent()];
 const members=parts.map((_,i)=>i);
 if(doors){
  // Deliberately reverse the source door order. Membership follows the path,
  // not the entity's current flattened index or selection order.
  for(const [i,lines] of [...parts.entries()].reverse())original.push({
   kv:{classname:'func_door',angles:'90 0 0',speed:String(401+i),wait:'0.33',lip:String(i+1),custom:'value-'+i},solids:[lines]});
  members.reverse()
 }else original[0].solids=parts;
 const source=I.rawMap(original);
 const meta={groups:[],constructions:[P.record(recipeConfig,members,parts)],texSources16:{FLOOR01:'folder/reopened.wad'}};
 const clip=C.capture(B.flatten(original).reverse(),meta,lookup);
 assert.equal(clip.textures.get('FLOOR01').source16,'reopened.wad');
 assert.equal(lookup('FLOOR01').source16,undefined);
 const targetDoc=B.copy(dest),snapshot=JSON.stringify(clip.src);
 const pasted=C.plan(clip,targetDoc,target,n=>destLib.get(n),destLib.keys(),{delta});
 assert.equal(pasted.imports.get('FLOOR01_P1').source16,'reopened.wad');
 targetDoc[0].solids.push(...pasted.world);targetDoc.push(...pasted.entities);
 const flat=B.flatten(I.readMAP(I.rawMap(targetDoc)).all),recipes=P.read(pasted.paths,flat);
 assert.equal(recipes.length,1,kind);
 const [r]=recipes,rebuilt=P.preview(r);
 assert.equal(r.mat,'FLOOR01_P1');
 assert.deepEqual(r.pts,recipeConfig.pts.map(p=>p.map((x,i)=>x+delta[i])));
 assert.equal(P.fingerprint(rebuilt.blocks),r.fingerprint,kind+' must reopen in path inspector');
 assert.deepEqual(r.members.map(i=>flat[i].lines),rebuilt.blocks);
 assert.equal(r.binding,recipeConfig.binding);
 if(doors){
  P.checkBhop(r,flat,rebuilt);
  const badDoors=B.copy(original);badDoors[1].kv.lip='0';
  assert.throws(()=>C.capture(B.flatten(badDoors),meta,lookup),/lip/);
  assert.deepEqual(r.members.map(i=>flat[i].e.kv),members.map(i=>original[i+1].kv));
  assert.throws(()=>C.plan(clip,dest,target,lookup,lib.keys(),{delta:[0,0,-4090]}),/下沉后/);
 }
 assert.equal(I.rawMap(original),source);assert.equal(JSON.stringify(clip.src),snapshot)
}
for(const lock of [false,true]){
 A.uvLock=lock;
 for(const kind of Object.keys(P.defaults))checkPathCopy(kind,false,[32,64,48]);
 checkPathCopy('platform',true,[16,0,0]);
 checkPathCopy('platform',true,[12.375,-25,19.5])
}
console.log('工程剪贴板通过 · 普通与 Bhop 路径移位重开、来源 WAD、实体、分组、同名材质、UV、斜面、灯具关联和失败原子性');
