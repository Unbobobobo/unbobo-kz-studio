// Compile options are fixed fields validated again by the local runner.
// Debug overlays are transient and never saved in the map or project.
const BuildView=(()=>{
 const kinds={prt:'可见区域门户 · PRT',p0:'点碰撞 · Hull 0',p1:'站立 · Hull 1',p2:'大碰撞体 · Hull 2',p3:'蹲姿 · Hull 3',pts:'漏点轨迹 · PTS',lin:'漏点线段 · LIN'};
 const flags=['Extra','Economy','DetailLog','KeepHulls'],numbers=['Threads','Bounce','MinLight','Node','Smooth','Gamma','Scale'];
 let layer=null,busy=false,jobNum=0,watcher=0,sourceName='',sourceRev=-1,previous=null,stopping=false;
 const btn=b('compile'),classic=$('test'),caption=btn.innerHTML,oldLabel=classic.innerHTML;
 const current=()=>$('classic').hidden?file:fileBase();
 function options(){
  const data={Vis:$('jobVis').value,Clip:$('jobClip').value};
  for(const key of flags)data[key]=$('job'+key).checked;
  for(const key of numbers){
   const field=$('job'+key),value=field.valueAsNumber;
   if(!Number.isFinite(value)||!field.checkValidity()||key==='Node'&&value!==0&&value<64){
    $('compileExtras').open=true;field.focus();bad('请检查“'+UKSI18N.source(field.parentNode.firstChild)+'”的值。范围为 '+(key==='Node'?'0 或 64':field.min)+'–'+field.max+'。')
   }
   data[key]=value
  }
  return data
 }
 $('install').onchange=()=>$('install').dataset.changed='1';
 $('quality').onchange=()=>{
  const q=$('quality').value;
  if(q==='custom'){$('compileExtras').open=true;return}
  for(const [key,value] of Object.entries({Threads:4,Bounce:q==='full'?3:1,Vis:q==='full'?'normal':'fast',Clip:'legacy',Node:0,MinLight:0,Smooth:0,Gamma:0,Scale:0}))$('job'+key).value=value;
  $('jobExtra').checked=q==='full';$('jobEconomy').checked=false
 };
 $('compileExtras').addEventListener('input',e=>{if(!['jobKeepHulls','jobDetailLog'].includes(e.target.id))$('quality').value='custom'});
 function active(v){
  busy=v;window.UKSCompiler?.render(features);$('buildJob').hidden=!v;$('buildPrefs').disabled=v;
  $('compile').disabled=$('buildFilePick').disabled=v||!features?.ready;
  $('refresh').disabled=$('buildDebug').disabled=v;
  $('buildStop').disabled=true;$('buildStop').textContent='停止编译';stopping=false;
  if(v){$('compileExtras').open=false;$('build').querySelector('details').open=false;$('build').scrollTop=0}
  else{btn.innerHTML=caption;classic.innerHTML=oldLabel;clearTimeout(watcher)}
 }
 function displayResult(){
  const r=previous;
  lightingButton.hidden=!currentLighting();
  const report=$('report');report.hidden=!r;report.replaceChildren();
  // Keep tool output and local filesystem names byte-for-byte readable.
  for(const [value,raw] of r?.parts||[[r?.report,false]]){
   if(!value)continue;
   if(report.childNodes.length)report.append('\n');
   if(raw)report.append(UKSI18N.protect(el('span',value)));
   else report.append(String(value))
  }
  $('play').hidden=!r?.Installed;$('buildPublish').hidden=$('openBuildDir').hidden=$('downloadBsp').hidden=!r?.OK;
  $('buildLog').hidden=!r?.Folder;
  if(r){$('downloadBsp').dataset.filename=r.File||'level.bsp';$('launch').disabled=!features?.launch}
 }
 function bar(stage,time){
  const label=stopping?'正在停止编译…':stage;
  $('buildStage').textContent=sourceName+'　'+label;
  $('buildStageTime').textContent=(time/1000).toFixed(1)+' 秒';
  const idx=['CSG','BSP','VIS','RAD'].findIndex(x=>stage.startsWith(x));
  [...$('buildNodes').children].forEach((s,i)=>s.className=i<idx?'done':i===idx?'working':'');
  btn.textContent=classic.textContent=idx>=0?'编译中 '+stage.slice(0,3):'准备编译…'
 }
 async function progress(id){
  if(!busy||id!==jobNum)return;
  try{
   const r=await api('job');
   if(id!==jobNum||!busy)return;
   if(r.OK){$('buildStop').disabled=stopping;bar(r.Stage||'正在编译',r.Elapsed||0)}
  }catch{}
  if(busy&&id===jobNum)watcher=setTimeout(()=>progress(id),300)
 }
 async function openBuild(){
  $('buildFilePick').hidden=!$('classic').hidden;
  $('buildCurrent').textContent=current();$('buildDebug').hidden=!$('classic').hidden;
  if(!$('build').open)$('build').showModal();
  displayResult();
  if(!busy){btn.innerHTML=caption;classic.innerHTML=oldLabel;await status();if(!busy)displayResult()}
 }
 $('buildPublish').onclick=async()=>{
  if(busy||!previous?.OK)return;
  try{await PublishView.open()}catch(e){showBuildError('无法打开'+UKSI18N.source($('buildPublish'))+'。'+e.message)}
 };
 $('buildHide').onclick=()=>$('build').close();
 $('buildStop').onclick=async()=>{
  if(!busy||stopping)return;
  const id=jobNum;stopping=true;$('buildStop').disabled=true;$('buildStop').textContent='正在停止…';
  try{await api('stop')}catch(e){if(busy&&id===jobNum){stopping=false;$('buildStop').disabled=false;$('buildStop').textContent='重试停止';showBuildError(e.message)}}
 };
 async function compile(lighting=false){
  if(busy||window.UKSCompiler?.selecting||!features?.ready)return;
  const workbench=$('classic').hidden;if(!valid&&!workbench)return;
  let settings;try{settings=options()}catch(e){showBuildError(e.message);return}
  const id=++jobNum;sourceName=current();sourceRev=workbench?revision:-1;previous=null;
  displayResult();active(true);bar('整理地图与纹理',0);
  try{
   // A lighting preview must not import missing textures into the project.
   if(workbench&&!lighting)await window.UKS.resolveLocal();
   if(workbench&&revision!==sourceRev)bad('工程在准备期间发生变化，请重新编译。');
   const data=workbench?window.UKS.payload():{MapName:fileBase(),Map:mapText(),Wad:S.bytesTo64(S.mapWad(st,scene))};
   const request=api('build',{...data,Options:settings,Full:$('quality').value==='full',KeepHulls:settings.KeepHulls,Install:!lighting&&$('install').checked});
   watcher=setTimeout(()=>progress(id),80);
   const r=await request;last=r.Name||'';
   const note=workbench&&revision!==sourceRev?'编译期间地图已更改，结果对应启动编译时的副本。':'';
   previous={...r,parts:[['本次编译　'+sourceName],[r.Detail],[r.File,true],[r.Folder,true],[note],
    [r.OK?'耗时 '+(r.Ms/1000).toFixed(2)+' 秒':''],[r.Log?'编译器原始日志':''],[r.Log,true],[r.Installed?'游戏控制台    map '+last:'']]};
   say(r.Detail,!r.OK);msg(sourceName+' · '+r.Detail+(note?' '+note:''),!r.OK)
  }catch(e){previous={report:'构建未完成。'+e.message};msg(previous.report,true)}
  finally{
   active(false);displayResult();
   if(!$('build').open){btn.textContent=classic.textContent=previous?.OK?'查看 BSP':'查看编译信息'}
  }
 }
 // The backend serves only the most recent build. Never bind a stale BSP
 // (including the separate KZ route workspace) to a changed scene.
 function currentLighting(){
  return !busy&&previous?.OK===true&&sourceRev===revision&&sourceName===file&&$('classic').hidden
 }
 async function lightBytes(){
  if(!currentLighting())bad('当前工程没有可用的编译结果，请重新编译。');
  const ticket=jobNum;
  const r=await editorFetch('bsp',{credentials:'omit',cache:'no-store'});
  if(!r.ok)bad('未能读取最近一次编译的 BSP，请重新编译。');
  const bytes=new Uint8Array(await r.arrayBuffer());
  if(ticket!==jobNum||!currentLighting())bad('地图或编译结果已更改，请重新预览。');
  return bytes
 }
 async function fetchDebug(kind){
  if(!host)bad('请在本机程序中编译，或选择已有诊断文件。');
  if(busy)bad('请等本次编译结束或停止编译，再读取诊断数据。');
  const r=await editorFetch('debug?kind='+encodeURIComponent(kind),{method:'POST',headers:{'X-UKS':'local'},credentials:'omit'});
  if(r.status===413)bad('诊断文件超过 32 MB。');
  if(!r.ok)bad(/^p\d$/.test(kind)?'最近一次编译没有保存该 Hull。请在高级参数中勾选“保留碰撞线框”后重新编译。':kind==='lin'||kind==='pts'?'未找到漏点轨迹。通常只在 BSP 检测到世界泄漏时生成。':'最近一次编译没有生成这个文件。');
  return r.text()
 }
 $('buildLog').onclick=async()=>{try{const text=await fetchDebug('log');saveBlob((sourceName||'uks')+'.log',new Blob([text],{type:'text/plain'}))}catch(e){showBuildError(e.message)}};
 $('buildDebug').onclick=()=>{$('build').close();open()};
 function clear(){layer=null;b('debug').classList.remove('active')}
 function changeProject(){
  clear();previous=null;sourceName='';sourceRev=-1;
  btn.innerHTML=caption;classic.innerHTML=oldLabel;
  displayResult()
 }
 function paint(){draw();highlight()}
 function attach(data,name){
  layer={...data,name};b('debug').classList.add('active');
  if(inspection){inspection=null;world3()}paint();
  msg(name+' · '+data.records+' 条记录，'+data.segments+' 条边'+(data.clipped?'，仅绘制前 18 万条':'')+'。修改地图后自动移除。',data.clipped)
 }
 const tint=()=>layer.leak?(uksLightCanvas()?'#cc2b1f':'#ff635c'):layer.kind==='prt'?(uksLightCanvas()?'#7b37bf':'#cf94ff'):(uksLightCanvas()?'#0763b1':'#4bdefc');
 function drawLines(v,ctx){
  if(!layer)return;
  const points=layer.lines,[x,y]=v.ax,z=v.z,ox=v.w/2-v.x*z,oy=v.h/2+v.y*z;
  ctx.save();ctx.lineWidth=layer.leak?2.5:1;ctx.globalAlpha=layer.leak?1:.74;ctx.strokeStyle=tint();ctx.beginPath();
  for(let i=0;i<points.length;i+=6){
   const a=ox+points[i+x]*z,c=ox+points[i+3+x]*z,d=oy-points[i+y]*z,e=oy-points[i+3+y]*z;
   if(Math.max(a,c)<0||Math.min(a,c)>v.w||Math.max(d,e)<0||Math.min(d,e)>v.h)continue;
   ctx.moveTo(a,d);ctx.lineTo(c,e);
   if(i%18000===17994){ctx.stroke();ctx.beginPath()}
  }
  ctx.stroke();ctx.restore()
 }
 function lines(over){
  if(!layer||inspection)return;
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(layer.lines,3));
  const l=new T.LineSegments(geo,new T.LineBasicMaterial({color:tint(),transparent:true,opacity:layer.leak?1:.61,depthTest:false,depthWrite:false}));l.renderOrder=50;over.add(l)
 }
 function open(){
  const options=el('select'),panel=el('div'),row=el('div',null,'rowb'),load=el('button','读取最近编译','primary'),pick=el('button','打开本地文件'),input=el('input'),note=el('div',null,'note'),actions=[];
  panel.style.cssText='display:grid;gap:11px';input.type='file';input.accept='.prt,.p0,.p1,.p2,.p3,.pts,.lin';input.id='bdiagFile';options.id='bdiagType';options.setAttribute('aria-label','诊断数据类型');load.id='bdiagRead';load.disabled=busy||!host;
  for(const [key,value]of Object.entries(kinds))options.add(new Option(value,key));
  options.value=layer?.kind||'prt';options.style.cssText='width:100%';
  const rev=revision;
  note.textContent=layer?'已叠加 '+layer.name+' · '+layer.records+' 条记录。'+(layer.clipped?'仅绘制前 18 万条边。':''):'当前没有诊断叠加。';
  if(sourceName)note.textContent+=' 最近编译　'+sourceName+(sourceRev!==revision?'。当前工程可能与编译副本不同。':'。');
  const handle=async fn=>{
   const dialog=b('modal');load.disabled=pick.disabled=true;b('error').textContent='';
   try{
    const [kind,text,name]=await fn();
    if(!dialog.open||!panel.isConnected)return;
    if(revision!==rev)bad('地图已更改，请重新选择。');
    const data=Diagnostics.parse(kind,text);attach(data,name);dialog.close()
   }catch(e){if(panel.isConnected)b('error').textContent=e.message}
   finally{load.disabled=busy||!host;pick.disabled=false}
  };
  load.onclick=()=>handle(async()=>{const k=options.value;return [k,await fetchDebug(k),kinds[k]]});
  pick.onclick=()=>input.click();input.onchange=()=>{const f=input.files[0];input.value='';if(!f)return;
   handle(async()=>{if(f.size>32*1024*1024)bad('文件超过 32 MB，请选择更小的诊断文件。');return [f.name,await f.text(),f.name]})};
  if(layer){
   actions.push(['清除叠加',()=>{clear();paint()}],['定位线框',()=>{fit2(layer.bounds,true);fit3(layer.bounds,true)}]);
   if(layer.leak)actions.push(['定位轨迹起点',()=>{const center=Array.from(layer.lines.slice(0,3)),box={center,size:[128,128,128]};fit2(box,true);fit3(box,true)}])
  }
  actions.push(['关闭']);row.append(load,pick,input);panel.append(options,row,note);
  popup('编译诊断','紫色显示可见性门户，蓝色显示 CSG 碰撞线框，红色显示漏点路径。Hull 1 对应站立，Hull 3 对应蹲姿。修改地图后会清除叠加。旋转实体可能使用局部坐标。单个文件上限 32 MB。',actions,[panel])
 }
 listen('debug',open);
 const lightingButton=el('button','查看编译光照');lightingButton.id='buildLighting';lightingButton.hidden=true;
 $('buildDebug').before(lightingButton);
 lightingButton.onclick=()=>{if(currentLighting()){$('build').close();guard(()=>Preview13.bake())}else showBuildError('该结果与当前工程不匹配，请重新编译。')};
 return {open,clear,changeProject,lightBytes,currentLighting,draw:drawLines,lines,openBuild,compile,options,attach,get busy(){return busy},get layer(){return layer}}
})();
