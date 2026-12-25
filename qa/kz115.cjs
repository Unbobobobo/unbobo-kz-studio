// Run node make.js, then use Electron to run this file from a development checkout.
// This checks the generated local editor with synthetic user actions and no vendor API.
'use strict';
const {app,BrowserWindow}=require('electron'),path=require('path'),fs=require('fs'),assert=require('node:assert/strict');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const folder=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'uks-entities-'));
app.setPath('userData',path.join(folder,'profile'));
console.log('Temporary smoke test output',folder);
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
setTimeout(()=>{console.log('Timeout');app.exit(2)},80000);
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
 await run('if($("welcomeDialog").open)$("welcomeEnter").click();true');
 await run(`
 window.k115=s=>$('bkz115'+s);
 window.tab115=kind=>{if(!$('bmodal').open)$('bbasicEntity').click();k115(kind).click();return k115(kind).getAttribute('aria-pressed')==='true'};
 window.close115=()=>$('bmodal').close();
 window.value115=(name,val)=>{const x=k115(name);x.value=val;x.dispatchEvent(new Event('input',{bubbles:true}));x.dispatchEvent(new Event('change',{bubbles:true}))};
 window.xyz115=p=>p.forEach((v,i)=>value115('XYZ'[i],v));
 window.apply115=()=>k115('Apply').click();
 window.count115=cls=>UKS.doc.filter(e=>e.kv.classname===cls).length;
 window.group115=(...a)=>{a.forEach((i,j)=>UKS.choose(i,j!==0))};
 window.fits115=()=>[$('bmodal'),k115('Panel'),...k115('Panel').querySelectorAll('div')].every(n=>n.scrollWidth<=n.clientWidth+2)&&$('bmodal').scrollHeight<=$('bmodal').clientHeight+2;
 window.setup115=()=>{
  const d=[IO.ent()];
  for(const box of [[-320,-32,0,64,64,32],[-128,-32,0,64,64,32],[64,-32,0,64,64,32],[-384,128,0,24,24,24],[336,128,0,24,24,24],
   [-390,-96,-128,200,200,16],[-160,-96,-128,200,200,16],[64,-96,-128,200,200,16],[160,176,-16,96,96,16]])Build.fill(d,box);
  Build.room(d);
  UKS.importContent([{name:'kz_manual.map',bytes:new TextEncoder().encode(IO.rawMap(d))}],true);
  group115(0,1,2);window.before=UKS.project();return true
 };
 window.lidu=UKS.project();window.order115=UKS.items.map(it=>[it.ei,it.cls,it.g.center].join()).join('|');true`);
 const commit=async()=>{await run("apply115();true");await wait(55);assert(await run("!$('bmodal').open"),await run("$('berror').innerText"))};
 const undo=async()=>{assert(await run("$('bundo').click();true"));await wait(45)};
 const redo=async()=>{assert(await run("$('bredo').click();true"));await wait(45)};
 const nativeShortcut=async()=>{for(const type of ['keyDown','keyUp'])c.sendInputEvent({type,keyCode:'T',modifiers:['control','shift']});await wait(100)};
 assert(await run("count115('func_door')===71&&tab115('Start')&&k115('Apply').disabled&&fits115()"));
 await snap('timer');
 assert(await run("k115('Locate').click();UKS.selected()[0].e.kv.target==='counter_start'&&UKS.project()===lidu"));
 assert(await run("const down115=UKS.items.filter(i=>KZCheck115.down(i.e.kv));group115(...down115.map(i=>i.id));down115.length===62&&tab115('Bhop')&&fits115()"));
 await snap('lidu');
 assert(await run("value115('Lip',0);apply115();$('berror').innerText.includes('保留')&&UKS.project()===lidu"));
 await run("value115('Lip',4);value115('Speed',127);true");await commit();
 assert(await run("UKS.items.map(it=>[it.ei,it.cls,it.g.center].join()).join('|')===order115&&UKS.selected().length===62&&UKS.selected().every(it=>it.e.kv.speed==='127'&&it.e.solids.length===1)&&UKS.items.filter(it=>it.cls==='func_door'&&it.e.kv.speed==='100').length===9"));
 await undo();assert(await run("UKS.project()===lidu"));
 assert(await run("group115(UKS.items.find(i=>i.cls==='func_door'&&!KZCheck115.down(i.e.kv)).id);tab115('Bhop');apply115();$('berror').innerText.includes('横移')&&UKS.project()===lidu"));
 await run("close115();setup115()");await wait(90);
 await run("document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'g',ctrlKey:true,bubbles:true}));window.grouped=UKS.project();true");
 await nativeShortcut();
 assert(await run("$('bmodal').open&&k115('Bhop').classList.contains('active')&&UKS.meta.groups.length===1&&fits115()"));
 await snap('bhop');await commit();
 assert(await run("UKS.selected().length===3&&new Set(UKS.selected().map(it=>it.e)).size===3&&UKS.selected().every(it=>it.cls==='func_door'&&it.e.kv.lip==='4')&&UKS.meta.groups[0].members.length===3"));
 const bhop=await run('UKS.project()');await undo();assert(await run("UKS.project()===grouped"));await redo();assert.equal(await run("UKS.project()"),bhop);
 for(const role of ['Start','Finish']){
  assert(await run("group115(0);tab115('"+role+"')&&fits115()"));await commit()
 }
 assert(await run("count115('func_button')===2&&UKS.doc.some(e=>e.kv.target==='counter_off')&&UKS.doc.some(e=>e.kv.target==='counter_start')"));
 assert(await run("group115(0,1);window.unlinked=UKS.project();tab115('Return')&&k115('Apply').disabled&&k115('Name').value==='uks_return_01'"));
 assert(await run("xyz115([-320,0,-120]);apply115();$('berror').innerText.includes('反复')&&UKS.project()===unlinked"));
 assert(await run("xyz115([208,224,4]);value115('Yaw',-90);!k115('Apply').disabled&&fits115()"));await snap('pair');await commit();
 assert(await run("count115('trigger_teleport')===2&&count115('info_teleport_destination')===1&&UKS.selected().length===3&&UKS.selected().at(-1).e.kv.angles==='0 270 0'&&UKS.selected().slice(0,2).every(it=>it.g.fs.every(f=>f.tex==='AAATRIGGER'))"));
 const pair=await run("UKS.project()");await undo();assert(await run("UKS.project()===unlinked"));await redo();assert.equal(await run("UKS.project()"),pair);
 assert(await run("group115(0);tab115('Return');value115('Link',1);!k115('Apply').disabled&&k115('X').offsetWidth===0&&fits115()"));await commit();
 assert(await run("count115('trigger_teleport')===3&&count115('info_teleport_destination')===1&&UKS.selected()[0].e.kv.target==='uks_return_01'"));
 assert(await run("group115(UKS.items.find(i=>i.cls==='info_teleport_destination').id);tab115('Landing');value115('Yaw',90);k115('Name').readOnly&&fits115()"));await commit();
 assert(await run("UKS.selected()[0].e.kv.angles==='0 90 0'&&UKS.selected()[0].e.kv.targetname==='uks_return_01'"));
 assert(await run("tab115('Landing');value115('Action','new');xyz115([200,210,6]);k115('Name').value==='uks_return_02'&&!k115('Name').readOnly"));await commit();
 assert(await run("count115('info_teleport_destination')===2&&tab115('Light');xyz115([0,220,128]);value115('Color','#ff8c20');value115('Brightness',700);k115('Green').value==='140'&&fits115()"));
 await snap('light');await commit();
 assert(await run("UKS.selected()[0].e.kv._light==='255 140 32 700'&&tab115('Light');value115('Brightness',701);k115('Action').value==='edit'"));await commit();
 assert(await run("UKS.selected()[0].e.kv._light==='255 140 32 701'&&UKS.audit().map(row=>row.why).join('|')==='回传落点位置重叠|未识别补血设施'"));
 assert(await run("window.finished=UKS.project();UKS.importContent([{name:'kz_manual.uks.json',bytes:new TextEncoder().encode(finished)}],true);count115('func_door')===3&&count115('trigger_teleport')===3&&UKS.audit().map(row=>row.why).join('|')==='回传落点位置重叠|未识别补血设施'&&UKS.meta.groups[0].members.length===3"));
 assert(await run("group115(UKS.items.find(i=>i.cls==='trigger_teleport').id);tab115('Return');const newDest=k115('Link').options.length-1;value115('Link',newDest);k115('Link').selectedOptions[0].textContent.includes('uks_return_02')"));
 const relinkBefore=await run("UKS.project()");await commit();
 assert(await run("UKS.selected()[0].e.kv.target==='uks_return_02'&&UKS.audit().map(row=>row.why).join('|')==='回传落点位置重叠|未识别补血设施'"));
 await undo();assert.equal(await run('UKS.project()'),relinkBefore);
 assert(await run("const invalid115=IO.readMAP(JSON.parse(UKS.project()).source).all;invalid115.find(e=>e.kv.classname==='trigger_teleport').kv.target='missing115';UKS.importContent([{name:'broken.map',bytes:new TextEncoder().encode(IO.rawMap(invalid115))}],true);$('bcheck').click();$('bmodal').innerText.includes('回传区找不到落点')"));
 assert(await run("document.querySelector('#bfields .auditline button').click();UKS.selected()[0].e.kv.target==='missing115'"));
 await undo();
 await run("$('bsettings').click();$('kzEnhanced').click();$('settingsClose').click();true");await wait(120);
 assert(await run("!UKSPrefs.prefs.kzEnhanced&&tab115('Light')&&!k115('Bhop')&&!k115('Start')&&!k115('Finish')&&fits115()"));
 await snap('ordinary');await run("close115();$('bsettings').click();$('kzEnhanced').click();$('settingsClose').click();true");await wait(100);
 await run("$('bsettings').click();document.querySelector('input[name=uksTheme][value=dark]').click();$('settingsClose').click();true");
 await wait(100);assert(await run("tab115('Light')&&fits115()"));await snap('dark');await run("close115();true");
 for(const size of [940,1024,1180,1280,1440,1920]){
  w.setContentSize(size,Math.max(640,Math.round(size*.56)));await wait(80);
  const dim=await run("(()=>{const n=$('bbasicEntity').parentElement;return [n.clientWidth,n.scrollWidth]})()");
  console.log('command bar',size,dim);assert(dim[1]<=dim[0]+1)
 }
 assert.deepEqual(failures,[]);console.log('PASS basic entity dialog, lidu 62 independent doors, undo, grouping, protected doors, paired returns, timers, light, reload, ordinary mode and layouts');app.exit(0)
 }catch(err){console.error(err,failures);console.error(await run("[$('bmsg')?.textContent,$('bmodal').open,$('bmodal').innerText.slice(0,550),UKS.selected().length,UKS.audit().slice(0,3)]").catch(()=>null));await snap('fail');app.exit(1)}
}).catch(err=>{console.error(err);app.exit(1)});
