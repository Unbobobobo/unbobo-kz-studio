// Open the generated editor in an isolated Electron profile. No API or game.
'use strict';
const {app,BrowserWindow}=require('electron');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const folder=fs.mkdtempSync(path.join(os.tmpdir(),'uks-macro14-'));
app.setPath('userData',path.join(folder,'profile'));
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
console.log('Action library QA',folder);
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
setTimeout(()=>app.exit(2),60000);
app.whenReady().then(async()=>{
 const errors=[];
 const w=new BrowserWindow({show:false,width:1024,height:640,useContentSize:true,webPreferences:{backgroundThrottling:false}});
 const c=w.webContents,run=s=>c.executeJavaScript(s,true);
 c.session.webRequest.onBeforeRequest((d,next)=>{const cancel=/^(?:https?|wss?):/.test(d.url);if(cancel)errors.push(d.url);next({cancel})});
 c.on('console-message',e=>{if(e.level==='error'){errors.push(e.message);console.error(e.message,e.lineNumber)}});
 async function page(){
  await w.loadFile(path.resolve(__dirname,'../UKS.html'));await wait(400);
  await run(`if($('welcomeDialog').open)$('welcomeEnter').click();
   window.fixture14=()=>{
    const d=[IO.ent()];
    for(const x of [0,176,352])Build.fill(d,[x,0,0,128,96,32],'KB_TILE');
    UKS.importContent([{name:'macro14.map',bytes:new TextEncoder().encode(IO.rawMap(d))}],true);
    UKS.choose(0,false,UKS.items[0].g.fs.findIndex(f=>f.n[2]>.999));
    $('bfocus').click();window.initial14=UKS.project();return true
   };
   window.act14=()=>UKS.MacroUI14.open();
   window.hit14=id=>{$('bmacro'+id).click();return true};
   window.ch14=(id,v)=>{const n=$(id);n.value=v;n.dispatchEvent(new Event('change',{bubbles:true}));return true};
   window.state14=()=>[$('bmsg').innerText,$('berror').innerText,$('bmacroNote')?.innerText,$('bmacroFeedback')?.innerText];
   fixture14()`);
 }
 const shot=async name=>{await wait(150);fs.writeFileSync(path.join(folder,name+'.png'),(await c.capturePage()).resize({width:1000}).toPNG())};
 try{
  await page();
  await run('act14();true');await wait(70);await shot('start');
  assert(await run("!$('bmacroStart').disabled&&$('bmacroApply').disabled&&$('bmacroBank').options.length===1"));
  assert(await run("hit14('Start');UKS.MacroUI14.recording&&!$('bmacroStop').hidden"));
  await run("$('bmodel').click();document.querySelector('[data-model-tool=bevel]').click();ch14('bmodelAmount',4);$('bmodelApply').click();true");
  await wait(120);
  assert(await run("UKS.MacroUI14.draft[0]?.kind==='bevel'&&UKS.items[0].g.fs.length===10"));
  assert(await run("$('bundo').click();UKS.MacroUI14.draft.length===0&&UKS.project()===initial14"));
  assert(await run("$('bredo').click();UKS.MacroUI14.draft.length===1&&UKS.project()!==initial14"));
  assert(await run(`UKS.choose(0,false,UKS.items[0].g.fs.findIndex(f=>f.n[2]>.999));
   $('btiles').querySelector('button[title=UKS_AMBER]').click();
   $('bface').click();UKS.MacroUI14.draft[1]?.scope==='top'&&UKS.MacroUI14.draft[1]?.mat==='UKS_AMBER'`));
  await run("hit14('Stop')");await wait(120);
  assert(await run("!UKS.MacroUI14.recording&&$('bmacroApply').disabled&&$('bmacroSummary').innerText.includes('录制完成')"));
  await run("$('bmacroName').value='工业平台';hit14('Save')");await wait(100);
  assert(await run("$('bmacroBank').value==='工业平台'&&$('bmacroBank').options.length===2"));
  await run("$('bmodal').close();true");await wait(75);
  await run("UKS.choose(1);UKS.choose(2,true);window.pre14=UKS.project();act14();true");await wait(100);
  assert(await run("ch14('bmacroBank','工业平台');!$('bmacroApply').disabled&&UKS.project()===pre14"));
  await shot('preview');
  assert(await run("['bmodal','bmacroPanel','bmacroList'].every(k=>$(k).scrollWidth<=$(k).clientWidth+2)"));
  await run("hit14('Apply')");await wait(100);
  assert(await run("!$('bmodal').open&&UKS.items.every(it=>it.g.fs.length===10&&it.g.fs.some(f=>f.n[2]>.99&&f.tex==='UKS_AMBER'))"));
  assert(await run("$('bundo').click();UKS.project()===pre14"));
  assert(await run("$('bredo').click();UKS.items.every(it=>it.g.fs.length===10)"));
  // This isolated disposable document intentionally contains unsaved changes.
  c.once('will-prevent-unload',e=>e.preventDefault());
  await page();await run("act14();true");await wait(100);
  assert(await run("$('bmacroBank').value==='工业平台'&&$('bmacroList').children.length===2&&!$('bmacroApply').disabled"));
  assert(await run(`ch14('bmacroScope','walls');ch14('bmacroTex','KB_SIDE');hit14('Append');
   UKS.MacroUI14.draft[2]?.scope==='walls'&&UKS.project()===initial14`));
  await run("hit14('Apply')");await wait(100);
  assert(await run("UKS.items[0].g.fs.filter(f=>Math.abs(f.n[2])<1e-5).every(f=>f.tex==='KB_SIDE')"));
  assert.deepEqual(errors,[]);
  console.log('PASS local recording, undo/redo, top and side paint, save/reload, multi-brush preview, one-step apply and compact layout');
  app.exit(0)
 }catch(e){console.error(e,errors,await run('state14()').catch(()=>null));await shot('fail').catch(()=>{});app.exit(1)}
}).catch(e=>{console.error(e);app.exit(1)});
