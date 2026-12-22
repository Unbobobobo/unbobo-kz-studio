// The reference image and its interpretation are transient. Only the locally
// constructed brushes can enter the document, through the normal preview flow.
const VisionUI=(()=>{
 'use strict';
 const v=k=>b('vision'+k),dlg=v('Dialog'),display=v('Image'),drop=v('Drop');
 const mode=()=>v('Mode').value,num=k=>v(k).valueAsNumber;
 const hidden=(keys,hide)=>keys.split(' ').forEach(k=>v(k).hidden=hide);
 const labels={platforms:'跳台',stairs:'台阶',terrain:'地形',arch:'拱门',wall:'岩壁'};
 const guide={
  plan:'用浅底深色块画出墙体或平台。点击图中的色块可排除，再点恢复。细小轮廓可能简化。',
  markers:'在俯视图上用实心红点标位置。按编号生成跳台，点击红点可排除或恢复。',
  height:'亮处隆起，暗处降低。精细度越高，地形固体越多。照片明暗不等于真实高度。'
 };
 const heightDefaults={plan:128,markers:24,height:256},heights={...heightDefaults};
 let photo=null,rgba=null,analysis=null,online=false,loading=false,busy=false,request=0,decode=0;
 let lastMode='plan',offset=[0,0,0],groups=[],lastSettings='',timer=0;
 const excluded=new Set(),averages=new WeakMap();
 function error(message=''){
  v('Error').textContent=message;v('Error').hidden=!message
 }
 function message(text){v('Status').textContent=text}
 function cancelRequest(){
  request++;busy=false
 }
 function invalidate(){
  cancelRequest();groups=[];lastSettings='';v('Results').replaceChildren();v('Groups').hidden=true
 }
 function resetImage(){
  clearTimeout(timer);decode++;loading=false;photo=rgba=analysis=null;excluded.clear();invalidate();error();
  v('Palette').replaceChildren();v('Overlay').checked=true;display.width=display.height=1
 }
 function clear(){
  resetImage();if(dlg.open)dlg.close();
  v('File').value='';v('Prompt').value='';v('Mode').value=lastMode='plan';online=false;
  Object.assign(heights,heightDefaults);offset=[0,0,0];
  for(const k of ['Width','Height','Step','Size','Detail','Area','Threshold'])v(k).value=v(k).defaultValue;
  for(const k of ['Order','Material','View','Focus'])v(k).selectedIndex=0;
  v('Invert').checked=false
 }
 function inputProblem(){
  const fields={Width:'整图宽度',Height:'生成高度',Step:'每台升降',Size:'跳台边长',Area:'最小面积',Detail:'精细度'};
  for(const [key,label] of Object.entries(fields)){
   const n=v(key);
   if(!n.closest('[hidden]')&&(!n.validity.valid||!Number.isInteger(n.valueAsNumber)))
    return label+'需为 '+n.min+' 到 '+n.max+' 之间的整数。'
  }
  return ''
 }
 function update(){
  const m=mode(),grid=analysis?.grid,marked=m==='markers',area=m==='plan';
  const count=online?groups.filter(g=>g.check.checked).length:grid?grid.nx*grid.ny:(analysis?.regions.length||0)-excluded.size;
  const ready=AISettings.ready('plan');
  for(const [key,on] of [['Local',!online],['Online',online]]){
   v(key).classList.toggle('active',on);v(key).setAttribute('aria-pressed',String(on))
  }
  v('Guide').textContent=guide[m];
  v('HeightText').textContent=(area?'拉伸高度':marked?'跳台厚度':'最大高度')+' (u)';
  v('ThresholdText').textContent=marked?'红色阈值':'明暗阈值';
  v('Value').textContent=v('Threshold').value;
  hidden('Offline HeightLabel Example',online);hidden('Cloud Send',!online);
  hidden('AreaLabel ThresholdLabel',online||m==='height');hidden('DetailLabel InvertLabel',online||marked);
  hidden('SizeLabel StepLabel OrderLabel',online||!marked);
  hidden('MaterialRow',online||!area);v('Material').options[0].textContent='当前纹理 · '+mat;
  v('Provider').textContent=ready?AISettings.name('plan'):'未配置视觉 API';
  v('Analyze').textContent=busy?'正在分析…':groups.length?'重新分析参考图':'分析参考图';
  const problem=inputProblem();
  if(problem)error(problem);
  v('Analyze').disabled=busy||loading||!photo||!ready||!!problem;
  v('Run').disabled=busy||loading||!count||!photo||!!problem;
  v('Remove').hidden=!photo&&!loading;v('Pick').textContent=photo?'更换图片':'选择图片';
  v('Empty').hidden=!!photo;display.hidden=!photo;drop.classList.toggle('loaded',!!photo);
  v('Groups').hidden=!online||!groups.length;
  v('Palette').hidden=online||!analysis;v('Restore').hidden=online||!excluded.size;
  v('OverlayLabel').hidden=online||!analysis;
  display.classList.toggle('interactive',!online&&!!analysis&&!grid&&v('Overlay').checked);
  const size=photo?photo.width+' × '+photo.height+' px':'';
  if(loading)message('正在读取图片…');
  else if(!photo)message(online?'选图后可填写建造要求。':'试一试「载入示例」，无需联网。');
  else if(online)message(busy?'正在等待视觉模型返回构件…':size+' · '+(groups.length?'已选 '+count+' / '+groups.length+' 组':'图片保留在本机，等待分析'));
  else if(!analysis)message(size);
  else message(size+' · '+(grid?grid.nx+' × '+grid.ny+' 格':('保留 '+count+' / '+analysis.regions.length+(marked?' 个红点':' 个区域'))));
  const anchor=selected().length?'以选区顶面为起点':'以原点为中心，起面 Z = '+b('level').value;
  v('Origin').textContent=anchor+'。'+(offset.some(Boolean)?'保留整体偏移 '+offset.join(' / ')+' u。':'')+
   (online?'尺寸和遮挡处由模型估算，请在三视图核对。':'图片右侧为 +X，上方为 +Y。');
  v('Tip').textContent=online&&groups.length?'勾选与调整均在本机完成，生成预览无需再次调用 API。':
   busy?'关闭将忽略本次结果，已发送的请求可能仍在处理。':'先在三视图预览，确认应用后才会写入地图。'
 }
 function paint(){
  if(!photo)return;
  const w=display.width=photo.width,h=display.height=photo.height,g=display.getContext('2d');
  g.drawImage(photo,0,0);
  if(online||!analysis||!v('Overlay').checked)return;
  const {regions,grid}=analysis,unit=Math.max(Math.max(w,h)/530,.4);
  g.lineWidth=1.5*unit;
  if(grid){
   g.beginPath();
   for(let x=0;x<=grid.nx;x++){g.moveTo(x*w/grid.nx,0);g.lineTo(x*w/grid.nx,h)}
   for(let y=0;y<=grid.ny;y++){g.moveTo(0,y*h/grid.ny);g.lineTo(w,y*h/grid.ny)}
   g.strokeStyle='#33ccac90';g.lineWidth=unit;g.stroke();return
  }
  if(analysis.mode==='markers'){
   g.beginPath();regions.forEach((r,i)=>{if(!excluded.has(i))g.lineTo(r.cx*w,r.cy*h)});
   g.strokeStyle='#086d68';g.setLineDash([5*unit,3*unit]);g.stroke();g.setLineDash([])
  }
  let n=0;
  regions.forEach((r,i)=>{
   const skip=excluded.has(i);
   g.strokeStyle=skip?'#f99a3c':'#40e2b2';g.fillStyle=skip?'#f880324d':'#3af0bb47';
   if(r.rects){
    g.beginPath();for(const a of r.rects)g.rect(a.x*w,a.y*h,a.w*w,a.h*h);
    g.fill();g.stroke()
   }else{
    const x=r.cx*w,y=r.cy*h,R=markerRadius(r,w,h);
    g.fillStyle=skip?'#a4461c':'#0c504b';g.beginPath();g.arc(x,y,R,0,Math.PI*2);g.fill();g.stroke();
    g.font='bold '+Math.min(14*unit,R*1.2)+'px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#fff';
    g.fillText(skip?'×':String(++n),x,y,R*1.7)
   }
  })
 }
 function markerRadius(r,w,h){return Math.max(Math.min(w,h)*.039,Math.min(r.w*w,r.h*h)*.5)}
 display.onclick=e=>{
  if(!display.classList.contains('interactive'))return;
  const box=display.getBoundingClientRect(),x=(e.clientX-box.left)/box.width,y=(e.clientY-box.top)/box.height;
  const w=display.width,h=display.height;
  let idx=-1,nearest=Infinity;
  analysis.regions.forEach((r,i)=>{
   if(r.rects){
    if(r.rects.some(a=>x>=a.x&&x<a.x+a.w&&y>=a.y&&y<a.y+a.h))idx=i
   }else{
    const d=Math.hypot((x-r.cx)*w,(y-r.cy)*h);
    if(d<nearest&&d<=markerRadius(r,w,h)){idx=i;nearest=d}
   }
  });
  if(idx<0)return;
  if(excluded.has(idx))excluded.delete(idx);else excluded.add(idx);
  error();paint();update()
 };
 function trace(preserveOrder=false){
  const regionKey=r=>[r.cx,r.cy,r.area].join(',');
  const previous=new Set(preserveOrder&&analysis?.mode==='markers'?
   [...excluded].map(i=>regionKey(analysis.regions[i])):[]);
  clearTimeout(timer);analysis=null;excluded.clear();v('Palette').replaceChildren();error();
  if(photo&&!online){
   try{
    analysis=Vision.analyze(rgba,{mode:mode(),threshold:num('Threshold'),detail:mode()==='markers'?16:num('Detail'),
     invert:v('Invert').checked,minArea:mode()==='height'?12:num('Area'),order:v('Order').value});
    if(previous.size)analysis.regions.forEach((r,i)=>{if(previous.has(regionKey(r)))excluded.add(i)});
    if(!analysis.grid&&!analysis.regions.length)bad(mode()==='markers'?'没有识别到红点。请调低红色阈值或减小最小面积。':'没有识别到轮廓。请调整阈值或反转明暗。');
    for(const rgb of analysis.palette){
     const dot=el('i');dot.title=dot.style.backgroundColor='rgb('+rgb.join(',')+')';v('Palette').append(dot)
    }
   }catch(e){error(e.message)}
  }
  paint();update()
 }
 function useImage(c){
  photo=c;rgba={width:c.width,height:c.height,data:pixels(c)};loading=false;trace()
 }
 async function load(file){
  if(!file)return;
  resetImage();const ticket=decode;loading=true;update();
  let url;
  try{
   if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>24*1024*1024)bad('请选择不超过 24 MB 的 PNG、JPG 或 WebP 图片。');
   url=URL.createObjectURL(file);const image=await imageFromURL(url);
   if(ticket!==decode||!dlg.open)return;
   const w=image.naturalWidth,h=image.naturalHeight;
   if(!w||!h||w*h>48000000)bad('图片尺寸无效或超过 4800 万像素，请缩小后重试。');
   const scale=Math.min(1,1024/Math.max(w,h)),c=canvas(Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale)));
   const g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(image,0,0,c.width,c.height);
   useImage(c)
  }catch(e){if(ticket===decode){resetImage();error(e.message);update()}}
  finally{if(url)URL.revokeObjectURL(url)}
 }
 function example(){
  resetImage();const c=canvas(864,540),g=c.getContext('2d');
  g.fillStyle='#f4f3e9';g.fillRect(0,0,c.width,c.height);
  if(mode()==='height'){
   const data=g.createImageData(864,540);
   for(let j=0;j<540;j++)for(let i=0;i<864;i++){
    const x=i/864,y=j/540,k=(j*864+i)*4;
    const peak=(cx,cy,r)=>Math.exp(-((x-cx)**2+(y-cy)**2)*r);
    const value=22+190*peak(.29,.34,18)+153*peak(.62,.76,23)+103*peak(.78,.22,37)+
     13*Math.sin(25*x+9*y)*Math.cos(22*y+5*x);
    data.data[k]=data.data[k+1]=data.data[k+2]=value;data.data[k+3]=255
   }
   g.putImageData(data,0,0)
  }else if(mode()==='markers'){
   const points=[[76,397],[189,313],[297,356],[410,241],[524,136],[648,213],[775,139]];
   g.strokeStyle='#bbc8c4';g.lineWidth=5;g.setLineDash([12,12]);g.beginPath();
   points.forEach(p=>g.lineTo(...p));g.stroke();
   g.fillStyle='#e94233';for(const p of points){g.beginPath();g.arc(...p,18,0,Math.PI*2);g.fill()}
  }else{
   g.fillStyle='#33485b';g.fillRect(72,72,240,80);g.fillRect(72,152,80,184);
   g.fillStyle='#835a36';g.fillRect(208,230,104,106);g.fillRect(70,390,242,80);
   g.fillStyle='#265856';g.fillRect(378,70,414,400);g.clearRect(452,148,266,244);
   g.fillStyle='#f4f3e9';g.fillRect(452,148,266,244);
   g.fillStyle='#37405d';g.fillRect(526,222,118,96)
  }
  useImage(c)
 }
 // Approximate each available WAD color from a fixed-size grid. Never decode
 // every full-resolution texture merely to suggest a match for a region.
 function colorOf(t){
  if(!t)return null;
  if(averages.has(t))return averages.get(t);
  const {w,h,bytes}=t;if(!bytes||bytes.length<40||!w||!h)return null;
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const start=view.getUint32(24,true),pal=view.getUint32(36,true)+w*h/64+2;
  if(pal+768>bytes.length||start+w*h>bytes.length)return null;
  const rgb=[0,0,0];
  for(let y=0;y<16;y++)for(let x=0;x<16;x++){
   const index=bytes[start+Math.floor((y+.5)*h/16)*w+Math.floor((x+.5)*w/16)];
   for(let k=0;k<3;k++)rgb[k]+=bytes[pal+3*index+k]/256
  }
  averages.set(t,rgb);return rgb
 }
 function materialList(){
  if(analysis.mode!=='plan'||v('Material').value!=='match')return [];
  const pool=texNames().filter(n=>n!==S.MARK&&!/^(?:[!+{~\-]|SKY|NULL|CLIP|SKIP|HINT|AAATRIGGER|ORIGIN|BEVEL|CONTENT|BOUNDINGBOX|TRANSLUCENT)/i.test(n))
   .map(name=>({name,rgb:colorOf(material(name))})).filter(t=>t.rgb);
  return analysis.regions.map(r=>{
   let best=mat,min=Infinity;
   for(const {name,rgb} of pool){
    const d=rgb.reduce((s,x,i)=>s+(x-r.rgb[i])**2,0);
    if(d<min){min=d;best=name}
   }
   return best
  })
 }
 function settings(){
  return JSON.stringify([v('View').value,v('Focus').value,num('Width'),v('Prompt').value,AISettings.stamp().revision])
 }
 function context(){
  return JSON.stringify([revision,selIds,mat,b('level').value,settings()])
 }
 function showGroups(ops){
  // Validate the complete structured reply before exposing even one row.
  collectOperations(ops,true);
  const rows=ops.map((op,i)=>{
   const name=labels[op.kind],series=['platforms','stairs'].includes(op.kind);
   const row=el('div',null,'vGroup'),head=el('div'),check=el('input'),label=el('label',null,'vInline');
   check.type='checkbox';check.checked=true;check.onchange=()=>{error();update()};
   const a=(i+1)+' · '+name+'　'+(series?op.count+' 个　':'')+op.direction+'　'+op.width+' × '+op.depth+(series?'　升降 '+op.rise:' × '+op.height)+' u';
   label.append(check,el('span',a));
   const toggle=el('button','偏移 ▾','ghost'),controls=el('div',null,'vOffsets');
   controls.hidden=true;toggle.setAttribute('aria-expanded','false');
   toggle.onclick=()=>{
    controls.hidden=!controls.hidden;toggle.textContent=controls.hidden?'偏移 ▾':'收起 ▴';
    toggle.setAttribute('aria-expanded',String(!controls.hidden));row.scrollIntoView({block:'nearest'})
   };
   const xyz=['x','y','z'].map(k=>{
    const l=el('label',k.toUpperCase()+' (u)'),n=el('input');
    n.type='number';n.value=op[k];n.min=-8190;n.max=8190;n.oninput=()=>error();
    l.append(n);controls.append(l);return n
   });
   head.append(label,toggle);row.append(head,controls);return {op,row,check,xyz}
  });
  groups=rows;v('Results').replaceChildren(...rows.map(g=>g.row));v('Results').scrollTop=0
 }
 async function analyze(){
  if(busy||!online||!photo||loading)return;
  invalidate();error();const ticket=request;
  try{
   onlineReady();
   if(!v('Width').checkValidity()||!Number.isInteger(num('Width')))bad('整图宽度需为 128 到 4096 u 的整数。');
   const prompt=v('Prompt').value.trim()||'参考图片和选定重点，规划一段便于编辑的 '+(kzMode()?'KZ':'CS 1.6')+' 场景。';
   if(new TextEncoder().encode(prompt).length>8000)bad('请缩短描述到 8000 字节以内。');
   const vision={view:v('View').value,focus:v('Focus').value,width:num('Width')};
   const before=context(),previous=pending,source=photo;
   busy=true;update();
   const result=await api('plan',{prompt,layout:true,image:source.toDataURL('image/png').split(',')[1],vision,...AISettings.stamp()});
   if(ticket!==request||!dlg.open||!online||photo!==source)return;
   if(before!==context()||previous!==pending)bad('地图、选区或配置已变化，已忽略本次结果。请核对后再分析。');
   if(!result.plan||Object.keys(result.plan).length!==1)bad(result.Detail||'视觉模型未返回可用构件，请简化要求或更换模型。');
   showGroups(result.plan.operations);lastSettings=settings()
  }catch(e){if(ticket===request&&dlg.open)error(e.message)}
  finally{if(ticket===request){busy=false;update()}}
 }
 function makePreview(){
  try{
   if(!photo||loading||busy)bad('请先选择参考图并等待分析完成。');
   let draft;
   if(online){
    if(!groups.length||lastSettings!==settings())bad('图片或要求已变化，请重新分析参考图。');
    const ops=groups.filter(g=>g.check.checked).map(({op,xyz})=>({...op,x:xyz[0].valueAsNumber,y:xyz[1].valueAsNumber,z:xyz[2].valueAsNumber}));
    if(!ops.length)bad('请至少勾选一组构件。');
    draft=collectOperations(ops,true)
   }else{
    const options={width:num('Width'),height:num('Height'),level:Number(b('level').value),step:num('Step'),
     markerSize:num('Size'),order:v('Order').value,exclude:excluded,materials:materialList()};
    draft=Vision.make(analysis,options,selected(),mat)
   }
   if(offset.some(Boolean)){
    const world=[{kv:{classname:'worldspawn'},solids:draft.blocks}];
    B.move(B.flatten(world),offset);draft.items=B.flatten(world);
    const box=B.bounds(draft.items);
    if([...box.lo,...box.hi].some(n=>!Number.isFinite(n)||Math.abs(n)>4095+1e-6))bad('叠加整体偏移后超出 ±4095 u，请减小尺寸或修改偏移。')
   }
   if(items.length+draft.items.length>45000)bad('生成后超过 45000 个物体，请减少构件或降低精细度。');
   const title='参考图建造 · '+draft.desc;
   stagePlan({...draft,vision:true,offset:offset.slice()},title,online?'视觉模型估算，应用前请核对净空和间距。':'请核对位置和尺寸，可返回调整参考图。',B.bounds([...draft.items,...selected()]));
   dlg.close()
  }catch(e){error(e.message)}
 }
 function switchTo(cloud){
  if(online===cloud)return;
  cancelRequest();online=cloud;error();clearTimeout(timer);
  if(!online&&!analysis&&photo)trace();else{paint();update()}
  v('Options').scrollTop=0
 }
 function open(){
  if(dlg.open)return;
  error();offset=pending?.vision&&pending.offset?pending.offset.slice():[0,0,0];
  if(lastSettings&&lastSettings!==settings())invalidate();
  if(photo&&!online&&!analysis)trace();else{update();paint()}
  dlg.showModal();v('Options').scrollTop=0
 }
 function changed(){
  const interrupted=busy;
  if(lastSettings||busy)invalidate();error();update();
  if(interrupted)message('输入已更改，将忽略之前的分析结果。')
 }
 function stop(){
  cancelRequest();if(loading){decode++;loading=false}
  if(timer){clearTimeout(timer);timer=0}
 }
 v('Mode').onchange=()=>{
  heights[lastMode]=v('Height').value||heightDefaults[lastMode];lastMode=mode();
  v('Height').value=heights[lastMode];v('Overlay').checked=true;trace()
 };
 v('Order').oninput=()=>trace(true);
 for(const key of ['Threshold','Area','Detail','Invert'])v(key).oninput=()=>{
  clearTimeout(timer);analysis=null;excluded.clear();paint();error();update();
  timer=setTimeout(()=>{timer=0;trace()},key==='Threshold'?75:0)
 };
 for(const key of ['Width','View','Focus','Prompt'])v(key).oninput=changed;
 for(const key of ['Height','Step','Size','Material'])v(key).oninput=()=>{error();update()};
 v('Restore').onclick=()=>{excluded.clear();error();paint();update()};
 v('Overlay').onchange=()=>{paint();update()};
 v('Pick').onclick=v('Empty').onclick=()=>v('File').click();
 bindImagePicker172(v('File'),'image',files=>load(files[0]),e=>error(e.message));
 drop.ondragover=e=>{e.preventDefault();drop.classList.add('over')};
 drop.ondragleave=()=>drop.classList.remove('over');
 drop.ondrop=e=>{e.preventDefault();drop.classList.remove('over');load(e.dataTransfer.files[0])};
 dlg.onpaste=e=>{
  const f=Array.from(e.clipboardData?.files||[]).find(f=>f.type.startsWith('image/'));
  if(f){e.preventDefault();load(f)}
 };
 v('Example').onclick=example;v('Remove').onclick=()=>{resetImage();update()};
 v('Local').onclick=()=>switchTo(false);v('Online').onclick=()=>switchTo(true);
 v('Setup').onclick=()=>AISettings.open(()=>{if(dlg.open){if(lastSettings&&lastSettings!==settings())invalidate();update()}});
 v('Analyze').onclick=analyze;v('Run').onclick=makePreview;
 v('Close').onclick=()=>{stop();dlg.close()};dlg.oncancel=stop;dlg.onclose=()=>{if(!dlg.open)stop()};
 listen('vision',open);listen('visionAdjust',open);
 function modeChanged(){
  const on=kzMode();
  v('Prompt').placeholder=on?'例如，保留两侧岩壁，中央留出通道，沿右侧布置一组跳台。':'例如，保留建筑轮廓和拱门，中央留出通道。';
  for(const [key,value,fallback] of [['Mode','markers','plan'],['Focus','route','balanced']]){
   const sel=v(key),opt=[...sel.options].find(o=>o.value===value);
   opt.hidden=opt.disabled=!on;
   if(!on&&sel.value===value){
    sel.value=fallback;
    if(key==='Mode')sel.onchange();else invalidate()
   }
  }
 }
 return {open,clear,modeChanged}
})();
