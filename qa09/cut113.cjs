// Run node make.js, then use Electron to run this file from a development checkout.
// This checks the generated local editor with synthetic user actions and no vendor API.
'use strict';
const {app,BrowserWindow}=require('electron'),path=require('path'),fs=require('fs'),assert=require('node:assert/strict');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const folder=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'uks-cut3-'));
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
 window.v=$('bperspective');
 window.key=(key,options={})=>document.body.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true,...options}));
 window.make=(kind='ground')=>{
  const d=[IO.ent()],wall=kind==='wall';
  Build.fill(d,wall?[-128,-32,-96,256,64,192]:[-128,-96,-32,256,192,32],'KB_TILE');
  if(kind==='slope')Advanced.affine(Build.flatten(d),Advanced.matrix('rotate',0,15),[0,0,0]);
  if(kind==='entity'){
   const ent=IO.ent('func_wall');ent.kv.targetname='sample';ent.solids=d[0].solids.splice(0);
   d.push(ent);d.push(Build.point('info_target',[220,0,0]))
  }
  UKS.importContent([{name:'cut113.map',bytes:new TextEncoder().encode(IO.rawMap(d))}],true);
  UKS.choose(0);$('bfocus').click();
  if(kind==='entity'){UKS.choose(1,true);key('g',{ctrlKey:true})}
  window.initial=UKS.project();$('bcut3').click();return true
 };
 window.pix=p=>{
  const box=v.getBoundingClientRect(),cam=new THREE.PerspectiveCamera(48,box.width/box.height,.5,48000);
  cam.position.set(...UKS.Flight.eye);cam.up.set(0,0,1);
  cam.lookAt(...Studio.add(UKS.Flight.eye,UKS.Flight.direction));cam.updateMatrixWorld(true);
  const q=new THREE.Vector3(...p).project(cam);
  return [Math.round(box.left+(q.x+1)*box.width/2),Math.round(box.top+(1-q.y)*box.height/2)]
 };
 window.fire=(type,a,o={})=>{
  const [clientX,clientY]=pix(a);
  v.dispatchEvent(new PointerEvent('pointer'+type,{bubbles:true,pointerId:88,button:0,buttons:type==='up'?0:1,clientX,clientY,...o}));return true
 };
 window.paint=(a=[-96,0,0],b=[96,0,0])=>{fire('down',a);fire('move',b);fire('up',b);return previewing()};
 window.tap=p=>{fire('down',p);fire('up',p)};
 window.same=()=>UKS.project()===initial;
 window.previewing=()=>!!$('bcut3Apply')?.getClientRects().length&&!$('bcut3Apply').disabled;
 window.active=()=>$('bcut3').classList.contains('active');
 window.sizes=()=>UKS.selected().map(it=>it.g.size.map(x=>Math.round(x*1000)/1000));
 window.status113=()=>[$('bmsg').innerText,$('bcut3')?.outerHTML,$('bcut3Apply')?.parentElement.innerText,UKS.items.length];
 make()`);
 await wait(160);assert(await run('active()'));
 const [a,b]=await run('[[-96,0,0],[96,0,0]].map(pix)');
 for(const [type,[x,y]] of [['mouseMove',a],['mouseDown',a],['mouseMove',b],['mouseUp',b]]){
  c.sendInputEvent({type,x,y,button:'left',clickCount:1,modifiers:type==='mouseMove'&&x===b[0]?['leftButtonDown']:[]});await wait(50)
 }
 assert(await run('previewing()&&same()'));
 assert(await run(`(()=>{const bar=$('bcut3Apply').parentElement;return bar.scrollWidth<=bar.clientWidth+1&&bar.getBoundingClientRect().right<=v.getBoundingClientRect().right})()`));
 await snap('both');
 assert(await run(`key('c');$('bcut3Left').classList.contains('active')&&same()`));await snap('left');
 assert(await run(`key('c');$('bcut3Right').classList.contains('active')&&same()`));
 assert(await run(`key('c');$('bcut3Both').classList.contains('active')&&same()`));
 assert(await run(`$('btiles').querySelector('button[title="UKS_ALLOY"]').click();previewing()&&same()`));
 assert.deepEqual(await run(`key('Enter');sizes()`),[[256,96,32],[256,96,32]]);
 assert(await run("UKS.selected().every(it=>it.g.fs.at(-1).tex==='UKS_ALLOY')"));
 const result=await run('UKS.project()');
 assert(await run(`$('bundo').click();same()`));assert.equal(await run(`$('bredo').click();UKS.project()`),result);
 await run('make()');
 assert(await run(`tap([-96,0,0]);fire('move',[96,0,0],{buttons:0});key('Enter');!previewing()&&same()`));
 assert(await run(`tap([96,0,0]);previewing()&&same()`));
 assert(await run(`paint([96,0,0],[96,32,0]);paint([-96,0,0],[-96,32,0]);same()`));
 assert(await run(`$('bcut3Left').click();$('bcut3Apply').click();UKS.items.length===1&&UKS.items[0].g.lo[1]===32`));
 assert(await run(`$('bundo').click();same()`));
 await run('make()');
 assert(await run(`paint();paint([0,0,0],[0,16,0]);$('bcut3Right').click();key('Enter');UKS.items[0].g.hi[1]===16`));
 assert(await run(`make();paint([-96,0,0],[-96,0,0]);key('Enter');same()&&!previewing()`));
 assert(await run(`key('Escape');active()&&same()`));
 assert(await run(`paint();key('Escape');!previewing()&&same()&&active()`));
 assert(await run(`paint();window.dispatchEvent(new Event('blur'));same()&&!previewing()`));
 assert(await run(`fire('down',[-64,0,0]);fire('move',[64,0,0]);fire('cancel',[64,0,0]);fire('up',[64,0,0]);same()&&!previewing()`));
 assert(await run(`paint();$('bcut3Cancel').click();!previewing()&&same()`));
 assert(await run(`paint();$('bpush3').click();!active()&&same()&&!previewing()`));
 assert.deepEqual(await run(`make('wall');paint([-80,32,0],[80,32,0]);key('Enter');sizes()`),[[256,64,96],[256,64,96]]);
 assert(await run(`make('slope');window.f=Surface112.frame(UKS.items[0].g.fs.find(face=>face.n[2]>.9));paint(Surface112.point(f,[-96,-32]),Surface112.point(f,[96,32]));previewing()&&same()`));await snap('slope');
 assert(await run(`key('Enter');UKS.items.length===2&&!SpatialIndex.overlap(UKS.items[0].g,UKS.items[1].g)`));
 assert(await run(`make('entity');paint();key('Enter');UKS.items.length===3&&UKS.meta.groups.length===1&&UKS.meta.groups[0].members.length===3&&UKS.selected().every(it=>it.cls==='func_wall'&&it.e.kv.targetname==='sample')`));
 assert(await run(`$('bundo').click();same()`));assert.deepEqual(failures,[]);
 console.log('PASS 3D cuts, native drag, two clicks, endpoint adjustment, line translation, sides, undo, texture, slope, entity/group, cancel, no remote calls');app.exit(0)
 }catch(err){console.error(err,failures);console.error(await run("typeof status113==='function'?status113():$('bmsg')?.textContent").catch(()=>null));await snap('fail');app.exit(1)}
}).catch(err=>{console.error(err);app.exit(1)});
