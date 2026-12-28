// Optional desktop UI check. Run node make.js, then open this file in
// the isolated Electron harness. No game, API keys or user settings required.
'use strict';
const {app,BrowserWindow}=require('electron'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'uks-menus171-'));
app.setPath('userData',path.join(tmp,'profile'));
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
const wait=ms=>new Promise(done=>setTimeout(done,ms));
console.log('Menu QA',tmp);
setTimeout(()=>app.exit(2),85000);
app.whenReady().then(async()=>{
 const w=new BrowserWindow({show:false,useContentSize:true,width:1440,height:900,webPreferences:{backgroundThrottling:false}});
 const c=w.webContents,errors=[],external=[];
 c.setWindowOpenHandler(({url})=>{external.push(url);return {action:'deny'}});
 const run=s=>c.executeJavaScript(s,true),value=JSON.stringify;
 c.session.webRequest.onBeforeRequest((r,reply)=>{const cancel=/^(https?|wss?):/.test(r.url);if(cancel)errors.push(r.url);reply({cancel})});
 c.on('console-message',e=>{if(e.level==='error')errors.push(e.message)});
 const shot=async n=>{c.invalidate();await wait(100);fs.writeFileSync(path.join(tmp,n+'.png'),(await c.capturePage()).toPNG())};
 const test=async(code,label)=>assert.ok(await run(code),label);
 const click=async id=>{
  const where=await run('center171('+value(id)+')');
  assert.ok(Array.isArray(where),id+' is not reachable '+where);
  const [x,y]=where;
  for(const type of ['mouseMove','mouseDown','mouseUp'])c.sendInputEvent({type,x,y,button:type==='mouseMove'?'none':'left',clickCount:1});
  await wait(72)
 };
 const key=async(keyCode,modifiers=[])=>{for(const type of ['keyDown','keyUp'])c.sendInputEvent({type,keyCode,modifiers});await wait(69)};
 const menu=async name=>{await click('b'+name+'Menu16');await test('!$("b'+name+'Menu16Menu").hidden && UKS.Workbench16.menuOpen',name+' did not open')};
 const pop=async(name,id,dialog='bmodal')=>{
  await menu(name);await click('b'+id);
  await test('!UKS.Workbench16.menuOpen && $('+value(dialog)+').open',name+'/'+id+' dialog');
  await key('Escape');await test('!$('+value(dialog)+').open','Esc '+id)
 };
 const layout=async(lang,width,height)=>{
  w.setContentSize(width,height);
  await run('UKSI18N.set('+value(lang)+');true');await wait(230);
  const bad=await run('bad171()');
  assert.deepEqual(bad,[],lang+' '+width+' '+JSON.stringify(bad));
  await shot(lang+width);
  await click('buiGuide');
  await test("$('bmodal').open && $('bmodal').querySelectorAll('.uiGuideRow171').length>=10 && $('bactions').children.length===2",'guide content');
  if(lang==='en')await test("!/[一-龥]/.test($('bmodal').innerText+$('buiGuide').title)",'guide translation');
  await test("inside171($('bmodal'))&&inside171($('bactions').lastElementChild)&&$('bmodal').scrollWidth<=$('bmodal').clientWidth+1",'guide fits');
  await shot('guide'+lang+width);await key('Escape');await test("!$('bmodal').open&&document.activeElement===$('buiGuide')",'guide focus');
 };
 try{
  await w.loadFile(path.resolve(__dirname,'../UKS.html'));await wait(420);c.focus();
  await run(functionSetup());await wait(120);
  await test("UKS.webgl && !!UKS.Gizmo170 && !$('buiGuide').hidden && $('buiGuide').closest('.topb')!==null",'editor ready');
  const extras=await run("['btxQuick','bspatial','bvision','blayout','bcheck','bzip','brefineSelected','bdebug','bmaker','bbasicEntity','bcsg','bhollow','bwad','btrans'].filter(id=>$(id).offsetWidth).map(id=>[id,$(id).offsetWidth,$(id).offsetHeight,$(id).parentElement.id])");assert.deepEqual(extras,[],'extra entries '+JSON.stringify(extras));
  await layout('zh-CN',1440,900);
  await click('buiGuide');await click('#bactions button:first-child');
  await test("$('bmodal').open&&$('bdesc').textContent.includes('Ctrl+3')",'old help available');await key('Escape');
  await click('#bprecise171 summary');await test("$('bn00').offsetWidth>0&&$('bn10').offsetWidth>0",'numeric fields');await click('#bprecise171 summary');
  const groups={
   file:['new','open','openOther','closeMap','menuSave166','saveAs','portable165','backup'],
   edit:['menuUndo166','menuRedo166','selectAll166','menuCopy166','menuCut166','menuPaste166','menuPasteHere166','dup','delete','lock16','unlock16','groups','menuUngroup166','macro14'],
   view:['isolate','fit','center3','center2','restoreView166','scaleIn','scaleOut'],
   make:['geometry','model','rot','landscape','rockify','room'],
   scene:['map16','sky16','sky','basicEntity','convert','entities','paths','fgd','assets','cameras','jump'],
   material:['maker','txQuick','upkTextures','wad','extract','materialBrush166','uv','uvPlus'],
   output:['check','review171','debug','obj174','zip','native','publish171'],
   smart:['text171','refineSelected','spatial','layout','vision']
  };
  for(const lang of ['zh-CN','en']){
   await run('UKSI18N.set('+value(lang)+');true');await wait(100);
   for(const [name,ids] of Object.entries(groups)){
    await menu(name);
    const id='b'+name+'Menu16Menu';
    const info=await run('menu171('+value(id)+')');
    assert.deepEqual(info.keys,ids,name+' commands');assert.ok(!info.blank&&info.fits&&info.single,name+' layout');
    if(lang==='en')assert.deepEqual(info.missing,[],name+' untranslated '+JSON.stringify(info.missing));
    if(name==='output')await test("$('bpublish171').disabled && $('bpublish171').dataset.shortcut",'no stale build');
    if(['material','smart','output'].includes(name)&&lang==='zh-CN')await shot(name);
    await key('Down');await test("$('"+id+"').contains(document.activeElement)",'arrow navigation');
    await key('Escape');await test("!UKS.Workbench16.menuOpen&&document.activeElement===$('b"+name+"Menu16')",'restore focus '+name)
   }
  }
  await run("UKSI18N.set('zh-CN');$('bprompt').value='do not replace this';true");await wait(100);
  await menu('smart');await click('btext171');await test("document.activeElement===$('bprompt')&&$('bprompt').value==='do not replace this'",'focus preserves prompt');
  await pop('smart','vision','bvisionDialog');await pop('smart','layout');
  await pop('material','maker','btex');await pop('material','txQuick','btxDialog');
  const upk='https://uks-kz-textures.encouragingoasis8.chatgpt.site/';
  await menu('material');
  await key('Down');
  await key('Down');
  await test("document.activeElement===$('bupkTextures')",'UPK entry reachable by keyboard');
  await key('Enter');
  await test("!UKS.Workbench16.menuOpen&&document.activeElement===$('bmaterialMenu16')",'link activation restores focus');
  await menu('material');
  await click('bupkTextures');
  assert.deepEqual(external,[upk,upk],'link requests the texture homepage in a separate window');
  await test("UKS.project()===map171",'opening UPK leaves the current project intact');
  await pop('output','check');await pop('output','obj174');await pop('output','debug');await pop('output','native');
  await pop('scene','basicEntity');await pop('make','geometry');
  await menu('output');
  await run("$('breviewFiles171').addEventListener('click',e=>{window.pick171=true;e.preventDefault()},{once:true});true");
  await click('breview171');await test('!!window.pick171','resource review opens its picker');
  await run("pickFiles171('example.res','models/demo.mdl\\r\\n')");await wait(220);
  await test("$('bmodal').open&&!!$('barchiveReport')",'RES read-only report');await key('Escape');
  await run("pickFiles171('other.map','invalid')");await wait(90);
  await test("$('bmodal').open&&$('bdesc').innerText.includes('RES')",'check action rejects MAP import');await key('Escape');
  await click('blp13');await test("['bsmart15','blpBake','blpLive'].every(id=>$('blpMenu13').contains($(id))&&$(id).offsetWidth>0)",'lighting group');await shot('lighting');await key('Escape');
  await test("UKS.project()===map171 && project()===route171 && !$('bundo').disabled===undo171",'menu modified project, draft or history');
  await run("document.documentElement.dataset.theme='dark';dispatchEvent(new Event('uks-theme'));true");
  await layout('zh-CN',980,640);await layout('en',980,640);await layout('en',1280,800);
  await click('bsettings');await click('kzEnhanced');await click('settingsClose');
  await test("$('brefOpen').hidden&&$('bclassic').hidden&&$('bjump').hidden&&!$('bmodeLabel').hidden",'standard mode');
  await layout('en',1024,640);await menu('output');
  await test("$('bpublish171').textContent.toLowerCase().includes('resource')",'normal package label');await key('Escape');
  await test('UKS.project()===map171 && project()===route171','changed active project');
  assert.deepEqual(errors,[]);console.log('PASS V1.71 menu locations, keyboard/pointer, modes, bilingual guide, layouts, dialogs, project integrity, read-only RES');
  app.exit(0)
 }catch(e){console.error(e.stack,errors);await shot('error');app.exit(1)}
});
function functionSetup(){
 return '('+function(){
  if($('welcomeDialog').open)$('welcomeEnter').click();
  window.map171=UKS.project();window.route171=project();window.undo171=!$('bundo').disabled;
  window.inside171=n=>{const r=n.getBoundingClientRect();return r.width>0&&r.left>=0&&r.top>=0&&r.right<=innerWidth+.5&&r.bottom<=innerHeight+.5};
  window.center171=id=>{
   const n=id.startsWith('#')?document.querySelector(id):$(id);
   if(!n||!n.offsetWidth)return 'missing';
   const r=n.getBoundingClientRect(),x=Math.floor(r.left+r.width*.5),y=Math.floor(r.top+r.height*.5);
   const top=document.elementFromPoint(x,y);return n.contains(top)?[x,y]:top?.outerHTML.slice(0,115)
  };
  window.bad171=()=>{
   const bad=[];
   for(const q of ['.topb','.subb','.promptb','.matb .hd']){
    const n=document.querySelector('#bench '+q);
    if(n.scrollWidth>n.clientWidth+1)bad.push([q,n.scrollWidth,n.clientWidth])
   }
   for(const id of ['buiGuide','bcompile','bsettings','boutputMenu16','bmaterialMenu16','bsmartMenu16','bprompt','bpreview']){
    if(!Array.isArray(center171(id)))bad.push([id,center171(id)])
   }
   return bad
  };
  window.menu171=id=>{
   const panel=$(id),entries=[...panel.querySelectorAll('[role=menuitem]')],missing=[];
   for(const b of entries)for(const text of [b.innerText,b.title,b.getAttribute('aria-label'),b.dataset.shortcut]){
    if(/[一-龥]/.test(text||''))missing.push(text)
   }
   const invalid=entry=>!entry.innerText.trim()||(entry.tagName==='A'
    ? !(entry.href&&entry.target==='_blank'&&entry.relList.contains('noopener')&&entry.relList.contains('noreferrer'))
    : typeof entry.onclick!=='function');
   return {keys:entries.map(n=>n.id.slice(1)),blank:entries.some(invalid),
    fits:inside171(panel),single:document.querySelectorAll('.menu16:not([hidden])').length===1,missing}
  };
  window.pickFiles171=(name,body)=>{
   const dt=new DataTransfer(),n=$('breviewFiles171');
   dt.items.add(new File([body],name));n.files=dt.files;n.dispatchEvent(new Event('change'));return true
  };
  return true
 }.toString()+')()'
}
