// Run after node make.js in the optional Electron GUI test harness. The
// packaged WebView application has no test hooks or Electron dependency.
'use strict';
const {app,BrowserWindow}=require('electron'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'uks-gizmo170-'));
app.setPath('userData',path.join(dir,'profile'));
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
console.log('Gizmo QA output',dir);
const timer=setTimeout(()=>{console.error('GUI test timed out');app.exit(2)},120000);
function probe(){
 // Only the disposable test HTML receives this closure.
 window.probe={
  get frame(){return frame},
  get depth(){return history.length},
  get rev(){return revision},
  get pose(){return JSON.stringify(pose)},
  get fi(){return fi},
  get op(){return d?.op},
  get mesh(){return model.children.filter(x=>x.userData.ids).map(m=>[...m.geometry.attributes.position.array])},
  get uv(){return model.children.filter(x=>x.userData.ids).map(m=>[...m.geometry.attributes.uv.array])},
  camera(a=-1.04,p=.59){pose.angle=a;pose.pitch=p;render()},
  group(){newGroup('group','Test selection')},
  resize(){maximize(3)},
  field(id){return frame?.handles.find(h=>h.id===id)},
  pos(id,motion=36){
   const h=this.field(id),r=v3.getBoundingClientRect(),f=frame;
   if(!h)throw Error('Handle '+id+' missing, mode='+tool+' '+f?.handles.map(h=>h.id)+' '+$('bmsg').textContent);
   let from,to;
   if(h.pts){
    let best=-1;
    for(const pt of h.pts){
     const q=pt.p;
     if(!pt.near||find(q)?.id!==id)continue;
     const dist=Math.min(...f.handles.filter(t=>t!==h).flatMap(t=>t.pts.map(x=>mag(sub(x.p,q)))));
     if(dist<best)continue;
     best=dist;from=q;to=plus(f.c,mixed(h.u,h.v,pt.theta+motion*Math.PI/180),f.r)
    }
   }else if(h.corners){
    from=plus(h.corners[0],sub(h.corners[2],h.corners[0]),.5);
    to=plus(plus(from,h.u,motion*f.unit),h.v,motion*.62*f.unit)
   }else if(id==='all'){from=f.c;to=plus(from,[1,-1],motion/2)}
   else{from=plus(h.end,h.dir,-4);to=plus(from,h.dir,motion*f.unit*h.span)}
   const absolute=p=>[Math.round(p[0]+r.left),Math.round(p[1]+r.top)];
   const start=absolute(from),end=absolute(to),target=document.elementFromPoint(...start);
   if(target!==v3)throw Error('Covered '+id+' at '+start+' by '+target?.id+' '+target?.className);
   const got=find([start[0]-r.left,start[1]-r.top])?.id;
   if(got!==id)throw Error('Picking '+id+' got '+got);
   return {start,end}
  },
  target(id){
   const p=new T.Vector3(...items[id].g.center).project(cam2),r=v3.getBoundingClientRect();
   return [Math.round(r.left+(p.x+1)*r.width/2),Math.round(r.top+(1-p.y)*r.height/2)]
  }
 }
}
function fixture(){
 const scene=[IO.ent(),IO.ent('func_door'),Build.point('light',[0,136,32],{angles:'0 78 0'})];
 Object.assign(scene[1].kv,{angle:'-2',speed:'125',lip:'4',targetname:'pad'});
 scene[1].solids.push(Build.block([-64,-32,-16],[64,32,16],'KB_SIDE','KB_TILE'));
 scene[0].solids.push(Build.block([90,0,-16],[125,32,16],'KB_TILE'));
 UKS.importContent([{name:'tools.map',bytes:new TextEncoder().encode(IO.rawMap(scene))}],true);
 window.focusBrush=(sel=1)=>{UKS.choose(sel);$('bfocus').click();probe.camera();$('bperspective').focus()};
 window.same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 window.shape=()=>UKS.items[1].g;
 window.state=()=>JSON.stringify([UKS.project(),probe.rev,probe.depth]);
 window.giz=UKS.Gizmo170;window.vis=()=>!$('bgizmo170').hidden;
 window.mark=()=>{window.original=state();window.oldText=UKS.project();window.mesh0=probe.mesh;window.uv0=probe.uv;window.initialDepth=probe.depth};
 focusBrush();mark()
}
app.whenReady().then(async()=>{
 const w=new BrowserWindow({show:false,width:1440,height:900,useContentSize:true,webPreferences:{backgroundThrottling:false}});
 const c=w.webContents,errors=[];
 c.session.webRequest.onBeforeRequest((r,reply)=>{const cancel=/^(?:https?|wss?):/.test(r.url);if(cancel)errors.push(r.url);reply({cancel})});
 c.on('console-message',e=>{if(e.level==='error'){errors.push(e.message);console.error(e.message)}});
 const run=s=>c.executeJavaScript(s,true).catch(e=>{console.error('While running',s.slice(0,165));throw e});
 const test=async (s,msg)=>assert.ok(await run(s),msg+' · '+await run("$('bmsg')?.textContent"));
 const snap=async name=>{await pause(75);fs.writeFileSync(path.join(dir,name+'.png'),(await c.capturePage()).toPNG())};
 const key=async (keyCode,modifiers=[])=>{for(const type of ['keyDown','keyUp'])c.sendInputEvent({type,keyCode,modifiers});await pause(67)};
 const mouse=async(type,[x,y],mods=[],button='left')=>{
  c.sendInputEvent({type,x,y,button,clickCount:1,modifiers:[...mods,...(type==='mouseMove'?[button+'ButtonDown']:[])]});await pause(45)
 };
 const grab=async(id,amount=36,mods=[])=>{
  const {start,end}=await run('probe.pos('+JSON.stringify(id)+','+amount+')');
  await mouse('mouseDown',start,mods);await test('giz.dragging','capture '+id);
  for(const n of [.44,1])await mouse('mouseMove',start.map((a,i)=>Math.round(a+(end[i]-a)*n)),mods);
  return async()=>{await mouse('mouseUp',end,mods);await test('!giz.dragging','release '+id)}
 };
 const revert=async()=>{
  await test('probe.depth===initialDepth+1&&UKS.project()!==oldText','exactly one transaction');
  await key('Z',['control']);await test('UKS.project()===oldText&&probe.depth===initialDepth','single undo')
 };
 try{
  const original=fs.readFileSync(path.resolve(__dirname,'../UKS.html'),'utf8'),needle='return {start,move,finish,cancel,refresh,key,hit:e=>find(';
  assert.equal(original.split(needle).length,2);
  const testfile=path.join(dir,'test.html');
  fs.writeFileSync(testfile,original.replace(needle,()=>'('+probe.toString()+')();\n '+needle));
  await w.loadFile(testfile);await pause(460);c.focus();
  await run("if($('welcomeDialog').open)$('welcomeEnter').click(); true");await pause(110);
  await test('UKS.webgl && UKS.items.length>100 && !!UKS.Gizmo170','demo');
  await snap('lidu');await run('('+fixture.toString()+')();true');await pause(120);
  await test("vis()&&giz.mode==='move'&&probe.frame.handles.length===6",'XYZ and plane handles');
  await snap('move');
  for(const a of [0,1,2]){
   await run('mark();true');const done=await grab('a'+a,31);
   await test("state()===original&&!same(probe.mesh,mesh0)&&giz.preview&&giz.preview.get(1).g.center["+a+"]===32&&!$('bgizmoMeter170').hidden",'preview only '+a);
   if(a===2)await snap('preview');
   await done();await test('shape().center['+a+"]===32&&UKS.items[1].e.kv.angle==='-2'&&UKS.items[1].e.kv.lip==='4'",'door direction');
   await revert()
  }
  await key('Y',['control']);await test('shape().center[2]===32','redo');await key('Z',['control']);
  for(const a of [0,1,2]){
   await run('mark();true');const done=await grab('p'+a,32);
   await test('probe.op.delta['+a+']===0&&probe.op.delta.filter(Boolean).length===2','two-axis translation '+a);
   await done();await revert()
  }
  await key('7');await snap('rotate');await test("giz.mode==='rotate'",'rotate mode');
  for(const a of [0,1,2]){
   await run('mark();true');const done=await grab('r'+a,31);
   await test('probe.op?.amount===30&&state()===original&&same(probe.uv,uv0)','rotation and UV lock '+a+' '+JSON.stringify(await run('probe.op')));
   await done();await test('shape().size.some((n,i)=>Math.abs(n-[128,64,32][i])>1)','rotate brush '+a);await revert()
  }
  for(const step of [5,45,0]){
   await run("$('bgzStep').value='"+step+"';mark()");const done=await grab('r2',38);
   const a=await run('probe.op.amount');
   assert.ok(step?a%step===0&&a>0:Math.abs(a-38)<2,'angle '+step+' got '+a);
   await done();await revert()
  }
  await run("$('bgzStep').value='15';$('bgzOptions').click();true");await snap('options');
  await run("$('bgzBase').click();mark()");
  await test('same(giz.pivot,[0,0,-16])','pivot at bottom');
  const fixed=await grab('r0',30);await fixed();await test('Math.abs(shape().center[1]+8)<.02','rotate around base');await revert();
  await run("$('bgzOptions').click();$('bgzCustom').click();mark()");
  const piv=await grab('a0',32);await piv();await key('Enter');
  await test("same(giz.pivot,[32,0,0])&&giz.mode==='rotate'&&state()===original",'move pivot only');
  const fine=await grab('r2',23,['alt']);await test('Math.abs(probe.op.amount-23)<2','fine rotation');await fine();
  await test('shape().center[1]<-9','rotate around custom pivot');await revert();
  await key('8');await snap('scale');
  for(const id of ['a0','a1','a2','all']){
   await run('mark();true');const done=await grab(id,36);
   await test('state()===original&&probe.op.factors.every(x=>x>=1)&&probe.op.factors.filter(x=>x>1).length==='+(id==='all'?3:1),'scale preview '+id);
   await done();
   if(id==='all')await test('shape().size[0]===shape().size[2]*4&&shape().size[0]===shape().size[1]*2','aspect ratio');
   await revert()
  }
  await run('mark();true');const flip=await grab('a2',-64);await test("!giz.preview&&$('bgizmoMeter170').classList.contains('error')",'reject negative scale');await flip();
  await test('state()===original','invalid result rollback');
  await key('6');await run("$('bgzOptions').click();$('bgzUV').click();$('bgzOptions').click();mark()");
  const unlocked=await grab('a0',22,['alt']);await test('!same(uv0,probe.uv)&&!probe.op.lock&&Math.abs(probe.op.delta[0]-22)<1','UV unlocked and Alt');await unlocked();await revert();
  await run("$('bgzOptions').click();$('bgzUV').click();$('bgzOptions').click();true");
  for(const how of ['esc','blur','lost','select']){
   await run('mark();true');const done=await grab('a0',32);
   if(how==='esc')await key('Escape');
   if(how==='blur')await run("window.dispatchEvent(new Event('blur'))");
   if(how==='lost')await run("let node=$('bperspective');node.dispatchEvent(new PointerEvent('lostpointercapture',{pointerId:1}));true");
   if(how==='select')await run('UKS.choose(0);UKS.choose(1);true');
   await test('!giz.dragging&&!giz.preview&&same(probe.mesh,mesh0)&&same(probe.uv,uv0)','abort '+how);
   await done();await test('state()===original','no transaction '+how)
  }
  const click=await grab('a1',0);await click();await test('state()===original','click is not an edit');
  await run('focusBrush([0,1,2]);mark()');
  const multi=await grab('a2',32);await multi();
  await test("UKS.items[2].g.center[2]===64&&UKS.items[0].g.center[2]===32&&shape().center[2]===32&&UKS.items[2].e.kv.angles==='0 78 0'",'mixed selection');await revert();
  await run('focusBrush([0,1]);probe.group();UKS.choose(null);true');
  const pos=await run('probe.target(1)');await mouse('mouseDown',pos);await mouse('mouseUp',pos);
  await test('UKS.selected().length===2','3D group click');await run('mark();true');
  const group=await grab('a2',32);await group();await test('UKS.meta.groups[0].members.length===2&&shape().center[2]===32','group membership');await revert();
  await run('UKS.Locked16.toggle();true');await test("!vis()&&$('bgizmoDock170').hidden",'locked');
  await run('UKS.Locked16.toggle();focusBrush(2);true');await test("vis()&&$('bgzRotate').disabled&&$('bgzScale').disabled",'point entity move only');
  await run("focusBrush();$('bpush3').click();true");await pause(80);await test('!vis()','push isolation');
  await run("$('bpush3').click();true");await pause(80);
  await key('9');await test('!vis()','hide handles');await key('9');await test('vis()','show handles');
  await run("$('bplay13').click();true");await pause(120);await test('!vis()&&UKS.Preview13.playing','Play isolation');await key('Escape');
  await run("focusBrush();UKSI18N.set('en');true");await pause(115);await test("vis()&&!/[\\u4e00-\\u9fff]/.test($('bgizmoDock170').innerText)",'English');
  w.setContentSize(1024,640);await pause(240);await snap('compact');
  await test("vis()&&$('bgizmoDock170').getBoundingClientRect().right<$('bplay13').getBoundingClientRect().left",'compact toolbar');
  await run("probe.resize();probe.camera(-Math.PI/2,0);true");await pause(140);await snap('endon');
  await run('mark();true');const endon=await grab('a1',32);await endon();await revert();
  await run("focusBrush();mark();true");const err=await grab('a0',4400);await err();await test('state()===original','world boundary');
  await run('mark();window.view=probe.pose;true');
  const empty=await run("(()=>{const r=$('bperspective').getBoundingClientRect();return [Math.round(r.left+128),Math.round(r.top+99)]})()");
  await mouse('mouseDown',empty);await mouse('mouseMove',[empty[0]+45,empty[1]+18]);await mouse('mouseUp',[empty[0]+45,empty[1]+18]);
  await test('view!==probe.pose&&state()===original','orbit unaffected');
  assert.deepEqual(errors,[]);
  console.log('PASS 3D transform handles · drag, planes, rings, scale, pivot, UV, preview, cancel, history, locks, point/door/group, Play, navigation, localization and compact UI');
  clearTimeout(timer);app.exit(0)
 }catch(e){console.error(e.stack);await snap('error');clearTimeout(timer);app.exit(1)}
});
