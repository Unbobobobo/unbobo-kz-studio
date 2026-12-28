// Run node make.js, then use Electron to run this file from a development checkout.
// This checks the generated local editor with synthetic user actions and no vendor API.
'use strict';
const {app,BrowserWindow}=require('electron'),path=require('path'),fs=require('fs'),assert=require('node:assert/strict');
const {productName,version,edition=''}=require('../desktop/package.json');
const displayVersion=[version,edition].filter(Boolean).join(' ');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const folder=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'uks-construction12-'));
app.setPath('userData',path.join(folder,'profile'));
console.log('Temporary smoke test output',folder);
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
setTimeout(()=>{console.log('Timeout');app.exit(2)},80000);
app.whenReady().then(async()=>{
 const w=new BrowserWindow({show:false,width:1376,height:860,useContentSize:true,webPreferences:{backgroundThrottling:false}}),c=w.webContents;
 const failures=[];
 c.session.webRequest.onBeforeRequest((details,callback)=>{
  const cancel=/^https?:/.test(details.url);if(cancel)failures.push('unexpected web request');callback({cancel})
 });
 c.on('console-message',e=>{if(e.level==='error'){console.error(e.message,e.lineNumber);failures.push(e.message)}});
 const run=s=>c.executeJavaScript(s,true),snap=async name=>{await wait(250);fs.writeFileSync(path.join(folder,name+'.png'),(await c.capturePage()).resize({width:1260}).toPNG())};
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
 await run(`
 window.pbtn=id=>$('bpath'+id);
 window.hit12=id=>pbtn(id).click();
 window.cmd12=t=>{$('bprompt').value=t;$('bprompt').dispatchEvent(new Event('input',{bubbles:true}));$('bpreview').click()};
 window.rows=()=>UKS.meta.constructions||[];
 window.restore12=t=>UKS.importContent([{name:'route.uks.json',bytes:new TextEncoder().encode(t)}],true);
 window.choose12=(id,value)=>{const x=pbtn(id);x.value=value;x.dispatchEvent(new Event('change',{bubbles:true}))};
 window.changeMat12=t=>$('btiles').querySelector('button[title="'+t+'"]').click();
 window.L12=[[-288,-192,0],[224,-192,0],[224,192,0]];
 window.good=()=>ok()&&$('binspector').scrollWidth<=$('binspector').clientWidth+2;
 v.closest('.pane').querySelector('.ph').lastElementChild.click();true`);await wait(240);
 const check=async(code,msg)=>assert(await run(code),msg);
 assert.deepEqual(await run("[document.title,UKS.version,UKS.displayVersion]"),[productName+' V'+displayVersion,version,displayVersion],"Title");
 await check("plot(L12);ready()&&same()&&good()",'Draft');
 await check("cmd12('沿这条路径生成两侧岩壁，左边高512，右边高384，整体偏碎裂，距离路线预留128');ready()&&same()&&pathValue('Height')===512&&pathValue('RightHeight')===384&&pbtn('Style').value==='broken'&&good()","Draft to cliff");
 await check("cmd12('左侧再高一点，右侧平缓一些，中间留一个出口');ready()&&pathValue('Height')===544&&pathValue('RightRoughness')===16&&pathValue('Gap')===128",'Refine current path');
 await check("hit12('Shuffle');pathValue('Seed')===8&&ready()","Shuffle");
 await check("key('z',{ctrlKey:true});pathValue('Seed')===7&&ready()","Undo draft");
 await check("key('z',{ctrlKey:true,shiftKey:true});pathValue('Seed')===8&&ready()","Redo draft");
 await check("select(1);field('NodeHeight',32);hit12('Fit');good()&&same()&&ready()","Knot heights");
 await snap('cliff');
 await check("hit12('Shade');pbtn('Shade').getAttribute('aria-pressed')==='false'&&ready()","Wire preview");
 await check("hit12('Shade');hit12('Apply');rows().length===1&&rows()[0].params.seed===8&&rows()[0].heights[1]===32&&!pbtn('Reopen').hidden","Committed cliff");
 await check("window.saved=UKS.project();key('Escape');restore12(saved);UKS.choose(1);rows().length===1&&!$('blinkedPath').hidden&&rows()[0].kind==='cliff'","Reopen");
 await check("hit12('Edit');ready()&&pathValue('RightHeight')===384&&UKS.project()===saved","Linked inspector");
 await check("field('Height',5000);!ready()&&UKS.project()===saved","Invalid replace");
 await check("key('Escape');key('Escape');UKS.project()===saved&&!$('blinkedPath').hidden","Cancel replace");
 await check("hit12('Edit');field('Height',288);choose12('Side','left');window.oldMat=UKS.mat;changeMat12('UKS_ALLOY');ready()&&good()&&UKS.project()===saved","Re-edit material");
 await check("key('z',{ctrlKey:true});UKS.mat===oldMat&&pbtn('Side').value==='left'&&ready()&&UKS.project()===saved","Undo only material");
 await check("key('z',{ctrlKey:true,shiftKey:true});UKS.mat==='UKS_ALLOY'&&ready()&&UKS.project()===saved","Redo material");
 await check("field('X',-320);hit12('Apply');rows().length===1&&rows()[0].pts[0][0]===-320&&rows()[0].mat==='UKS_ALLOY'&&rows()[0].params.height===288&&rows()[0].params.side==='left'&&UKS.items.length===rows()[0].members.length+1","Atomic replacement");
 await check("window.second=UKS.project();$('bundo').click();UKS.project()===saved","Undo whole replacement");
 await check("$('bredo').click();UKS.project()===second","Redo replacement");
 await check("hit12('Detach');rows().length===0&&JSON.parse(UKS.project()).source===JSON.parse(second).source","Detach");
 await check("$('bundo').click();UKS.project()===second&&rows().length===1","Undo detach");
 await check("UKS.choose(rows()[0].members[0]);$('bdelete').click();rows().length===0","Partial edit detaches safely");
 await check("$('bundo').click();rows().length===1","Undo partial edit restores recipe");
 await run("make();hit12('Platform');plot([[-288,0,0],[288,0,0]]);field('Count',4);true");await wait(150);
 await check("ready()&&pathValue('Spacing')===192&&good()","Count mode");
 await check("field('Count',5);ready()&&pbtn('Spacing').disabled&&pathValue('Spacing')===144","Spacing calculated");
 await check("field('Count',0);ready()&&!pbtn('Spacing').disabled&&pathValue('Spacing')===192","Original manual spacing restored");
 await check("field('Count',1);!ready()&&pbtn('Spacing').value===''", "No stale spacing after invalid count");
 await check("field('Count',4);ready()", "Count recovered");
 await check("hit12('Apply');key('Escape');rows()[0].members.length===4&&!$('blinkedPath').hidden","Count committed");
 // The first click changes the selection and puts transform handles over
 // its centre. Choose a visible part of the top face clear of those handles.
 const pixel=await run(`(()=>{
  const id=rows()[0].members.at(-1);
  UKS.choose(id);$('bfocus').click();
  const {center,size,hi}=UKS.items[id].g;
  for(const x of [-.3,.3])for(const y of [.3,-.3]){
   const [clientX,clientY]=pix([center[0]+size[0]*x,center[1]+size[1]*y,hi[2]]);
   if(document.elementFromPoint(clientX,clientY)===v&&!UKS.Gizmo170.hit({clientX,clientY}))return [clientX,clientY]
  }
 })()`);
 assert.ok(pixel,'No exposed point on the platform top');
 for(const clickCount of [1,2]){
  for(const type of ['mouseDown','mouseUp']){c.sendInputEvent({type,x:pixel[0],y:pixel[1],button:'left',clickCount});await wait(55)}
 }
 await check("!pbtn('Panel').hidden&&pbtn('Apply').textContent.includes('更新')&&ready()","Native double-click");
 await check("window.oldMat=UKS.mat;window.oldPlatform=UKS.project();pbtn('Cliff').disabled&&pbtn('Rail').disabled","Type lock");
 await check("cmd12('沿这条路径生成两侧岩壁');$('bmsg').innerText.includes('沿线加岩壁')&&pbtn('Platform').classList.contains('active')&&UKS.mat===oldMat&&UKS.project()===oldPlatform","No accidental cross-type replacement");
 for(const button of ['bsave','bzip','bnative','bcompile']){
  await run("$('bmsg').textContent='';$('"+button+"').click();true");
  await check("$('bmsg').textContent.includes('路径预览尚未写入')&&ready()&&UKS.project()===oldPlatform","Guard "+button)
 }
 await check("field('Count',5);hit12('Apply');rows().length===1&&rows()[0].members.length===5","Change count");
 await check("window.platform=UKS.project();hit12('Extend');field('Clearance',112);field('Height',288);field('RightHeight',256);ready()&&UKS.project()===platform","Original platforms retained");
 await check("hit12('Apply');rows().length===2&&rows()[0].kind==='platform'&&rows()[1].kind==='cliff'","Two independent components");
 await check("key('Escape');UKS.choose(1);hit12('Edit');field('Width',300);!ready()&&tip().includes('穿插')","Other geometry still blocks replacement");
 await check("key('Escape');key('Escape');rows().length===2","Cancel keeps both");
 await check("window.broken=JSON.parse(UKS.project());broken.meta.constructions[0].params.width+=4;restore12(JSON.stringify(broken));UKS.choose(1);hit12('Edit');$('bmsg').textContent.includes('不一致')&&pbtn('Panel').hidden&&broken.source===JSON.parse(UKS.project()).source","Mismatched parameters cannot overwrite good geometry");
 for(const kind of ['Stairs','Rail','Arcade']){
  await run("make();hit12('"+kind+"');plot([[-288,0,0],[288,0,0]]);hit12('Fit');true");await wait(100);
  await check("ready()&&same()&&good()","Preview "+kind);await snap(kind);
  await check("hit12('Apply');key('Escape');window.arch=UKS.project();restore12(arch);UKS.choose(1);hit12('Edit');ready()&&good()&&rows()[0].kind==='"+kind.toLowerCase()+"'","Reload "+kind);
  await check("field('Width',pathValue('Width')+2);ready()&&UKS.project()===arch","Resize "+kind);
  await check("hit12('Apply');rows().length===1&&UKS.project()!==arch","Replace "+kind);
 }
 await run("make();hit12('Road');plot([...L12,[-288,192,0]]);true");await wait(100);
 await check("choose12('TopEdge','left');pathValue('Width')===128&&pbtn('TopMaterial').value==='SKY'&&ready()&&good()&&same()","Open road with an upper SKY wall");
 await check("hit12('Close');pbtn('TopEdge').value==='inner'&&ready()","Closing preserves the physical top edge");
 await check("choose12('TopEdge','outer');field('TopWidth',192);!ready()&&same()","Wall cannot overhang its base");
 await check("field('TopWidth',16);field('TopHeight',240);ready()&&same()","Recover after an invalid edit");
 await snap('road-sky');
 await check("hit12('Apply');key('Escape');rows()[0].members.length===8&&rows()[0].linkedTop.edge==='outer'&&UKS.selected().slice(4).every(i=>i.g.fs.every(f=>f.tex==='SKY'))","Build road and wall together");
 await check("window.road=UKS.project();restore12(road);UKS.choose(1);hit12('Edit');pbtn('TopEdge').value==='outer'&&pathValue('TopHeight')===240&&ready()","Reopen saved road");
 await check("choose12('TopMaterial','UKS_ALLOY');field('Height',24);field('Width',80);field('X',-256);ready()&&UKS.project()===road","Base edits preview both layers");
 await check("hit12('Apply');rows().length===1&&rows()[0].pts[0][0]===-256&&rows()[0].linkedTop.mat==='UKS_ALLOY'&&UKS.selected().slice(4).every(i=>Math.abs(i.g.lo[2]-24)<.001&&Math.abs(i.g.hi[2]-264)<.001&&i.g.fs.every(f=>f.tex==='UKS_ALLOY'))","Update base, upper texture and geometry");
 await check("window.both=UKS.project();$('bundo').click();UKS.project()===road","Undo both layers at once");
 await check("$('bredo').click();UKS.project()===both","Redo both layers at once");
 w.setContentSize(1024,640);await wait(220);
 await check("UKS.choose(1);hit12('Edit');ready()&&good()","Compact linked path inspector");
 await run("key('Escape');key('Escape');true");
 await check("key('5');hit12('Cliff');good()","Compact inspector");
 await snap('compact');
 assert.deepEqual(failures,[]);
 console.log('PASS V'+displayVersion+' path recipes, local commands, cliff, node edits, count, real clicks, cancel, undo/redo, material preview, architecture, persistence, compact layout, no network');app.exit(0)
 }catch(err){console.error(err,failures);console.error(await run("[$('bmsg')?.textContent,$('bdirectPanel')?.textContent,$('bpathPanel')?.innerText,UKS.items.length,UKS.meta.constructions?.map(x=>x.kind)]").catch(()=>null));await snap('fail');app.exit(1)}
}).catch(err=>{console.error(err);app.exit(1)});
