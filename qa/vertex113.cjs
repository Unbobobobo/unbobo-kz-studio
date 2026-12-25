// Build with node make.js and launch this file with Electron. No game path,
// profile, API key or pre-existing map is needed.
'use strict';
const {app,BrowserWindow}=require('electron'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const folder=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'uks-vertex-'));
const wait=n=>new Promise(resolve=>setTimeout(resolve,n));
app.setPath('userData',path.join(folder,'profile'));
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
console.log('Vertex QA',folder);
setTimeout(()=>app.exit(2),60000);
app.whenReady().then(async()=>{
 const w=new BrowserWindow({show:false,width:1220,height:790,useContentSize:true,webPreferences:{backgroundThrottling:false}});
 const c=w.webContents,errors=[],run=code=>c.executeJavaScript(code,true);
 c.session.webRequest.onBeforeRequest((d,done)=>{const cancel=/^https?:/.test(d.url);if(cancel)errors.push(d.url);done({cancel})});
 c.on('console-message',e=>{if(e.level==='error'){errors.push(e.message);console.error(e.message)}});
 const capture=async name=>{await wait(150);fs.writeFileSync(path.join(folder,name+'.png'),(await c.capturePage()).resize({width:1220}).toPNG())};
 try{
  await w.loadFile(path.resolve(__dirname,'../UKS.html'));await wait(360);
  await run(`
   if($('welcomeDialog').open)$('welcomeEnter').click();
   window.v=$('bperspective');v.closest('.pane').querySelector('.ph').lastElementChild.click();
   window.key=(key,opts={})=>document.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,...opts}));
   window.make=(boxes=[[-64,-64,-64,128,128,128]],entity=false)=>{
    const doc=[IO.ent()];for(const b of boxes)Build.fill(doc,b);
    if(entity)doc.push({kv:{classname:'func_wall',targetname:'wall_test'},solids:[doc[0].solids.pop()]});
    UKS.importContent([{name:'vertex.map',bytes:new TextEncoder().encode(IO.rawMap(doc))}],true);
    UKS.choose(0);$('bfocus').click();window.initial=UKS.project();
    if(!$('bvertex3').classList.contains('active'))$('bvertex3').click();return true
   };
   window.pix=p=>{
    const r=v.getBoundingClientRect(),cam=new THREE.PerspectiveCamera(48,r.width/r.height,.5,48000);
    cam.position.set(...UKS.Flight.eye);cam.up.set(0,0,1);cam.lookAt(...Studio.add(UKS.Flight.eye,UKS.Flight.direction));cam.updateMatrixWorld(true);
    const q=new THREE.Vector3(...p).project(cam);return [Math.round(r.left+(q.x+1)*r.width/2),Math.round(r.top+(1-q.y)*r.height/2)]
   };
   window.fire=(type,p,options={})=>{
    const [clientX,clientY]=pix(p);v.dispatchEvent(new PointerEvent('pointer'+type,{bubbles:true,pointerId:111,button:0,buttons:type==='up'?0:1,clientX,clientY,...options}));return true
   };
   window.at=(p,k=0)=>EditTools.vertices(UKS.items[k].g).some(q=>Math.hypot(...Studio.sub(p,q))<.01);
   window.move113=(from,to,opts={})=>{fire('down',from,opts);fire('move',to,opts);fire('up',to,opts);return true};
   window.same=()=>initial===UKS.project();make()`);
  await wait(180);
  assert(await run("UKS.webgl&&$('bvertex3').classList.contains('active')&&$('bvertexXY').getAttribute('aria-pressed')==='true'"));
  await capture('controls');
  const points=await run("[[-64,64,64],[-96,64,64]].map(pix)");
  const mouse=async(type,[x,y],drag=false)=>{c.sendInputEvent({type,x,y,button:'left',clickCount:1,modifiers:drag?['leftButtonDown']:[]});await wait(70)};
  await mouse('mouseMove',points[0]);await mouse('mouseDown',points[0]);await mouse('mouseMove',points[1],true);
  assert(await run('same()'));await capture('preview');
  await mouse('mouseUp',points[1]);assert(await run('!same()&&at([-96,64,64])&&!at([-64,64,64])&&at([-64,64,-64])&&at([-64,-64,64])'));
  const moved=await run('UKS.project()');
  assert(await run(`['jmf','rmf'].every(ext=>{
    const bytes=NativeIO.write(ext,UKS.doc,{},()=>({w:128,h:128}));
    const read=IO.parseFile('vertex.'+ext,bytes);
    return read.count===1&&EditTools.vertices(Build.flatten(read.all)[0].g).some(p=>Math.hypot(...Studio.sub(p,[-96,64,64]))<.01)
  })`));
  assert(await run("$('bundo').click();same()"));assert.equal(await run("$('bredo').click();UKS.project()"),moved);
  assert(await run("$('bundo').click();same()"));
  // A midpoint controls exactly two vertices. Preserve all others and move
  // the hand-picked edge only along Z, even when Shift is released early.
  assert(await run(`fire('down',[0,64,64],{shiftKey:true});fire('move',[0,64,96]);same()`));
  assert(await run(`fire('up',[0,64,96]);at([-64,64,96])&&at([64,64,96])&&at([64,-64,64])&&at([-64,64,-64])`));
  assert(await run("$('bundo').click();same()"));
  assert(await run(`$('bvertexZ').click();move113([64,64,64],[64,64,89]);at([64,64,96])&&at([-64,64,64])`));
  assert(await run("$('bundo').click();$('bvertexXY').click();same()"));
  assert(await run(`move113([0,64,64],[0,96,64]);at([64,96,64])&&at([-64,96,64])&&at([64,64,-64])`));
  assert(await run("$('bundo').click();same()"));
  assert(await run(`move113([64,64,64],[-64,64,64]);same()&&$('bmsg').textContent.includes('重合')`));
  for(const abort of ["key('Escape')","window.dispatchEvent(new Event('blur'))","fire('cancel',[96,64,64])"]){
   assert(await run(`fire('down',[64,64,64]);fire('move',[96,64,64]);${abort};fire('up',[96,64,64]);same()`),abort)
  }
  assert(await run(`fire('down',[64,64,64]);fire('move',[96,64,64]);fire('up',[96,64,64]);at([96,64,64])`));
  assert(await run(`$('bundo').click();same()`));
  // At this camera angle the opposite bottom corner is behind the solid.
  assert(await run(`(()=>{
   const p=UKS.Flight.eye.map(x=>x>0?-64:64);move113(p,Studio.add(p,[32,0,0]));return same()
  })()`));
  assert(await run(`make([[-64,-64,-64,128,128,128],[80,-64,-64,64,128,128]]);move113([64,64,64],[112,64,64]);same()&&$('bmsg').textContent.includes('穿插')`));
  assert(await run(`make([[-64,-64,-64,128,128,128]],true);UKS.choose(null);move113([0,0,64],[0,0,64]);UKS.selected().length===1&&same()`));
  assert(await run(`move113([0,64,64],[0,96,64]);at([-64,96,64])&&UKS.items[0].e.kv.targetname==='wall_test'&&UKS.items[0].cls==='func_wall'`));
  assert(await run(`$('bundo').click();key('v');same()&&!$('bvertex3').classList.contains('active')`));
  assert.deepEqual(errors,[]);
  console.log('PASS native 3D point, edge, XY/Z constraints, snapping, input cancellation, collisions, entity identity and undo/redo');app.exit(0)
 }catch(err){
  console.error(err,errors);console.error(await run(`({msg:$('bmsg').textContent,mode:$('bvertex3')?.className,selection:UKS.selected().map(i=>i.id),vertices:EditTools.vertices(UKS.items[0].g)})`).catch(()=>null));await capture('failure');app.exit(1)
 }
}).catch(err=>{console.error(err);app.exit(1)});
