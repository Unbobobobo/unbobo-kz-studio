// Run node make.js, then use Electron to run this file from a development checkout.
// This checks the generated local editor with synthetic user actions and no vendor API.
'use strict';
const {app,BrowserWindow}=require('electron'),path=require('path'),fs=require('fs'),assert=require('node:assert/strict');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const folder=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'uks-polygon-'));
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
 window.key=(key,o={})=>document.body.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true,...o}));
 window.make=(boxes=[[-160,-160,-32,320,320,32]],incline=false)=>{
   const d=[IO.ent()];for(const box of boxes)Build.fill(d,box);
   if(incline)Advanced.affine(Build.flatten(d),Advanced.matrix('rotate',0,15),[0,0,0]);
   UKS.importContent([{name:'surface.map',bytes:new TextEncoder().encode(IO.rawMap(d))}],true);
   UKS.choose(0);$('bfocus').click();window.initial=UKS.project();key('1');return true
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
 window.same=()=>UKS.project()===initial;
 window.ready=()=>!!$('bpoly3Apply')&&!$('bpoly3Apply').disabled;
 window.tip=()=>$('bdirectStatus').textContent;
 window.tap=(p,opts={})=>{fire('down',p,opts);fire('up',p,opts)};
 window.plot=pts=>{for(const p of pts)tap(p)};
 window.L=[[-112,-96,0],[96,-96,0],[96,-16,0],[-16,-16,0],[-16,96,0],[-112,96,0]];
 window.setH=x=>{const field=$('bpoly3Height');field.value=x;field.dispatchEvent(new Event('input',{bubbles:true}))};
 window.fits=()=>[v.closest('.pane').querySelector('.ph'),$('bdirectPanel'),$('bdirectActions')].every(n=>n.scrollWidth<=n.clientWidth+1&&n.getBoundingClientRect().right<=v.getBoundingClientRect().right+1);
 make()`);
 await wait(170);assert(await run("$('bpoly3').classList.contains('active')&&same()"));
 await run("$('bdirectMenu').click();true");await snap('shortcuts');
 assert(await run("$('bpoly3').getBoundingClientRect().width>0&&$('bdirectMenu').getAttribute('aria-expanded')==='true'"));
 await run("$('bdirectMenu').click();true");
 const mouse=async(type,x,y)=>{c.sendInputEvent({type,x,y,button:'left',clickCount:1});await wait(45)};
 const pts=await run('L.map(pix)');
 for(const [x,y] of pts){await mouse('mouseMove',x,y);await mouse('mouseDown',x,y);await mouse('mouseUp',x,y)}
 console.log('L-shaped draft',await run('tip()'));
 assert(await run("tip().includes('6 点')&&same()"));
 assert(await run("key('Backspace');tip().includes('5 点')&&same()"));
 assert(await run("tap(L[5]);tap(L[0]);ready()&&fits()&&same()"));
 await snap('concave');
 assert(await run("setH(0);!ready()&&same()"));
 assert(await run("setH(16);v.dispatchEvent(new WheelEvent('wheel',{deltaY:-100,cancelable:true}));$('bpoly3Height').valueAsNumber===32&&ready()"));
 assert(await run("setH(24);$('btiles').querySelector('button[title=UKS_ALLOY]').click();ready()&&same()"));
 assert(await run("key('Enter');UKS.items.length>=3&&UKS.selected().length===UKS.items.length-1&&UKS.selected().every(it=>it.g.fs.every(f=>f.tex==='UKS_ALLOY')&&Math.abs(it.g.hi[2]-24)<.001)"));
 const volume=await run("UKS.selected().reduce((sum,it)=>sum+Advanced.volume(it.g),0)");
 assert(Math.abs(volume-(208*80+96*112)*24)<.01);
 const built=await run('UKS.project()');
 assert(await run("$('bundo').click();same()"));assert.equal(await run("$('bredo').click();UKS.project()"),built);
 assert(await run("$('bundo').click();same()"));
 assert(await run("plot(L);key('Enter');$('bpoly3Edit').click();!!$('bpoly3Close')&&same()"));
 assert(await run("fire('down',L[4]);fire('move',[-48,96,0]);fire('up',[-48,96,0]);key('Enter');ready()&&same()"));
 assert(await run("fire('down',L[2]);fire('move',L[2],{clientY:pix(L[2])[1]-16});fire('up',L[2],{clientY:pix(L[2])[1]-16});$('bpoly3Height').valueAsNumber===64&&same()"));
 assert(await run("key('Escape');!ready()&&same()"));
 assert(await run("plot([L[0],L[4],L[5],L[1]]);key('Enter');!ready()&&same()&&$('bdirectPanel').classList.contains('invalid')"));await snap('invalid');
 assert(await run("key('Escape');tap(L[0]);tap([192,96,0]);tip().includes('边界')&&same()"));
 assert(await run("key('Escape');plot(L);key('Enter');window.dispatchEvent(new Event('blur'));same()&&!ready()"));
 assert(await run("plot(L);key('Enter');key('Delete');key('d',{ctrlKey:true});same()&&ready()"));
 assert(await run("key('2');$('bvertex3').classList.contains('active')&&!ready()&&same()"));
 assert(await run("key('3');$('bcut3').classList.contains('active')&&same()"));
 assert(await run("key('r');$('bsurface3').classList.contains('active')&&$('bdirectPanel').hidden&&same()"));
 assert(await run("make([[-160,-160,-32,320,320,32],[0,-80,0,48,48,64]]);plot(L);key('Enter');!ready()&&tip().includes('穿插')&&same()"));
 assert(await run("make();$('blevel').value=48;tap([-96,-96,48],{altKey:true});tap([64,-96,48]);tap([64,64,48]);key('Enter');key('Enter');Math.abs(UKS.selected()[0].g.lo[2]-48)<.001"));
 assert(await run("make([[-128,-48,-128,256,96,256]]);plot([[-64,48,-48],[64,48,-48],[0,48,80]]);key('Enter');key('Enter');Math.abs(UKS.selected()[0].g.hi[1]-80)<.001"));
 await run("make(undefined,true);v.closest('.pane').querySelector('.ph').lastElementChild.click();true");await wait(240);
 assert(await run("window.f=Surface112.frame(UKS.items[0].g.fs.find(s=>s.n[2]>.9));plot(L.map(p=>Surface112.point(f,p.slice(0,2))));key('Enter');ready()&&fits()&&same()"));
 await snap('slope');assert(await run("key('Enter');UKS.selected().every(it=>!SpatialIndex.overlap(UKS.items[0].g,it.g))"));
 assert(await run("key('Escape');key('p');$('bpoly3').classList.contains('active')"));
 assert(await run("key('x');$('bvertex3').classList.contains('active')"));
 assert(await run("key('c');$('bcut3').classList.contains('active')"));
 assert(await run("key('Escape');$('bdirectPanel').hidden"));
 assert(await run("key('b');$('bsurface3').classList.contains('active')&&document.querySelector('[data-mode=block]').classList.contains('active')"));
 assert(await run("key('X',{shiftKey:true});$('bcut3').classList.contains('active')&&document.querySelector('[data-mode=cut]').classList.contains('active')"));
 assert(await run("key('v');$('bdirectPanel').hidden&&!$('bsurface3').classList.contains('active')"));
 await run("$('bnew').click();$('bactions').lastElementChild.click();true");await wait(180);
 assert(await run("key('1');plot(L);key('Enter');ready()&&fits()"));
 await snap('empty');assert(await run("$('bpoly3Apply').click();UKS.items.length>=2"));
 assert.deepEqual(failures,[]);console.log('PASS 3D polygon native clicks, point repair, convex decomposition, collision, wall, slope, exact undo, solo shortcuts, blank workspace and no network');app.exit(0)
 }catch(err){console.error(err,failures);console.error(await run("[$('bmsg')?.textContent,$('bdirectPanel')?.textContent,UKS.items.length,UKS.selected().map(it=>[it.g.hi,it.g.fs.map(f=>f.tex)])]").catch(()=>null));await snap('fail');app.exit(1)}
}).catch(err=>{console.error(err);app.exit(1)});
