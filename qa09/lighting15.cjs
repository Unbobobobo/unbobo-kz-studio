// Run after node make.js. This test uses a disposable local profile, blocks
// remote requests and never starts a game or calls an AI service.
'use strict';
const {app,BrowserWindow}=require('electron');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'uks-lighting15-'));
console.log('Lighting QA',temp);
app.setPath('userData',path.join(temp,'profile'));app.commandLine.appendSwitch('enable-unsafe-swiftshader');
const wait=n=>new Promise(ok=>setTimeout(ok,n));
setTimeout(()=>app.exit(2),70000);
app.whenReady().then(async()=>{
 const w=new BrowserWindow({show:true,width:1366,height:850,useContentSize:true,webPreferences:{backgroundThrottling:false}});
 const c=w.webContents,errors=[],run=s=>c.executeJavaScript(s,true);
 c.session.webRequest.onBeforeRequest((r,cb)=>{const cancel=/^(?:https?|wss?):/.test(r.url);if(cancel)errors.push(r.url);cb({cancel})});
 c.on('console-message',e=>{if(e.level==='error'){errors.push(e.message);console.error(e.message,e.lineNumber)}});
 const click=async expr=>{
  const [x,y]=await run('mid('+expr+')');
  for(const type of ['mouseMove','mouseDown','mouseUp']){
   c.sendInputEvent({type,x,y,button:type==='mouseMove'?'none':'left',clickCount:1});await wait(30)
  }
  await wait(80)
 };
 const key=async keyCode=>{for(const type of ['keyDown','keyUp'])c.sendInputEvent({type,keyCode});await wait(100)};
 const snap=async n=>{c.invalidate();await wait(285);const frame=await c.capturePage();fs.writeFileSync(path.join(temp,n+'.png'),frame.resize({width:1190}).toPNG());return frame.resize({width:200,height:135}).toBitmap()};
 const chk=async(s,text)=>assert.ok(await run(s),text);
 const open=async()=>{await click("$('blp13')");await click("$('bsmart15')");await chk("U.active&&plan15()&&eq()","Open without any map edits")};
 try{
  await w.loadFile(path.resolve(__dirname,'../UKS.html'));await wait(440);c.focus();
  await run(`
   if($('welcomeDialog').open)$('welcomeEnter').click();
   window.U=UKS.LightingUI15;window.plan15=()=>U.plan;window.n15=id=>$('bl15'+id);
   window.mid=n=>{const r=n.getBoundingClientRect();return [Math.round(r.left+r.width/2),Math.round(r.top+r.height/2)]};
   window.op=id=>n15('Modes').querySelector('[data-op='+id+']');
   window.look=id=>n15('Presets').querySelector('[data-preset='+id+']');
   window.all15=()=>Lighting15.sources(UKS.items);
   window.fits=()=>{const d=$('blighting15'),r=d.getBoundingClientRect();return r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&d.clientWidth+1>=d.scrollWidth&&d.clientHeight+1>=d.scrollHeight&&n15('Stage').clientHeight>100};
   window.original=UKS.project();window.eq=()=>original===UKS.project();window.selection=UKS.selected()[0].id;true`);
  await open();
  await chk("fits()&&plan15().mode==='fill'&&plan15().del.length===0&&plan15().created.length>0&&plan15().darkBefore>plan15().dark&&plan15().points.filter(q=>q.kind==='bhop').length===62&&plan15().points.filter(q=>q.kind==='landing').length===8","Full map fill");
  await snap('fill');
  await click("op('route')");await chk("eq()&&plan15().del.length===46&&plan15().placed.length>0","Rebuild preserves original");
  for(const name of ['park','camp','ruins','jungle','factory','mine','city'])await chk("look('"+name+"').click();eq()&&plan15().style.preset==='"+name+"'&&plan15().placed.length>0","Preset "+name);
  await snap('route');
  await click("n15('View')");await chk("!n15('Scene').hidden&&eq()","Open live comparison");
  const after=await snap('after');await click("n15('Before')");const before=await snap('before');
  let changes=0;for(let j=28;j<92;j++)for(let i=27;i<111;i++){const k=(j*200+i)*4;if(Math.abs(after[k]-before[k])+Math.abs(after[k+1]-before[k+1])+Math.abs(after[k+2]-before[k+2])>9)changes++}
  console.log('3D changed samples',changes);assert(changes>80);
  await click("n15('Dark')");await chk("!n15('Scene').hidden&&n15('Caption').textContent.includes('#')&&eq()","Inspect a dark landing");
  await click("n15('Map')");await chk("!n15('Plane').hidden&&eq()","Return to map");await key('Escape');
  await chk("!U.active&&eq()&&UKS.selected()[0].id===selection","Cancel restores untouched state");
  await open();await click("op('route')");await click("look('factory')");
  const stats=await run("[plan15().created.length,plan15().placed.length]");
  await click("n15('Apply')");await chk("!U.active&&!eq()&&all15().lights.length==="+stats[0]+"&&all15().fixtures.length==="+stats[1],"One commit for lights and fixtures");
  await run("window.placed15=UKS.project();$('bundo').click();true");await chk("eq()","Exact undo");await run("$('bredo').click();true");
  await chk("UKS.project()===placed15","Exact redo");
  await run("U.open();op('clear').click();true");
  await chk("plan15().remove.size==="+(stats[0]+stats[1])+"&&plan15().del.length==="+stats[0],"Cleanup generated models only");
  await click("n15('Apply')");await chk("!all15().lights.length&&!all15().fixtures.length&&UKS.items.filter(i=>QuickTools14.isDoor(i)).length===62","Clean all lights, leave route");
  await run("$('bundo').click();$('bundo').click();UKS.choose(all15().lights[0].id);U.open();op('clear').click();n15('Picked').click();true");
  await chk("plan15().retained.length===1&&eq()","Protect selected light");
  await click("n15('Apply')");await chk("all15().lights.length===1&&UKS.selected()[0].e===all15().lights[0].e","Remap kept selection");
  await run("$('bundo').click();UKS.choose(UKS.items.find(QuickTools14.isDoor).id);U.open();n15('Range').value='selection';n15('Range').dispatchEvent(new Event('input'));true");
  await chk("eq()&&plan15().points.length===1&&plan15().points[0].id===UKS.selected()[0].id","Selection lighting scope");
  await run("n15('Limit').value='0';n15('Limit').dispatchEvent(new Event('input'));true");
  await chk("n15('Apply').disabled&&eq()","Invalid budget cannot commit");
  await key('Escape');w.setContentSize(1024,640);await wait(220);await open();
  await chk("fits()&&n15('Suggest').disabled&&eq()","Small layout and no online service");
  await snap('compact');await click("op('clear')");await chk("fits()&&plan15().del.length===46&&eq()","Clear on a laptop");
  await snap('clear');
  await run("UKS.choose(0);n15('Apply').click();true");
  await chk("U.active&&n15('Apply').disabled&&eq()","Stale selection invalidates proposal");
  await key('Escape');
  await run("const e=[IO.ent(),Build.point('light',[0,0,100])];UKS.importContent([{name:'empty.map',bytes:new TextEncoder().encode(IO.rawMap(e))}],true);U.open();op('route').click();true");
  await chk("n15('Apply').disabled&&!plan15().canApply&&all15().lights.length===1","Never remove originals on a missing route");
  assert.deepEqual(errors,[]);console.log('PASS native route lighting, seven presets, preview, selection, cleanup, undo, redo, compact layout, staleness and offline safeguards');w.destroy();app.exit(0)
 }catch(e){
  console.error(e,errors,await run("[UKS.LightingUI15?.active,$('bmsg')?.textContent,$('bl15Notes')?.textContent,$('bl15Result')?.textContent,document.activeElement?.id]").catch(()=>null));
  await snap('failure');w.destroy();app.exit(1)
 }
}).catch(e=>{console.error(e);app.exit(1)});
