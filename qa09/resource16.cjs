// Run with unpackaged Electron and a locally built maccheck/runner.
// All selections, files and the remembered folder live in this temporary profile.
'use strict';
const {app,dialog}=require('electron'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {model,sprite,tga}=require('../assets.test.js');
const {KZRead:reader,K:studio}=require('../boot');
assert(!app.isPackaged);
const source=path.resolve(__dirname,'..'),dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'uks-resource16-'));
const home=path.join(dir,'maccheck'),desktop=path.join(dir,'desktop'),root=path.join(dir,'cstrike'),profile=path.join(dir,'profile');
fs.mkdirSync(home);fs.mkdirSync(desktop);fs.mkdirSync(profile);
for(const n of ['bridge.cjs','main.cjs','package.json','preload.cjs','uks.png'])fs.copyFileSync(path.join(source,'desktop',n),path.join(desktop,n));
fs.copyFileSync(path.join(source,'maccheck/runner'),path.join(home,'runner'));fs.chmodSync(path.join(home,'runner'),0o700);
fs.writeFileSync(path.join(home,'uks-preferences.json'),JSON.stringify({theme:'blue',skipWelcome:true,kzEnhanced:true,lookSensitivity:100,flightSpeed:480}));
app.setPath('userData',profile);app.commandLine.appendSwitch('enable-unsafe-swiftshader');
for(const k of Object.keys(process.env))if(/_API_KEY$/i.test(k))delete process.env[k];
const data=new Map([['models/test/a.mdl',model()],['sprites/test/s.spr',sprite()],['sound/test/w.wav',Buffer.from('52494646080000005741564500000000','hex')]]);
for(const side of ['lf','rt','bk','ft','up','dn'])data.set('gfx/env/fixture'+side+'.tga',tga());
for(const [name,bytes] of data){fs.mkdirSync(path.dirname(path.join(root,name)),{recursive:true});fs.writeFileSync(path.join(root,name),bytes)}
fs.writeFileSync(path.join(root,'models/test/bad.mdl'),'not a valid model');
fs.writeFileSync(path.join(dir,'outside.mdl'),model());
let hasLink=false;
try{fs.symlinkSync(path.join(dir,'outside.mdl'),path.join(root,'models/test/alias.mdl'));hasLink=true}catch{}
console.log('Disposable resource tests',dir);
const wait=n=>new Promise(r=>setTimeout(r,n));
let canceled=true,calls=0,target=null;
dialog.showSaveDialog=async()=>({filePath:target,canceled:!target});
dialog.showErrorBox=(a,b)=>{console.error(a,b);app.exit(1)};
dialog.showOpenDialog=async()=>{calls++;return {filePaths:canceled?[]:[root],canceled}};
setTimeout(()=>{console.error('Timed out');app.exit(2)},50000);
app.on('browser-window-created',(_e,w)=>{
 const c=w.webContents,errors=[],run=s=>c.executeJavaScript(s,true);
 c.on('console-message',e=>{if(e.level==='error'){errors.push(e.message);console.error(e.message,e.lineNumber)}});
 const until=async s=>{for(let i=0;i<140;i++){if(await run(s))return;await wait(40)}throw Error(s)};
 c.once('did-finish-load',async()=>{
  try{
   await until("!!window.UKS?.Resource16");await wait(300);
   await run(`if($('welcomeDialog').open)$('welcomeEnter').click();
    window.ref16=UKS.Resource16;window.a16=UKS.AssetView;
    window.loadRes16=(include=true)=>{
     const d=[IO.ent()];Build.fill(d,[0,0,0,64,96,32],'KB_TILE');
     if(include){
      d[0].kv.skyname='fixture';
      d.push(Build.point('cycler_sprite',[0,8,48],{model:'models/test/a.mdl'}));
      d.push(Build.point('env_sprite',[20,20,44],{model:'sprites/test/s.spr'}));
      d.push(Build.point('ambient_generic',[36,24,46],{message:'test/w.wav'}));
      d.push(Build.point('ambient_generic',[46,40,48],{message:'test/missing.wav'}));
      d.push(Build.point('cycler_sprite',[52,40,48],{model:'models/test/bad.mdl'}))
     }
     UKS.importContent([{name:'fixture.map',bytes:new TextEncoder().encode(IO.rawMap(d))}],true);
     window.beforeRes16=UKS.project()
    };
    loadRes16();a16.open();true`);
   await wait(240);
   await run("$('bresourcePick16').click();true");await wait(180);
   assert.equal(calls,1);assert(await run('!ref16.state.configured'));
   canceled=false;
   await run("$('bresourceRemember16').click();$('bresourcePick16').click();true");
   await until("ref16.state.configured&&!ref16.state.busy&&ref16.state.found===9");
   assert(await run("ref16.state.remember&&ref16.state.total===11&&ref16.state.issues.length===2&&a16.info().count===8&&a16.info().sky&&a16.info().seenCount===2"));
   assert(await run("$('bresourceMissing16').textContent.includes('test/missing.wav')&&$('bresourceMissing16').textContent.includes('bad.mdl')"));
   assert(await run('beforeRes16===UKS.project()'));assert.equal(calls,2);
   const cfg=path.join(profile,'uks-resources.json');
   assert.equal(JSON.parse(fs.readFileSync(cfg,'utf8')).directory,fs.realpathSync(root));
   assert(await run("uksDesktop.assetBatch(['../outside.mdl','models/test/../a.mdl','models/test/movie.exe','C:/test.wad','sound/data.txt','models/test/alias.mdl']).then(r=>r.rows.every(x=>x.issue&&!x.bytes))"));
   const paths=[...data.keys(),'models/test/bad.mdl','sound/test/missing.wav'];
   const pack=await run(`(async()=>{const meta={info:{sky:'fixture'},paths:new Map(${JSON.stringify(paths)}.map(p=>[p,p])),names:new Map()};
    const files=await ref16.files(meta);return files.map(f=>{const c=Publish.candidate(meta,f);return [c.path,f.size,c.selected]})})()`);
   assert.deepEqual(pack,[...data].map(([p,b])=>[p,b.length,true]));
   // Same file name elsewhere must not leak into the exported map.
   const asJs=b=>`Uint8Array.from(atob('${Buffer.from(b).toString('base64')}'),x=>x.charCodeAt(0))`;
   const other=Buffer.from(model());other[8]=88;
   await run(`$('bmodal').close();a16.load([
    {name:'models/test/a.mdl',bytes:${asJs(other)}},
    {name:'models/unrelated/a.mdl',bytes:${asJs(model())}},
    {name:'sound/else/missing.wav',bytes:${asJs(data.get('sound/test/w.wav'))}}
   ]).then(()=>true)`);
   const openExport=async()=>{
    await run("$('bfileMenu16').click();$('bportable165').click();true");
    await until("$('bportableStatus165')?.textContent.includes('已选')")
   };
   const saveExport=async name=>{
    target=path.join(dir,name+'.zip');
    await run("$('bportableSave165').click();true");await until("!$('bmodal').open");
    assert(fs.existsSync(target));
    const zip=reader.openZip(fs.readFileSync(target)),content={};
    for(const item of zip.files)content[item.p]=Buffer.from(await zip.read(item));
    target=null;return content
   };
   await openExport();
   assert(await run("$('bportableSave165').disabled&&$('bportableIssues165').textContent.includes('test/missing.wav')&&$('bportableIssues165').textContent.includes('bad.mdl')&&!!$('bportableList165').querySelector('select')"));
   await run("window.resolve165=()=>{const p=$('bportableList165').querySelector('select');p.value='0';p.dispatchEvent(new Event('change'));$('bportableConfirm165').click();return !$('bportableSave165').disabled};resolve165()");
   await run("$('bportableSave165').click();true");await until("$('berror').textContent.includes('取消')");
   assert(await run("$('bmodal').open&&beforeRes16===UKS.project()"));
   const first=await saveExport('transport');
   assert.deepEqual(Object.keys(first).sort(),['fixture.uks.json','UKS-Resources.txt',...data.keys()].sort());
   assert.deepEqual(first['models/test/a.mdl'],other);
   const report=first['UKS-Resources.txt'].toString('utf8');
   assert(report.includes('test/missing.wav')&&report.includes('同路径')&&report.includes('预览库')&&!report.includes(dir));
   for(const [name,bytes] of data)if(name!=='models/test/a.mdl')assert.deepEqual(first[name],bytes);
   assert(await run('beforeRes16===UKS.project()'));
   await run("loadRes16(false);true");await wait(260);
   assert(await run('a16.info().count===0&&!a16.info().sky&&ref16.state.total===0'));
   await run("loadRes16();true");await until('ref16.state.found===9&&a16.info().count===8');
   assert(await run('beforeRes16===UKS.project()'));
   fs.unlinkSync(path.join(root,'models/test/a.mdl'));
   await run("ref16.scan().then(()=>true)");
   assert(await run("a16.info().count===7&&ref16.state.found===8&&ref16.state.issues.some(x=>x.includes('/a.mdl'))"));
   await run("a16.open();$('bresourceClear16').click();true");await until('!ref16.state.configured&&!ref16.state.busy');
   assert(!fs.existsSync(cfg));
   assert(await run('a16.info().count===0&&beforeRes16===UKS.project()'));
   // Simulate transfer to a computer without the source folder. The ZIP reader
   // must derive the allowlist from the actual project, ignoring extra files.
   await run("$('bmodal').close();loadRes16(false);true");
   const upload=async bytes=>run(`UKS.ArchiveView.load(new File([${asJs(bytes)}],'portable.zip')).then(()=>true)`);
   const fork=async content=>Buffer.from(await studio.zip(content).arrayBuffer());
   await upload(await fork({...first,'models/not-used.mdl':model(),'sound/nope.wav':data.get('sound/test/w.wav')}));
   assert(await run("$('barchiveAssets').checked&&$('barchivePortable165').textContent.includes('test/missing.wav')"));
   await run("$('barchiveApply').click();true");await until("!$('bmodal').open&&a16.info().count===9");
   assert(await run("a16.info().sky&&a16.info().seenCount===2&&!a16.local165('sound/nope.wav')&&a16.local165('models/test/a.mdl')[8]===88"));
   await until("!ref16.state.busy&&ref16.state.found===9&&ref16.state.issues.length===2");
   assert(await run(`(async()=>{
    const content=new TextEncoder().encode(UKS.project());
    for(const assets of [
     [{p:'models/test/a.mdl',size:64*1024*1024+1}],
     Array.from({length:1025},(_,i)=>({p:'models/'+i+'.mdl',size:1})),
     Array.from({length:3},(_,i)=>({p:'models/'+i+'.mdl',size:64*1024*1024}))
    ]){
     try{await ref16.restore({},content,{assets,bytes:20});return false}catch(e){if(!e.message.includes('选择超限'))throw e}
    }
    return true
   })()`));
   assert(await run(`ref16.files({info:{sky:'fixture'},paths:new Map(${JSON.stringify([...data.keys()])}.map(p=>[p,p]))}).then(x=>x.length===9)`));
   assert.equal(calls,2);
   await openExport();await run("$('bportableConfirm165').click();true");
   const second=await saveExport('fresh');
   for(const p of data.keys())assert.deepEqual(second[p],first[p]);
   await run("loadRes16();true");await wait(120);
   assert(await run("a16.info().count===0&&!a16.local165('models/test/a.mdl')"));
   await run("$('bundo').click();true");await wait(180);
   assert(await run("a16.info().count===9&&a16.local165('models/test/a.mdl')[8]===88"));
   await run("window.cleanBefore165=UKS.project();true");
   await upload(await fork({...first,'models/test/a.mdl':Buffer.from('invalid')}));
   await run("$('barchiveApply').click();true");
   await until("$('berror').textContent.includes('格式不匹配')");
   assert(await run("$('bmodal').open&&cleanBefore165===UKS.project()&&a16.info().count===9"));
   await run("$('barchiveAssets').click();$('barchiveApply').click();true");
   await until("!$('bmodal').open&&a16.info().count===0");
   // Opening an ordinary ZIP keeps its original opt-in behaviour.
   await upload(await fork({'another.uks.json':first['fixture.uks.json'],'models/test/a.mdl':model()}));
   assert(await run("!$('barchiveAssets').checked&&!$('barchivePortable165')"));
   await run("$('bmodal').close();true");
   // Embedded skies travel both as an editable recipe and six standalone TGA files.
   await run("loadRes16(false);$('bsky16').click();true");
   await until("!!$('bsky16Apply')&&!$('bsky16Apply').disabled");
   await run("$('bsky16Name').value='carry_dawn';$('bsky16Apply').click();true");
   await until("UKS.doc[0].kv.skyname==='carry_dawn'");
   await openExport();
   assert(await run("!$('bportableSave165').disabled&&$('bportableList165').querySelectorAll('input').length===6&&$('bportableConfirm165').parentElement.hidden"));
   const embedded=await saveExport('sky');
   assert.equal(Object.keys(embedded).length,8);
   const savedProject=JSON.parse(embedded['fixture.uks.json'].toString('utf8'));
   for(const [idx,side] of ['rt','lf','bk','ft','up','dn'].entries()){
    const tga=embedded['gfx/env/carry_dawn'+side+'.tga'];
    assert.equal(tga.length,18+256*256*3);assert.equal(tga.toString('base64'),savedProject.meta.sky16.images[idx])
   }
   await run("loadRes16(false);true");
   // The project may change while the preview dialog is open. Reject stale saves.
   await openExport();await run("loadRes16();$('bportableSave165').click();true");
   assert(await run("$('bmodal').open&&$('berror').textContent.includes('更换')"));
   await run("$('bmodal').close();true");
   assert.deepEqual(errors,[]);
   console.log('PASS portable ZIP export, selection, conflict, cancel, restore without directory, direct sounds, isolation, undo, invalid input, standard archive and native resource directory, cancel/remember/unlink, exact references, clean project changes, static preview, missing and corrupt assets, package candidates, link test',hasLink);
   w.destroy();app.exit(0)
  }catch(err){console.error(err,await run("[UKS?.Resource16?.state,UKS?.AssetView?.info(),$('bmsg')?.textContent,$('berror')?.textContent]").catch(()=>null));w.destroy();app.exit(1)}
 });
});
require(path.join(desktop,'main.cjs'));
