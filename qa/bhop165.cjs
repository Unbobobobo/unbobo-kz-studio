// Offline Electron regression for complete, partial and stale Bhop path edits.
'use strict';
const {app,BrowserWindow}=require('electron'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'uks-bhop165-'));
app.setPath('userData',path.join(dir,'profile'));console.log('Temporary UI test',dir);
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
setTimeout(()=>app.exit(2),45000);
app.whenReady().then(async()=>{
 const w=new BrowserWindow({show:false,width:1024,height:640,useContentSize:true,webPreferences:{backgroundThrottling:false}}),c=w.webContents,errors=[];
 c.session.webRequest.onBeforeRequest((d,cb)=>{const cancel=/^https?:/.test(d.url);if(cancel)errors.push('Network request');cb({cancel})});
 c.on('console-message',e=>{if(e.level==='error')errors.push(e.message)});
 const run=code=>c.executeJavaScript(code,true),check=async code=>assert.ok(await run(code),code);
 const shot=async name=>{await wait(100);fs.writeFileSync(path.join(dir,name+'.png'),(await c.capturePage()).resize({width:1180}).toPNG())};
 const apply=async()=>{await run("$('bactions').lastElementChild.click();true");await wait(60);await check("!$('bmodal').open")};
 try{
  await w.loadFile(path.resolve(__dirname,'../UKS.html'));await wait(450);
  await run(String.raw`
   if($('welcomeDialog').open)$('welcomeEnter').click();
   window.ui165=id=>$('b'+id);
   window.p165=id=>ui165('path'+id);
   window.assign165=(n,v,ev='input')=>{n.value=v;n.dispatchEvent(new Event(ev,{bubbles:true}))};
   window.row165=()=>UKS.meta.constructions?.[0];
   window.restore165=s=>UKS.importContent([{name:'course.uks.json',bytes:new TextEncoder().encode(s)}],true);
   window.pick165=(...ids)=>ids.forEach((id,index)=>UKS.choose(id,!!index));
   window.path165=(key,value)=>assign165(p165(key),value);
   window.kv165=()=>JSON.stringify(UKS.doc.map(e=>e.kv));
   window.list165=()=>row165().members.map(id=>UKS.items[id]);
   window.good165=()=>!p165('Apply').disabled&&p165('Panel').scrollWidth<=p165('Panel').clientWidth+2;
   window.esc165=()=>document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
   window.notice165=()=>ui165('msg').textContent;
   window.linked165=()=>!ui165('linkedPath').hidden&&ui165('linkedPathName').textContent.includes('Bhop');
   window.setup165=()=>{
    const cfg={kind:'platform',mat:'KB_TILE',pts:[[-288,0,48],[288,0,48]]};
    const planned=Construction12.preview(cfg),d=[IO.ent(),Build.point('light',[800,512,180])];
    Build.fill(d,[-480,-480,-128,960,960,24]);d[0].solids.push(...planned.blocks);
    d.push({kv:{classname:'func_wall',targetname:'untouched'},solids:[Build.block([800,256,0],[896,320,16],'KB_TILE')]});
    const meta={constructions:[Construction12.record(cfg,[1,2,3,4],planned.blocks)],
     groups:[{id:1,kind:'vis',name:'second',color:'#aabbcc',visible:true,members:[2]}]};
    restore165(JSON.stringify({editor:'UKS',schemaVersion:2,name:'course',source:IO.rawMap(d),meta}));
    window.start165=UKS.project();
   };
   setup165();true`);
  await check("pick165(2);ui165('basicEntity').click();$('bmodal').innerText.includes('只转换部分平台')&&$('bmodal').innerText.includes('选齐整排')");
  await apply();
  await check("!row165()&&UKS.items.filter(i=>i.cls==='func_door').length===1&&notice165().includes('解除参数关联')");
  await check("ui165('undo').click();UKS.project()===start165");
  await check("pick165(2);ui165('basicEntity').click();assign165(ui165('kz115Speed'),238);ui165('kz115WholePath').click();UKS.selected().length===4&&ui165('kz115Speed').value==='238'&&$('bmodal').innerText.includes('保留 1 组 Bhop 路径')&&UKS.project()===start165");
  await apply();await check("linked165()&&list165().every(it=>it.e.kv.speed==='238')");
  await check("ui165('undo').click();UKS.project()===start165");
  await check("pick165(4,2,1,3);ui165('basicEntity').click();$('bmodal').innerText.includes('保留 1 组 Bhop 路径')&&!$('bmodal').innerText.includes('解除整组')");
  await apply();
  await check("window.bound165=UKS.project();row165().binding==='bhop'&&row165().members.join(',')==='5,4,6,3'&&linked165()&&UKS.meta.groups[0].members[0]===4&&list165().every(i=>i.e.solids.length===1&&i.cls==='func_door')");
  await check("ui165('undo').click();UKS.project()===start165");
  await check("ui165('redo').click();UKS.project()===bound165&&linked165()");
  await check("pick165(row165().members[1]);ui165('basicEntity').click();assign165(ui165('kz115Speed'),187);assign165(ui165('kz115Wait'),.7);assign165(ui165('kz115Lip'),9);$('bmodal').innerText.includes('保留 1 组 Bhop 路径')");
  await apply();
  await check("list165()[1].e.kv.speed==='187'&&list165()[1].e.kv.lip==='9'&&list165()[0].e.kv.speed==='100'&&linked165()");
  await run(String.raw`pick165(row165().members[2]);ui165('props').click();
   const input165=$('bfields').querySelector('textarea');input165.value+='\ntargetname=ramp_03\ntarget=custom_relay\nrenderamt=195\nmovesnd=4\ncustom_key=preserved';true`);
  await apply();
  await check("window.original165=UKS.project(true);window.keys165=kv165();window.group165=JSON.stringify(UKS.meta.groups);list165()[2].e.kv.targetname==='ramp_03'&&linked165()");
  await check("restore165(original165);pick165(row165().members[2]);p165('Edit').click();good165()&&p165('Panel').innerText.includes('Bhop')&&UKS.project()===original165");
  await check("path165('Height',9);p165('Apply').disabled&&p165('Panel').innerText.includes('第 2 块')&&p165('Panel').innerText.includes('lip')&&UKS.project()===original165");
  await check("path165('Height',32);path165('Width',112);path165('Rise',12);path165('X',-500);p165('Apply').disabled&&!p165('KeepCount').hidden&&UKS.project()===original165");
  await shot('count');
  await check("p165('KeepCount').click();p165('Count').value==='4'&&good165()&&UKS.project()===original165");
  await check("esc165();esc165();UKS.project()===original165&&linked165()");
  await check("p165('Edit').click();path165('Height',32);path165('Width',112);path165('Rise',12);path165('X',-500);p165('KeepCount').click();good165()");
  await shot('ready');
  await check("p165('Apply').click();window.updated165=UKS.project(true);updated165!==original165&&kv165()===keys165&&JSON.stringify(UKS.meta.groups)===group165&&UKS.meta.constructions.length===1&&linked165()");
  await check("list165()[0].g.center[0]===-500&&list165().every((it,i)=>it.g.lo[2]===48+i*12&&it.g.size[1]===112&&it.g.size[2]===32)&&list165()[2].e.kv.custom_key==='preserved'");
  await check("ui165('undo').click();UKS.project()===original165&&linked165()");
  await check("ui165('redo').click();UKS.project()===updated165&&linked165()");
  await check("restore165(updated165);pick165(row165().members[0]);linked165()&&kv165()===keys165&&UKS.project()===updated165&&row165().params.count===4");
  await check("ui165('lock16').click();p165('Edit').click();p165('Panel').hidden&&notice165().includes('锁定')&&kv165()===keys165");
  await check("ui165('undo').click();p165('Edit').click();good165()&&UKS.project()===updated165");
  await check("p165('Reverse').click();p165('Apply').click();list165()[0].g.center[0]===288&&kv165()===keys165&&linked165()");
  await check("ui165('undo').click();UKS.project()===updated165");
  await check("pick165(row165().members[0]);assign165(ui165('n12'),40,'change');!row165()&&notice165().includes('解除参数关联')&&kv165()===keys165");
  await check("ui165('undo').click();UKS.project()===updated165&&linked165()");
  await check("window.corrupt165=JSON.parse(updated165);corrupt165.meta.constructions[0].params.width+=1;restore165(JSON.stringify(corrupt165));pick165(row165().members[0]);p165('Edit').click();p165('Panel').hidden&&notice165().includes('不一致')&&kv165()===keys165");
  await check("corrupt165.meta.constructions[0].fingerprint='stale';restore165(JSON.stringify(corrupt165));pick165(5);!row165()&&linked165()&&ui165('linkedPathName').textContent.includes('不能整排覆盖')&&kv165()===keys165");
  await check("restore165(updated165);pick165(row165().members[0]);p165('Detach').click();!row165()&&kv165()===keys165&&JSON.parse(UKS.project()).source===JSON.parse(updated165).source");
  assert.deepEqual(errors,[]);console.log('PASS Bhop path partial/full and reversed conversion, separate keys + groups, count, lip, cancel, undo/redo, save/reopen, reverse, lock, stale and detach');
  w.destroy();app.exit(0)
 }catch(e){
  console.error(e,errors,await run("[$('bmsg')?.textContent,$('berror')?.textContent,$('bpathPanel')?.innerText,$('blinkedPath')?.innerText,UKS.meta.constructions?.map(r=>[r.binding,r.members]),UKS.meta.groups,$('bmodal')?.innerText.slice(0,450)]").catch(()=>null));
  await shot('fail');w.destroy();app.exit(1)
 }
}).catch(e=>{console.error(e);app.exit(1)});
