// Run node make.js first. The temporary Electron profile and generated MAP
// exercise the viewport like a user without touching an installed game.
'use strict';
const {app,BrowserWindow}=require('electron'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const folder=fs.mkdtempSync(path.join(os.tmpdir(),'uks-dim14-'));
app.setPath('userData',path.join(folder,'profile'));app.commandLine.appendSwitch('enable-unsafe-swiftshader');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
console.log('Dimension QA output',folder);
setTimeout(()=>app.exit(2),60000);
app.whenReady().then(async()=>{
 const w=new BrowserWindow({show:false,width:1280,height:800,useContentSize:true,webPreferences:{backgroundThrottling:false}});
 const c=w.webContents,errors=[];
 c.session.webRequest.onBeforeRequest((r,reply)=>{const cancel=/^(?:https?|wss?):/.test(r.url);if(cancel)errors.push(r.url);reply({cancel})});
 c.on('console-message',e=>{if(e.level==='error')errors.push(e.message)});
 const run=s=>c.executeJavaScript(s,true);
 const capture=async name=>{await wait(160);fs.writeFileSync(path.join(folder,name+'.png'),(await c.capturePage()).toPNG())};
 const test=async(s,name)=>assert.ok(await run(s),name);
 const key=async keyCode=>{for(const type of ['keyDown','keyUp'])c.sendInputEvent({type,keyCode});await wait(90)};
 try{
  await w.loadFile(path.resolve(__dirname,'../UKS.html'));await wait(450);c.focus();
  await run(`
   if($('welcomeDialog').open)$('welcomeEnter').click();
   window.loadDimFixture=()=>{
    const map=[IO.ent(),IO.ent('func_door'),Build.point('light',[230,0,64])];
    map[1].kv.speed='125';
    map[1].solids.push(Build.block([-64,-32,-16],[64,32,16],'KB_SIDE','KB_TILE'));
    UKS.importContent([{name:'units.map',bytes:new TextEncoder().encode(IO.rawMap(map))}],true);
    UKS.choose(0);$('bfocus').click();$('bperspective').focus();window.baseline=UKS.project()
   };
   window.dimVisible=()=>!!$('bdim14').getClientRects().length;
   window.dimFits=()=>{
    const p=$('bdim14'),r=p.getBoundingClientRect(),b=$('bperspective').getBoundingClientRect();
    const top=$('bfly').closest('.ph').getBoundingClientRect(),low=$('bplay13').closest('.pv13Strip').getBoundingClientRect();
    return r.width>0&&r.left>b.left&&r.right<b.right&&r.top>=top.bottom&&r.bottom<=low.top&&p.scrollWidth<=p.clientWidth+1
   };
   window.dimOpen=a=>$('bdim'+a+'14').dispatchEvent(new MouseEvent('dblclick',{bubbles:true,cancelable:true}));
   window.dimInput=n=>{const f=$('bdimValue14');f.value=n;f.dispatchEvent(new Event('input',{bubbles:true}))};
   window.dimEdited=()=>!$('bdimValue14').closest('.dimEdit14').hidden;
   loadDimFixture();true`);
  await wait(220);
  await test(`dimVisible()&&dimFits()&&['128','64','32'].every((n,i)=>$('bdim'+'XYZ'[i]+'14').textContent.includes(n))`,'XYZ readout');
  await capture('readout');
  const [x,y]=await run(`(()=>{const r=$('bdimX14').getBoundingClientRect();return [Math.floor(r.left+r.width/2),Math.floor(r.top+r.height/2)]})()`);
  for(const clickCount of [1,2])for(const type of ['mouseDown','mouseUp']){
   c.sendInputEvent({type,button:'left',x,y,clickCount});await wait(35)
  }
  await test("dimEdited()&&$('bdimValue14')===document.activeElement&&dimFits()","Double click");
  await test("dimInput(0);$('bdimApply14').disabled&&UKS.project()===baseline","Invalid value");
  await test("$('bdimAnchor141').click();dimInput(160);!$('bdimApply14').disabled&&$('bdimGuide14').firstChild.getAttribute('d').length>16&&UKS.project()===baseline","Centred live preview");
  await capture('preview');await key('Enter');
  await test("!dimEdited()&&UKS.selected()[0].g.lo[0]===-80&&UKS.selected()[0].g.hi[0]===80&&UKS.selected()[0].e.kv.speed==='125'","Apply and retain entity");
  await test("$('bundo').click();UKS.project()===baseline","One undo");
  await test("dimOpen('Z');dimInput(56);$('bdimAnchor142').getAttribute('aria-pressed')==='true'","Top anchored default");
  await key('Escape');await test("!dimEdited()&&UKS.project()===baseline","Cancel");
  await test("dimOpen('Z');dimInput(56);$('bdimApply14').click();UKS.selected()[0].g.hi[2]===16&&UKS.selected()[0].g.lo[2]===-40","Fixed top");
  await test("$('bundo').click();dimOpen('Y');dimInput(80);UKS.choose(1);!dimVisible()&&UKS.project()===baseline","Stale selection and point entity");
  await test("UKS.choose(0,true);!dimVisible()&&UKS.selected().length===2","No bulk edits");
  await test("UKS.choose(0);$('bdimToggle14').click();dimVisible()&&$('bdimX14').hidden","Fold");
  await test("$('bdimToggle14').click();!$('bdimX14').hidden","Unfold");
  await run("$('bpush3').click();true");await wait(50);await test('!dimVisible()','Hide during push');
  await run("$('bpush3').click();true");await wait(50);await test('dimVisible()','Restore after push');
  await run("$('bplay13').click();true");await wait(180);await test("UKS.Preview13.playing&&!dimVisible()","Hide during preview");
  await key('Escape');await run("$('bfocus').click();true");
  w.setContentSize(1024,640);await wait(260);
  await test("dimVisible()&&dimFits()","Compact readout");
  await test("dimOpen('Y');dimInput(80);dimEdited()&&dimFits()&&UKS.project()===baseline","Compact editor");
  await capture('compact');await key('Escape');
  await test("UKS.project()===baseline&&!dimEdited()","Clean edit state");
  assert.deepEqual(errors,[]);
  console.log('PASS 3D dimensions, native double click, anchor edits, preview, undo, stale selection, compact display, Play isolation and offline run');
  app.exit(0)
 }catch(err){
  console.error(err,errors,await run(`[$('bmsg')?.textContent,$('bdim14')?.outerHTML,document.activeElement?.id]`).catch(()=>null));
  await capture('failure');app.exit(1)
 }
}).catch(e=>{console.error(e);app.exit(1)});
