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
 let d=makeBox(); Advanced.applyCuts(Advanced.cut(Build.flatten(d),[0,1,2],[0,0],[128,128],'KB_SIDE'));loadFixture(d);true`);
 await snap('ready');
 console.log(await run("dragTest(1,128,128,128,144,'move')"));
 assert(await run('original===UKS.project()'));
 await snap('moved');
 console.log(await run("dragTest(1,128,128,128,144,'end')"));
 assert(await run('UKS.items.every(it=>Math.round(it.g.hi[2])===144)'));
 assert(await run("$('bundo').click();UKS.project()===original"));
 assert(await run("$('bredo').click();UKS.items.every(it=>Math.round(it.g.hi[2])===144)"));
 await run("loadFixture(makeBox());true");console.log(await run("dragTest(1,64,128,64,144,'all')"));
 assert.equal(await run("EditTools.vertices(UKS.items[0].g).filter(p=>Math.round(p[2])===144).length"),2);
 await run("loadFixture(makeBox());document.dispatchEvent(new KeyboardEvent('keydown',{key:'w',ctrlKey:true,altKey:true,bubbles:true})); true");
 await wait(150);
 assert(await run("$('bmodal').open&&$('bvWeldApply').disabled"));
 await run("[...$('bfields').querySelectorAll('button')].find(n=>n.textContent==='顶层').click();true");
 await snap('weld');
 assert(await run("!$('bvWeldApply').disabled"));await run("$('bvWeldApply').click();true");await wait(90);
 assert.equal(await run("EditTools.vertices(UKS.items[0].g).length"),5);
 assert(await run("$('bundo').click();UKS.project()===original"));
 await run("let dd=makeBox();Build.fill(dd,[128,0,0,16,128,128]);loadFixture(dd);true");
 console.log(await run("dragTest(1,128,128,144,128,'move')"));
 await snap('invalid');
 assert(await run("$('bmsg').classList.contains('warn')&&UKS.project()===original"));
 console.log(await run("dragTest(1,128,128,144,128,'end')"));
 assert(await run("UKS.project()===original"));
 await run(`window.switchToTool=m=>document.querySelector('[data-mode='+m+']').click();
 window.keyPress=(key,mod={})=>document.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true,...mod}));
 loadFixture(makeBox());switchToTool('cut');true`);
 console.log(await run("dragTest(0,-32,64,160,64,'all')"));
 assert(await run("!$('bcutBar').hidden&&UKS.project()===original&&!$('bcutApply').disabled"));
 assert(await run("keyPress('c');$('bcutLeft').getAttribute('aria-pressed')==='true'"));
 await snap('cut');
 await run("dragTest(0,64,64,64,80,'all');true");
 assert(await run("$('bcutInfo').nextElementSibling.textContent.includes('80')&&UKS.project()===original"));
 assert(await run("keyPress('Escape');$('bcutBar').hidden&&UKS.project()===original"));
 console.log('Cut #2',await run("dragTest(0,-32,64,160,64,'all');keyPress('Enter');$('bmsg').textContent"));
 assert.equal(await run("UKS.items.length"),2);
 assert(await run("$('bundo').click();UKS.project()===original"));
 console.log('PASS Preview side cycle, middle drag, cancel, apply and single undo');
 await run(`let csgDoc=[IO.ent()];for(const box of [[0,0,0,128,16,128],[0,64,0,128,16,128],[32,-16,32,64,128,64]])Build.fill(csgDoc,box);
 loadFixture(csgDoc);switchToTool('select');$('bgeometry').click();Array.from($('bfields').querySelectorAll('button')).find(btn=>btn.innerText.includes('批量 CSG')).click();true`);
 await wait(120);
 console.log(await run("$('bcarveStats')?.textContent"));
 assert(await run("!$('bcarveRemove').disabled&&$('bcarveStats').textContent.includes('命中 2')&&UKS.project()===original"));
 await snap('carve');
 await run("$('bcarveWire').click();$('bcarveBefore').click();$('bcarveStyle').value='tool';$('bcarveStyle').onchange();$('bcarveRemove').click();true");await wait(80);
 assert.equal(await run('UKS.items.length'),8);
 assert(await run("$('bundo').click();UKS.project()===original"));
 console.log('PASS CSG two walls, cutter texture, remove, undo');
 await run(`loadFixture(makeBox());switchToTool('select');window.promptTest=text=>{$('bengine').value='online';$('bprompt').value=text;$('bpreview').click();return [$('bplanTitle').textContent,$('brefineError').textContent,UKS.plan?.items.length]};true`);
 for(const [text,qty] of [['把选中的跳台加厚 16，保持顶部高度不变。',1],['沿 X 轴等距复制 8 个，间隔 128。',9],['把选中的墙体向内挖空，壁厚 16。',6]]){
  const res=await run('promptTest('+JSON.stringify(text)+')');console.log(res);
  assert.equal(res[2],qty);assert(await run("UKS.project()===original&&$('baccept').hidden===false"));
  await run("$('baccept').click();true");await wait(60);
  assert.equal(await run("UKS.items.length"),qty);
  if(qty===1)assert(await run("UKS.items[0].g.lo[2]===-16&&UKS.items[0].g.hi[2]===128"));
  assert(await run("$('bundo').click();UKS.project()===original"))
 }
 await run(`let align=makeBox();Build.fill(align,[256,0,64,128,128,128]);loadFixture(align);switchToTool('select');true`);
 console.log(await run("promptTest('把这几块板子的顶面统一对齐。')"));
 assert(await run("UKS.project()===original&&$('baccept').hidden===false"));
 assert(await run("$('baccept').click();UKS.items[0].g.hi[2]===UKS.items[1].g.hi[2]"));
 assert(await run("$('bundo').click();UKS.project()===original"));
 console.log('PASS all four original Chinese requests, local preview in online mode, apply, exact undo');
 await run("let dup=makeBox();Build.fill(dup,[0,0,0,128,128,128]);loadFixture(dup);switchToTool('select');$('bcheck').click();true");
 assert(await run("$('bmodal').open&&$('bfields').textContent.includes('完全重合')&&UKS.project()===original"));
 assert(await run("[...$('bfields').querySelectorAll('.auditline')].find(r=>r.textContent.includes('完全重合')).querySelector('button').click();UKS.selected().length===1&&UKS.selected()[0].id===1&&UKS.project()===original"));
 console.log('PASS duplicate geometry report, locate and unchanged document');
 await run(`const redundant165=makeBox(),side165=redundant165[0].solids[0];
 side165.push(side165[1],Build.block([-20,-20,-20],[160,160,160],'KB_TILE')[2]);
 loadFixture(redundant165);switchToTool('select');$('bcheck').click();true`);
 assert(await run("!!document.querySelector('[data-repair165]')&&UKS.project()===original"));
 await run("document.querySelector('[data-repair165]').click();true");await wait(80);
 assert(await run("!document.querySelector('[data-repair165]')&&UKS.items[0].g.fs.length===6&&UKS.items[0].g.size.join()==='128,128,128'"));
 assert(await run("$('bmodal').close();$('bundo').click();UKS.project()===original"));
 assert(await run("$('bredo').click();UKS.items[0].g.fs.length===6"));
 console.log('PASS explicit redundant-plane repair, recheck, exact undo and redo');
 assert.deepEqual(failures,[]);
 console.log('PASS vertex+edge+weld previews, warning, undo/redo');app.exit(0)
 }catch(e){console.error(e);console.error(await run("JSON.stringify({status:document.getElementById('bmsg')?.textContent,modal:document.getElementById('bmodal')?.open})"));await snap('fail');app.exit(1)}
})
