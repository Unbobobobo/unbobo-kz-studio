// Generate UKS.html with node make.js, then launch this file with Electron.
// These checks use the editor and a disposable map, never the installed game.
'use strict';
const {app,BrowserWindow}=require('electron');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const folder=fs.mkdtempSync(path.join(os.tmpdir(),'uks-preview13-'));
app.setPath('userData',path.join(folder,'profile'));
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
console.log('Temporary Play Mode and lighting QA output',folder);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
setTimeout(()=>{console.error('Timed out');app.exit(2)},80000);

app.whenReady().then(async()=>{
 const w=new BrowserWindow({show:false,width:1376,height:860,useContentSize:true,webPreferences:{backgroundThrottling:false}});
 const c=w.webContents,errors=[];
 c.session.webRequest.onBeforeRequest((request,reply)=>{
  const cancel=/^(?:https?|wss?):/.test(request.url);
  if(cancel)errors.push('Unexpected network request: '+request.url);
  reply({cancel})
 });
 c.on('console-message',e=>{if(e.level==='error'){errors.push(e.message);console.error(e.message,e.lineNumber)}});
 const run=s=>c.executeJavaScript(s,true);
 const check=async(s,label)=>assert.ok(await run(s),label);
 const until=async(s,label,timeout=2600)=>{
  const end=Date.now()+timeout;
  do{if(await run(s))return;await wait(32)}while(Date.now()<end);
  throw Error('Timed out: '+label)
 };
 const input=(type,keyCode,modifiers=[])=>c.sendInputEvent({type,keyCode,modifiers});
 const tap=async(k,mods=[],hold=50)=>{
  input('keyDown',k,mods);await wait(hold);input('keyUp',k,mods);await wait(85)
 };
 const held=async(k,condition,label,mods=[])=>{
  input('keyDown',k,mods);
  try{await until(condition,label)}finally{input('keyUp',k,mods)}
 };
 const snap=async(name)=>{
  await wait(150);
  fs.writeFileSync(path.join(folder,name+'.png'),(await c.capturePage()).resize({width:1100}).toPNG())
 };
 // Compare actual 3D pixels away from the toolbar and viewport captions.
 // This catches a live-light toggle that updates only the button or state.
 const pixels=async()=>{
  await wait(140);
  const r=await run(`(()=>{const r=view13.getBoundingClientRect();
   return {x:Math.round(r.left+r.width*.2),y:Math.round(r.top+r.height*.32),
           width:Math.floor(r.width*.6),height:Math.floor(r.height*.39)}})()`);
  assert(r.width>60&&r.height>35,'3D view has no drawable area');
  return (await c.capturePage(r)).resize({width:120,height:72}).toBitmap()
 };
 const change=(a,b)=>{
  assert.equal(a.length,b.length);let changed=0;
  for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>18)changed++;
  return changed/(a.length/4)
 };
 try{
  await w.loadFile(path.resolve(__dirname,'../UKS.html'));await wait(420);c.focus();
  await run(`
   if($('welcomeDialog').open)$('welcomeEnter').click();
   window.view13=$('bperspective');
   window.preview13=UKS.Preview13;
   window.ps13=()=>preview13.state;
   window.visible13=id=>{
    const n=$(id);if(!n)return false;
    const r=n.getBoundingClientRect();
    return r.width>0&&r.height>0&&getComputedStyle(n).visibility!=='hidden'
   };
   window.fits13=id=>{
    if(!visible13(id))return false;
    const n=$(id),r=n.getBoundingClientRect();
    return r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&n.scrollWidth<=n.clientWidth+2
   };
   window.same13=()=>UKS.project()===original13;
   window.blank13=()=>{
    $('bnew').click();$('bactions').lastElementChild.click();view13.focus();
    window.original13=UKS.project();return !UKS.items.length
   };
   window.make13=()=>{
    const d=[IO.ent()];
    Build.fill(d,[-448,-352,-32,896,704,32],'KB_TILE');
    Build.fill(d,[128,72,0,84,100,80],'KB_SIDE');
    const start=IO.ent('func_button');Object.assign(start.kv,{target:'counter_start',spawnflags:'1'});
    start.solids.push(Build.block([-48,-28,50],[-40,-4,76],'UKS_AMBER'));
    d.push(Build.point('info_player_start',[-96,-16,36],{angles:'0 0 0'}),start,
     Build.point('light',[12,-64,144],{_light:'255 72 24 1600'}));
    UKS.importContent([{name:'preview13.map',bytes:new TextEncoder().encode(IO.rawMap(d))}],true);
    UKS.choose(0);$('bfocus').click();UKS.choose(null);view13.focus();
    window.original13=UKS.project();return true
   };
   window.read13=()=>[preview13.playing,preview13.mode,ps13()?.eye,ps13()?.speed,
    ps13()?.ground,ps13()?.message,$('bmsg')?.textContent,$('bplayHud13')?.innerText,
    document.activeElement?.id,document.querySelector('dialog[open]')?.id];
   true`);
  await check("UKS.webgl&&preview13&&!preview13.playing&&preview13.mode==='edit'","Editor ready");
  await check("blank13()","Blank project");
  await tap('F5');await check("!preview13.playing&&same13()&&!visible13('bplayHud13')","Empty map must not start play");
  await check("make13()","Create test map");await wait(180);
  await check("fits13('bplay13')&&fits13('blp13')","Play and lighting controls available");

  await check("$('bprompt').focus();document.activeElement===$('bprompt')","Focus prompt");
  await tap('F5');await tap('F6');await tap('F7');
  await check("!preview13.immersive&&preview13.mode==='edit'&&same13()&&!document.querySelector('dialog[open]')","Typing should not trigger previews");
  await check(`
   UKS.choose(0);document.querySelector('[data-mode=cut]').click();
   (()=>{
    const v=UKS.views[0],r=v.c.getBoundingClientRect();
    for(const [type,x]of [['down',-192],['move',192],['up',192]]){
     v.c.dispatchEvent(new PointerEvent('pointer'+type,{pointerId:9,pointerType:'mouse',button:0,
      buttons:type==='up'?0:1,clientX:r.left+v.w/2+(x-v.x)*v.z,clientY:r.top+v.h/2+v.y*v.z}))
    }
   })();view13.focus();!$('bcutBar').hidden&&!$('bcutApply').disabled`,"Create pending split");
  await tap('F5');await tap('F7');
  await check("!preview13.immersive&&!$('bcutBar').hidden&&!$('bcutApply').disabled&&same13()","Preserve pending cut");
  await run("$('bcutCancel').click();document.querySelector('[data-mode=select]').click();UKS.choose(null);view13.focus();true");
  await tap('F6');await until("preview13.mode==='full'","Fullbright shortcut");
  const full=await pixels();
  await tap('F6');await until("preview13.mode==='live'","Live shortcut");
  const live=await pixels();await snap('live');
  const litDelta=change(full,live);
  assert(litDelta>.01,'Fullbright and live views look identical: '+litDelta);
  await check("same13()&&!preview13.playing","View modes are not edits");
  await check("UKS.choose(UKS.items.find(i=>i.cls==='light').id);$('bdelete').click();preview13.mode==='live'&&!same13()","Delete light in live mode");
  const dark=await pixels();
  assert(change(live,dark)>.01,'Deleting a light did not redraw the scene');
  await check("$('bundo').click();UKS.choose(null);view13.focus();same13()&&preview13.mode==='live'","Undo restores the light");
  const restored=await pixels();
  assert(change(restored,live)<change(dark,live)*.35,'Undo did not restore the rendered light');
  await check(`UKS.choose(UKS.items.find(i=>i.cls==='light').id);$('blp13').click();
   $('blpIntensity').value=190;$('blpIntensity').dispatchEvent(new Event('input'));same13()&&!$('blpApply').disabled`,"Preview without saving");
  await check(`$('blpClose').click();$('blp13').click();$('blpIntensity').value==='1600'&&same13()`,"Cancel lighting changes");
  await run("$('blpClose').click();UKS.choose(null);view13.focus();true");
  await tap('F6');await until("preview13.mode==='edit'","Return to editing light");
  for(const [id,mode]of [['blpFull','full'],['blpLive','live'],['blpEdit','edit']]){
   await check("if(!visible13('"+id+"'))$('blp13').click();visible13('"+id+"')&&visible13('blpBake')","Lighting menu: "+id);
   await run("$('"+id+"').click();view13.focus();true");
   await until("preview13.mode==='"+mode+"'&&same13()","Lighting mode: "+mode)
  }
  await run("if(visible13('blpEdit'))$('blp13').click();view13.focus();true");

  await tap('F5',['shift']);
  await until("preview13.playing&&ps13()?.ground&&visible13('bplayHud13')","Spawn and HUD");
  await check("Math.abs(ps13().eye[0]+96)<.1&&Math.abs(ps13().eye[1]+16)<.1&&Math.abs(ps13().eye[2]-64)<.2&&!ps13().hasSave","Spawn location and standing eye height");
  await tap('E');await until("ps13().running&&ps13().timer>0","Use timer start button");
  await tap('C');await check("ps13().hasSave&&same13()","Checkpoint saved");
  await held('D',"ps13().speed>30&&ps13().eye[1]<-24","Move away from checkpoint");
  await tap('V');await until("Math.abs(ps13().eye[1]+16)<.1&&ps13().speed<.1","Read checkpoint");
  await held('Control',"ps13().duck&&ps13().eye[2]<40","Crouch",['control']);
  await until("!ps13().duck&&ps13().ground&&ps13().eye[2]>60","Uncrouch");
  await held('Space',"ps13().jumpCount===1&&!ps13().ground&&ps13().eye[2]>69","Jump from ground");
  await until("ps13().ground&&ps13().jumpCount===1&&Math.abs(ps13().vel[2])<.1","Land after jump");
  await held('W',"ps13().eye[0]>-92","Walk forward");
  await tap('R');await until("ps13().jumpCount===0&&ps13().speed<.1&&Math.abs(ps13().eye[0]+96)<.1&&!ps13().running","Reset restores spawn");
  await snap('play');

  const [x,y]=await run("(()=>{const r=view13.getBoundingClientRect();return [Math.round(r.left+r.width/2),Math.round(r.top+r.height/2)]})()");
  for(const clickCount of [1,2])for(const type of ['mouseDown','mouseUp']){
   c.sendInputEvent({type,x,y,button:'left',clickCount});await wait(40)
  }
  await tap('Delete');await tap('Z',['control']);
  await check("preview13.playing&&!UKS.Flight.active&&same13()&&!UKS.selected().length&&$('bpathPanel').hidden","Playing cannot select, edit, undo or enter path mode");
  await tap('Escape');await until("!preview13.playing&&!visible13('bplayHud13')&&same13()","Escape returns to editor");
  await tap('F5');await until("preview13.playing","Camera start");
  await tap('F5');await until("!preview13.playing&&same13()","F5 toggles off");
  await run("$('bplay13').click();true");await until("preview13.playing","Play button");
  input('keyDown','W');await wait(80);
  await run("window.dispatchEvent(new Event('blur'));true");input('keyUp','W');
  await until("!preview13.playing&&!UKS.Flight.active&&same13()","Focus loss ends preview");
  w.setContentSize(1024,640);await wait(300);
  await check("fits13('bplay13')&&fits13('blp13')&&view13.closest('.pane').querySelector('.ph').scrollWidth<=view13.closest('.pane').querySelector('.ph').clientWidth+2","Compact toolbar");
  await run("$('blp13').click();true");await wait(80);
  await check("['blpEdit','blpLive','blpFull','blpBake'].every(fits13)","Compact lighting options");
  await snap('compact-lighting');
  await run("$('blpLive').click();view13.focus();true");
  await tap('F5',['shift']);await until("preview13.playing&&fits13('bplayHud13')","Compact HUD");
  await snap('compact-play');
  await tap('Escape');await until("!preview13.playing&&same13()","Final exit");
  await check("$('bundo').click();same13()===false&&!UKS.items.length","Previews added no undo entries");
  await check("$('bredo').click();same13()","Redo restores exactly the draft");
  // Aim directly at the timer brush, modify it once, then retry without
  // rebuilding the map. All of the following runs in the compact layout.
  await run("UKS.choose(null);view13.focus();true");
  await tap('F5',['shift']);await until("preview13.playing&&ps13().ground","V1.4 spawn");
  await tap('C');await tap('F');await until("!preview13.playing&&preview13.canRetry","F returns to brush edit");
  await check("UKS.selected().length===1&&UKS.selected()[0].cls==='func_button'&&$('bface').title==='UKS_AMBER'&&fits13('bretry14')&&same13()","Visible face selected, retry button available, no map change");
  await snap('edit-hit');
  await check(`$('bn00').value='-40';$('bn00').dispatchEvent(new Event('change'));view13.focus();
   UKS.selected()[0].g.lo[0]===-40&&!same13()&&preview13.canRetry`,"Move target by 8u");
  await tap('F5',['alt']);await until("preview13.playing&&ps13().hasSave&&Math.abs(ps13().eye[0]+96)<.01","Retry saved point");
  await tap('F');await until("preview13.canRetry&&!preview13.playing","Second edit");
  await check("$('bundo').click();same13()&&preview13.canRetry","Undo edit in same project preserves retry");
  await run("$('bretry14').click();true");await until("preview13.playing&&ps13().hasSave","Retry button");
  await tap('Escape');await until("!preview13.playing&&!preview13.canRetry&&same13()","Escape leaves no persistent point");
  await run("preview13.startOn(1);true");
  await until("preview13.playing&&ps13().ground&&Math.abs(ps13().eye[2]-144)<.01","Start on a specific platform");
  await tap('F');await check("preview13.playing&&$('bplayHud13').innerText.includes('请将准星')","A miss stays in play mode");
  await tap('Escape');
  await tap('F5',['shift']);await tap('F');await until("preview13.canRetry&&!preview13.playing","Return without C");
  await run("$('bretry14').click();true");await until("preview13.playing&&!ps13().hasSave&&Math.abs(ps13().eye[0]+96)<.01","Return to original start");
  await tap('F');await until("preview13.canRetry&&!preview13.playing","Prepare cross-project safety test");
  await check("make13()&&!preview13.canRetry&&!visible13('bretry14')","Reopening same filename clears retry");
  await tap('F5',['alt']);await check("!preview13.playing&&same13()","No cross-project return");
  assert.deepEqual(errors,[]);
  console.log('PASS native F5/F6, spawn, timer, movement, checkpoints, F edit, retry, same-name project safety, focus safety, rendered lighting, undo, compact layout and offline operation');
  app.exit(0)
 }catch(e){
  console.error(e,errors,await run("typeof read13==='function'?read13():$('bmsg')?.textContent").catch(()=>null));
  await snap('fail').catch(()=>{});app.exit(1)
 }
}).catch(err=>{console.error(err);app.exit(1)});
