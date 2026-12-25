'use strict';
// No game or user data required. Round trip via the independent ZIP reader.
const assert=require('node:assert/strict'),boot=require('../boot');
const {P,R}=new Function('module',boot.code+(boot.code.includes('const Publish=')?'':'\n'+boot.read('web/core/publish.js'))+
 '\nreturn {P:Publish,R:KZRead}')(undefined);
function fixture(extra='',external=true){
 const text=Buffer.from('{\n"classname" "worldspawn"\n"wad" "C:\\test\\cliff.wad;"\n"skyname" "mist"\n}\n'+
  '{"classname" "cycler_sprite" "model" "models/cave/beam.mdl"}\n'+
  '{"classname" "env_sprite" "model" "sprites/cave/spark.spr"}\n'+
  '{"classname" "ambient_generic" "message" "cave/flow.wav"}\n'+extra+'\0');
 const b=Buffer.alloc(124+text.length+48);
 b.writeUInt32LE(30);b.writeUInt32LE(124,4);b.writeUInt32LE(text.length,8);text.copy(b,124);
 const t=124+text.length;b.writeUInt32LE(t,20);b.writeUInt32LE(48,24);
 b.writeUInt32LE(1,t);b.writeUInt32LE(8,t+4);b.writeUInt32LE(external?0:40,t+8+24);return b
}
const map=fixture(),m=P.inspect('xy_cave.bsp',map);
assert.equal(m.info.external,1);assert.equal(m.paths.size,10);assert(m.paths.has('cliff.wad'));
assert.deepEqual(m.wad,['cliff.wad']);assert(m.paths.has('gfx/env/mistlf.tga'));
assert(!P.inspect('xy_cave.bsp',fixture('',false)).paths.has('cliff.wad'));
assert.throws(()=>P.inspect('con.bsp',map));assert.throws(()=>P.inspect('a.bsp',map.subarray(0,30)));
assert.throws(()=>P.inspect('bad/which.bsp',map));assert(P.inspect('kz_hb_rock_beta.bsp',map).warnings.some(s=>s.includes('批准')));
const ok={discord:'@wave_studio',resubmit:true,changes:'更新灯光\n修复落点',confirm:true};
const file=(name,data,rel='')=>({name,size:data.length,webkitRelativePath:rel,arrayBuffer:async()=>Uint8Array.from(data).buffer});
function make(tag,n,version=0){
 const b=Buffer.alloc(n);b.write(tag);b.writeInt32LE(version,4);return b
}
const w=make('WAD3',44,1);w.writeUInt32LE(12,8);
const wav=make('RIFF',48,40);wav.write('WAVE',8);
const tga=Buffer.alloc(21);tga[2]=2;tga[12]=tga[14]=1;tga[16]=24;
const sound=P.candidate(m,file('FLOW.WAV',wav));assert.equal(sound.path,'sound/cave/flow.wav');
const spr=P.candidate(m,file('spark.spr',make('IDSP',42,2),'sprites/cave/spark.spr'));
const mdl=P.candidate(m,file('beam.mdl',make('IDST',244,10),'cstrike/models/cave/beam.mdl'));
const extra=P.candidate(m,file('beamT.mdl',make('IDST',244,10),'my_pack/models/cave/beamT.mdl'));
assert.equal(extra.selected,false);assert.equal(extra.path,'models/cave/beamT.mdl');
const resources=[sound,spr,mdl,P.candidate(m,file('cliff.wad',w)),...[...m.paths.keys()].filter(p=>p.endsWith('.tga')).map(p=>P.candidate(m,file(p.split('/').pop(),tga)))];
assert(resources.every(r=>r.selected));assert.equal(P.plan(m,resources,ok).missing.length,0);
assert.equal(P.plan(m,[{...sound,selected:false}],ok).missing.length,10);
const amb=P.inspect('x.bsp',fixture('{"classname" "ambient_generic" "message" "cave2/flow.wav"}'));
assert.equal(P.candidate(amb,file('flow.wav',wav)),null);
assert.equal(P.candidate(m,file('other.mdl',wav)),null);
for(const path of ['../a.wad','/cliff.wad','c:/foo.wad','models/../a.mdl','models//a.mdl','models/con/a.mdl','models/../a.mdl','models/..\\a.mdl','sound/test/a.wav\nx','models/foo.exe.mdl','sound/evil.exe','gfx/spawn.tga','game.cfg','sound/f.mp3:arg','NUL.wad','models/.mdl','models/peach.spr']){
 assert(!P.valid(path),path);
 assert.equal(P.candidate(m,file(path.split('/').pop(),wav,'cstrike/'+path)),null,path)
}
for(const id of ['','🎤','@user\nother','foo@server','mail.example/','a','x..y'])assert.throws(()=>P.plan(m,[],{...ok,discord:id}),/Discord/);
assert.throws(()=>P.plan(m,[],{...ok,changes:''}),/重投/);
assert.throws(()=>P.plan(m,[],{...ok,confirm:false}),/核对/);
assert.throws(()=>P.plan(m,[sound,sound],ok),/重复/);
assert.throws(()=>P.plan(m,[{...sound,path:'sound/different.wav'}],ok),/路径/);
assert.throws(()=>P.plan(m,[{...sound,file:{...sound.file,size:300000000}}],ok),/300 MB/);
assert.throws(()=>P.checkHeader('sound/f.wav',make('MZ',32)),/文件头/);
assert.throws(()=>P.checkHeader('gfx/env/blue.tga',tga.subarray(0,20)),/文件头/);
P.checkHeader('sound/test/song.mp3',make('ID3',32));P.checkHeader('models/test/x01.mdl',make('IDSQ',76,10));
(async()=>{
 const a=await P.build(m,[...resources,extra],ok),z=R.openZip(new Uint8Array(await a.arrayBuffer()));
 assert.equal(a.size,P.plan(m,resources,ok).size);
 const paths=z.files.map(f=>f.p),get=p=>z.read(z.files.find(f=>f.p===p)),txt=async p=>new TextDecoder().decode(await get(p));
 assert.deepEqual(paths.slice(0,4),['maps/xy_cave.bsp','maps/xy_cave.res','author.txt','changes.txt']);
 assert.equal(paths.length,14);assert(!paths.includes(extra.path));
 assert.deepEqual(Buffer.from(await get(paths[0])),map);
 assert.deepEqual((await txt(paths[1])).trim().split('\r\n'),paths.slice(4));
 assert.equal(await txt('author.txt'),'Discord: wave_studio\r\n');
 assert.equal(await txt('changes.txt'),'更新灯光\r\n修复落点\r\n');
 for(const f of z.files)await z.read(f);
 const report=await R.analyze('xy_cave.zip',new Uint8Array(await a.arrayBuffer()));
 assert(report.root&&report.res&&report.discord);assert.deepEqual([...report.missing,...report.missingSky,...report.resMissing,...report.unlisted],[]);
 // A non-KZ package never requires or includes Discord or re-submission
 // details. Keep the same file validation, matching and ZIP size checks.
 const mode=P.inspect('de_hall_v2.bsp',fixture('{"classname" "info_player_start"}\n{"classname" "info_player_deathmatch"}'),false);
 assert(!mode.warnings.some(s=>/Discord|批准|投稿|起点|版本后缀|回血|计时|出生点/.test(s)));
 const basic=await P.build(mode,resources,{});
 const unpacked=R.openZip(new Uint8Array(await basic.arrayBuffer()));
 assert.deepEqual(unpacked.files.map(f=>f.p),['maps/de_hall_v2.bsp','maps/de_hall_v2.res',...paths.slice(4)]);
 assert.equal(basic.size,P.plan(mode,resources,ok).size);
 const genericMeta=await R.analyze('de_hall_v2.zip',new Uint8Array(await basic.arrayBuffer()),undefined,false);
 assert.equal(genericMeta.refCount,resources.length);
 assert(R.report(genericMeta).some(([label,line])=>label==='已查'&&line.includes('CT 出生点 1 个，T 出生点 1 个')));
 assert.deepEqual(Object.keys(P.plan(mode,[],ok).content),['maps/de_hall_v2.bsp','maps/de_hall_v2.res']);
 await assert.rejects(P.build(mode,[P.candidate(mode,file('flow.wav',make('MZ',50)))],{}),/文件头/);
 assert.throws(()=>P.plan(mode,[sound,sound],{}),/重复/);
 assert.throws(()=>P.plan(mode,[{...sound,file:{...sound.file,size:300000000}}],{}),e=>/300 MB/.test(e.message)&&!/Discord/.test(e.message));
 assert.throws(()=>P.plan(m,[],{}),/Discord/);
 const none=await P.build(m,[],{...ok,resubmit:false});
 assert.deepEqual(R.openZip(new Uint8Array(await none.arrayBuffer())).files.map(f=>f.p),paths.slice(0,3));
 await assert.rejects(P.build(m,[P.candidate(m,file('flow.wav',make('MZ',50)))],ok),/文件头/);
 await assert.rejects(P.build(m,[{...sound,file:{...sound.file,size:1}}],ok),/发生变化/);
 console.log('publish: BSP references, safe paths, explicit resources, header checks, ZIP size, author and resubmission round trip passed')
})().catch(e=>{console.error(e);process.exitCode=1});
