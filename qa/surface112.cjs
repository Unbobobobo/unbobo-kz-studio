// Run node make.js, then use Electron to run this file from a development checkout.
// This checks the generated local editor with synthetic user actions and no vendor API.
'use strict';
const {app,BrowserWindow}=require('electron'),path=require('path'),fs=require('fs'),assert=require('node:assert/strict');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const folder=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'uks-surface-'));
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
   UKS.choose(0);$('bfocus').click();window.initial=UKS.project();key('r');return true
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
 window.drawRect=(a=[-96,-64,0],b=[-16,32,0],o={})=>{fire('down',a,o);fire('move',b,o);fire('up',b,o);return info()};
 window.info=()=>({active:$('bsurface3').classList.contains('active'),ready:!$('bsurfaceApply').disabled&&!$('bsurfaceApply').closest('.surfaceRow').hidden,tip:$('bsurfaceStatus').textContent,msg:$('bmsg').textContent,values:['Width','Depth','Height'].map(n=>$('bsurface'+n).valueAsNumber),num:UKS.items.length});
 window.change=(n,x)=>{const e=$('bsurface'+n);e.value=x;e.dispatchEvent(new Event('input',{bubbles:true}));return info()};
 window.same=()=>UKS.project()===initial;
 window.bounds=()=>UKS.selected().map(it=>[it.g.lo,it.g.hi].map(v=>v.map(x=>x||0)));
 window.fitCheck=()=>[v.closest('.pane').querySelector('.ph'),$('bsurfacePanel'),document.querySelector('.surfaceRow')].map(el=>[el.scrollWidth-el.clientWidth,el.getBoundingClientRect().right-v.getBoundingClientRect().right]);
 make()`);
 assert(await run('UKS.webgl&&info().active'));
 const nativeDrag=async(a,b)=>{
  const points=await run(JSON.stringify([a,b])+'.map(pix)');
  for(const [type,[x,y]] of [['mouseMove',points[0]],['mouseDown',points[0]],['mouseMove',points[1]],['mouseUp',points[1]]]){
   c.sendInputEvent({type,x,y,button:'left',clickCount:1,modifiers:type==='mouseMove'&&x===points[1][0]?['leftButtonDown']:[]});await wait(65)
  }
 };
 await wait(200);
 await nativeDrag([-96,-64,0],[-16,32,0]);await wait(130);
 const ready=await run('info()');console.log('Native drag',ready);
 assert(ready.ready&&await run('same()'));assert.deepEqual(ready.values,[80,96,32]);
 const layout=await run('fitCheck()');console.log('1024 layout',layout);assert(layout.every(pair=>pair.every(v=>v<=1)));await snap('preview');
 await run(`v.dispatchEvent(new WheelEvent('wheel',{deltaY:-120,cancelable:true}));true`);
 assert.deepEqual(await run('info().values'),[80,96,48]);
 assert(await run(`change('Width',88);change('Depth',72);change('Height',28);$('bsurfaceHeight').focus();same()`));
 assert(await run(`$('bsurfaceHeight').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));info().active&&info().num===2`));
 assert.deepEqual(await run('bounds()'),[[[-96,-64,0],[-8,8,28]]]);
 const built=await run('UKS.project()');
 assert(await run(`$('bundo').click();same()`));assert.equal(await run(`$('bredo').click();UKS.project()`),built);
 assert(await run(`fire('down',[32,-64,0],{shiftKey:true});fire('up',[32,-64,0],{shiftKey:true});UKS.items.length===3`));
 assert.deepEqual(await run('bounds()'),[[[32,-64,0],[120,8,28]]]);
 assert.equal(await run(`$('bundo').click();UKS.project()`),built);
 assert(await run(`$('bundo').click();same()`));
 assert(await run(`drawRect();key('Delete');key('d',{ctrlKey:true,shiftKey:true});same()&&info().ready`));
 assert(await run(`key('Escape');same()&&!info().ready&&info().active`));
 assert(await run(`drawRect();window.dispatchEvent(new Event('blur'));same()&&!info().ready`));
 assert(await run(`fire('down',[-64,-64,0]);fire('move',[32,16,0]);fire('cancel',[32,16,0]);fire('up',[32,16,0]);same()&&!info().ready`));
 assert(await run(`drawRect();key('t');same()&&!info().active&&$('bpush3').classList.contains('active')`));
 assert(await run(`key('r');drawRect();key('v');same()&&!info().active`));
 const blocked=await run(`key('r');drawRect();change('Width',800)`);
 assert(!blocked.ready&&blocked.tip.includes('边界')&&await run('same()'));await snap('outside');
 assert(await run(`change('Width',64);change('Height','');!info().ready&&same()`));
 assert(await run(`change('Height',24);$('bsurfaceApply').click();UKS.items.length===2`));
 assert(await run(`$('bundo').click();same()`));
 const wall=await run(`make([[-128,-48,-128,256,96,256]]);drawRect([-64,48,-48],[32,48,64])`);
 console.log('Wall',wall);assert(wall.ready);
 assert(await run(`fire('down',[0,48,0]);fire('move',[0,48,0],{clientY:pix([0,48,0])[1]-16});fire('up',[0,48,0],{clientY:pix([0,48,0])[1]-16});UKS.items.length===2`));
 assert.deepEqual(await run('bounds()'),[[[-64,48,-48],[32,112,64]]]);
 const slope=await run(`make([[-144,-144,-48,288,288,48]],true);window.topFrame=Surface112.frame(UKS.items[0].g.fs.find(f=>f.n[2]>.9));drawRect(Surface112.point(topFrame,[-64,-48]),Surface112.point(topFrame,[32,32]))`);
 console.log('Slope',slope);assert(slope.ready&&slope.values[0]===96);
 assert(await run(`key('Enter');UKS.items.length===2&&!SpatialIndex.overlap(UKS.items[0].g,UKS.items[1].g)`));
 const clash=await run(`make([[-160,-160,-32,320,320,32],[0,0,0,64,64,64]]);drawRect([-96,-64,0],[80,80,0])`);
 console.log('Clash',clash);assert(!clash.ready&&clash.tip.includes('穿插')&&await run('same()'));
 assert(await run(`key('Escape');drawRect([-96,-64,0],[0,0,0]);info().ready&&same()`));
 assert(await run(`key('Escape');$('blevel').value=96;drawRect([-96,-64,96],[0,0,96],{altKey:true});key('Enter');UKS.items.length===3&&UKS.selected()[0].g.lo[2]===96`));
 await run(`$('bnew').click();$('bactions').lastElementChild.click();true`);await wait(90);
 await run(`$('blevel').value=-32;window.initial=UKS.project();key('r');true`);await wait(170);
 assert(await run(`drawRect([-48,-48,-32],[64,64,-32]);info().ready&&same()`));
 await snap('blank');
 assert(await run(`key('Enter');UKS.items.length===1&&UKS.selected()[0].g.lo[2]===-32`));
 assert(await run(`$('bundo').click();same()`));
 await run(`make();v.closest('.pane').querySelector('.ph').lastElementChild.click();true`);await wait(240);
 assert(await run(`drawRect();info().ready`));await snap('solo');
 assert(await run(`$('btiles').querySelector('button[title="UKS_ALLOY"]').click();key('Enter');UKS.selected()[0].g.fs.every(f=>f.tex==='UKS_ALLOY')`));
 assert(await run(`key('Escape');!info().active`));
 assert.deepEqual(failures,[]);console.log('PASS native mouse, preview, sizes, workplane, wall, slope, repeat, overlap, cancel, focus, material, undo and redo');app.exit(0)
 }catch(err){console.error(err,failures);console.error(await run("typeof info==='function'?info():$('bmsg')?.textContent").catch(()=>null));await snap('fail');app.exit(1)}
}).catch(err=>{console.error(err);app.exit(1)});
