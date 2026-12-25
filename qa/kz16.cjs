// Run Electron against this script after node make.js. No game or API required.
'use strict';
const {app,BrowserWindow}=require('electron'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const wait=n=>new Promise(resolve=>setTimeout(resolve,n));
const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'uks-kz16-'));
app.setPath('userData',path.join(dir,'profile'));console.log('Temporary UI test',dir);
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
setTimeout(()=>app.exit(2),55000);
app.whenReady().then(async()=>{
 const w=new BrowserWindow({show:false,width:1024,height:640,useContentSize:true,webPreferences:{backgroundThrottling:false}}),c=w.webContents;
 const errors=[];
 c.session.webRequest.onBeforeRequest((d,cb)=>{const cancel=/^https?:/.test(d.url);if(cancel)errors.push('unexpected web request');cb({cancel})});
 c.on('console-message',e=>{if(e.level==='error')errors.push(e.message)});
 const run=s=>c.executeJavaScript(s,true),shot=async name=>{await wait(140);fs.writeFileSync(path.join(dir,name+'.png'),(await c.capturePage()).toPNG())};
 const check=async s=>assert.ok(await run(s),s);
 const apply=async()=>{await run("ke('Apply').click();true");await wait(55);await check("!$('bmodal').open")};
 try{
  await w.loadFile(path.resolve(__dirname,'../UKS.html'));await wait(540);
  await run(`
   if($('welcomeDialog').open)$('welcomeEnter').click();
   window.ke=k=>$('bkz115'+k);
   window.setup=()=>{
    const d=[IO.ent()];
    Build.fill(d,[-256,-256,-32,512,512,32]);Build.fill(d,[-215,130,2,40,40,40]);d.push(Build.point('info_player_start',[96,32,40]));
    UKS.importContent([{name:'batch.map',bytes:new TextEncoder().encode(IO.rawMap(d))}],true);
    UKS.choose(0);$('bfocus').click();window.initial=UKS.project()
   };
   window.form=key=>{if(!$('bmodal').open)$('bbasicEntity').click();ke(key).click();return ke(key).getAttribute('aria-pressed')==='true'};
   window.input=(key,value)=>{const n=ke(key);n.value=value;n.dispatchEvent(new Event('input',{bubbles:true}))};
   window.fits=()=>[$('bmodal'),ke('Panel'),...ke('Panel').querySelectorAll('div')].every(n=>n.scrollWidth<=n.clientWidth+2)&&$('bmodal').clientHeight+3>=$('bmodal').scrollHeight;
   window.v=$('bperspective');
   window.tap=p=>{
    const rect=v.getBoundingClientRect(),cam=new THREE.PerspectiveCamera(48,rect.width/rect.height,.5,48000);
    cam.position.set(...UKS.Flight.eye);cam.up.set(0,0,1);cam.lookAt(...Studio.add(UKS.Flight.eye,UKS.Flight.direction));cam.updateMatrixWorld(true);
    const q=new THREE.Vector3(...p).project(cam),clientX=Math.round(rect.left+(q.x+1)*rect.width*.5),clientY=Math.round(rect.top+(1-q.y)*rect.height*.5);
    for(const type of ['down','up'])v.dispatchEvent(new PointerEvent('pointer'+type,{bubbles:true,pointerId:81,button:0,buttons:type==='up'?0:1,clientX,clientY}))
   };
   window.count=cls=>UKS.doc.filter(e=>e.kv.classname===cls).length;
   window.close16=()=>$('bmodal').close();
   setup();true`);await wait(120);
  await check("form('Spawn')&&!ke('Apply').disabled&&ke('Apply').textContent.includes('15')&&fits()&&UKS.project()===initial");
  await shot('preview');
  await check("input('Step',31);ke('Apply').disabled&&UKS.project()===initial");
  await check("input('Step',48);input('SpawnYaw',-90);ke('SpawnPick').click();!$('bmodal').open");
  await wait(170);await run("tap([0,0,0]);true");await wait(170);
  await check("$('bmodal').open&&ke('Spawn').classList.contains('active')&&ke('SpawnYaw').value==='-90'&&fits()");
  await apply();
  await check("count('info_player_start')===16&&UKS.selected().length===15&&UKS.selected().every(it=>it.e.kv.angles==='0 270 0')");
  await check("window.afterSpawn=UKS.project();$('bundo').click();UKS.project()===initial");
  await check("$('bredo').click();UKS.project()===afterSpawn");
  await check("UKS.choose(0);form('Spawn')&&ke('Apply').disabled&&UKS.project()===afterSpawn");
  await check("close16();UKS.choose(1);form('Heal')&&fits()&&!ke('Apply').disabled");
  await check("input('Strength',0);ke('Apply').disabled&&UKS.project()===afterSpawn");
  await check("input('Strength',120);!ke('Apply').disabled");await shot('heal');await apply();
  await check("count('trigger_hurt')===1&&UKS.doc[0].solids.length===2&&UKS.selected()[0].g.lo[2]===42&&UKS.selected()[0].e.kv.dmg==='-120'&&UKS.selected()[0].g.fs.every(f=>f.tex==='AAATRIGGER')&&!UKS.audit().some(i=>/补血|重叠|净空/.test(i.why))");
  await check("window.afterHeal=UKS.project();$('bundo').click();UKS.project()===afterSpawn");
  await check("$('bredo').click();UKS.project()===afterHeal");
  await check("UKS.importContent([{name:'batch.uks.json',bytes:new TextEncoder().encode(afterHeal)}],true);count('info_player_start')===16&&count('trigger_hurt')===1");
  await check("UKS.choose(UKS.items.find(i=>i.cls==='trigger_hurt').id);$('bbasicEntity').click();ke('Heal').classList.contains('active')&&ke('Apply').disabled");
  await check("input('Strength',220);!ke('Apply').disabled");await apply();
  await check("count('trigger_hurt')===1&&UKS.selected()[0].e.kv.dmg==='-220'");
  await run(`
   const recipe={kind:'platform',mat:'KB_TILE',pts:[[0,0,0],[384,0,0]]},solids=Construction12.preview(recipe).blocks;
   const linked=[IO.ent()];linked[0].solids=solids;
   const obj={editor:'UKS',schemaVersion:2,name:'linked',source:IO.rawMap(linked),meta:{constructions:[Construction12.record(recipe,solids.map((s,i)=>i),solids)]}};
   UKS.importContent([{name:'linked.uks.json',bytes:new TextEncoder().encode(JSON.stringify(obj))}],true);UKS.choose(0);window.beforeBind=UKS.project();true`);
  await check("form('Bhop')&&$('bmodal').innerText.includes('解除整组参数关联')&&fits()&&UKS.project()===beforeBind");
  await apply();await check("!UKS.meta.constructions&&count('func_door')===1");await check("$('bundo').click();UKS.project()===beforeBind");
  await run("$('bsettings').click();$('kzEnhanced').click();$('settingsClose').click();true");await wait(120);
  await check("form('Light')&&!ke('Spawn')&&!ke('Heal')&&!UKS.audit().some(i=>/补血/.test(i.why))&&fits()");
  assert.deepEqual(errors,[]);console.log('PASS KZ spawn grid and 3D pick, heal area, linked path warning, undo/redo, reload, mode and layout');w.destroy();app.exit(0)
 }catch(e){
  console.error(e,errors,await run("[$('bmsg')?.textContent,$('bmodal').open,$('bmodal').innerText.slice(0,700),UKS.audit().slice(0,4)]").catch(()=>null));
  await shot('fail');w.destroy();app.exit(1)
 }
}).catch(e=>{console.error(e);app.exit(1)});
