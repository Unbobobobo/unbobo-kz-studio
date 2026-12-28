// Run "node make.js" and "node launcher/resources.cjs" first. This optional offline UI test exercises the
// production desktop bridge against an in-memory file service. No OS picker,
// user profile, API or game installation is used.
'use strict';
const {app,BrowserWindow}=require('electron');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'uks-cancel172-'));
app.setPath('userData',path.join(tmp,'profile'));
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
const delay=t=>new Promise(resolve=>setTimeout(resolve,t));
const timer=setTimeout(()=>{console.error('Dialog regression timed out');app.exit(2)},45000);
app.whenReady().then(async()=>{
 const win=new BrowserWindow({width:1320,height:820,show:false,webPreferences:{backgroundThrottling:false}});
 const wc=win.webContents,run=s=>wc.executeJavaScript(s,true);
 const errors=[],opened=[],calls=[];
 let next=[],reads=0,pause=null;
 const png=fs.readFileSync(path.resolve(__dirname,'../desktop/uks.png'));
 const samples=new Map([
  ['models/props/sign.mdl',require('../tests/model_light169.test.js').panel()],
  ['sprites/fx/glow.spr',require('../tests/assets.test.js').sprite()]
 ]);
 const page=fs.readFileSync(path.resolve(__dirname,'../UKS.html'),'utf8').replace('<head>','<head><script>window.runtime={EventsOn(){}}</script><meta name="uks-webview-session" content="'+'a'.repeat(64)+'">');
 const json=data=>new Response(JSON.stringify(data),{headers:{'Content-Type':'application/json'}});
 wc.on('console-message',e=>{if(e.level==='error')errors.push(e.message)});
 wc.on('render-process-gone',(_,info)=>errors.push(info.reason));
 wc.session.protocol.handle('https',()=>{errors.push('unexpected network request');return new Response(null,{status:403})});
 wc.session.protocol.handle('http',async req=>{
  const u=new URL(req.url);
  if(u.host!=='wails.localhost'){errors.push('unexpected host');return new Response(null,{status:403})}
  if(u.pathname==='/')return new Response(page,{headers:{'Content-Type':'text/html; charset=utf-8'}});
  calls.push(u.pathname);
  if(u.pathname==='/desktop167/open'){
   const {mode}=await req.json();opened.push(mode);
   if(pause)await pause;
   const files=next.splice(0).map((name,i)=>samples.has(name)
    ? {name:path.basename(name),ticket:name,size:samples.get(name).length,assetPath:name}
    : {name,ticket:'image-'+i,size:png.length});
   return json({files})
  }
  if(u.pathname==='/desktop167/read'){
   reads++;const start=Number(u.searchParams.get('offset')),n=Number(u.searchParams.get('length'));
   const data=samples.get(u.searchParams.get('ticket'))||png;
   return new Response(data.subarray(start,start+n),{headers:{'Content-Type':'application/octet-stream'}})
  }
  if(u.pathname==='/desktop167/save-begin')return json({ok:false,canceled:true});
  if(u.pathname==='/desktop167/compiler-pick'||u.pathname==='/desktop167/assets-select')return json({canceled:true});
  if(u.pathname==='/status')return json({ready:false,source:'none'});
  return json({})
 });
 const check=async(s,msg)=>assert.ok(await run(s),msg);
 const click=async id=>{await run("$('"+id+"').click();true");await delay(85)};
 const key=async keyCode=>{for(const type of ['keyDown','keyUp'])wc.sendInputEvent({type,keyCode});await delay(90)};
 async function until(s){
  for(let i=0;i<70;i++){if(await run(s))return;await delay(50)}
  throw Error('Condition not met: '+s)
 }
 const cancel=async(button,mode,dialog)=>{
  const n=opened.length,before=await run('snapshot172()'),startReads=reads;
  await click(button);await check('!window.unexpected172','unhandled picker failure');
  assert.equal(opened.length,n+1,button+' did not use the native bridge exactly once');
  assert.equal(opened[n],mode);assert.equal(reads,startReads,'cancel read a file');
  assert.equal(await run('snapshot172()'),before,button+' changed the editor');
  if(dialog)await check("$('"+dialog+"').open",button+' closed its owner')
 };
 try{
  await win.loadURL('http://wails.localhost/');await delay(380);wc.focus();
  await run("if($('welcomeDialog').open)$('welcomeEnter').click();window.unexpected172=false;window.addEventListener('unhandledrejection',()=>window.unexpected172=true);window.snapshot172=()=>JSON.stringify([UKS.project(),project(),UKS.selected().map(n=>n.id),$('bundo').disabled,$('bredo').disabled,$('btexturePrompt').value,$('btxList').children.length,$('btxName').value,$('btxCrop').className,$('bvisionPrompt').value]);true");
  await check('!!window.UKSWebView&&!!window.uksDesktop&&UKS.webgl','desktop bridge');
  await run("$('bxyView').focus();window.clean172=UKS.project();true");await key('Right');
  await check("!$('bundo').disabled && clean172!==UKS.project()",'need a real unsaved edit');
  await cancel('bopen','map');await cancel('bwad','wad');await cancel('breview171','map');
  await run("$('bmissing').click();$('bactions').children[1].id='cancelWad172';true");
  await cancel('cancelWad172','wad','bmodal');await key('Escape');
  await click('btxQuick');await cancel('btxPick','images','btxDialog');
  next=['one.PNG','two.png'];await click('btxPick');
  await until("$('btxList').children.length===2&&!$('btxPick').disabled");assert.equal(reads,2);
  await click('btxCrop');await check("$('btxCrop').classList.contains('active')",'crop');
  await run("window.bubbled172=0;$('btxDialog').addEventListener('cancel',()=>bubbled172++);$('btxFile').dispatchEvent(new Event('cancel',{bubbles:true}));$('btxFile').dispatchEvent(new Event('change',{bubbles:true}));true");
  await check("!bubbled172&&$('btxCrop').classList.contains('active')",'file cancel reached parent');
  await cancel('btxPick','images','btxDialog');
  await key('Escape');await check("bubbled172===1&&$('btxDialog').open&&!$('btxCrop').classList.contains('active')",'real Esc must still cancel crop');
  let unblock;pause=new Promise(resolve=>{unblock=resolve});
  const count=opened.length;await click('btxPick');await click('btxPick');unblock();pause=null;await delay(100);
  assert.equal(opened.length,count+1,'overlapping prompts');
  await click('btxSet');await cancel('btxRefPick','image','btxDialog');
  await click('btxClose');await click('bmaker');await click('bimageMode');
  await run("$('btexturePrompt').value='retain me';true");await cancel('brefLoad','image','btex');
  next=['reuse.png'];await click('brefLoad');await until("$('bref').getContext('2d').getImageData(0,0,42,42).data.some(x=>x)");
  await cancel('brefLoad','image','btex');await key('Escape');
  await click('bvision');await run("$('bvisionPrompt').value='keep the preview';true");
  await cancel('bvisionPick','image','bvisionDialog');await click('bvisionClose');
  await click('bsky16');await cancel('bsky16Six','skyFaces','bsky16Dialog');await cancel('bsky16Pano','panorama','bsky16Dialog');await key('Escape');
  await click('bsettings');await click('settingsCompiler');await click('compilerChoose');
  await check("$('compilerDialog').open&&!$('compilerChoose').disabled",'cancel compiler directory');
  await click('compilerClose');await click('settingsClose');
  await click('bassets');await click('bresourcePick16');
  await check("$('bmodal').open&&!$('bresourcePick16').disabled",'cancel resource directory');await key('Escape');
  await click('bsaveAs');await check("!$('bundo').disabled&&UKS.project()!==clean172",'save cancellation');
  assert.ok(calls.includes('/desktop167/save-begin')&&calls.includes('/desktop167/compiler-pick')&&calls.includes('/desktop167/assets-select'));
  assert.ok(!calls.some(s=>/quit-state|save-chunk|save-finish/.test(s)));
  await run("$('bxyView').focus();true");await run("$('bundo').click();true");
  await check('!unexpected172&&UKS.project()===clean172','undo after cancel');
  await run(`
   const fixture = [IO.ent(), Build.point('cycler_sprite',[0,0,16])];
   UKS.importContent([{name:'points.map',bytes:new TextEncoder().encode(IO.rawMap(fixture))}],true);
   UKS.choose(0);
   window.modelInput=()=>document.querySelector('#bfields [data-key16=model]');
   $('bprops').click();
   modelInput().value='models/manual/keep.mdl';
   modelInput().dispatchEvent(new Event('input'));
   true
  `);
  await cancel('bpointChoose','pointAsset','bmodal');
  await check("modelInput().value==='models/manual/keep.mdl'",'cancel lost the manually entered path');
  for(const resource of samples.keys()){
   next=[resource];
   await click('bpointChoose');
   await until("modelInput().value==='"+resource+"' && !$('bpointChoose').disabled");
   await run("$('bactions').lastElementChild.click();true");
   await until("!$('bmodal').open && UKS.selected()[0].e.kv.model==='"+resource+"'");
   await check(resource.endsWith('.mdl')?'UKS.AssetView.info().studio.shown===1':'UKS.AssetView.info().motions===1','preview missing '+resource);
   if(resource.endsWith('.mdl'))await click('bprops');
  }
  assert.deepEqual(errors,[]);console.log('PASS native cancel/retry, images, MDL/SPR paths and previews, crop, Esc, save, directories, retained edit & undo');
  clearTimeout(timer);app.exit(0)
 }catch(e){console.error(e.stack,errors,opened);clearTimeout(timer);app.exit(1)}
});
