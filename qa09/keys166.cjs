// Desktop regression for editor shortcuts and the two key profiles.
'use strict';
const {app,BrowserWindow}=require('electron');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'uks-keys166-'));
app.setPath('userData',profile);
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
app.whenReady().then(async()=>{
 const win=new BrowserWindow({show:false,width:1280,height:800,webPreferences:{backgroundThrottling:false}});
 const wc=win.webContents,run=code=>wc.executeJavaScript(code,true),errors=[];
 wc.session.webRequest.onBeforeRequest((request,done)=>done({cancel:/^(https?|wss?):/.test(request.url)}));
 wc.on('console-message',event=>{if(event.level==='error')errors.push(event.message)});
 const key=async(keyCode,modifiers=[])=>{
  for(const type of ['keyDown','keyUp'])wc.sendInputEvent({type,keyCode,modifiers});
  await wait(45)
 };
 const ok=async(code,label)=>assert.ok(await run(code),label);
 const state=()=>run("[$('btitle').textContent,$('bmsg').textContent,$('berror').textContent,UKS.items.length,UKS.selected().map(i=>i.id),document.activeElement?.id,document.querySelector('[data-mode].active')?.dataset.mode]");
 try{
  await win.loadFile(path.resolve(__dirname,'../UKS.html'));
  await wait(230);wc.focus();
  await run(`if($('welcomeDialog').open)$('welcomeEnter').click();
   window.mode166=()=>document.querySelector('[data-mode].active')?.dataset.mode;
   window.keys166=keyProfile=>{UKSPrefs.prefs.keyProfile=keyProfile;dispatchEvent(new Event('uks-hotkeys-change'))};
   window.load166=()=>{
    const doc=[IO.ent()];
    Build.fill(doc,[32,32,-32,64,64,32],'KB_TILE');
    Build.fill(doc,[256,160,-32,96,64,32],'KB_TILE');
    doc.push({kv:{classname:'func_detail',zhlt_noclip:'1'},solids:[Build.block([128,96,-16],[160,128,16],'KB_TILE')]});
    UKS.importContent([{name:'keys166.map',bytes:new TextEncoder().encode(IO.rawMap(doc))}],true);
    UKS.choose(0);$('bxyView').focus();
    return UKS.project()
   };
   keys166('uks');window.original166=load166();true`);
  await key('Right');await ok("UKS.items[0].g.lo[0]===48",'nudge changes geometry');
  await key('Backspace',['alt']);
  await ok("UKS.project()===original166&&UKS.items.length===3",'Alt+Backspace undoes instead of deleting');
  await key('Backspace',['alt','shift']);
  await ok("UKS.items[0].g.lo[0]===48&&UKS.items.length===3",'Alt+Shift+Backspace redoes through project history');
  await key('Z',['control']);await ok("UKS.project()===original166",'UKS Ctrl+Z retained');

  await run("$('bsearch').focus();$('bsearch').value='test';true");
  await key('A',['control']);await key('Backspace',['alt']);
  await ok("UKS.selected().length===1&&UKS.project()===original166",'text input captures select-all and backspace');
  await run("$('bsearch').value='';$('bsearch').dispatchEvent(new Event('input'));$('bxyView').focus();true");
  await ok("(()=>{const e=new KeyboardEvent('keydown',{key:'a',ctrlKey:true,isComposing:true,bubbles:true,cancelable:true});$('bxyView').dispatchEvent(e);return !e.defaultPrevented&&UKS.selected().length===1})()",'composition leaves document selection alone');

  await key('H',['control']);await ok("!UKS.visibleItem(UKS.items[1])",'Ctrl+H isolates selection');
  await key('A',['control']);await ok("UKS.selected().length===1",'select all excludes isolated-away objects');
  await key('H',['control']);await key('A',['control']);await ok("UKS.selected().length===3",'Ctrl+A selects all available objects');
  await run("$('bxyView').parentElement.querySelector('[title=\"切换单视图\"]').click();$('bxyView').focus();true");
  await ok("$('bviews').classList.contains('solo')",'single pane set up');
  await key('4',['control']);await ok("!$('bviews').classList.contains('solo')",'Ctrl+4 restores four views');
  await key('P',['alt']);await ok("$('bmodal').open&&$('btitle').textContent.includes('地图检查')",'Alt+P opens map checks');
  await key('Escape');await key('N',['control']);await ok("$('bmodal').open&&$('btitle').textContent==='新建地图'",'Ctrl+N opens new map');
  await key('Escape');await key('F9');await ok("$('build').open&&!UKS.BuildView.busy&&UKS.project()===original166",'F9 opens compiler options without starting a job');
  await key('Escape');await run("$('bfileMenu16').click();true");
  await key('Backspace');await ok("UKS.project()===original166&&UKS.items.length===3",'open command menu does not send Backspace to the map');

  await run("keys166('jack');$('bxyView').focus();true");
  for(const [letter,mode]of [['B','block'],['S','select'],['E','point'],['V','vertex'],['X','cut']]){
   await key(letter,['shift']);
   assert.equal(await run('mode166()'),mode,'J.A.C.K. Shift+'+letter)
  }
  await key('Z',['shift']);
  await ok("$('bxyView').parentElement.classList.contains('maxed')&&!UKS.Flight.active",'Shift+Z maximizes the focused 2D canvas without entering flight');
  await key('Z',['shift']);await ok("!$('bviews').classList.contains('solo')",'Shift+Z restores four panes');
  await run("$('bperspective').focus();true");await key('Z',['shift']);
  await ok("$('bperspective').parentElement.classList.contains('maxed')&&!UKS.Flight.active",'Shift+Z works in 3D');
  await key('4',['control']);await ok("!$('bviews').classList.contains('solo')",'Ctrl+4 restores a maximized 3D canvas');

  await run("$('bxyView').focus();window.original166=load166();true");
  await key('D',['control','shift']);
  await ok("UKS.items.length===3&&UKS.items.filter(i=>i.cls==='func_detail').length===2&&UKS.selected()[0]?.cls==='func_detail'",'detail conversion preserves geometry and selection');
  await run("window.detail166=UKS.project();true");
  await key('D',['control']);
  await ok("UKS.items.filter(UKS.visibleItem).length===1&&UKS.selected().length===0&&UKS.project()===detail166",'detail toggle is temporary and clears hidden selection');
  await key('A',['control']);await ok("UKS.selected().length===1",'select all excludes hidden detail brushes');
  await key('D',['control']);await ok("UKS.items.every(UKS.visibleItem)&&UKS.project()===detail166",'details can be displayed again');
  await key('A',['control']);await key('S',['control','shift']);
  await ok("UKS.items.length===3&&UKS.items.filter(i=>i.cls==='func_detail').length===1&&UKS.items.find(i=>i.cls==='func_detail').e.kv.zhlt_noclip==='1'",'structural conversion preserves configured detail entity parameters');
  await key('Backspace',['alt']);await ok("UKS.project()===detail166",'detail change supports safe undo');
  await key('Backspace',['alt','shift']);await ok("UKS.items.filter(i=>i.cls==='func_detail').length===1",'detail change supports safe redo');

  await run("$('bxyView').focus();window.original166=load166();UKS.choose([0,1]);true");
  await key('L',['control']);
  await ok("!UKS.Locked16.count&&UKS.items[0].g.lo[0]===288&&UKS.items[1].g.lo[0]===32",'Ctrl+L flips selection around its horizontal center');
  await key('Backspace',['alt']);await ok("UKS.project()===original166",'flip is undoable');
  await key('G',['control','shift']);
  await ok("$('blocateEntity166')?.value==='0'&&$('blocateBrush166')?.value==='0'",'locate brush accepts source entity and brush numbers');
  await run("$('blocateBrush166').value=1;$('bactions').lastElementChild.click();true");await wait(45);
  await ok("!$('bmodal').open&&UKS.selected()[0]?.id===1&&UKS.project()===original166",'locate selects the requested brush without edits');

  await run("keys166('uks');$('bxyView').focus();true");await key('L',['control']);
  await ok("UKS.Locked16.has(1)",'UKS shortcut profile still locks the selection');
  await key('L',['control']);await key('D',['control']);
  await ok("UKS.items.length===4",'UKS Ctrl+D still duplicates instead of hiding details');
  await key('Backspace',['alt']);await ok("UKS.items.length===3",'UKS duplicate undo');
  assert.deepEqual(errors,[]);
  console.log('PASS V1.66 edit, menu and input isolation, J.A.C.K. and UKS profiles, detail, mirror, brush location, compile window and safe Alt+Backspace');
  app.exit(0)
 }catch(error){
  console.error(error,await state().catch(()=>null),errors);
  app.exit(1)
 }
}).catch(error=>{console.error(error);app.exit(1)});
