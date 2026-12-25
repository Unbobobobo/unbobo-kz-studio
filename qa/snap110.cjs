// Run node make.js, then use Electron to run this file from a development checkout.
// This checks the generated local editor with synthetic user actions and no vendor API.
'use strict';
const {app,BrowserWindow}=require('electron'),path=require('path'),fs=require('fs'),assert=require('node:assert/strict');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const folder=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'uks-geometry-'));
app.setPath('userData',path.join(folder,'profile'));
console.log('Temporary smoke test output',folder);
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
setTimeout(()=>{console.log('Timeout');app.exit(2)},45000);
app.whenReady().then(async()=>{
 const w=new BrowserWindow({show:false,width:1024,height:640,useContentSize:true,webPreferences:{backgroundThrottling:false}}),c=w.webContents;
 const failures=[];
 c.session.webRequest.onBeforeRequest((details,callback)=>{
  const cancel=/^https?:/.test(details.url);if(cancel)failures.push('unexpected web request');callback({cancel})
 });
 c.on('console-message',e=>{if(e.level==='error')failures.push(e.message)});
 const run=s=>c.executeJavaScript(s,true),snap=async name=>{await wait(250);fs.writeFileSync(path.join(folder,name+'.png'),(await c.capturePage()).resize({width:1024}).toPNG())};
 try{
 await w.loadFile(path.resolve(__dirname,'../UKS.html'));await wait(500);
 await run(`if($('welcomeDialog').open)$('welcomeEnter').click();
 window.loadFixture=function(d){
 UKS.importContent([{name:"vertex.map",bytes:new TextEncoder().encode(IO.rawMap(d))}],true);
 UKS.items.forEach((it,i)=>UKS.choose(i,i>0));
 $('bfocus').click();document.querySelector('[data-mode=vertex]').click();
 window.original=UKS.project()
 };
 window.makeBox=function(){
 const doc=[IO.ent()];Build.fill(doc,[0,0,0,128,128,128]);return doc
 };
 window.dragTest=function(i,x,y,endX,endY,kind,press={}){
  const v=UKS.views[i],c=v.c,box=c.getBoundingClientRect();
  function send(name,X,Y,buttons=1){const p={clientX:box.left+v.w/2+(X-v.x)*v.z,clientY:box.top+v.h/2+(v.y-Y)*v.z,pointerId:7,pointerType:'mouse',buttons,button:0,...press};c.dispatchEvent(new PointerEvent(name,p))}
  if(kind!=='end'){send('pointerdown',x,y);send('pointermove',endX,endY)}
  if(kind!=='move')send('pointerup',endX,endY,0);
  return $('bmsg').textContent
 };

 window.tool=k=>document.querySelector('[data-mode='+k+']').click();
 let d=makeBox();Build.fill(d,[173,37,11,64,62,62]);loadFixture(d);UKS.choose(0);tool('select');true`);
 assert(await run("$('bsnapToggle').getAttribute('aria-pressed')==='false'"));
 await run("$('bsnapToggle').click();tool('block');true");
 console.log(await run("dragTest(0,176,38,258,140,'all')"));
 console.log(await run("UKS.items.map(i=>i.g.lo)"));
 assert(await run("UKS.items[2].g.lo[0]===173&&UKS.items[2].g.lo[1]===37"));
 await run("$('bundo').click();UKS.choose(0);tool('vertex');true");
 console.log(await run("dragTest(0,128,128,175,100,'move')")); await snap('show');
 console.log(await run("dragTest(0,128,128,175,100,'end')"));
 assert(await run("EditTools.vertices(UKS.items[0].g).some(p=>Math.abs(p[0]-173)<.001&&Math.abs(p[1]-99)<.001)"));
 await run("$('bundo').click();UKS.choose(0);tool('vertex');true");
 console.log(await run("dragTest(0,128,64,175,68,'all')"));
 assert(await run("EditTools.vertices(UKS.items[0].g).some(p=>Math.abs(p[0]-173)<.001)"));
 await run("$('bundo').click();UKS.choose(0);tool('select');true");
 console.log(await run("dragTest(0,128,64,175,68,'all')"));
 assert(await run("UKS.items[0].g.hi[0]===173"));
 await run("$('bundo').click();UKS.choose(0);tool('select');true");
 console.log(await run("dragTest(0,64,64,175,68,'all')"));
 assert(await run("UKS.items[0].g.center[0]===173&&UKS.items[0].g.center[1]===68"));
 await run("$('bundo').click();UKS.choose(0);tool('cut');true");
 console.log(await run("dragTest(0,3,64,175,68,'all')"));
 console.log(await run("$('bcutInfo').nextElementSibling.textContent"));
 assert(await run("$('bcutInfo').nextElementSibling.textContent.includes('173, 68')"));
 console.log('PASS snap UI synthetic pointer integration')
 assert.deepEqual(failures,[]);
 app.exit(0)
 }catch(e){console.error(e);console.error(await run("JSON.stringify({status:document.getElementById('bmsg')?.textContent,modal:document.getElementById('bmodal')?.open})"));await snap('fail');app.exit(1)}
})
