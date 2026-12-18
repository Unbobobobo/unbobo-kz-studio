// Run after node make.js with a local Electron. All map data is temporary.
'use strict';
const {app,BrowserWindow}=require('electron');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'uks-quick14-'));
console.log('Quick actions QA',temp);
app.setPath('userData',path.join(temp,'profile'));
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
const wait=n=>new Promise(ok=>setTimeout(ok,n));
setTimeout(()=>app.exit(2),65000);
app.whenReady().then(async()=>{
 const w=new BrowserWindow({show:false,width:1376,height:860,useContentSize:true,webPreferences:{backgroundThrottling:false}});
 const c=w.webContents,errors=[],run=s=>c.executeJavaScript(s,true);
 c.session.webRequest.onBeforeRequest((r,cb)=>{const cancel=/^(?:https?|wss?):/.test(r.url);if(cancel)errors.push(r.url);cb({cancel})});
 c.on('console-message',e=>{if(e.level==='error'){errors.push(e.message);console.error(e.message,e.lineNumber)}});
 const mouse=async(type,[x,y],button='right')=>{
  c.sendInputEvent({type,x,y,button,clickCount:1,modifiers:type==='mouseMove'&&button==='right'?['rightButtonDown']:[]});await wait(35)
 };
 const click=async(p,b='right')=>{await mouse('mouseMove',p,'none');await mouse('mouseDown',p,b);await mouse('mouseUp',p,b);await wait(90)};
 const key=async keyCode=>{for(const type of ['keyDown','keyUp'])c.sendInputEvent({type,keyCode});await wait(90)};
 const snap=async n=>{c.invalidate();await wait(285);fs.writeFileSync(path.join(temp,n+'.png'),(await c.capturePage()).resize({width:1150}).toPNG())};
 const chk=async(s,text)=>assert.ok(await run(s),text);
 const menu=async(id)=>{await chk("!!act('"+id+"')","action "+id);await click(await run("mid(act('"+id+"'))"),'left')};
 try{
  await w.loadFile(path.resolve(__dirname,'../UKS.html'));await wait(420);c.focus();
  await run(`
   if($('welcomeDialog').open)$('welcomeEnter').click();
   window.Q14=UKS.Quick14;window.v=$('bperspective');window.q=$('bquick14');
   window.mid=n=>{const r=n.getBoundingClientRect();return [Math.round(r.left+r.width/2),Math.round(r.top+r.height/2)]};
   window.act=n=>q.querySelector('[data-action='+n+']');
   window.filter=n=>q.querySelector('[data-filter='+n+']');
   window.fits=()=>{const r=q.getBoundingClientRect();return r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&q.clientWidth+1>=q.scrollWidth};
   window.load14=()=>{
    const d=[IO.ent()];for(const x of [-64,192,448])Build.fill(d,[x,-64,-32,128,128,32],'KB_TILE');
    d.push(Build.point('light',[0,0,64],{_light:'255 133 13 500'}));
    UKS.importContent([{name:'quick.map',bytes:new TextEncoder().encode(IO.rawMap(d))}],true);
    UKS.choose(0);$('bfocus').click();UKS.choose(null);v.focus();window.original14=UKS.project();return true
   };
   window.same=()=>original14===UKS.project();
   window.ro=UKS.project();UKS.choose(UKS.items.find(QuickTools14.isDoor).id);
   window.s0=UKS.selected()[0].id;true`);
  await click(await run("mid($('bsimilar14'))"),'left');
  await chk("fits()&&Q14.opened&&filter('bhop')&&$('bqApply14').disabled","Open similar from inspector");
  await mouse('mouseMove',await run("mid(filter('bhop'))"),'none');
  await chk("Q14.matches.length===62&&UKS.selected()[0].id===s0&&UKS.selected().length===1&&UKS.project()===ro","Hover only");
  await click(await run("mid(filter('bhop'))"),'left');await click(await run("mid(filter('size'))"),'left');
  await chk("Q14.matches.length===15&&!$('bqApply14').disabled&&UKS.project()===ro","Combined criteria");
  await snap('lidu-select');
  await click(await run("mid($('bqApply14'))"),'left');
  await chk("!Q14.opened&&UKS.selected().length===15&&UKS.selected().every(QuickTools14.isDoor)&&UKS.project()===ro","Select 15 without editing");
  await run("load14()");await wait(180);
  await run("UKS.choose(2);$('bgroups').click();window.button14=s=>[...$('bfields').querySelectorAll('button')].find(n=>n.textContent===s);button14('新建可见组').click();button14('隐藏').click();$('bmodal').close();UKS.choose(0);$('bsimilar14').click();filter('size').click();true");
  await chk("Q14.matches.length===2&&!Q14.matches.includes(2)&&!UKS.visibleItem(UKS.items[2])","Exclude hidden group");
  await key('Escape');await run("load14()");await wait(180);
  const p=await run('mid(v)');
  await click(p);
  await chk("Q14.opened&&fits()&&act('dimension')&&act('similar')&&act('stand')&&!UKS.Flight.active&&same()","Right click on a solid");
  await snap('menu');await key('Escape');
  await chk("!Q14.opened&&same()&&!UKS.selected().length","Esc leaves selection unchanged");
  await run("UKS.choose(3);window.savedMat14=UKS.mat;true");
  await click(p);await menu('similar');await run("filter('size').click();true");await key('Escape');
  await chk("UKS.selected().length===1&&UKS.selected()[0].id===3&&UKS.mat===savedMat14&&same()","Cancel match keeps selection and texture");
  await click(p);await menu('similar');await run("filter('size').click();$('bqAdd14').click();true");
  await chk("UKS.selected().length===4&&UKS.selected()[0].id===3&&same()","Append to original selection in order");
  await run("UKS.choose(null);true");
  await click(p);await menu('copy');
  await chk("same()&&!Q14.opened&&!UKS.selected().length","Copy without document edits");
  await click(p);await menu('paste');await chk("UKS.items.length===5&&UKS.selected().length===1&&!same()","Paste at face");
  await chk("$('bundo').click();same()","Undo paste");
  await click(p);await menu('fill15');
  await chk("UKS.LightingUI15.active&&$('bl15Range').value==='selection'&&UKS.LightingUI15.plan.points.length===1&&UKS.LightingUI15.plan.points[0].id===0&&same()","Right click fill targets only this platform");
  await key('Escape');await run("UKS.choose(null);true");
  await click(p);await menu('dimension');await chk("UKS.DimensionUI14.editing&&same()","Open dimensions from face");await key('Escape');
  await click(p);await menu('similar');await chk("filter('size')&&fits()","Open filters from 3D menu");
  await run("filter('size').click();$('bqApply14').click();true");
  await chk("UKS.selected().length===3&&same()","Match three solids");
  await run("UKS.choose(0);UKS.choose(1,true);true");await click(p);await menu('gap');
  await chk("$('bqGap14').value==='128'","Net gap");
  await run("$('bqGap14').value='120';$('bactions').lastElementChild.click();true");await wait(140);
  await chk("UKS.items[1].g.lo[0]===184&&UKS.items[0].g.lo[0]===-64","Adjust only second platform");
  await chk("$('bundo').click();UKS.choose(null);same()","Undo gap");
  await click(p);await menu('stand');await chk("UKS.Preview13.playing&&UKS.Preview13.state.ground&&same()","Test from platform");
  await key('Escape');await run("load14()");await wait(130);
  await mouse('mouseDown',p);c.sendInputEvent({type:'keyDown',keyCode:'W'});await wait(45);
  await chk("UKS.Flight.active&&!Q14.opened","W begins flight before the long press");
  c.sendInputEvent({type:'keyUp',keyCode:'W'});await mouse('mouseUp',p);await wait(85);
  await chk("!UKS.Flight.active&&!Q14.opened&&same()","No menu after keyboard movement");
  await mouse('mouseDown',p);await wait(260);
  await chk("UKS.Flight.active&&!Q14.opened","Hold starts flight");
  await mouse('mouseUp',p);await wait(90);
  await chk("!UKS.Flight.active&&!Q14.opened&&same()","Release flight");
  await mouse('mouseDown',p);await mouse('mouseMove',[p[0]+25,p[1]+9]);await chk("UKS.Flight.active","Drag starts flight");
  await mouse('mouseUp',p);await wait(90);
  const xy=await run("mid($('bxyView'))");
  await click(xy);await chk("Q14.opened&&act('light')&&fits()","2D light menu");await menu('light');
  await chk("$('bmodal').open&&$('bkz115Light').getAttribute('aria-pressed')==='true'&&same()","Lamp editor");
  await run("$('bmodal').close();window.oldX=UKS.views[0].x;true");await wait(80);
  await mouse('mouseDown',xy);await mouse('mouseMove',[xy[0]+34,xy[1]+15]);await mouse('mouseUp',[xy[0]+34,xy[1]+15]);
  await chk("UKS.views[0].x!==oldX&&!Q14.opened","2D drag pans");
  await run("window.tile14=$('btiles').querySelector('button[title=KB_TILE]');tile14.scrollIntoView({block:'nearest'});true");await wait(80);
  await click(await run("mid(tile14)"));await chk("!!act('uses')&&!!act('variant')&&fits()","Texture menu");
  await menu('uses');await chk("UKS.selected().length===3&&same()","Material selection");
  await click(await run("mid(tile14)"));await menu('replace');
  await chk("$('bmodal').open&&$('badvUvOp').value==='replace'&&$('badvFrom').value==='KB_TILE'&&$('badvUvScope').value==='all'&&!$('badvGlobal').checked&&same()","Replace the right texture in the visible selection only");
  await run("$('bmodal').close();true");await wait(70);
  await click(await run("mid(tile14)"));await menu('variant');
  await chk("$('btex').open&&$('bimageMode').classList.contains('active')&&same()","Use texture as reference with no API call");
  await run("$('btex').close();$('bisolate').click();UKS.choose(0);$('bsimilar14').click();filter('size').click();true");
  await chk("Q14.matches.length===3&&same()","Visible matches only");
  await key('Escape');await run("$('bisolate').click();UKS.choose(0);$('bisolate').click();$('bsimilar14').click();filter('size').click();true");
  await chk("Q14.matches.length===1&&same()","Ignore objects outside isolation");
  await key('Escape');w.setContentSize(1024,640);await wait(180);await run("load14()");await wait(130);
  await click(await run("mid(v)"));await chk("Q14.opened&&fits()&&!act('paste')","Small display and clipboard cleared for a new project");
  await snap('compact');await chk("Q14.opened&&fits()&&!!act('similar')","Menu stays open at 1024 x 640");await key('Escape');
  await chk("!Q14.opened&&same()","Final clean state");
  assert.deepEqual(errors,[]);console.log('PASS selection 62/15, context menu, copy/paste, dimensions, gap, play from brush, right flight / pan, light, texture, isolation, small screen, no network');
  app.exit(0)
 }catch(e){
  console.error(e,errors,await run("[UKS.Quick14.opened,UKS.Flight.active,$('bmsg')?.textContent,$('bquick14')?.innerText,document.activeElement?.id,UKS.selected().map(i=>i.id)]").catch(()=>null));
  await snap('failure');app.exit(1)
 }
}).catch(e=>{console.error(e);app.exit(1)});
