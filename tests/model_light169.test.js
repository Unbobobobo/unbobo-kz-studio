'use strict';
const assert=require('node:assert/strict');
const {Assets,Light13:L,ModelLight169:M,Build:B,IO,K:S}=require('../boot');
const {model}=require('./assets.test');
// Self-contained, neutral grey, two-triangle studio panel facing -Y. No game
// assets are required by these tests. The fourth vertex uses a triangle fan.
function panel(flags=0){
 const source=model(),b=Buffer.alloc(1592);source.copy(b,0,0,646);
 const int=(o,x)=>b.writeInt32LE(x,o),flt=(o,x)=>b.writeFloatLE(x,o);
 int(72,b.length);flt(244+64,0);int(356+64,flags);int(356+76,820);
 int(514+80,4);int(514+88,650);int(514+96,698);int(514+100,700);
 int(626,2);int(630,712);
 [[-45,0,0],[45,0,0],[45,0,90],[-45,0,90]].flat().forEach((v,i)=>flt(650+4*i,v));
 flt(704,-1);b.writeInt16LE(-4,712);
 for(let k=0;k<4;k++){
  const offset=714+k*8;
  b.writeInt16LE(k,offset);b.writeInt16LE(k===1||k===2?2:0,offset+4);b.writeInt16LE(k<2?2:0,offset+6)
 }
 b.set([0,0,0,0],820);b.set([190,190,190],824);
 return b
}
function scene(){
 const doc=[IO.ent(),B.point('info_player_start',[0,-272,36],{angles:'0 90 0'}),
  B.point('light',[-148,-64,84],{_light:'255 14 12 360'}),B.point('light',[148,-64,84],{_light:'12 14 255 360'})];
 B.fill(doc,[-400,-384,-32,800,608,32],'KB_TILE');
 for(const x of [-148,0,148])
  doc.push(B.point('cycler_sprite',[x,0,1],{model:x?'models/test169.mdl':'models/full169.mdl',angles:'0 0 0',skin:'0',body:'0',scale:'1'}));
 B.room(doc);
 return doc
}
function compile(dir,bin,doc=scene()){
 const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),name='model169';
 fs.writeFileSync(path.join(dir,'studio.wad'),S.wad([...S.lib([121,153,162]),S.sealTexture]));
 fs.writeFileSync(path.join(dir,name+'.map'),IO.signed(doc).text.replace(/\r?\n/g,'\r\n'));
 for(const [exe,...args]of [['hlcsg','-nowadtextures'],['hlbsp'],['hlvis','-fast'],['hlrad','-bounce','1']]){
  const program=path.resolve(bin,process.platform==='win32'?exe+'_x64.exe':exe);
  const p=cp.spawnSync(program,['-threads','4',...args,name],{cwd:dir,encoding:'utf8',timeout:60000});
  if(p.error)throw p.error;
  assert.equal(p.status,0,exe+' '+p.stdout.slice(-2000)+p.stderr);
  assert.ok(!fs.existsSync(path.join(dir,name+'.err')));
 }
 return fs.readFileSync(path.join(dir,name+'.bsp'))
}
if(require.main===module){
 const original=panel(),buf=Buffer.from(original);
 const mesh=b=>Assets.readMDL(b).parts[0].models[0].meshes[0];
 const split=Buffer.from(buf);split.writeInt32LE(0,180);
 assert.equal(Assets.companion('models/cave/lamp.MDL',split),'models/cave/lampT.mdl');
 assert.equal(Assets.companion('models/cave/lamp.mdl',buf),'');
 assert.equal(Assets.companion('../wrong.mdl',split),'');
 assert.equal(Assets.companion('models/prop.mdl',split.subarray(0,88)),'');
 split.writeInt32LE(0,204);
 assert.equal(Assets.companion('models/anim.mdl',split),'');
 const q=mesh(buf);
 assert.equal(q.positions.length,18);assert.equal(q.normals.length,18);
 assert.deepEqual([...q.normals],[0,-1,0,0,-1,0,0,-1,0,0,-1,0,0,-1,0,0,-1,0]);
 assert.deepEqual(buf,original,'decoder mutated the MDL');
 // The same triangle needs three distinct normal indices. Translating the
 // parent 100 units should affect positions but never rotate/offset normals.
 const rotated=panel();
 rotated.writeFloatLE(100,308);rotated.writeFloatLE(Math.PI/2,328);
 const r=mesh(rotated);
 assert.ok(Math.abs(r.positions[0]-100)<.0001&&Math.abs(r.normals[0]-1)<.0001&&Math.abs(r.normals[1])<.0001);
 const multi=panel();
 multi.writeInt32LE(3,514+92);multi.writeInt32LE(752,514+96);multi.writeInt32LE(760,514+100);
 multi.writeFloatLE(1,760);multi.writeFloatLE(1,776);multi.writeFloatLE(1,792);
 multi.writeInt16LE(1,724);multi.writeInt16LE(2,732);
 assert.deepEqual([...mesh(multi).normals].slice(0,9),[1,0,0,0,1,0,0,0,1]);
 const bad=panel();bad[698]=9;assert.throws(()=>mesh(bad),/骨骼/);
 const zero=panel();zero.writeFloatLE(0,704);assert.deepEqual(mesh(zero).normals,q.normals);
 const other=panel();other.writeFloatLE(NaN,704);assert.throws(()=>mesh(other),/异常/);
 const sliced=Buffer.concat([Buffer.from('hdr'),panel(64)]).subarray(3);
 assert.equal(Assets.readMDL(sliced).textures[0].flags,64);
 assert.equal(Assets.readMDL(panel(4)).textures[0].flags,4);
 const info=M.entities('{"model" "*3" "rendermode" "2"}'+
  '{"message" "brace { in text" "model" "models/a.MDL" "origin" "-1 2 3" "body" "4" "angles" "0 35 0" "scale" "2" "skin" "3"}'+
  '{"model" "sprites/s.spr"}{"model" "../unsafe.mdl"}{"model" "models/invalid.mdl" "origin" "NaN 3 9"}');
 assert.equal(info.brushes.get(3).rendermode,'2');
 assert.equal(info.skipped,2);assert.equal(info.models.length,1);
 assert.deepEqual(info.models[0].origin,[-1,2,3]);assert.equal(info.models[0].kv.skin,'3');
 assert.equal(info.models[0].kv.angles,'0 35 0');
 const many=M.entities('{"model" "models/dummy.mdl"}'.repeat(4200));
 assert.equal(many.models.length,4096);assert.equal(many.skipped,104);
 const row=(z,addr=0,model=0)=>({group:{model},pts:[[0,0,z,0,0],[16,0,z,16,0],[16,16,z,16,16],[0,16,z,0,16]],
  rect:{startS:0,startT:0,w:2,h:2,addr}});
 const data=Buffer.from([255,0,0,0,255,0,0,0,255,255,255,255,...Array(12).fill(56)]);
 const models=[[0,0,0],[16,0,4],[0,16,8],[16,16,8],[8,8,3],[8,8,0],[8,8,18],[8,8,16],[8,8,-8],[20,8,18],[8,8,18]].map(origin=>({origin}));
 const rows=[row(0),row(16,12),row(17,0,1),row(48,0),{...row(17),pts:row(17).pts.reverse()}];
 M.sample(models,rows,data);
 const copied=M.entities('{"classname" "cycler_sprite" "model" "models/a.mdl" "zhlt_copylight" "ref" "origin" "0 0 1"}'+
  '{"classname" "info_target" "origin" "16 0 5" "targetname" "ref"}'+
  '{"classname" "info_player_start" "model" "models/helper.mdl"}'+
  '{"classname" "info_teleport_destination" "model" "models/helper.mdl"}'+
  '{"classname" "multi_manager" "model" "models/helper.mdl"}');
 assert.equal(copied.models.length,1);assert.deepEqual(copied.models[0].lightOrigin,[16,0,5]);
 M.sample(copied.models,rows,data);
 assert.deepEqual(copied.models[0].probe.rgb,[0,255,0]);assert.ok(copied.models[0].copied);
 copied.models[0].lightOrigin=[100,100,1];M.sample(copied.models,rows,data);
 assert.deepEqual(copied.models[0].probe.rgb,[255,0,0]);assert.equal(copied.models[0].copied,false);
 const ambiguous=M.targets(B.flatten([IO.ent(),B.point('info_target',[1,2,3],{targetname:'copy'}),
  B.point('info_target',[4,5,6],{targetname:'copy'})]));
 assert.equal(M.lightOrigin({zhlt_copylight:'copy'},[0,0,0],ambiguous),null);
 const live=L.live([]),offsetShader={vertexShader:'#include <begin_vertex>',fragmentShader:'#include <map_fragment>',uniforms:{}};
 L.attach({},live,false,[0,25,5]).onBeforeCompile(offsetShader);
 assert.deepEqual([...offsetShader.uniforms.uksProbeOffset.value],[0,25,5]);
 assert.equal(offsetShader.uniforms.uksExposure,live.uniforms.uksExposure);
 const contact=[{origin:[0,0,-.76]},{origin:[0,0,-1.2]}];M.sample(contact,[row(0)],data);
 assert.equal(contact[0].probe.z,0);assert.equal(contact[1].probe,null);
 const samples=models.map(m=>m.probe?.rgb||null);
 assert.deepEqual(samples.slice(0,4),[[255,0,0],[0,255,0],[0,0,255],[255,255,255]]);
 assert.deepEqual(samples[4],[127.5,127.5,127.5]);assert.deepEqual(samples[4],samples[5]);
 assert.deepEqual(samples[6],[56,56,56]);assert.deepEqual(samples[6],samples[7]);
 assert.equal(samples[8],null);assert.equal(samples[9],null);assert.equal(models[6].probe,models[10].probe);
 const slope=row(0);slope.pts[1][2]=slope.pts[2][2]=12;
 const incline=[{origin:[8,8,12]},{origin:[8,8,4]}];
 M.sample(incline,[row(-16,12),slope],data);
 assert.equal(incline[0].probe.z,6);assert.equal(incline[1].probe.z,-16);
 M.sample(incline,[row(-16,12),{...slope,dark:true,rect:null}],data);
 assert.deepEqual(M.tint(incline[0].probe),[0,0,0]);assert.deepEqual(M.tint(null),[.44,.44,.44]);
 const mat=L.attachModel({},models[0].probe);
 const shader={vertexShader:'#include <begin_vertex>',fragmentShader:'#include <map_fragment>',uniforms:{}};
 mat.onBeforeCompile(shader);
 assert.ok(shader.uniforms.uksModelRGB.value[0]>1&&shader.uniforms.uksModelRGB.value[1]===0);
 assert.ok(shader.vertexShader.includes('mat3(modelMatrix)*normal'));
 if(process.argv[2]==='--vhlt'){
  const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),'uks-model-light-'));
  try{
   const bytes=compile(folder,process.argv[3]),out=L.baked(bytes);
   const ordered=out.models.sort((a,b)=>a.origin[0]-b.origin[0]);
   assert.equal(ordered.length,3);assert.equal(out.skippedModels,0);
   assert.equal(ordered[0].kv.model,'models/test169.mdl');assert.equal(ordered[1].kv.model,'models/full169.mdl');
   const [a,,b]=ordered.map(it=>it.probe.rgb);
   assert.ok(a[0]>a[2]+25&&b[2]>b[0]+25,'wrong baked studio light colors');
   console.log('VHLT model probes:',ordered.map(it=>[...it.origin,it.probe.z,...it.probe.rgb.map(Math.round)]));
  }finally{fs.rmSync(folder,{recursive:true,force:true})}
 }
 console.log('PASS MDL normals, fullbright/masked flags, BSP entities, light samples, slopes, stacked floors, full darkness and missing probes');
}
module.exports={panel,scene,compile};

