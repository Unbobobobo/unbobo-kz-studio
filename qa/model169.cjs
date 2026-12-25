// Optional WebGL regression. Run from the source root after node make.js.
// UKS_TEST_VHLT may point to a local VHLT bin directory for the real F7 test.
// The extra camera controls live only in a disposable copy of the HTML.
'use strict';
const {app,BrowserWindow}=require('electron');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const fixtures=require('../tests/model_light169.test.js');
const {IO}=require('../boot.js');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'uks-studio169-'));
app.setPath('userData',path.join(dir,'profile'));
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
const wait=t=>new Promise(resolve=>setTimeout(resolve,t));
function cameraTools(){
 window.testModel169={
  frame(){
   if(isMax!==3)maximize(3);
   pose={angle:-Math.PI/2,pitch:0,dist:345,center:[0,0,46]};render();v3.focus()
  },
  pixels(){
   render();
   const gl=ren.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
   const out=[],a=new Uint8Array(12*12*4);
   for(const x of [-148,0,148]){
    const p=new T.Vector3(x,0,46).project(cam2);
    gl.readPixels(Math.round((p.x+1)*w/2)-6,Math.round((p.y+1)*h/2)-6,12,12,gl.RGBA,gl.UNSIGNED_BYTE,a);
    const rgb=[0,0,0];for(let i=0;i<a.length;i+=4)for(let c=0;c<3;c++)rgb[c]+=a[i+c];
    out.push(rgb.map(c=>Math.round(c/144)))
   }
   if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL readback');
   return out
  },
  data(){
   const instances=[];
   world.traverseVisible(m=>{if(m.userData?.studio)instances.push({
    position:m.position.toArray(),scale:m.scale.x,normal:m.geometry.attributes.normal.count,transparent:m.material.transparent,
    opacity:m.material.opacity,alpha:m.material.alphaTest,map:!!m.material.map,
    key:m.material.customProgramCacheKey().slice(0,30),type:m.material.type,
    geometry:m.geometry.id,texture:m.material.map?.id
   })});
   return instances
  },
  budget(){render();return {...ren.info.memory,programs:ren.info.programs.length}},
  rerender(){world3();return true}
 };
}
const root=path.resolve(__dirname,'..'),html=fs.readFileSync(path.join(root,'UKS.html'),'utf8');
assert.ok(html.includes('window.UKS={Resource16'));
fs.writeFileSync(path.join(dir,'index.html'),html.replace('window.UKS={Resource16',()=> '('+cameraTools.toString()+')();window.UKS={Resource16'));
const source=IO.rawMap(fixtures.scene());
const mdls=[['test169.mdl',fixtures.panel()],['full169.mdl',fixtures.panel(4)]];
console.log('Studio model renderer QA',dir);
setTimeout(()=>{console.error('Timeout');app.exit(2)},90000);
app.whenReady().then(async()=>{
 const width=Number(process.env.UKS_WIDTH||1280),height=Number(process.env.UKS_HEIGHT||800);
 const w=new BrowserWindow({show:false,width,height,useContentSize:true,webPreferences:{backgroundThrottling:false}});
 const wc=w.webContents,run=s=>wc.executeJavaScript(s,true),errors=[];
 wc.session.webRequest.onBeforeRequest((request,reply)=>{
  const cancel=/^(?:https?|wss?):/.test(request.url);if(cancel)errors.push(request.url);reply({cancel})
 });
 wc.on('console-message',e=>{if(e.level==='error')errors.push(e.message)});
 const snap=async name=>{await wait(130);fs.writeFileSync(path.join(dir,name+'.png'),(await wc.capturePage()).resize({width}).toPNG())};
 const check=async(s,label)=>assert.ok(await run(s),label);
 const click=async id=>{await run('$('+JSON.stringify(id)+').click();true');await wait(75)};
 const key=async(type,keyCode)=>{wc.sendInputEvent({type,keyCode});await wait(98)};
 const images=async file=>{const result=await run('Q.pixels()');console.log(file,JSON.stringify(result));await snap(file);return result};
 const base64=b=>JSON.stringify(b.toString('base64'));
 const load=async rows=>run('UKS.AssetView.load(['+rows.map(([name,bytes])=>'{name:'+JSON.stringify(name)+',bytes:Studio.base64ToBytes('+base64(bytes)+')}').join(',')+'])');
 const colored=rgb=>rgb[0][0]>rgb[0][2]+30&&rgb[2][2]>rgb[2][0]+30;
 const delta=(a,b)=>Math.max(...a.map((c,i)=>Math.abs(c-b[i])));
 try{
  await w.loadFile(path.join(dir,'index.html'));await wait(360);wc.focus();
  await run("if($('welcomeDialog').open)$('welcomeEnter').click();window.Q=testModel169;window.P=UKS.Preview13;true");
  await check("UKS.webgl&&UKS.version==='"+require('../desktop/package.json').version+"'&&P.mode==='edit'","Initial renderer");
  await run("UKS.importContent([{name:'model169.map',bytes:new TextEncoder().encode("+JSON.stringify(source)+")}],true);UKS.choose(null);Q.frame();window.project169=UKS.project();true");
  await check('P.modelStatus.total===3&&P.modelStatus.missing===3&&!P.modelStatus.shown','Missing asset count');
  await click('blp13');await check("!$('blpModels').hidden&&$('blpModels').textContent.includes('补齐资源')",'Missing files shortcut');
  await click('blpModels');await check("!!$('bassetIssues')&&$('bassetIssues').textContent.includes('test169.mdl')",'Scene resource dialog');
  await run("document.querySelector('dialog[open]').close();true");await wait(80);
  await load(mdls);
  await check('P.modelStatus.shown===3&&P.modelStatus.full===1&&P.modelStatus.missing===0&&Q.data().length===3','Load two MDL assets');
  await check("Q.data()[0].geometry===Q.data()[2].geometry&&Q.data()[0].texture===Q.data()[2].texture&&Q.data()[0].normal===6",'Reuse repeated model resources');
  await images('editor');
  await run("P.lighting('full');true");
  const full=await images('fullbright');
  assert.ok(full.every(v=>delta(v,[190,190,190])<=3),'Fullbright color changed: '+JSON.stringify(full));
  await run("P.lighting('live');true");
  const live=await images('live');
  assert.ok(colored(live)&&delta(full[1],live[1])<2,'No direct illumination or fullbright texture changed');
  await run("UKS.choose(UKS.items.find(it=>it.cls==='light').id);true");await click('blp13');
  await check("$('blpModels').textContent.includes('实时受光')&&!$('blpIntensity').parentElement.parentElement.hidden",'Active model status');
  await snap('live-menu');
  await run("$('blpColor').value='#00ff00';$('blpColor').dispatchEvent(new Event('input'));true");
  const green=await images('green');
  assert.ok(green[0][1]>green[0][0]+30&&green[0][1]>green[0][2]+30&&delta(green[1],full[1])<2,'Draft light update did not reach the model');
  await check("UKS.project()===project169",'Lamp draft changed map');
  await click('blpClose');
  assert.ok(delta((await run('Q.pixels()'))[0],live[0])<3,'Cancel lamp preview failed');
  await run("UKS.choose(null);$('blpExposure').value=.25;$('blpExposure').dispatchEvent(new Event('input'));true");
  const dim=await run('Q.pixels()');assert.ok(dim[0][0]<live[0][0]-35&&delta(dim[1],full[1])<2,'Exposure or fullbright');
  await run("$('blpExposure').value=1;$('blpExposure').dispatchEvent(new Event('input'));UKSI18N.set('en');true");
  await click('blp13');
  await check("$('blpModels').textContent.includes('Model lighting')&&$('blpModels').textContent.includes('Live')&&$('blpModels').scrollWidth<=$('blpModels').clientWidth+1",'English model status');
  await snap('english');await click('blpClose');
  await run("UKSI18N.set('zh-CN');true");
  const start=await run('Q.budget()');
  const end=await run("for(let j=0;j<4;j++)for(const m of ['edit','full','live'])P.lighting(m);Q.budget()");
  assert.ok(end.geometries<=start.geometries+1&&end.textures<=start.textures+1&&end.programs<=start.programs+1,JSON.stringify({start,end}));
  if(process.env.UKS_TEST_VHLT){
   const bsp=fixtures.compile(dir,process.env.UKS_TEST_VHLT);
   await run("host=true;UKS.BuildView.currentLighting=()=>true;UKS.BuildView.lightBytes=async()=>Studio.base64ToBytes("+base64(bsp)+");Q.frame();true");
   await run('P.bake()');await wait(100);
   await check("P.mode==='baked'&&P.modelStatus.shown===3&&P.modelStatus.lit===2&&P.modelStatus.noProbe===0&&Q.data().length===3",'F7 visible MDLs');
   const baked=await images('baked');
   assert.ok(colored(baked)&&delta(full[1],baked[1])<2,'BSP probes or fullbright');
   await key('keyDown','Tab');await check('P.comparing','Tab comparison');
   const tab=await images('tab');
   assert.ok(tab.every((v,i)=>delta(v,full[i])<3),'Tab must include models');
   await key('keyUp','Tab');assert.ok(delta((await run('Q.pixels()'))[0],baked[0])<3,'Baked lighting did not return');
   await run("P.exit();true");await wait(80);
   await check("P.mode==='live'&&Q.data().length===3&&UKS.project()===project169",'F7 exit and preservation');
   for(let i=0;i<3;i++){await run("P.bake()");await run("P.exit();true")}
   const final=await run("host=false;Q.budget()");
   assert.ok(final.geometries<=end.geometries+1&&final.textures<=end.textures+1&&final.programs<=end.programs+1,JSON.stringify({end,final}));
   console.log('GPU resources after F6 and F7 cycles',JSON.stringify({start,end,final}));
  }
  // Verify both the unchanged and proposed lighting views actually draw the
  // studio meshes. Instrument the temporary renderer only, never the editor.
  await run("window.seen169=0;window.onRender169=THREE.Mesh.prototype.onBeforeRender;THREE.Mesh.prototype.onBeforeRender=function(renderer,...rest){if(this.userData?.studio&&renderer.domElement.id==='bl15Scene')seen169++;return onRender169.call(this,renderer,...rest)};UKS.LightingUI15.open();true");
  await wait(220);await click('bl15View');await wait(320);
  await check("!$('bl15Scene').hidden&&seen169>=3",'Missing models in smart lighting');
  await snap('smart');await run('seen169=0;true');await click('bl15Before');await wait(220);
  await check("seen169>=3&&UKS.project()===project169",'Missing smart lighting comparison models');
  await click('bl15Cancel');await run('THREE.Mesh.prototype.onBeforeRender=onRender169;Q.frame();true');
  await run("P.begin(true);true");await wait(180);
  await check("P.playing&&P.mode==='live'&&P.modelStatus.lit===2&&Q.data().length===3",'F5 model lighting');
  await run("P.exit();Q.frame();true");
  await check('UKS.project()===project169','Preview modified project data');
  await load([['test169.mdl',fixtures.panel(64)]]);
  await check('Q.data()[0].alpha===.5&&Q.data()[0].map','Masked material');
  await load([['test169.mdl',fixtures.panel(1)]]);
  await check("Q.data()[0].key==='uks-live-flat-169'&&Q.pixels()[0][0]>0",'Flat material');
  await load([['test169.mdl',fixtures.panel(32)]]);
  await check('Q.data()[0].transparent','Additive material');
  await load([['test169.mdl',Buffer.alloc(11)]]);
  await check("P.modelStatus.shown===1&&P.modelStatus.missing===2&&Q.data().length===1",'Invalid MDL must not break the viewport');
  await load(mdls);await check("P.modelStatus.shown===3&&UKS.project()===project169",'Recovery after invalid asset');
  // A target with the opposite lighting color should affect the light
  // calculation without moving the mesh.
  await run("const copyDoc169=IO.readMAP("+JSON.stringify(source)+").all;copyDoc169.find(e=>e.kv.model==='models/test169.mdl').kv.zhlt_copylight='copyBlue';copyDoc169.push(Build.point('info_target',[148,0,1],{targetname:'copyBlue'}));UKS.importContent([{name:'copy169.map',bytes:new TextEncoder().encode(IO.rawMap(copyDoc169))}],true);true");
  await load(mdls);await run("Q.frame();UKS.choose(null);P.lighting('live');true");
  const copied=await run("Q.pixels()");
  assert.ok(copied[0][2]>copied[0][0]+30,'Origin override not applied in F6');
  await check("Q.data()[0].position[0]===-148",'Light target must not move geometry');
  assert.deepEqual(errors,[]);
  console.log('PASS studio lighting, real pixels, missing assets, flags, exposure, editable light drafts, fullbright, GPU lifecycle, language and project preservation');
  w.destroy();app.exit(0)
 }catch(e){
  console.error(e,errors,await run("[window.P?.mode,window.P?.modelStatus,window.Q?.data(),$('bmsg')?.textContent,document.querySelector('dialog[open]')?.id]").catch(()=>null));
  await snap('failed');w.destroy();app.exit(1)
 }
}).catch(e=>{console.error(e);app.exit(1)});

