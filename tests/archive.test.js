'use strict';
// node tests/archive.test.js  —  Node.js 22+ with deflate-raw support.
const fs=require('node:fs'),assert=require('node:assert/strict'),zlib=require('node:zlib');
const {K:S,IO:I,Build:B}=require('../boot');
const R=new Function(fs.readFileSync('web/core/archive.js','utf8')+'\nreturn KZRead')();
const make=async files=>new Uint8Array(await S.zip(files).arrayBuffer());
function bspFixture(withEnv=false){
 const ent=Buffer.from('{\n"classname" "worldspawn"\n'+(withEnv?'"skyname" "coast"\n"wad" "C:\\build\\cliffs.wad;"\n':'')+'}\n'+
  '{"classname" "info_player_start"}\n'.repeat(16)+
  '{"classname" "func_button" "target" "counter_start"}\n'+
  '{"classname" "func_button" "target" "counter_off"}\n'+
  '{"classname" "func_door" "lip" "0" "angles" "90 0 0"}\n'+
  '{"classname" "ambient_generic" "message" "demo/water.wav"}\n\0');
 const b=Buffer.alloc(124+ent.length+20+8+64+(withEnv?48:0));
 b.writeInt32LE(30,0);b.writeInt32LE(124,4);b.writeInt32LE(ent.length,8);ent.copy(b,124);
 const at=124+ent.length;
 for(const [k,start,size] of [[7,at,20],[9,at+20,8],[14,at+28,64]]){
  b.writeInt32LE(start,4+k*8);b.writeInt32LE(size,8+k*8)
 }
 if(withEnv){
  const tex=at+92;
  b.writeInt32LE(tex,20);b.writeInt32LE(48,24);b.writeInt32LE(1,tex);b.writeInt32LE(8,tex+4)
 }
 return b
}
function deflate(name,bytes){
 const src=Buffer.from(bytes),raw=zlib.deflateRawSync(src),n=Buffer.from(name);
 const header=Buffer.alloc(30),entry=Buffer.alloc(46),end=Buffer.alloc(22);
 const crc=zlib.crc32(src);
 header.writeUInt32LE(0x04034b50);header.writeUInt16LE(8,8);header.writeUInt32LE(crc,14);
 header.writeUInt32LE(raw.length,18);header.writeUInt32LE(src.length,22);header.writeUInt16LE(n.length,26);
 entry.writeUInt32LE(0x02014b50);entry.writeUInt16LE(8,10);entry.writeUInt32LE(crc,16);
 entry.writeUInt32LE(raw.length,20);entry.writeUInt32LE(src.length,24);entry.writeUInt16LE(n.length,28);
 end.writeUInt32LE(0x06054b50);end.writeUInt16LE(1,8);end.writeUInt16LE(1,10);
 end.writeUInt32LE(entry.length+n.length,12);end.writeUInt32LE(header.length+n.length+raw.length,16);
 return new Uint8Array(Buffer.concat([header,n,raw,entry,n,end]))
}
(async()=>{
 const doc=[I.ent()];B.fill(doc,[0,0,0,128,128,32]);
 const project=JSON.stringify({editor:'UKS',schemaVersion:2,source:I.rawMap(doc),name:'test'});
 const route=JSON.stringify(S.initial()),wad=S.wad([S.lib([10,11,12]).find(t=>t.name==='KB_TILE')]);
 const archive=await make({'maps/demo.map':I.signed(doc).text,'demo.uks.json':project,'studio.wad':wad,'route.json':route,
  'bad.json':'{}','README.txt':'Discord: studio_test','models/only.mdl':new Uint8Array([0]),'maps/demo.bsp':bspFixture(),
  'maps/demo.res':'sound/demo/water.wav\nmodels/only.mdl','this-does-nothing.exe':'ignored'});
 const zip=R.openZip(archive),cat=await R.catalog(zip);
 assert.deepEqual(cat.source.map(x=>x.p),['demo.uks.json','route.json','maps/demo.map']);
 assert.equal(cat.wads.length,1);assert.equal(cat.bsps.length,1);assert.equal(cat.assets.length,1);
 const {files,preview}=await R.bundle(zip,cat.source[2],cat.wads,cat.assets);
 assert.equal(files.length,2);assert.equal(preview[0].name,'models/only.mdl');
 assert.equal(I.parseFile(files[0].name,files[0].bytes).count,1);assert.equal(I.readWAD(files[1].bytes).items[0].name,'KB_TILE');
 const summary=await R.inspect(zip,cat.bsps[0]);
 assert.equal(summary.ct,16);assert.equal(summary.starts,1);assert.equal(summary.ends,1);assert.equal(summary.zero.length,1);
 assert.ok(summary.discord&&summary.res&&summary.root);assert.deepEqual(summary.resMissing,['sound/demo/water.wav']);
 assert.ok(R.report(summary).some(([k,t])=>t.includes('lip 0')));
 const standalone=await R.analyze('demo.bsp',bspFixture());assert.ok(standalone.single);assert.equal(standalone.clip,1);
 const water='sound/demo/water.wav',rock='models/demo/rock.mdl',spr='sprites/demo/glow.spr';
 const asRes=(s,opt)=>R.checkRes('demo.res',Buffer.from(s),opt);
 const rendered=(info,full=false)=>R.report(info,full).map(row=>row.join(' ')).join('\n');
 // Ordinary CS reports still check RES paths and both team spawns. No
 // contact files need to be opened, even when a submission TXT is present.
 const generic=await R.inspect({...zip,read(f,...args){assert(!/\.txt$/i.test(f.p));return zip.read(f,...args)}},cat.bsps[0],undefined,false);
 assert.equal(generic.discord,false);
 assert.deepEqual(generic.resMissing,['sound/demo/water.wav']);
 const kzWords=/Discord|投稿|社区|计时|counter_start|补血|回程|mpbhops|获准|专属子目录|捷径|通关录像/;
 for(const a of [generic,await R.analyze('plain.bsp',bspFixture(),undefined,false),await R.analyze('plain.zip',archive,undefined,false)]){
   for(const full of [true,false]){
    const txt=rendered(a,full);
    assert.match(txt,/CT 出生点 16 个，T 出生点 0 个/);
    assert.match(txt,/光照数据/);
    assert.doesNotMatch(txt,kzWords)
   }
 }
 assert.match(rendered(generic),/sound\/demo\/water.wav/);
 assert.match(rendered(summary),/Discord/);
 const ordinaryRes=await R.analyze('plain.res',Buffer.from('models/only.mdl\nmodels/only.mdl'),undefined,false);
 assert.equal(ordinaryRes.problems,1);assert.equal(ordinaryRes.duplicate,1);
 assert.doesNotMatch(rendered(ordinaryRes),kzWords);
 assert.match(rendered(ordinaryRes),/重复/);
 const clean=await R.analyze('demo.RES',Buffer.from('// header\r\n"'+water+'" // audio\r\n; comment\r\n'+rock+' ; rock\r\n'));
 assert.ok(clean.resOnly);assert.equal(clean.name,'demo');assert.equal(clean.problems,0);assert.deepEqual(clean.refs,[water,rock]);
 assert.equal(clean.compared,false);assert.deepEqual(clean.resMissing,[]);assert.match(rendered(clean),/无法核验文件是否存在/);
 assert.match(rendered(asRes('// empty\n')),/清单为空/);
 assert.match(rendered(asRes('\ufeff'+water)),/UTF-8 BOM/);
 const wide=R.checkRes('demo.res',Buffer.from('\ufeff'+water,'utf16le'));
 assert.equal(wide.encoding,'UTF-16 LE');assert.deepEqual(wide.refs,[water]);assert.match(rendered(wide),/另存为/);
 assert.match(rendered(asRes(Buffer.from([0x81]))),/无法识别文本编码/);
 assert.match(rendered(asRes(Buffer.from([0xd6,0xd0]))),/GB18030/);
 assert.match(rendered(asRes('a\0b')),/空字节/);
 const dupRes=asRes([water,'',water.toUpperCase(),rock.replaceAll('/','\\'),'wrong/rock.mdl','models/rock.mdl','"oops'].join('\n'));
 assert.equal(dupRes.duplicate,1);assert.equal(dupRes.refCount,4);
 for(const msg of [/第 3 行.*第 1 行重复.*大小写/,/第 4 行.*正斜杠/,/第 5 行.*建议使用 models/,/专属子目录/,/引号/])assert.match(rendered(dupRes),msg);
 for(const invalidPath of ['../a.mdl','C:/outside.mdl','/outside.mdl','sound/demo/../a.wav','models/a//b.mdl','models/con/a.mdl','models/a?.mdl','bad.exe','bad.cfg','maps/demo.bsp']){
   assert.equal(asRes(invalidPath).refCount,0,invalidPath)
 }
 assert.throws(()=>asRes(' '.repeat(R.RES_LIMIT+1)),/2 MiB/);
 assert.equal(asRes('\r\n'.repeat(32768)).refCount,0);
 assert.throws(()=>asRes('\n'.repeat(32768)+water),/32768/);
 assert.throws(()=>asRes(water,{paths:Array(15001).fill(water)}),/15000/);
 const folder=asRes([water,rock].join('\n'),{paths:[water.toUpperCase(),spr],bspName:'other.bsp',bsp:standalone});
 assert.deepEqual(folder.resMissing,[rock]);assert.deepEqual(folder.unlisted,[spr]);assert.deepEqual(folder.bspNotListed,[]);
 assert.equal(folder.caseMismatch.length,1);assert.match(rendered(folder),/不同名/);assert.match(rendered(folder),/WATER.WAV/);
 const precise=asRes(water,{paths:[water],bspName:'demo.bsp',bsp:standalone});
 assert.match(rendered(precise),/大小写一致/);assert.doesNotMatch(rendered(precise),/无法核验|未提供 BSP/);
 const loose=asRes(water,{names:['water.wav']});assert.deepEqual(loose.matchedLoose,[water]);assert.match(rendered(loose),/目录未验证/);
 assert.deepEqual(asRes(water,{names:['water.wav','WATER.WAV']}).ambiguous,[water]);
 assert.equal(asRes(water+'\nsound/another/water.wav',{names:['water.wav']}).ambiguous.length,2);
 const different=asRes(water.toUpperCase(),{bspName:'Demo.bsp',bsp:standalone});
 assert.match(rendered(different),/名称大小写不一致/);assert.match(rendered(different),/BSP 与 RES 引用大小写不同/);
 const env=asRes(water+'\ngfx/env/coastup.tga',{bspName:'demo.bsp',bsp:R.bsp(bspFixture(true))});
 assert.equal(env.skyNotListed.length,5);assert.deepEqual(env.wadNotListed,['cliffs.wad']);
 assert.match(rendered(env),/候选 WAD/);assert.doesNotMatch(rendered(env),/C:\\build/);
 const otherZip=await R.analyze('wrong.zip',await make({'maps/demo.bsp':bspFixture(),'demo.res':rock,[water]:'music',[rock.toUpperCase()]:'model'}));
 assert.equal(otherZip.res,false);assert.equal(otherZip.resCheck.file,'demo.res');assert.deepEqual(otherZip.resCheck.bspNotListed,[water]);
 assert.deepEqual(otherZip.caseMismatch,[rock]);assert.deepEqual(otherZip.unlisted,[water]);
 assert.match(rendered(otherZip),/候选清单/);assert.match(rendered(otherZip),/BSP 引用未列入 RES/);
 const noRes=await R.analyze('missing.zip',await make({'maps/demo.bsp':bspFixture(),[water]:'music'}));
 assert.equal(noRes.resCheck,null);assert.match(rendered(noRes),/未找到 maps\/demo.res/);
 const exportCheck=asRes(Array.from({length:20},(_,i)=>'sound/demo/'+i+'.wav').join('\n'),{paths:[]});
 assert.doesNotMatch(rendered(exportCheck),/demo\/19\.wav/);assert.match(rendered(exportCheck,true),/demo\/19\.wav/);
 console.log('RES audit: text, line numbers, encodings, paths, folders, BSP references and ZIP checks passed');
 const deflated=deflate('demo.uks.json',project),d=R.openZip(deflated);
 assert.equal(new TextDecoder().decode(await d.read(d.files[0])),project);
 const c=new AbortController();c.abort();await assert.rejects(d.read(d.files[0],1e6,c.signal),{name:'AbortError'});
 await assert.rejects(d.read(d.files[0],32),/上限/);
 for(const path of ['../escape.map','C:/outside.map','a/../../outside.map','/outside.map','a\\..\\b.bsp']){
   const bin=await make({[path]:'X'});assert.throws(()=>R.openZip(bin),/路径/)
 }
 const dup=await make({'a.MAP':'1','A.map':'2'});assert.throws(()=>R.openZip(dup),/重名/);
 const damaged=archive.slice(),p=cat.source[0];damaged[p.start]^=1;
 const damagedZip=R.openZip(damaged);await assert.rejects(damagedZip.read(damagedZip.files.find(f=>f.p===p.p)),/CRC/);
 const invalid=await make({'broken.uks.json':'{}'}),z=R.openZip(invalid);await assert.rejects(R.bundle(z,z.files[0]),/JSON/);
 const malformed=deflated.slice(),view=new DataView(malformed.buffer),cd=view.getUint32(malformed.length-6,true);
 view.setUint32(22,2,true);view.setUint32(cd+24,2,true);const small=R.openZip(malformed);await assert.rejects(small.read(small.files[0]),/解压/);
 assert.throws(()=>R.bsp(new Uint8Array(8)),/v30/);
 const self='../../review/devtest.zip';
 if(fs.existsSync(self)){
   const sample=await R.analyze('real.zip',new Uint8Array(fs.readFileSync(self)));
   assert.ok(sample.discord&&sample.res&&sample.root);assert.equal(sample.clip,1895);assert.equal(sample.faces,729);
   console.log('VHLT BSP + DEFLATE ZIP passed')
 }
 console.log('UKS archive checks passed')
})().catch(e=>{console.error(e.stack);process.exitCode=1});
