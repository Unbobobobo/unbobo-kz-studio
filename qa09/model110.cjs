// Run node make.js, then use Electron to run this file from a development checkout.
// This checks the generated local editor with synthetic user actions and no vendor API.
'use strict';
const {app,BrowserWindow}=require('electron'),path=require('path'),fs=require('fs'),assert=require('node:assert/strict');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const folder=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'uks-model-'));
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
 await run("window.fixture=(boxes=[[0,0,0,64,64,96]])=>{const doc=[IO.ent()];for(const v of boxes)Build.fill(doc,v);UKS.importContent([{name:'model.map',bytes:new TextEncoder().encode(IO.rawMap(doc))}],true);UKS.choose(0,false,UKS.items[0].g.fs.findIndex(f=>f.n[2]>.99));$('bfocus').click();window.initial=UKS.project();return true};window.cmd=text=>{$('bengine').value='online';$('bprompt').value=text;$('bpreview').click();return true};fixture()");
 await wait(200);await snap('layout');
 const layout=()=>run("[...document.querySelectorAll('.commandBar,.subb,.topb,.pane .ph')].map(el=>[el.className,el.scrollWidth-el.clientWidth])");
 console.log('Layout at 1024',await layout());
 const test=[
  ['把选中的方块变成不规则岩石，保留顶部平面。','rock',4],
  ['把这面墙等分成8段。','split',8],
  ['给选中的平台四周倒角8个单位。','bevel',1],
  ['沿着这面墙向外挤出32个单位。','extrude',2],
  ['将选中的柱子以圆形排列，半径256，一共12根。','circle',12],
  ['选中面内缩 8','inset',5],
  ['向内推拉 16','push',1],
  ['沿 -Y 轴直线阵列，共四份，步距 96','linear',4],
  ['沿 X 轴阶梯阵列，共八级，步距96，每级升高16','stair',8]
 ];
 for(const [text,name,num] of test){
  const apply=name==='rock'?'brockApply':'bmodelApply';
  await run('cmd('+JSON.stringify(text)+')');await wait(130);
  const info=await run("({opened:$('bmodal').open,status:$('bmsg').textContent,error:$('berror').textContent||$('bplanDetail').textContent,stats:$('bmodelStats')?.textContent||$('brockStats')?.textContent,note:$('bmodelNote')?.textContent||$('brockNotice')?.textContent,fit:[$('bmodal').scrollWidth-$('bmodal').clientWidth,$('bmodal').scrollHeight-$('bmodal').clientHeight],ok:!$('"+apply+"')?.disabled&&UKS.project()===initial})");
  console.log(text,info);assert(info.opened&&info.ok&&info.fit.every(v=>v<2));await snap(name);
  if(name==='circle'){
   await run("$('bmodelCenter').value='custom';$('bmodelCenter').onchange();true");
   assert.equal(await run("$('bmodelApply').disabled"),false);await snap('custom');
   await run("$('bmodelCenter').value='auto';$('bmodelCenter').onchange();true")
  }
  await run("$('"+apply+"').click();true");await wait(75);
  assert.equal(await run('UKS.items.length'),num);assert(await run("!$('bmodal').open&&UKS.project()!==initial"));
  if(name==='push')assert.equal(await run("UKS.items[0].g.hi[2]"),80);
  if(name==='extrude')assert.equal(await run("UKS.selected()[0].g.hi[2]"),128);
  const after=await run('UKS.project()');
  assert(await run("$('bundo').click();UKS.project()===initial"));
  assert.equal(await run("$('bredo').click();UKS.project()"),after);
  assert(await run("$('bundo').click();UKS.project()===initial"));
 }
 await run("cmd('把这面墙等分成0段。')");assert(await run("!$('bmodal').open&&$('bplaninfo').dataset.kind==='error'&&UKS.project()===initial"));
 await run("$('bcancel').click();$('bmodel').click();true");
 await wait(130);
 await run("document.querySelector('[data-model-tool=bevel]').click();$('bmodelBevel').value='edge';$('bmodelBevel').onchange();true");
 assert(await run("!$('bmodelApply').disabled&&$('bmodelEdge').options.length===4"));
 await snap('bevel-edge');
 await run("$('bmodelAmount').value=200;$('bmodelAmount').onchange();true");assert(await run("$('bmodelApply').disabled&&initial===UKS.project()"));
 await run("$('bactions').firstElementChild.click();true");await wait(90);
 await run("$('brefineSelected').click();$('brefineInput').value='把这面墙等分成 3 段';$('brefineRun').click();true");
 assert(await run("$('bmodal').open&&$('bmodelCount').value==='3'&&initial===UKS.project()"));
 await run("$('bactions').firstElementChild.click();true");await wait(90);
 await run("window.faceEvent=(event,dx,dy,shift=false)=>{const c=$('bperspective'),r=c.getBoundingClientRect();c.dispatchEvent(new PointerEvent(event,{clientX:r.x+r.width/2+dx,clientY:r.y+r.height/2+dy,pointerId:22,pointerType:'mouse',button:0,buttons:event==='pointerup'?0:1,shiftKey:shift}));return $('bmsg').textContent};window.pressKey=key=>document.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));fixture([[0,0,0,128,128,128]]);pressKey('t');true");
 assert(await run("$('bpush3').classList.contains('active')"));
 await wait(150);
 const trial=await run("faceEvent('pointerdown',0,0);[faceEvent('pointermove',0,30),$('bpushDelta').textContent,UKS.project()===initial]");
 console.log('Drag',trial);assert(trial[2]&&trial[1].includes('推拉'));await snap('drag');
 await run("pressKey('Escape');true");
 assert(await run("$('bpushDelta').hidden&&initial===UKS.project()"));
 const result=await run("faceEvent('pointerdown',0,0);faceEvent('pointermove',0,30);faceEvent('pointerup',0,30)");
 console.log('Commit drag',result);assert(await run("initial!==UKS.project()&&UKS.items.length===1"));
 assert(await run("$('bundo').click();initial===UKS.project()"));
 for(const sign of [1,-1]){
  await run("faceEvent('pointerdown',0,0,true);faceEvent('pointermove',0,"+sign*30+",true)");
  const ok=await run("!$('bpushDelta').classList.contains('bad')");
  if(!ok){await run("pressKey('Escape');true");continue}
  console.log(await run("faceEvent('pointerup',0,"+sign*30+",true)"));break
 }
 assert.equal(await run('UKS.items.length'),2);
 assert(await run("$('bundo').click();pressKey('t');!$('bpush3').classList.contains('active')&&UKS.project()===initial"));
 // A small target at the edge of the +Y face, 43 u off-grid. Move through
 // the snap range and commit the same coordinate shown in the preview.
 await run("fixture([[0,0,0,128,128,128],[0,171,0,16,16,36]]);$('bsnapToggle').click();pressKey('t');true");
 await wait(130);
 const snapped=await run("(()=>{faceEvent('pointerdown',0,0);$('bsnapToggle').click();if($('bsnapToggle').getAttribute('aria-pressed')!=='true')return 'toggle changed';for(let dy=4;dy<=90;dy++){const note=faceEvent('pointermove',0,dy);if(note.includes('已吸附')){faceEvent('pointerup',0,dy);return [note,UKS.items[0].g.hi[1]]}}pressKey('Escape');return 'no snap'})()");
 console.log('3D snap',snapped);assert(Array.isArray(snapped)&&snapped[0].includes('+43 u')&&snapped[1]===171);
 assert(await run("$('bundo').click();pressKey('t');$('bsnapToggle').click();UKS.project()===initial"));
 await run("fixture([[0,0,0,64,64,64],[84,0,0,64,64,64]]);UKS.choose(1,true);document.dispatchEvent(new KeyboardEvent('keydown',{key:'g',ctrlKey:true,bubbles:true}));window.initial=UKS.project();cmd('沿 Y 轴直线阵列，共三份，步距128');true");
 await wait(100);await run("$('bmodelApply').click();true");await wait(90);
 assert(await run("UKS.items.length===6&&UKS.meta.groups.length===3&&UKS.meta.groups.every(g=>g.members.length===2)"));
 assert(await run("$('bundo').click();UKS.project()===initial"));
 assert.deepEqual(failures,[]);console.log('PASS all local prompts, previews, invalid geometry, 3D drag, groups, exact undo/redo and no remote traffic');app.exit(0)
 }catch(e){console.error(e,failures);console.error(await run("JSON.stringify({status:document.getElementById('bmsg')?.textContent,modal:document.getElementById('bmodal')?.open,error:document.getElementById('berror')?.textContent})"));await snap('fail');app.exit(1)}
})
