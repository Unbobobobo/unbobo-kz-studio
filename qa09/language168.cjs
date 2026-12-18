// Optional renderer regression harness only. UKS.exe uses the system WebView.
'use strict';
const {app,BrowserWindow}=require('electron');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'uks-language-'));
app.setPath('userData',profile);
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
app.whenReady().then(async()=>{
 const width=Number(process.env.UKS_WIDTH||1280),height=Number(process.env.UKS_HEIGHT||800);
 const win=new BrowserWindow({show:false,width,height,useContentSize:true,webPreferences:{backgroundThrottling:false}});
 const wc=win.webContents,run=s=>wc.executeJavaScript(s,true),errors=[],network=[];
 wc.session.webRequest.onBeforeRequest((e,done)=>{
  const remote=/^(https?|wss?):/.test(e.url);
  if(remote)network.push(e.url);
  done({cancel:remote});
 });
 wc.on('console-message',e=>{if(e.level==='error')errors.push(e.message)});
 const ok=async(s,msg)=>assert.ok(await run(s),msg);
 const select=async(id,lang)=>{await run('setLocale168('+JSON.stringify(id)+','+JSON.stringify(lang)+')');await wait(60)};
 const click=async id=>{await run("$("+JSON.stringify(id)+").click();true");await wait(80)};
 const open=async()=>{
  await win.loadFile(path.resolve(__dirname,'../UKS.html'));
  await wait(325);
  await run(`window.setLocale168=(id,lang)=>{const n=$(id);n.value=lang;n.dispatchEvent(new Event('change',{bubbles:true}));return true};
   window.type168=(id,text)=>{const n=$(id);n.value=text;n.dispatchEvent(new Event('input',{bubbles:true}));return true};
   window.trigger168=(key,code,ctrl=false)=>{const el=$('bxyView');el.focus();el.dispatchEvent(new KeyboardEvent('keydown',{key,code,ctrlKey:ctrl,bubbles:true,cancelable:true}));return true};
   window.read168=()=>({main:UKS.project(),draft:project()});
   window.raw168=read168();true`);
 };
 try{
  await open();
  await ok("document.documentElement.lang==='zh-CN'&&$('welcomeDialog').open",'Initial language');
  const expected=await run("[...$('bpoint').options].map(n=>n.value)");
  await select('welcomeLanguage','en');
  await ok("$('settingsLanguage').value==='en'&&$('welcomeTitle').textContent==='Welcome to UKS'&&$('welcomeLanguage').title==='Interface language'",'English on welcome');
  await ok("$('prompt').value.includes('10 jumps')&&$('btexturePrompt').value.includes('brick')&&$('command').value.includes('Blocks')",'Untouched defaults in English');
  await ok("raw168.main===UKS.project()&&raw168.draft===project()",'Welcome changed a project');
  await select('welcomeLanguage','ru');
  await ok("$('welcomeTitle').textContent==='Добро пожаловать в UKS'&&$('welcomeLanguage').getAttribute('aria-label')==='Язык интерфейса'",'Russian title and ARIA');
  await ok("$('prompt').value.includes('10 прыжков')&&$('btexturePrompt').value.includes('кирпичная')&&$('btxPrompt').value.includes('шахта')",'Russian defaults');
  assert.deepEqual(await run("[...$('bpoint').options].map(n=>n.value)"),expected);
  await click('welcomeEnter');
  await ok("$('bsettings').innerText.trim()==='Настройки'&&document.documentElement.scrollWidth<=innerWidth+2",'Main menu width or text');
  await run(`const h=document.createElement('div');h.id='probe168';h.innerHTML='<span title="地图检查">地图属性</span><span translate="no">设置</span><select><option>切割</option></select>';document.body.append(h);true`);
  await wait(35);
  await ok("$('probe168').firstChild.textContent==='Свойства карты'&&$('probe168').firstChild.title==='Проверка'&&$('probe168').children[1].textContent==='设置'&&$('probe168').lastChild.value==='切割'",'Dynamic labels and option identities');
  await run("$('probe168').firstChild.title='保存';$('probe168').firstChild.firstChild.data='设置';true");
  await wait(35);
  await ok("$('probe168').firstChild.textContent==='Настройки'&&$('probe168').firstChild.title==='Сохранить'",'Mutated text node or tooltip');
  await run("trigger168('и','KeyB')");await wait(75);
  await ok("document.querySelector('[data-mode].active').dataset.mode==='block'",'Russian keyboard physical B');
  await run("trigger168('м','KeyV')");await wait(50);
  await ok("document.querySelector('[data-mode].active').dataset.mode==='select'",'Russian keyboard physical V');
  await click('bsceneMenu16');await ok("$('bmap16').textContent.includes('Свойства карты')",'Map properties menu');await click('bsceneMenu16');
  await ok("$('btxList').getAttribute('data-empty-label').includes('текстуры')",'Texture queue empty-state text');
  await click('brefOpen');
  await run("type168('bguideSearch','прыж')");await wait(40);
  await ok("document.querySelectorAll('#bguideScroll .gRow').length>1",'Russian reference search');
  const russian=await run('UKS.QuickRef.toText()');
  assert.ok(!/[一-龥]/.test(russian)&&russian.includes('прыж'));
  await run("$('brefGuide').close();true");
  await run("type168('bprompt','6 ступеней вправо, подъём 16')");await click('bpreview');
  await ok("['warn','preview'].includes($('bplaninfo').dataset.kind)&&!$('brefineBar').hidden",'Russian offline preview');
  const preview=await run("[$('bplanTitle').textContent,$('bplanDetail').textContent,$('brefineInput').placeholder]");
  assert.ok(preview.join(' ').includes('16')&&!/[一-龥]/.test(preview.join(' ')),JSON.stringify(preview));
  await click('bcancel');await ok('raw168.main===UKS.project()','Cancelling preview changed project');
  await run(`type168('bprompt','地图检查 / Моя карта / My text');type168('prompt','作者输入的原文');type168('command','第 1 到 7 块，抬高 8');
    type168('btexturePrompt','天空盒');type168('btxPrompt','设置');window.custom168=read168();true`);
  await click('bsettings');
  await select('settingsLanguage','en');
  await ok("$('welcomeLanguage').value==='en'&&$('bsettings').innerText.trim()==='Settings'",'Language selectors stay synchronized');
  await ok("$('bprompt').value==='地图检查 / Моя карта / My text'&&$('prompt').value==='作者输入的原文'&&$('command').value==='第 1 到 7 块，抬高 8'&&$('btexturePrompt').value==='天空盒'&&$('btxPrompt').value==='设置'",'User content overwritten');
  await ok('custom168.main===UKS.project()&&custom168.draft===project()','Changing locale edited the map or route');
  await ok("$('probe168').firstChild.textContent==='Settings'&&$('probe168').firstChild.title==='Save'",'Latest dynamic text lost');
  await select('settingsLanguage','zh-CN');
  await ok("$('probe168').firstChild.textContent==='设置'&&$('probe168').firstChild.title==='保存'&&$('probe168').lastChild.value==='切割'",'Restore Chinese');
  await run("setLocale168('settingsLanguage','en');setLocale168('settingsLanguage','ru');setLocale168('settingsLanguage','en');true");await wait(125);
  await ok("JSON.parse(localStorage.getItem(UKSPrefs.key)).language==='en'",'Latest preference was not saved');
  await click('settingsClose');
  await run("$('probe168').remove();true");
  await click('brefOpen');
  await run("type168('bguideSearch','jump')");await wait(40);
  await ok("document.querySelectorAll('#bguideScroll .gRow').length>1",'English reference search');
  const english=await run('UKS.QuickRef.toText()');
  assert.ok(!/[一-龥]/.test(english)&&/jump/i.test(english));
  assert.deepEqual(english.match(/https?:[^\s]+/g),russian.match(/https?:[^\s]+/g));
  await run("$('brefGuide').close();true");
  // Create a real unsaved map edit and switch languages without resetting history.
  await run("$('bxyView').focus();window.map168=UKS.project();true");
  for(const type of ['keyDown','keyUp'])wc.sendInputEvent({type,keyCode:'Right'});
  await wait(105);await ok('UKS.project()!==map168','Nudge did not create a change');
  await run("window.unsaved168=read168();true");await click('bsettings');
  for(const l of ['ru','en','zh-CN','ru','en'])await select('settingsLanguage',l);
  await click('settingsClose');
  await ok("unsaved168.main===UKS.project()&&unsaved168.draft===project()&&!$('bundo').disabled",'Lost unsaved content/history');
  await click('bundo');await ok('UKS.project()===map168','Undo failed after changing language');
  await run("type168('prompt',UKSI18N.translate('10 跳，BHOP，台宽 72，净距 96，交错，岩壁'));true");
  // Discard this isolated test window only after the dirty-state assertions.
  wc.once('will-prevent-unload',event=>event.preventDefault());
  await open();
  await ok("document.documentElement.lang==='en'&&$('welcomeLanguage').value==='en'&&$('settingsLanguage').value==='en'",'Language did not survive a restart');
  await click('welcomeEnter');await click('bclassic');
  const batch=await run("batchParse('Блоки 1–7, поднять на 8, вправо на 16, верх KB_TILE')");
  assert.deepEqual(batch,{first:1,last:7,offsets:[16,0,8],tex:'KB_TILE'});
  await run("$('presets').children[1].click();true");await click('generate');
  await ok("st.draft.route.length===14&&st.draft.spec.turn===6&&st.draft.spec.sign===-1",'Localized Climb route');
  assert.deepEqual(network,[]);assert.deepEqual(errors,[]);
  console.log('PASS language switching, persistence, dynamic controls, user input, undo, typed examples and offline guides at '+width+'x'+height);
  app.exit(0)
 }catch(e){
  console.error('FAIL',e.message,e.stack,errors);
  try{console.error(await run("[$('bmsg').textContent,$('berror').textContent,document.querySelector('dialog[open]')?.id]"))}catch{}
  app.exit(1)
 }
});
