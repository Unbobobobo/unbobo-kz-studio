// Run node make.js, then run this file with Electron. No accounts or API required.
'use strict';
const {app,BrowserWindow}=require('electron'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const temp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'uks-repeat-'));
const wait=n=>new Promise(resolve=>setTimeout(resolve,n));
app.setPath('userData',path.join(temp,'profile'));
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
setTimeout(()=>app.exit(2),60000);
app.whenReady().then(async()=>{
 const w=new BrowserWindow({show:false,width:1024,height:640,useContentSize:true,webPreferences:{backgroundThrottling:false}});
 const c=w.webContents,errors=[],run=src=>c.executeJavaScript(src,true);
 c.session.webRequest.onBeforeRequest((d,done)=>{const cancel=/^https?:/.test(d.url);if(cancel)errors.push(d.url);done({cancel})});
 c.on('console-message',e=>{if(e.level==='error')errors.push(e.message)});
 try{
  await w.loadFile(path.resolve(__dirname,'../UKS.html'));await wait(350);
  await run(`if($('welcomeDialog').open)$('welcomeEnter').click();
   window.fixture112=(x=0,linked=false)=>{
    const doc=[IO.ent()];Build.fill(doc,[x,0,0,64,32,48]);
    if(linked)doc.push(...SceneTools.path([[0,80,0],[64,80,0]],'walk',false));
    UKS.importContent([{name:'repeat.map',bytes:new TextEncoder().encode(IO.rawMap(doc))}],true);
    UKS.choose(0);$('bfocus').click();$('bsnap').value=16;window.initial112=UKS.project();
   };
   window.key112=(key,opts={},target=document)=>target.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true,...opts}));
   window.again112=(opts={},target)=>key112('D',{ctrlKey:true,shiftKey:true,...opts},target);
   window.pos112=(j,value)=>{const n=$('bn0'+j);n.value=value;n.dispatchEvent(new Event('change'))};
   window.box112=()=>UKS.selected()[0].g.lo.map(x=>Math.round(x*1000)/1000||0);
   window.repeatBtn=$('brepeat112');fixture112();true`);
  assert(await run('again112();repeatBtn.hidden&&UKS.project()===initial112'));
  // Plain Ctrl+D uses one grid step. Coordinate edits and nudges accumulate
  // on the copy, and repeating no longer depends on the current grid.
  assert.deepEqual(await run("key112('d',{ctrlKey:true});box112()"),[16,0,0]);
  assert.deepEqual(await run("pos112(0,96);pos112(2,16);key112('ArrowUp');box112()"),[96,16,16]);
  assert(await run("!repeatBtn.hidden&&repeatBtn.textContent.includes('复制')&&$('binspector').scrollWidth<=$('binspector').clientWidth+1"));
  assert(await run("again112({repeat:true});again112({},$('bprompt'));UKS.items.length===2"));
  assert.deepEqual(await run("$('bsnap').value=64;again112();box112()"),[192,32,32]);
  assert.deepEqual(await run("repeatBtn.click();box112()"),[288,48,48]);
  assert(await run("$('bgeometry').click();!$('brepeatCommand112').disabled&&$('bmodal').scrollWidth<=$('bmodal').clientWidth+1"));
  assert.deepEqual(await run("$('brepeatCommand112').click();box112()"),[384,64,64]);
  assert(await run("window.final112=UKS.project();$('bundo').click();again112();UKS.items.length===4&&repeatBtn.hidden"));
  assert(await run("$('bredo').click();UKS.project()===final112&&repeatBtn.hidden"));
  // Restoring zero offset must never duplicate a solid in place. Moving
  // another selection should not extend the previous clone's interval.
  assert(await run("fixture112();$('bdup').click();key112('ArrowLeft');again112();repeatBtn.hidden&&UKS.items.length===2"));
  assert.deepEqual(await run("pos112(2,32);again112();box112()"),[0,0,64]);
  assert.deepEqual(await run("UKS.choose(0);key112('ArrowDown');again112();box112()"),[0,-32,0]);
  assert(await run("UKS.items.length===3&&repeatBtn.textContent.includes('移动')"));
  assert.deepEqual(await run("UKS.choose(1);again112();box112()"),[0,-16,32]);
  assert(await run("UKS.choose(null);again112();repeatBtn.hidden&&UKS.items.length===3"));
  // Use the actual plan-view pointer path. The result is repeated on the
  // selected brush without a duplicate, even after the grid changes.
  assert.deepEqual(await run(`(()=>{
   fixture112();const v=UKS.views[0],c=v.c,r=c.getBoundingClientRect();
   function send(type,x,y){
    c.dispatchEvent(new PointerEvent(type,{clientX:r.left+v.w/2+(x-v.x)*v.z,clientY:r.top+v.h/2+(v.y-y)*v.z,
      pointerType:'mouse',pointerId:34,button:0,buttons:type==='pointerup'?0:1}))
   }
   send('pointerdown',32,16);send('pointermove',64,32);send('pointerup',64,32);
   $('bsnap').value=8;again112();return [UKS.items.length,...box112()]
  })()`),[1,64,32,0]);
  // Rotation about the selection centre, then about the fixed world origin.
  assert.deepEqual(await run("fixture112();$('brot').click();box112()"),[16,-16,0]);
  assert.deepEqual(await run("again112();box112()"),[0,0,0]);
  await run("fixture112(64);UKS.SolidUI.transform();$('badvAxis').value=2;$('badvAmount').value=45;$('badvPivot').value='origin';$('bactions').lastElementChild.click();true");
  assert.deepEqual(await run("again112();box112()"),[-32,64,0]);
  assert(await run("repeatBtn.textContent.includes('45°')"));
  // Entity names and internal target links must point at each independent
  // copy. Every group has one brush and the pair of linked path nodes.
  await run("fixture112(0,true);UKS.choose(1,true);UKS.choose(2,true);key112('g',{ctrlKey:true});$('bdup').click();pos112(0,96);again112();true");
  assert(await run("UKS.items.length===9&&UKS.meta.groups.length===3&&UKS.meta.groups.every(g=>g.members.length===3)"));
  assert(await run(`(()=>{const names=new Set();for(const g of UKS.meta.groups){
   const nodes=g.members.map(k=>UKS.items[k]).filter(x=>x.point).map(x=>x.e.kv);
   if(nodes.length!==2||nodes[0].target!==nodes[1].targetname)return false;
   for(const n of nodes)names.add(n.targetname)
  }return names.size===6})()`));
  // A failed repeat leaves the last valid step and the undo stack intact.
  assert(await run("fixture112(4000);$('bdup').click();window.valid112=UKS.project();again112();UKS.project()===valid112&&!repeatBtn.hidden&&$('bmsg').textContent.includes('4095')"));
  assert(await run("$('bundo').click();UKS.project()===initial112"));
  assert(await run("fixture112();$('bdup').click();$('bdelete').click();UKS.choose(0);again112();repeatBtn.hidden&&UKS.items.length===1"));
  // The on-screen repeat button cannot discard a pending 3D surface.
  assert(await run(`(()=>{
   fixture112();key112('ArrowUp');const baseline=UKS.project();
   $('bsurface3').click();const c=$('bperspective'),r=c.getBoundingClientRect();
   function send(type,x,y){
    c.dispatchEvent(new PointerEvent(type,{clientX:r.left+r.width/2+x,clientY:r.top+r.height/2+y,
      pointerType:'mouse',pointerId:35,button:0,buttons:type==='pointerup'?0:1,altKey:true}))
   }
   send('pointerdown',-55,-18);send('pointermove',48,32);send('pointerup',48,32);
   const pending=()=>!$('bsurfacePanel').hidden&&!$('bsurfaceApply').parentElement.hidden;
   if(!pending()||repeatBtn.hidden)return false;
   repeatBtn.click();again112();const kept=pending()&&UKS.project()===baseline;
   $('bsurfaceCancel').click();$('bsurface3').click();return kept
  })()`));
  assert.deepEqual(errors,[]);console.log('PASS repeat steps, reselection, shortcuts, rotations, references, bounds and undo');app.exit(0)
 }catch(e){
  console.error(e,errors,await run("['bmsg','berror','brepeat112'].map(id=>document.getElementById(id)?.textContent)"));
  const file=path.join(temp,'failure.png');fs.writeFileSync(file,(await c.capturePage()).toPNG());console.error(file);app.exit(1)
 }
})
