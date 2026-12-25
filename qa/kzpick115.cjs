// Build with node make.js, then run with Electron. Uses a disposable profile,
// native pointer and keyboard events, and a tiny in-memory MAP.
'use strict';
const {app,BrowserWindow}=require('electron'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'uks-kzpick-'));
console.log('3D point picker QA',dir);
app.setPath('userData',path.join(dir,'profile'));
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
setTimeout(()=>app.exit(2),65000);
app.whenReady().then(async()=>{
 const w=new BrowserWindow({show:false,width:1024,height:640,useContentSize:true,webPreferences:{backgroundThrottling:false}});
 const c=w.webContents,failures=[];
 c.session.webRequest.onBeforeRequest((d,cb)=>{const cancel=/^https?:/.test(d.url);if(cancel)failures.push('Unexpected web request');cb({cancel})});
 c.on('console-message',e=>{if(e.level==='error'){failures.push(e.message);console.error(e.message,e.lineNumber)}});
 const run=s=>c.executeJavaScript(s,true);
 const shot=async name=>{await wait(150);fs.writeFileSync(path.join(dir,name+'.png'),(await c.capturePage()).resize({width:1024}).toPNG())};
 const key=async(keyCode,ms=50)=>{c.sendInputEvent({type:'keyDown',keyCode});await wait(ms);c.sendInputEvent({type:'keyUp',keyCode});await wait(110)};
 const mouse=async(type,[x,y],modifiers=[])=>{c.sendInputEvent({type,x,y,button:'left',clickCount:1,modifiers});await wait(75)};
 const click=async(xy,mods)=>{await mouse('mouseMove',xy,mods);await mouse('mouseDown',xy,mods);await mouse('mouseUp',xy,mods)};
 try{
  await w.loadFile(path.resolve(__dirname,'../UKS.html'));await wait(420);c.focus();
  await run(`
   if($('welcomeDialog').open)$('welcomeEnter').click();
   window.v=$('bperspective');
   window.make=(boxes=[[-160,-160,-96,320,320,96]])=>{
    const d=[IO.ent()];for(const box of boxes)Build.fill(d,box);
    UKS.importContent([{name:'pick.map',bytes:new TextEncoder().encode(IO.rawMap(d))}],true);
    UKS.choose(0);$('bfocus').click();window.initial=UKS.project();return true
   };
   window.pix=p=>{
    const r=v.getBoundingClientRect(),cam=new THREE.PerspectiveCamera(48,r.width/r.height,.5,48000);
    cam.position.set(...UKS.Flight.eye);cam.up.set(0,0,1);
    cam.lookAt(...Studio.add(UKS.Flight.eye,UKS.Flight.direction));cam.updateMatrixWorld(true);
    const q=new THREE.Vector3(...p).project(cam);
    return [Math.round(r.left+(q.x+1)*r.width/2),Math.round(r.top+(1-q.y)*r.height/2)]
   };
   window.unchanged=()=>UKS.project()===initial&&UKS.selected().length===1&&UKS.selected()[0].id===0;
   window.isForm=()=>$('bmodal').open&&$('bdirectPanel').hidden;
   window.picking=()=>!$('bmodal').open&&!$('bdirectPanel').hidden&&!!$('bkzPickOffset');
   window.valueXYZ=()=>['X','Y','Z'].map(s=>Number($('bkz115'+s).value));
   window.form=k=>{$('bbasicEntity').click();$('bkz115'+k).click();return isForm()};
   window.pickNow=()=>{$('bkz115Pick').click();return picking()};
   window.field=(id,n)=>{const x=$(id);x.value=n;x.dispatchEvent(new Event('input',{bubbles:true}));x.dispatchEvent(new Event('change',{bubbles:true}))};
   window.tip=()=>$('bdirectStatus').textContent;
   window.cancelForm=()=>{$('bmodal').close();return true};
   window.fire=(type,p,opts={})=>{const [clientX,clientY]=pix(p);v.dispatchEvent(new PointerEvent('pointer'+type,{bubbles:true,pointerId:61,button:0,buttons:type==='up'?0:1,clientX,clientY,...opts}))};
   make()`);await wait(130);
  assert(await run("form('Landing')&&unchanged()"));
  assert(await run("field('bkz115X',48);field('bkz115Yaw',180);pickNow()&&$('bkzPickOffset').valueAsNumber===4"));
  const center=await run("pix([0,0,0])");
  await mouse('mouseMove',center);await shot('landing');
  assert(await run("picking()&&tip().includes('4')&&unchanged()&&$('bdirectPanel').scrollWidth<=$('bdirectPanel').clientWidth+1"));
  await key('Delete');assert(await run('picking()&&unchanged()'));
  await key('Escape');assert(await run("isForm()&&valueXYZ()[0]===48&&+$('bkz115Yaw').value===180&&unchanged()"));
  assert(await run("pickNow()"));await click(center);
  assert(await run("isForm()&&unchanged()&&+$('bkz115Yaw').value===180"));
  assert.deepEqual(await run('valueXYZ()'),[0,0,4]);
  assert(await run("pickNow();fire('down',[0,0,0]);fire('cancel',[0,0,0]);fire('up',[0,0,0]);picking()&&unchanged()"));
  assert(await run("field('bkzPickOffset',0);fire('down',[0,0,0]);fire('up',[0,0,0]);picking()&&tip().includes('4095')&&unchanged()"));
  assert(await run("$('bkzPickBack').click();isForm()&&valueXYZ()[2]===4&&unchanged()"));
  assert(await run("cancelForm();form('Light')&&pickNow()&&$('bkzPickOffset').valueAsNumber===32"));
  await click(center);assert(await run('isForm()&&unchanged()'));assert.deepEqual(await run('valueXYZ()'),[0,0,32]);
  assert(await run("pickNow();field('bkzPickOffset',20);picking()"));
  await click(center);assert.deepEqual(await run('valueXYZ()'),[0,0,20]);
  assert(await run("pickNow();$('blevel').value=16;picking()"));
  await click(await run("pix([-64,-32,16])"),['alt']);
  assert.deepEqual(await run('valueXYZ()'),[-64,-32,48]);
  assert(await run("pickNow()"));await key('Z');assert(await run("UKS.Flight.active&&unchanged()"));
  const eye=await run("UKS.Flight.eye");
  await key('W',180);const advanced=await run('UKS.Flight.eye');
  assert(Math.hypot(...advanced.map((n,i)=>n-eye[i]))>1);
  await key('Escape');assert(await run('!UKS.Flight.active&&picking()&&unchanged()'));
  await key('Escape');assert(await run('isForm()&&unchanged()'));
  assert.deepEqual(await run('valueXYZ()'),[-64,-32,48]);
  await run("cancelForm();v.closest('.pane').querySelector('.ph').lastElementChild.click();make();true");await wait(170);
  assert(await run("form('Landing')&&pickNow()"));
  const side=await run('pix([0,160,-48])');await click(side);
  assert(await run("picking()&&tip().includes('水平顶面')&&unchanged()"));
  await shot('wall-warning');
  assert(await run("$('bkzPickBack').click();cancelForm();form('Light')&&pickNow()"));
  await click(side);assert.deepEqual(await run('valueXYZ()'),[0,192,-48]);
  assert(await run("isForm()&&unchanged()&&pickNow()"));
  await run("$('bpaint3').click();true");await wait(100);
  assert(await run("!$('bmodal').open&&$('bpaint3').classList.contains('active')&&unchanged()"));
  await key('Escape');assert(await run("form('Landing')&&pickNow()"));
  await run("make([[-64,-64,-48,128,128,48]])");await wait(120);
  assert(await run("!$('bmodal').open&&$('bdirectPanel').hidden&&unchanged()"));
  assert.deepEqual(failures,[]);console.log('PASS coordinate-only landing/light pickup, wall normal, grid, Alt, editable offset, interrupted pointer, Esc, fly/WASD, view change and stale-form cancellation');app.exit(0)
 }catch(err){
  console.error(err,failures);
  console.error(await run("[$('bmsg')?.innerText,$('bdirectStatus')?.textContent,$('bmodal')?.open,$('bmodal')?.innerText.slice(0,350),window.valueXYZ&&$('bkz115X')?valueXYZ():null]").catch(()=>null));
  await shot('fail');app.exit(1)
 }
}).catch(e=>{console.error(e);app.exit(1)});
