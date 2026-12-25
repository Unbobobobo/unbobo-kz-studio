// Run node make.js, then use Electron to run this file from a development checkout.
// This checks the generated local editor with synthetic user actions and no vendor API.
'use strict';
const {app,BrowserWindow}=require('electron'),path=require('path'),fs=require('fs'),assert=require('node:assert/strict');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const folder=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'uks-paint3-'));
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
 window.topFace=i=>UKS.items[i].g.fs.find(f=>f.n[2]>.99);
 window.active=id=>$(id)?.classList.contains('active');
 window.same=()=>UKS.project()===initial;
 window.status114=()=>[$('bmsg').innerText,$('bdirectStatus').innerText,UKS.mat,UKS.items.map(it=>it.point?it.cls:it.g.fs.map(f=>f.tex))];
 window.make=(kind='plain')=>{
  const d=[IO.ent()];
  for(let i=0;i<3;i++){
   const rows=Build.fill(d,[i*128-192,-80,-32,128,160,32],'KB_TILE');
   const fs=IO.geo(rows).fs;
   for(const [j,f]of fs.entries()){
    if(i===0&&f.n[2]>.99){
     const a=f.axes.slice();a[3]=19;a[7]=-13;a[9]=.75;a[10]=1.25;
     rows[j]=IO.line(f.points,kind==='missing'?'LOSTWAD':'UKS_TERRA',a)
    }
    if(i===1&&kind==='special'&&f.n[2]<-.99)rows[j]=IO.line(f.points,'NULL',f.axes);
    if(i===2&&kind==='special'&&f.n[2]>.99)rows[j]=IO.line(f.points,'ORIGIN',f.axes)
   }
  }
  if(kind==='entity'){
   const ent=IO.ent('func_wall');ent.kv.targetname='brushed';ent.solids=d[0].solids.splice(0);
   d.push(ent)
  }
  UKS.importContent([{name:'paint114.map',bytes:new TextEncoder().encode(IO.rawMap(d))}],true);
  UKS.choose(0);UKS.choose(1,true);UKS.choose(2,true);$('bfocus').click();
  if(kind==='entity')key('g',{ctrlKey:true});else UKS.choose(null);
  window.initial=UKS.project();key('4');return active('bpaint3')
 };
 window.tap=(p,o={})=>{fire('down',p,o);fire('up',p,o)};
 window.tile=(name='UKS_ALLOY',double=false)=>{
  const button=$('btiles').querySelector('button[title="'+name+'"]');button.click();
  if(double)button.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));return UKS.mat===name
 };
 window.fits=()=>{
  const r=$('bdirectActions'),p=$('bdirectPanel'),b=v.getBoundingClientRect();
  return [r,p].every(n=>n.scrollWidth<=n.clientWidth+1&&n.getBoundingClientRect().right<=b.right&&n.getBoundingClientRect().left>=b.left)
 };
 window.A=[-128,0,0];window.BB=[0,0,0];window.CC=[128,0,0];
 window.tops=()=>[0,1,2].map(i=>topFace(i).tex);
 make()`);
 await wait(160);
 assert(await run("active('bpaint3')&&active('bpaintKeep')&&fits()&&tile()"));
 const [a,b]=await run('[A,CC].map(pix)');
 const native=async(type,[x,y],modifiers=[])=>{c.sendInputEvent({type,x,y,button:'left',clickCount:1,modifiers});await wait(60)};
 await native('mouseMove',a);
 assert(await run("key('Alt',{altKey:true});$('bdirectStatus').textContent.includes('UKS_TERRA')&&same()"));
 assert(await run("window.dispatchEvent(new KeyboardEvent('keyup',{key:'Alt'}));$('bdirectStatus').textContent.includes('UKS_ALLOY')&&same()"));
 await native('mouseDown',a);await native('mouseMove',b,['leftButtonDown']);
 assert(await run("same()&&$('bdirectStatus').textContent.includes('3 面')&&fits()"));
 await snap('drag');await native('mouseUp',b);
 assert.deepEqual(await run('tops()'),Array(3).fill('UKS_ALLOY'));
 assert(await run("topFace(0).axes[3]===19&&topFace(0).axes[7]===-13&&UKS.items.every(it=>it.g.fs.filter(f=>f.tex==='UKS_ALLOY').length===1)"));
 const done=await run("UKS.project()");
 assert(await run("tap(BB);$('bundo').click();same()"),'a repeated identical stroke must not consume undo');
 assert.equal(await run("$('bredo').click();UKS.project()"),done);
 assert(await run("make();tap(A,{altKey:true});same()&&UKS.mat==='UKS_TERRA'&&!UKS.selected().length"));
 assert(await run("$('bpaintAlign').click();active('bpaintAlign')&&!active('bpaintSample')&&same()"));
 assert(await run("tap(BB);topFace(1).tex==='UKS_TERRA'&&String(topFace(0).axes)===String(topFace(1).axes)"));
 assert(await run("tap(CC);String(topFace(2).axes)===String(topFace(0).axes)"));
 assert(await run("tile()&&active('bpaintKeep')&&!active('bpaintAlign')"));
 assert(await run("tap(A,{altKey:true});key('4');key('4');$('bpaintAlign').click();active('bpaintSample')"));
 assert(await run("make();$('bpaintAlign').click();active('bpaintSample')&&active('bpaintAlign')&&same()"));
 assert(await run("tap(A);active('bpaintAlign')&&!active('bpaintSample')&&same()"));
 assert(await run("tap(A,{shiftKey:true});UKS.items[0].g.fs.every(f=>f.tex==='UKS_TERRA')"));
 assert(await run("$('bundo').click();same()"));
 assert(await run("make();$('bpaintSample').click();tap(A);same()&&UKS.mat==='UKS_TERRA'&&active('bpaintKeep')"));
 assert(await run("tile();$('bpaintFit').click();tap(BB);topFace(1).tex==='UKS_ALLOY'&&active('bpaintFit')"));
 assert(await run("(()=>{const f=topFace(1),t=Starter.library().find(t=>t.name==='UKS_ALLOY'),uv=f.poly.map(p=>Advanced.uv(f.axes,p));return [t.w,t.h].every((d,i)=>Math.abs(Math.max(...uv.map(a=>a[i]))-Math.min(...uv.map(a=>a[i]))-d)<.01)})()"));
 assert(await run("make('special');tile();tap(BB,{shiftKey:true});UKS.items[1].g.fs.filter(f=>f.tex==='UKS_ALLOY').length===5&&UKS.items[1].g.fs.some(f=>f.tex==='NULL')"));
 assert(await run("$('bundo').click();same()"));
 assert(await run("fire('down',BB);fire('move',CC);fire('up',CC);same()&&$('bdirectStatus').textContent.includes('未应用')"));
 assert(await run("make('missing');tap(A,{altKey:true});same()&&UKS.mat==='KB_TILE'&&$('bdirectStatus').textContent.includes('WAD')"));
 assert(await run("make();tile();fire('down',A);fire('move',CC);key('Escape');fire('up',CC);active('bpaint3')&&same()"));
 assert(await run("fire('down',A);fire('move',BB);window.dispatchEvent(new Event('blur'));fire('up',BB);same()"));
 assert(await run("fire('down',A);fire('move',BB);fire('cancel',BB);fire('up',BB);same()"));
 assert(await run("fire('down',A);fire('move',BB);v.dispatchEvent(new PointerEvent('lostpointercapture',{pointerId:88}));fire('up',BB);same()"));
 assert(await run("$('bpaintSample').click();key('Escape');!active('bpaintSample')&&active('bpaint3')&&same()"));
 assert(await run("key('Escape');!active('bpaint3')&&same()"));
 assert(await run("make('entity');tile('UKS_ALLOY',true)&&same()&&UKS.selected().length===3"));
 assert(await run("tap(BB);UKS.items.every(it=>it.cls==='func_wall'&&it.e.kv.targetname==='brushed')&&UKS.meta.groups.length===1&&UKS.meta.groups[0].members.length===3&&UKS.selected().length===3"));
 assert(await run("$('bundo').click();same()"));
 await run("v.closest('.pane').querySelector('.ph').lastElementChild.click();true");await wait(160);
 assert(await run("make();tile();fire('down',A);fire('move',CC);same()&&fits()"));await snap('wide');
 assert(await run("fire('up',CC);tops().every(t=>t==='UKS_ALLOY')"));
 assert.deepEqual(failures,[]);
 console.log('PASS 3D material brush, native stroke, one undo, sample, keep/fit/align, special faces, cancellations, groups, compact and wide layout, no remote calls');app.exit(0)
 }catch(err){console.error(err,failures);console.error(await run("typeof status114==='function'?status114():$('bmsg')?.textContent").catch(()=>null));await snap('fail');app.exit(1)}
}).catch(err=>{console.error(err);app.exit(1)});
