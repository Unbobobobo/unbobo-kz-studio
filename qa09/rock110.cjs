// Run node make.js, then use Electron to run this file from a development checkout.
// This checks the generated local editor with synthetic user actions and no vendor API.
'use strict';
const {app,BrowserWindow}=require('electron'),path=require('path'),fs=require('fs'),assert=require('node:assert/strict');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const folder=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'uks-rock-studio-'));
app.setPath('userData',path.join(folder,'profile'));
console.log('Temporary smoke test output',folder);
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
setTimeout(()=>{console.log('Timeout');app.exit(2)},45000);
app.whenReady().then(async()=>{
 const w=new BrowserWindow({show:false,width:1024,height:640,useContentSize:true,webPreferences:{backgroundThrottling:false}}),c=w.webContents;
 const failures=[];
 c.session.webRequest.onBeforeRequest((details,callback)=>{
  const cancel=/^https?:/.test(details.url);if(cancel)failures.push('unexpected web request');callback({cancel})
 });
 c.on('console-message',e=>{if(e.level==='error'){console.error(e.message,e.lineNumber);failures.push(e.message)}});
 const run=s=>c.executeJavaScript(s,true),snap=async name=>{await wait(250);fs.writeFileSync(path.join(folder,name+'.png'),(await c.capturePage()).resize({width:1024}).toPNG())};
 try{
 await w.loadFile(path.resolve(__dirname,'../UKS.html'));await wait(500);
 await run("if($('welcomeDialog').open)$('welcomeEnter').click();document.documentElement.dataset.theme='light';window.initial=UKS.project();$('brockify').click();true");
 await wait(350);
 console.log(await run("[$('brockStats')?.textContent,$('brockNotice')?.textContent,$('bmsg').textContent,document.querySelector('.rkMode')?.textContent,document.querySelector('#bmodal').offsetWidth,document.querySelector('#bmodal').offsetHeight]"));
 await snap('studio');
 const check=async label=>{
  const result=await run("({err:$('berror').textContent,stat:$('brockStats').textContent,note:$('brockNotice').textContent,disabled:$('brockApply').disabled,width:$('bmodal').scrollWidth-$('bmodal').clientWidth,height:$('bmodal').scrollHeight-$('bmodal').clientHeight,stable:UKS.project()===initial,render:document.querySelector('.rkMode')?.textContent})");
  console.log(label,result);
  assert(!result.err&&!result.width&&!result.height&&result.stable&&!result.disabled);
  assert(result.render==='贴图预览'||result.render==='近似色预览');
 };
 await check('demo');
 for(const style of ['broken','layered','chunk','cliff']){
  await run("document.querySelector('[data-rock-style="+style+"]').click();true");
  await wait(120);await check(style);if(style==='cliff')await snap('cliff');
 }
 const pixels=()=>run("$('brockPreview').toDataURL().length");
 const after=await pixels();
 await run("$('brockBefore').click();true");await snap('before');
 assert.notEqual(after,await pixels(),'comparing the original must redraw the preview');
 await run("$('brockBefore').click();$('brockWire').click();$('brockProtect').click();true");await wait(200);
 assert(await run("$('brockApply').disabled&&UKS.project()===initial"));
 await run("$('brockProtect').click();$('brockTexture').value='UKS_SANDSTONE';$('brockTexture').dispatchEvent(new Event('change'));$('brockSeed').value='2026';$('brockSeed').dispatchEvent(new Event('input'));true");await wait(200);
 await check('demo2');await snap('sandstone');
 await run("$('brockApply').click();true");await wait(200);
 console.log(await run("[$('bmsg').textContent,UKS.selected().length]"));
 assert(await run("!$('bmodal').open&&UKS.project()!==initial&&UKS.selected().length>1"));
 assert(await run("UKS.selected().every(i=>i.cls==='func_door')&&UKS.selected().some(i=>i.g.fs.some(f=>f.tex==='UKS_SANDSTONE'))"));
 const applied=await run("UKS.project()");
 assert(await run("$('bundo').click();UKS.project()===initial"));
 assert.equal(await run("$('bredo').click();UKS.project()"),applied);
 assert(await run("$('bundo').click();UKS.project()===initial"));
 await run("let dd=[IO.ent()]; Build.fill(dd,[0,0,0,256,200,240]);UKS.importContent([{name:'rock.map',bytes:new TextEncoder().encode(IO.rawMap(dd))}],true);UKS.choose(0);$('bfocus').click();window.initial=UKS.project();$('bgeometry').click();[...$('bfields').querySelectorAll('button')].find(n=>n.textContent.includes('智能岩石化')).click();true");
 await wait(200);await check('box');
 await snap('box');
 assert(await run("$('brockProtect').click();$('brockFlat').click();$('brockShuffle').click();$('brockSeed').value!=='1024'"));
 await run("$('brockSeed').value='168552';document.querySelector('[data-rock-density=high]').click();true");await wait(240);
 await check('free');
 await snap('free');
 await run("$('brockLimit').value='0';$('brockLimit').dispatchEvent(new Event('input'));true");await wait(160);
 assert(await run("$('brockApply').disabled&&$('brockNotice').textContent.includes('上限')&&initial===UKS.project()"));
 await snap('bad');
 await run("$('brockLimit').value='8';$('brockLimit').dispatchEvent(new Event('input'));document.documentElement.dataset.theme='dark';true");await wait(200);
 w.setContentSize(1440,900);await wait(200);await check('wide');
 await snap('wide');
 await run("$('bactions').firstElementChild.click();true");await wait(120);assert(await run("!$('bmodal').open&&UKS.project()===initial"));
 assert.deepEqual(failures,[]); console.log('PASS rock studio, four styles, demo actuator, material, before/after, exact undo/redo, validation, cancel and layouts');app.exit(0);
 }catch(e){console.error(e);console.error(await run("JSON.stringify({status:document.getElementById('bmsg')?.textContent,modal:document.getElementById('bmodal')?.open})"));await snap('fail');app.exit(1)}
});
