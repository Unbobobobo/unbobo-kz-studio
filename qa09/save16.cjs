// Run with an unpackaged Electron and the local Go maccheck/runner.
// All native dialogs and project writes target a fresh temporary directory.
'use strict';
const {app,dialog}=require('electron'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
assert(!app.isPackaged);
const root=path.resolve(__dirname,'..'),dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'uks-save16-'));
const home=path.join(dir,'maccheck'),desktop=path.join(dir,'desktop');
fs.mkdirSync(home);fs.mkdirSync(desktop);
const game=path.join(home,'game');
fs.mkdirSync(path.join(game,'cstrike','maps'),{recursive:true});
fs.writeFileSync(path.join(home,'paths.ini'),'HalfLife='+game+'\n');
for(const n of ['bridge.cjs','main.cjs','package.json','preload.cjs','uks.png'])fs.copyFileSync(path.join(root,'desktop',n),path.join(desktop,n));
fs.copyFileSync(path.join(root,'maccheck/runner'),path.join(home,'runner'));fs.chmodSync(path.join(home,'runner'),0o700);
fs.writeFileSync(path.join(home,'uks-preferences.json'),JSON.stringify({theme:'green',skipWelcome:true,kzEnhanced:true,lookSensitivity:110,flightSpeed:600}));
app.setPath('userData',path.join(dir,'profile'));app.commandLine.appendSwitch('enable-unsafe-swiftshader');
for(const k of Object.keys(process.env))if(/_API_KEY$/i.test(k))delete process.env[k];
console.log('Disposable save tests',dir);
const a=path.join(dir,'主地图.uks.json'),b=path.join(dir,'saved.uks.json'),f=path.join(dir,'opened.uks.json');
const wait=n=>new Promise(r=>setTimeout(r,n));
let target=a,calls=0;
dialog.showErrorBox=(a,b)=>{console.error(a,b);app.exit(1)};
dialog.showSaveDialog=async()=>{calls++;return {filePath:target,canceled:!target}};
setTimeout(()=>{console.error('Timed out');app.exit(2)},55000);
app.on('browser-window-created',(_e,w)=>{
 const c=w.webContents,errors=[],run=s=>c.executeJavaScript(s,true);
 c.on('console-message',e=>{if(e.level==='error'){errors.push(e.message);console.error(e.message,e.lineNumber)}});
 const until=async s=>{for(let i=0;i<160;i++){if(await run(s))return;await wait(35)}throw Error(s)};
 const save=async(as=false)=>{
  await run(`$('bmsg').textContent='';$('bperspective').focus();document.dispatchEvent(new KeyboardEvent('keydown',{key:'s',ctrlKey:true,shiftKey:${as},bubbles:true,cancelable:true}));true`);
  await until("$('bmsg').textContent!==''")
 };
 const read=n=>fs.readFileSync(n,'utf8');
 c.once('did-finish-load',async()=>{
  try{
   await until("!!window.UKS&&!!window.uksDesktop");
   await wait(350);
   await run(`if($('welcomeDialog').open)$('welcomeEnter').click();
    window.load16=name=>{const doc=[IO.ent()];Build.fill(doc,[0,0,0,64,64,32],'KB_TILE');
     UKS.importContent([{name:name+'.map',bytes:new TextEncoder().encode(IO.rawMap(doc))}],true)};
    window.dup16=()=>{UKS.choose(0);$('bdup').click()};
    window.dirty16=()=>$('bfileName').textContent.includes('•');
    load16('first');true`);
   assert(await run('dirty16()'));
   await save();assert.equal(calls,1);assert.equal(read(a),await run('UKS.project()'));assert(await run('!dirty16()'));
   await run('dup16();true');await save();assert.equal(calls,1);assert.equal(read(a),await run('UKS.project()'));
   const original=read(a);
   await run('dup16();true');target='';await save(true);assert.equal(calls,2);
   assert.equal(read(a),original);assert(await run("dirty16()&&$('bmsg').textContent.includes('取消')"));
   target=b;await save(true);assert.equal(calls,3);assert.equal(read(b),await run('UKS.project()'));assert.equal(read(a),original);
   await run('dup16();true');await save();assert.equal(calls,3);assert.equal(read(b),await run('UKS.project()'));
   fs.writeFileSync(b,'edited elsewhere');
   await run('dup16();true');await save();assert.equal(calls,3);assert.equal(read(b),'edited elsewhere');
   assert(await run("dirty16()&&$('bmsg').textContent.includes('外部')"));
   target=path.join(dir,'absent','save.uks.json');await save(true);
   assert(await run("dirty16()&&$('bmsg').textContent.includes('未写入')"));
   target=path.join(dir,'other.uks.json');await save(true);
   const recovery=target;assert.equal(read(recovery),await run('UKS.project()'));
   const state=await run('UKS.project()');
   await run("load16('second');true");target='';await save();assert.equal(calls,6);
   assert.equal(read(recovery),state);
   await run("$('bundo').click();true");assert.equal(await run('UKS.project()'),state);await run('dup16();true');await save();
   assert.equal(calls,6);assert.equal(read(recovery),await run('UKS.project()'));
   fs.writeFileSync(f,original);
   // Ask Chromium to select the fixture through the real file input, not a synthetic File.
   c.debugger.attach();await c.debugger.sendCommand('DOM.enable');
   const {root:tree}=await c.debugger.sendCommand('DOM.getDocument');
   const {nodeId}=await c.debugger.sendCommand('DOM.querySelector',{nodeId:tree.nodeId,selector:'#bfiles'});
   await c.debugger.sendCommand('DOM.setFileInputFiles',{nodeId,files:[f]});c.debugger.detach();
   await until("!dirty16()&&UKS.items.length===2");
   await run('dup16();true');await save();
   assert.equal(calls,6);assert.equal(read(f),await run('UKS.project()'));
   fs.unlinkSync(f);await run('dup16();true');await save();
   assert.equal(calls,6);assert(!fs.existsSync(f));assert(await run('dirty16()'));
   await run("UKS.Backup.flush('edit',true).then(()=>true)");
   const list=await run("UKS.Backup.list()");assert(list.length>0);
   const stored16=await run('UKS.project()');
   assert.deepEqual(JSON.parse(read(path.join(home,'recovery',list[0].ID))),JSON.parse(stored16));
   // A recovered project is independent of the original save handle. The
   // unsaved map it replaces must stay available through both history and backup.
   const scratch16=await run("load16('scratch');UKS.project()");
   assert.notEqual(scratch16,stored16);
   await run(`UKS.Backup.recover(${JSON.stringify(list[0])}).then(()=>true)`);
   assert.equal(await run('UKS.project()'),stored16);
   assert(await run("dirty16()&&$('bmsg').textContent.includes('已恢复')"));
   const scratchBackup=(await run("UKS.Backup.list()")).find(e=>e.Kind==='edit'&&e.Name==='scratch');
   assert(scratchBackup);
   assert.deepEqual(JSON.parse(read(path.join(home,'recovery',scratchBackup.ID))),JSON.parse(scratch16));
   const dialogsBefore=calls;target='';await save();
   assert.equal(calls,dialogsBefore+1);assert(!fs.existsSync(f));
   assert(await run("dirty16()&&$('bmsg').textContent.includes('取消')"));
   assert.equal(await run("$('bundo').click();UKS.project()"),scratch16);
   assert.equal(await run("$('bredo').click();UKS.project()"),stored16);
   const encoded=await run("Studio.bytesTo64(Studio.wad([TexLab.rename(Starter.library()[0],'UKS_FRESH16')]))");
   fs.writeFileSync(path.join(game,'cstrike','test.wad'),Buffer.from(encoded,'base64'));
   await run(`(()=>{const d=[IO.ent()];Build.fill(d,[0,0,0,96,96,48],'UKS_FRESH16');
    UKS.importContent([{name:'texture.map',bytes:new TextEncoder().encode(IO.rawMap(d))}],true);
    window.beforeMatch16=UKS.project();return true})()`);
   assert(await run("!JSON.parse(UKS.project()).library"));
   await run("UKS.resolveLocal().then(()=>true)");
   assert(await run("!!JSON.parse(UKS.project()).library&&$('bmsg').textContent.includes('匹配')"));
   assert(await run("$('bundo').click();UKS.project()===beforeMatch16"));
   assert(await run("$('bredo').click();!!JSON.parse(UKS.project()).library"));
   assert(!fs.readdirSync(dir).some(n=>n.endsWith('.tmp')));
   assert.deepEqual(errors,[]);
   console.log('PASS native first save, quick save, cancel, save as, external change and deletion, write failure, undo binding, file import, backup recovery and save isolation, WAD match undo / redo');
   w.destroy();app.exit(0)
  }catch(err){console.error(err,await run("[$('bmsg')?.textContent,$('berror')?.textContent,$('bfileName')?.textContent,document.querySelector('dialog[open]')?.id]").catch(()=>null));w.destroy();app.exit(1)}
 });
});
require(path.join(desktop,'main.cjs'));
