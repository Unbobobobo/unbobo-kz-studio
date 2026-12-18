// Run node make.js, then use Electron to run this file from a development checkout.
// This checks the generated local editor with synthetic user actions and no vendor API.
'use strict';
const {app,BrowserWindow}=require('electron'),path=require('path'),fs=require('fs'),assert=require('node:assert/strict');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const folder=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'uks-path-'));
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
 window.make=(boxes=[[-448,-352,-32,896,704,32]],incline=false)=>{
   const d=[IO.ent()];for(const box of boxes)Build.fill(d,box);
   if(incline)Advanced.affine(Build.flatten(d),Advanced.matrix('rotate',0,15),[0,0,0]);
   UKS.importContent([{name:'surface.map',bytes:new TextEncoder().encode(IO.rawMap(d))}],true);
   UKS.choose(0);$('bfocus').click();window.initial=UKS.project();key('5');return true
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
 window.ready=()=>!!$('bpathApply')&&!$('bpathApply').disabled;
 window.tip=()=>$('bdirectStatus').textContent;
 window.tap=(p,opts={})=>{fire('down',p,opts);fire('up',p,opts)};
 window.plot=pts=>{for(const p of pts)tap(p)};
 window.L=[[-192,-128,0],[192,-128,0],[192,256,0]];
 window.field=(key,n)=>{const t=$('bpath'+key);t.value=n;t.dispatchEvent(new Event('input',{bubbles:true}))};
 window.pathValue=key=>$('bpath'+key).valueAsNumber;
 window.select=i=>{const t=$('bpathPoint');t.value=i;t.dispatchEvent(new Event('change',{bubbles:true}))};
 window.ok=()=>[$('bpathPanel'),$('bdirectPanel'),$('bdirectActions'),v.closest('.pane').querySelector('.ph')].every(n=>n.scrollWidth<=n.clientWidth+1);
 make()`);
 await wait(190);
 assert(await run("$('bpath3').classList.contains('active')&&!$('bpathPanel').hidden&&same()"));
 await run("$('bdirectMenu').click();true");await snap('menu');
 assert(await run("$('bpath3').getBoundingClientRect().width>0&&$('bdirectTools').getBoundingClientRect().left>v.getBoundingClientRect().left"));
 await run("$('bdirectMenu').click();v.closest('.pane').querySelector('.ph').lastElementChild.click();true");await wait(230);
 const mouse=async(type,x,y)=>{c.sendInputEvent({type,x,y,button:'left',clickCount:1});await wait(70)};
 const points=await run('L.map(pix)');
 for(const [x,y] of points){await mouse('mouseMove',x,y);await mouse('mouseDown',x,y);await mouse('mouseUp',x,y)}
 console.log('Native draft',points,await run("[tip(),pathValue('X'),pathValue('Y'),pathValue('Z'),ok()]"));
 await snap('route');
 assert(await run("ready()&&same()&&tip().includes('5 块')&&tip().includes('768 u')&&ok()"));
 assert(await run("key('l',{ctrlKey:true});ready()&&same()&&$('bmsg').textContent.includes('草稿')&&!UKS.Locked16.count&&tip().includes('5 块')"));
 assert(await run("field('Spacing',24);!ready()&&same()&&tip().includes('重叠')"));
 assert(await run("field('Spacing',192);field('Rise','');!ready()&&same()"));
 assert(await run("field('Rise',16);field('Z',5000);!ready()&&same()"));
 assert(await run("field('Z',0);const tile=$('btiles').querySelector('button[title=UKS_ALLOY]');tile.click();tile.dispatchEvent(new MouseEvent('dblclick'));ready()&&same()"));
 assert(await run("key('Enter');UKS.selected().length===5&&UKS.selected().every((it,i)=>it.g.fs.every(f=>f.tex==='UKS_ALLOY')&&Math.abs(it.g.lo[2]-16*i)<.001)"));
 const built=await run("UKS.project()");
 assert(await run("$('bundo').click();same()"));assert.equal(await run("$('bredo').click();UKS.project()"),built);
 assert(await run("$('bundo').click();same()"));
 assert(await run("field('Rise',0);plot(L);key('Backspace');tip().includes('2 点')&&ready()"));
 assert(await run("tap(L[2]);select(0);$('bpathInsert').click();tip().includes('4 点')&&pathValue('X')===0&&ready()"));
 assert(await run("$('bpathRemove').click();$('bpathReverse').click();select(0);pathValue('Y')===256&&ready()"));
 assert(await run("$('bpathReverse').click();fire('down',L[2]);fire('move',[192,192,0]);fire('up',[192,192,0]);pathValue('Y')===192&&ready()"));
 assert(await run("key('z',{ctrlKey:true});pathValue('Y')===256&&same()&&ready()"));
 assert(await run("key('z',{ctrlKey:true,shiftKey:true});pathValue('Y')===192&&same()&&ready()"));
 assert(await run("const p=[192,192,0];fire('down',p,{shiftKey:true});fire('move',p,{clientY:pix(p)[1]-40});fire('up',p,{clientY:pix(p)[1]-40});pathValue('Z')>0&&ready()"));
 assert(await run("field('Z',0);fire('down',p);fire('move',[192,96,0]);window.dispatchEvent(new Event('blur'));pathValue('Y')===192&&same()&&ready()"));
 assert(await run("fire('down',p);fire('move',[192,96,0]);fire('cancel',[192,96,0]);pathValue('Y')===192&&same()&&ready()"));
 assert(await run("$('bpathY').focus();field('Y',208);v.focus();$('bundo').click();pathValue('Y')===192&&ready()&&same()"));
 assert(await run("$('bredo').click();pathValue('Y')===208&&same()"));
 assert(await run("field('Y',256);$('bpathPillar').click();pathValue('Width')===32&&tip().includes('7 块')"));
 assert(await run("$('bpathWall').click();pathValue('Width')===16&&tip().includes('2 块')&&ready()&&$('bpathSpacing').offsetWidth===0"));
 assert(await run("tap([-192,256,0]);$('bpathClose').click();ready()&&tip().includes('4 块')&&ok()&&same()"));
 await snap('wall');
 assert(await run("$('bpathApply').click();UKS.selected().length===4&&UKS.selected().every(it=>it.g.hi[2]===128)"));
 assert(await run("$('bundo').click();$('bpathPlatform').click();plot(L);key('Escape');same()&&!ready()&&$('bpathPoint').disabled"));
 assert(await run("key('Escape');same()&&$('bpathPanel').hidden&&!$('binspector').classList.contains('pathEditing')"));
 assert(await run("make([[-448,-352,-32,896,704,32],[-24,-152,0,48,48,48]]);plot(L);!ready()&&tip().includes('穿插')&&same()"));
 await snap('invalid');
 assert(await run("key('Escape');$('blevel').value=64;tap([-192,-128,64],{altKey:true});tap([192,-128,64]);ready()&&pathValue('Z')===64&&same()"));
 await run("$('bfly').click();true");await wait(120);
 assert(await run("UKS.Flight.active&&same()"));
 await run("key('4');key('z');true");await wait(150);
 assert(await run("!UKS.Flight.active&&same()&&ready()"));
 assert(await run("key('4');$('bpaint3').classList.contains('active')&&$('bpathPanel').hidden&&same()"));
 await run("key('Escape');$('bsettings').click();$('kzEnhanced').click();$('settingsClose').click();true");
 await wait(150);
 await run("$('bnew').click();$('bactions').lastElementChild.click();true");await wait(200);
 assert(await run("!UKSPrefs.prefs.kzEnhanced&&UKS.items.length===0"));
 await run("$('blevel').value=0;key('5');plot([[-96,-64,0],[96,-64,0],[96,128,0]]);true");
 assert(await run("ready()&&tip().includes('3 块')&&ok()"));
 await snap('blank');assert(await run("key('Enter');UKS.items.length===3"));
 assert.deepEqual(failures,[]);console.log('PASS path native input, dimensions, ascent, node editing, interruption, closed wall, undo, obstacle, flight, ordinary blank map and no network');app.exit(0)
 }catch(err){console.error(err,failures);console.error(await run("[$('bmsg')?.textContent,$('bdirectPanel')?.textContent,$('bpathPanel')?.innerText,UKS.items.length]").catch(()=>null));await snap('fail');app.exit(1)}
}).catch(err=>{console.error(err);app.exit(1)});
