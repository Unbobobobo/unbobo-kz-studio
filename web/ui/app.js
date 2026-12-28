'use strict';
// A file input's cancel event bubbles. It must never be handled as Esc
// on the enclosing texture, reference, or settings dialog.
document.addEventListener('change',e=>{
 const input=e.target;
 if(input instanceof HTMLInputElement&&input.type==='file'&&!input.files?.length)e.stopPropagation()
},true);
document.addEventListener('cancel',e=>{
 const input=e.target;
 if(input instanceof HTMLInputElement&&input.type==='file')e.stopPropagation()
},true);

async function imageFile172(file){
 if(file instanceof Blob)return file;
 const ext=file.name.split('.').pop().toLowerCase();
 const mime={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',bmp:'image/bmp',tga:'image/x-tga'}[ext];
 if(!mime)throw Error('请选择支持的图片格式。');
 return new File([await file.arrayBuffer()],file.name,{type:mime})
}

function bindImagePicker172(input,mode,receive,report){
 return bindFilePicker172(input,mode,receive,report,imageFile172)
}

function bindFilePicker172(input,mode,receive,report,prepareSingle){
 let pending=false;
 input.onchange=()=>{
  const files=Array.from(input.files);input.value='';
  if(files.length)Promise.resolve().then(()=>receive(files)).catch(report)
 };
 if(!window.UKSWebView||!window.uksDesktop?.nativeOpen)return;
 input.addEventListener('click',async e=>{
  e.preventDefault();
  if(pending||input.disabled)return;
  const dialog=input.closest('dialog'),source=document.activeElement;
  let gone=false;
  const closed=()=>{gone=true};
  const active=()=>!gone&&input.isConnected&&(!dialog||dialog.open);
  if(!active())return;
  pending=true;
  dialog?.addEventListener('close',closed,{once:true});
  try{
   const files=await window.uksDesktop.nativeOpen(mode);
   if(!active())return;
   if(!files?.length){
    if(source?.isConnected&&(!dialog||dialog.contains(source)))source.focus({preventScroll:true});
    return
   }
   // Multi-file tools consume each ticket just before decoding that image.
   // A cancelled picker never enters the loader or resets existing work.
   const picked=input.multiple||!prepareSingle?files:[await prepareSingle(files[0])];
   if(active())await receive(picked)
  }catch(err){if(active())report(err)}
  finally{pending=false;dialog?.removeEventListener('close',closed)}
 })
}

function uksLightCanvas(){return document.documentElement.dataset.theme==='light'}
function uksModalKey(e){
 if(!document.querySelector('dialog[open]'))return false;
 if((e.ctrlKey||e.metaKey)&&['s','o','d'].includes(UKSPrefs.shortcut(e)))e.preventDefault();
 return true
}
const S=Studio,$=id=>document.getElementById(id),copy=v=>JSON.parse(JSON.stringify(v)),orig=()=>st.mode==='original',num=n=>+n.toFixed(2),ct=(x,a,b)=>Math.max(a,Math.min(b,x)),vec=SolidKit,vr=$('viewport');
let st=S.initial(),scene,sel=0,faceId=-1,objId=-1,view='top',valid=true,flat={x:0,y:0,s:1},held=null,pan=null,records=[],future=[],photo=null,inks=[],cam3={a:-1.1,t:.94,zoom:1},gl,cam,stage,meshGroup,texCache={},textureTable={},bg='',host=UKSPrefs.desktop,features=null,last='';
const old=S.original,selectBrush=()=>scene.brushes[objId>=0?objId:scene.lookup[sel]],draftPoint=()=>st.draft.route[sel];
const changes=()=>st.edits[objId>=0?objId:scene.lookup[sel]]||{},revertPoint=()=>{if(orig())return old.brushes[objId>=0?objId:scene.lookup[sel]];return null};
function say(m,err=false){if(!err&&scene&&!valid&&$('feedback').classList.contains('error'))return;$('feedback').textContent=m;$('feedback').classList.toggle('error',err)}
function snap(n){return Math.round(n/+$('snap').value)*+$('snap').value}
function routeSnapshot(){return {st:copy(st),sel,objId,sample:UKSI18N.isExample($('prompt'))&&UKSI18N.exampleSource($('prompt'))===st.prompt}}
function mark(){records.push(routeSnapshot());if(records.length>55)records.shift();future=[];buttons()}
function buttons(){$('undo').disabled=!records.length;$('redo').disabled=!future.length}
function travel(back){
 ruler=null;
 const a=back?records:future,b=back?future:records;if(!a.length)return;
 b.push(routeSnapshot());const p=a.pop();st=p.st;sel=p.sel;objId=p.objId;faceId=-1;if(p.sample)UKSI18N.example($('prompt'),st.prompt);else UKSI18N.userValue($('prompt'),st.prompt);spec();refresh(true);say(back?'已撤销。':'已重做。')
}
$('undo').onclick=()=>travel(true);$('redo').onclick=()=>travel(false);
let photoKey=null;
function getTex(rgb){
 const key=rgb.join(','),tile=st.tile||null;if(bg===key&&tile===photoKey)return;bg=key;
 if(photoKey!==tile){
  photoKey=tile;delete textureTable.UB_PHOTO;if(texCache.UB_PHOTO){texCache.UB_PHOTO.dispose();delete texCache.UB_PHOTO}
 }
 $('photoReady').hidden=!tile;
 for(const id of ['tex1','tex2','faceTex','floorTex','wallTex','partFront','partSide']){
  let opt=[...$(id).options].find(x=>x.value==='UB_PHOTO');if(opt)opt.disabled=opt.hidden=!tile
 }
 for(const t of S.lib(rgb,tile)){
  if(textureTable[t.name]&&t.name!=='UB_TINT')continue;
  const c=document.createElement('canvas');c.width=t.w;c.height=t.h;c.getContext('2d').putImageData(new ImageData(S.textureRGBA(t),t.w,t.h),0,0);textureTable[t.name]=c;
 }
 if(tile)$('photoPreview').getContext('2d').drawImage(textureTable.UB_PHOTO,0,0,64,64);
 if(texCache.UB_TINT){texCache.UB_TINT.dispose();delete texCache.UB_TINT}
 $('swatch').style.background='rgb('+key+')';
}
getTex(st.rgb);
const palette=Object.keys(textureTable).concat('UB_PHOTO').filter(x=>!['NULL','SKY','AAATRIGGER'].includes(x)).sort();
for(const id of ['tex1','tex2','faceTex','floorTex','wallTex','partFront','partSide'])for(const tex of palette){const opt=new Option(tex,tex);if(tex==='UB_PHOTO')opt.hidden=opt.disabled=true;$(id).add(opt)}
const presets=['10 跳，BHOP，台宽 72，净距 96，交错，岩壁','12 跳，攀爬，台宽 112，净距 88，每跳升 16，第 6 跳右转，岩壁','6 跳，Slide，台宽 192，净距 48，直线','16 跳，综合，台宽 80，净距 112，折返'];
function spec(){const local=UKSCommands.route(UKSI18N.exampleSource($('prompt'))),issue=Wish.routeIssue(local);if(issue){$('spec').textContent=issue;return}const a=S.ideas(local);$('spec').textContent=({mix:'综合',stand:'攀爬',slide:'侧滑',bhop:'连跳'})[a.kind]+' · '+a.n+' 个中间台 · 宽 '+a.width+' · 净距 '+a.gap+(a.dz===0?' · 等高':a.dz<0?' · 每跳下降 '+(-a.dz):' · 每跳上升 '+a.dz)+' · '+a.shape+(a.rock?' · 岩壁':'')+(['拱门','阶梯','山体','檐口','转角台'].filter(w=>local.includes(w)).map(w=>' · '+w).join(''))}
UKSI18N.example($('prompt'),st.prompt);$('prompt').oninput=spec;spec();
Array.from($('presets').children).forEach((b,i)=>b.onclick=()=>{UKSI18N.example($('prompt'),presets[i]);spec()});
function setMode(m){if(st.mode===m)return;ruler=null;mark();st.mode=m;sel=0;objId=faceId=-1;refresh(true);say(orig()?'已切回 LIDU 编辑副本。':'已切回新路线草稿。')}
$('ori').onclick=()=>setMode('original');$('draft').onclick=()=>setMode('draft');
function generate(pts){
 try{
 spec();const prompt=UKSI18N.exampleSource($('prompt')),local=UKSCommands.route(prompt),issue=Wish.routeIssue(local);if(issue)throw Error(issue);const draft=S.generate(local,pts);if(pts)draft.spec.n=pts.length-2;
 const next={...st,prompt,draft,mode:'draft'};S.rebuild(next);mark();ruler=null;st=next;sel=1;objId=faceId=-1;
 refresh(true);say((pts?'已按参考图描点排台。':'已按识别出的参数生成。')+'共 '+(draft.route.length-2)+' 个中间台。蓝图不保证能连跳，请在游戏中复测。')
 }catch(e){say(e.message,true)}
}
$('generate').onclick=()=>generate();
function rectsTouch(a,b){return Math.abs(a.x-b.x)*2<a.w+b.w&&Math.abs(a.y-b.y)*2<a.d+b.d}
function checkScene(){
 for(const b of scene.brushes)if([...b.hi,...b.lo].some(x=>!Number.isFinite(x)||Math.abs(x)>4095))throw Error('有几何超出 ±4095 u，请调整后重试。');
 if(!orig()){
  const p=st.draft.route;for(let i=0;i<p.length;i++)for(let j=i+1;j<p.length;j++)if(rectsTouch(p[i],p[j])&&Math.abs(p[i].z-p[j].z)<Math.max(80,p[i].h,p[j].h))throw Error('第 '+i+' 与第 '+j+' 号台占地重叠。请拖开或调整高度后再编译。')
 }
}
function refresh(fit=false){
 if(fit)routeFlight?.stop();
 try{
  const r=S.rebuild(st);scene=r;valid=true;sel=ct(sel,0,scene.lookup.length-1);
  if(objId>=scene.brushes.length||!orig())objId=-1;
  for(const b of scene.brushes)b.ri=scene.lookup.indexOf(b.id);
  getTex(st.rgb);syncStamp();sync();if(fit)fitPlan();drawPlan();if(view!=='top')show3(fit);
  try{checkScene()}catch(e){valid=false;say(e.message,true)}
  $('export').disabled=!valid;$('test').disabled=!valid;buttons();
  return true
 }catch(e){valid=false;say(e.message,true);$('export').disabled=$('test').disabled=true;return false}
}
function values(){
 let b=selectBrush();if(!orig()){const p=draftPoint();return {...p,z:p.z}}
 const a=scene.entities[b.ent].attrs;
 return {x:b.center[0],y:b.center[1],z:b.hi[2],w:b.size[0],d:b.size[1],h:b.size[2],wait:a.wait??'',speed:a.speed??'',lip:a.lip??''}
}
function setTex(id,name){
 if(!name||!textureTable[name])name='KB_TILE';
 $(id).value=name;const c=$('preview'+id.slice(-1));if(c){const g=c.getContext('2d');g.drawImage(textureTable[name],0,0,c.width,c.height)}
}
let partIndex=0;
const partTypes={arch:'拱门',cornice:'檐口',stairs:'阶梯',ledge:'转角台',terrain:'山体',wall:'岩壁'};
const partsList=()=>st.draft.parts||[];
function syncParts(){
 $('partPanel').hidden=orig();if(orig())return;
 const list=partsList();$('partEdit').hidden=!list.length;$('partCount').textContent=list.length+' 组';
 partIndex=ct(partIndex,0,Math.max(0,list.length-1));$('partId').replaceChildren();
 list.forEach((a,i)=>$('partId').add(new Option((i+1)+' · '+(a.kind==='arch'?(partTypes[a.profile]||'建筑轮廓'):partTypes[a.kind])+'　'+(a.rotation||0)+'°',i)));
 if(!list.length)return;
 const a=list[partIndex];$('partId').value=String(partIndex);
 for(const [i,k] of ['partX','partY','partZ'].entries())$(k).value=a.origin[i];
 $('partFront').value=a.front;$('partSide').value=a.side;
 const box=scene.ranges?.[partIndex];if(box)$('partInfo').textContent=(box.end-box.start)+' 个 Brush　·　尺寸 '+box.hi.map((v,i)=>v-box.lo[i]).join(' × ')+' u'
}
function editPart(fn,msg){
 if(orig())return;
 try{
  const next=copy(st);fn(next.draft);const r=S.rebuild(next);if(r.brushes.some(b=>[...b.hi,...b.lo].some(n=>!Number.isFinite(n)||Math.abs(n)>4095)))throw Error('构件越界，请缩小尺寸或移回原点。');
  mark();st=next;refresh(true);say(msg)
 }catch(e){syncParts();say(e.message,true)}
}
function placePart(a){
 editPart(d=>{S.addPart(d,a,sel);partIndex=d.parts.length-1},'已把构件放在所选台的 +Y 一侧，贴近场地底面。可在构件面板改位置。')
}
$('partAdd').onclick=()=>placePart($('partKind').value);
$('partLoad').onclick=()=>$('partFile').click();
$('partFile').onchange=async e=>{
 try{let f=e.target.files[0];if(!f)return;if(f.size>120000)throw Error('请选择单个 Brush Lab 构件 JSON。');placePart(vec.load(JSON.parse(await f.text())))}
 catch(e){say(e.message,true)}e.target.value=''
};
$('partId').onchange=()=>{partIndex=+$('partId').value;syncParts()};
$('partTurn').onclick=()=>editPart(d=>{let a=d.parts[partIndex];a.rotation=((a.rotation||0)+90)%360},'已绕构件的垂直中心轴旋转 90°。');
$('partRemove').onclick=()=>editPart(d=>d.parts.splice(partIndex,1),'已移除所选构件。');
for(let [i,k] of ['partX','partY','partZ'].entries())$(k).onchange=()=>editPart(d=>{if(!$(k).value)throw Error('请填写整数坐标。');d.parts[partIndex].origin[i]=Math.round(+$(k).value)},'构件位置已更新。请检查落点和回传区。');
for(let [k,key] of [['partFront','front'],['partSide','side']])$(k).onchange=()=>editPart(d=>{d.parts[partIndex][key]=$(k).value},'构件贴图已更新。');
$('partFocus').onclick=()=>{
 const r=scene.ranges?.[partIndex];if(!r)return;
 if(view!=='three')switchView('three');let center=r.lo.map((n,i)=>(n+r.hi[i])/2),diam=Math.max(...r.hi.map((n,i)=>n-r.lo[i]));
 if(view==='three'){cam3={a:-Math.PI/2,t:.36,center,dist:Math.max(224,1.7*diam)};render3()}
};

function sync(){
 syncParts();updateRuler();
 $('ori').classList.toggle('on',orig());$('draft').classList.toggle('on',!orig());$('oriNote').hidden=!orig();$('draftSettings').hidden=orig();
 $('sceneTitle').textContent=orig()?'ubo_hb_lidu':'route_draft';$('dirty').textContent=orig()?Object.keys(st.edits).length+' 处已改':'试跳草稿';
 const b=selectBrush(),p=values(),a=scene.entities[b.ent].attrs,isDoor=b.cls==='func_door',end=!orig()&&(sel===0||sel===scene.lookup.length-1);
 $('selected').textContent=orig()?b.label:end?(sel?'终点台':'起点台'):'中间台 '+sel;$('class').textContent=b.cls==='worldspawn'?'world':b.cls;
 $('kindRow').hidden=orig()||end;$('kind').value=p.type||'';$('doorFields').hidden=!isDoor;$('actions').hidden=orig();$('insert').disabled=sel===scene.lookup.length-1||scene.lookup.length>=42;$('remove').disabled=end||scene.lookup.length<=3;
 $('heightLabel').firstChild.textContent=p.type==='slide'?'板厚':'厚度';
 for(let k of ['x','y','z','w','d','h','lip','speed','wait']){
  $(k).value=typeof p[k]==='number'?num(p[k]):p[k]??'';$(k).disabled=(end&&['w','d','h'].includes(k))||(orig()&&b.cls==='worldspawn');
 }
 $('propertyHint').textContent=orig()?(isDoor?'方向 '+a.angles+'。XY 为包围盒中心，改尺寸保留斜切形状。':b.cls==='worldspawn'?'场景几何已锁定，可更换贴图。':'已选中场景机关。'):p.type==='slide'?'Z 输入的是斜面中心高。坡度沿 +Y，升高量约为水平距离的 1.3 倍。':'XY 为中心，Z 为台面高度。方向以世界坐标为准。';
 $('restore').hidden=!orig();$('restore').disabled=!st.edits[b.id];$('allTop').disabled=orig()&&!isDoor||!orig()&&end;
 let top=b.fs.find(f=>f.n[2]>.1),side=b.fs.find(f=>Math.abs(f.n[2])<.1);
 setTex('tex1',top?.tex);setTex('tex2',side?.tex);$('oneFace').hidden=!(orig()&&faceId>=0&&b.fs[faceId]);if(!$('oneFace').hidden)$('faceTex').value=b.fs[faceId].tex;
 $('rock').checked=st.draft.rock;$('wallTex').value=st.draft.wall;$('floorTex').value=st.draft.floor;
 $('listTitle').textContent=orig()?'移动块索引':'路线顺序';$('total').textContent=scene.lookup.length+' 个';
 const sc=$('list').scrollTop;$('list').replaceChildren();
 scene.lookup.forEach((id,i)=>{let n=document.createElement('button');n.textContent=orig()?String(i+1).padStart(2,'0'):i===0?'起':i===scene.lookup.length-1?'终':String(i).padStart(2,'0');n.classList.toggle('sel',objId<0&&i===sel);n.classList.toggle('ed',orig()&&!!st.edits[id]);n.onclick=()=>pick(i,true);$('list').append(n)});$('list').scrollTop=sc;
 $('prev').disabled=sel===0;$('next').disabled=sel===scene.lookup.length-1;
 $('stepHint').textContent=orig()?'按源实体编号。青条标出修改项，选中后按 F 聚焦。':'起终点也可拖动。在右侧调整坐标或选中一段插入新台。';
 $('stats').textContent=(scene.brushes.length+6)+' Brush · '+(scene.entities.length+1)+' 实体';$('stats').title='含隐藏签名区的 6 个 Brush 和 1 个灯光实体';
 $('hover').textContent=orig()?'LIDU  /  '+b.label:'草稿  /  '+$('selected').textContent;
 $('routeFly').hidden=view!=='first'&&view!=='three';
 $('tips').textContent=view==='top'?'左键拖动跳台 · 右键或中键平移 · 滚轮缩放 · Esc 取消拖动 · F 聚焦':view==='first'?'右键或 Z 自由观察 · WASD 移动 · Q 降 E 升 · Shift 加速 · 无碰撞模拟':'左键旋转或选面 · 中键平移 · 按住右键或按 Z 飞行 · WASD 移动 · F 聚焦';
 inspectionUI();
}
function pick(i,focus=false){
 ruler=null;
 sel=ct(i,0,scene.lookup.length-1);objId=faceId=-1;sync();if(focus)focusOn();else{drawPlan();if(view!=='top')show3(view==='first')}
}
$('prev').onclick=()=>pick(sel-1,true);$('next').onclick=()=>pick(sel+1,true);
$('restore').onclick=()=>{mark();delete st.edits[selectBrush().id];refresh();say('所选对象已恢复。')};
function position(x,y,z){
 if(orig()){
  const b=revertPoint();if(b.cls==='worldspawn')return;
  const ed=st.edits[b.id]??={};ed.move=[x-b.center[0],y-b.center[1],z-b.center[2]-b.size[2]*(ed.factor?.[2]||1)/2].map(num);
 }else Object.assign(draftPoint(),{x:Math.round(x),y:Math.round(y),z:Math.round(z)})
}
function change(k){
 let el=$(k),v=Number(el.value),p=values();if(!el.value&&k!=='lip'){sync();return}
 mark();
 if(k==='kind')draftPoint().type=el.value;
 else if(['x','y','z'].includes(k)){p[k]=ct(v,-4000,4000);position(p.x,p.y,p.z)}
 else if(['w','d','h'].includes(k)){
  v=ct(Math.round(v),8,768);
  if(orig()){
   const b=revertPoint(),ed=st.edits[b.id]??={};ed.factor??=[1,1,1];const n=['w','d','h'].indexOf(k);ed.factor[n]=v/b.size[n];position(p.x,p.y,p.z)
  }else draftPoint()[k]=2*Math.round(v/2)
 }else if(k==='lip'||k==='speed'||k==='wait'){
  const target=orig()?(st.edits[selectBrush().id]??={}):draftPoint();
  if(k==='lip'&&!el.value&&orig())delete target.lip;
  else target[k]=k==='speed'?ct(v,1,2000):k==='wait'?ct(v,.1,30):ct(v===0?1:v,-256,Math.max(1,p.h-1))
 }
 say('已更新所选对象。');if(!refresh()){goBackInvalid()}
}
function goBackInvalid(){const msg=$('feedback').textContent;travel(true);say(msg,true)}
for(let k of ['x','y','z','w','d','h','speed','wait','lip','kind'])$(k).onchange=()=>change(k);
for(let k of ['wallTex','floorTex','rock'])$(k).onchange=()=>{mark();if(k==='rock')st.draft.rock=$('rock').checked;else st.draft[k==='wallTex'?'wall':'floor']=$(k).value;refresh()};
function texture(id,all=false){
 const name=$(id).value;if(!S.textureNames.has(name))return;
 mark();const b=selectBrush();
 if(orig()){
  for(const n of all?scene.lookup:[b.id]){
   const e=st.edits[n]??={};e.surfaces??={};scene.brushes[n].fs.forEach((f,j)=>{if(id==='faceTex'?j===faceId:id==='tex1'?f.n[2]>.1:f.n[2]<=.1)e.surfaces[j]=name})
  }
 }else{for(const p of all?st.draft.route.filter(a=>a.type===draftPoint().type):[draftPoint()])p[id==='tex1'?'top':'side']=name}
 refresh();say(all?'同类平台的顶面已统一，可撤销。':'贴图已更新。')
}
for(const k of ['tex1','tex2','faceTex'])$(k).onchange=()=>texture(k);
$('allTop').onclick=()=>texture('tex1',true);
$('insert').onclick=()=>{mark();ruler=null;let a=draftPoint(),b=st.draft.route[sel+1],p={...a,w:64,d:64,h:32,type:a.type==='start'?'stand':a.type,top:'KB_TILE'};for(let k of ['x','y','z'])p[k]=Math.round((a[k]+b[k])/2);st.draft.route.splice(++sel,0,p);say('已在两台中间添加一块台面，可拖动调整。');refresh()};
$('remove').onclick=()=>{mark();ruler=null;st.draft.route.splice(sel,1);sel--;refresh();say('已移除跳台，可撤销。')};
const plan=$('plan'),worldToScreen=p=>[(p[0]-flat.x)*flat.s+vr.clientWidth/2,(flat.y-p[1])*flat.s+vr.clientHeight/2];
function local(e){let r=vr.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]}
function cursorPos(e){const [x,y]=local(e);return [flat.x+(x-vr.clientWidth/2)/flat.s,flat.y-(y-vr.clientHeight/2)/flat.s]}
function limits(){
 let bs=scene.lookup.map(n=>scene.brushes[n]).concat(scene.ranges||[]);return [0,1].map(i=>[Math.min(...bs.map(b=>b.lo[i])),Math.max(...bs.map(b=>b.hi[i]))])
}
function fitPlan(){const [[a,b],[c,d]]=limits();flat={x:(a+b)/2,y:(c+d)/2,s:Math.min((vr.clientWidth-82)/(b-a+180),(vr.clientHeight-84)/(d-c+180))};flat.s=Math.max(.02,flat.s)}
function focusOn(){
 routeFlight?.stop();
 if(view==='inspect'){pointAtSignature();render3();return}
 const b=selectBrush();if(view==='top'){flat.x=b.center[0];flat.y=b.center[1];flat.s=Math.min(3,Math.max(flat.s,Math.min(vr.clientWidth,vr.clientHeight)/Math.max(640,b.size[0]*3,b.size[1]*3)));drawPlan()}
 else if(view==='three'){cam3.center=b.center.slice();cam3.dist=Math.max(320,Math.max(...b.size)*2.8);show3(false)}else show3(true)
}
const skip=x=>x.fs.every(f=>f.tex==='SKY')||(orig()?[0,7,88].includes(x.id):x.id===scene.lookup.filter(i=>scene.brushes[i].cls==='worldspawn').length+1);
// Orthogonal projection of convex brushes. The closest pair can fall on an edge or inside a footprint.
function footprint(b){
 const points=b.fs.flatMap(f=>f.poly.map(p=>p.slice(0,2))).sort((a,b)=>a[0]-b[0]||a[1]-b[1]),half=pts=>{
  const stack=[];for(let a of pts){while(stack.length>1&&side2(stack.at(-2),stack.at(-1),a)<=1e-6)stack.pop();stack.push(a)}stack.pop();return stack
 };
 return [...half(points),...half(points.slice().reverse())]
}
function side2(a,b,c){return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])}
function measure(a,b){
 const A=footprint(a),B=footprint(b);let gap=Infinity,from,to;
 const edges=P=>P.map((a,i)=>[a,P[(i+1)%P.length]]);
 const ea=edges(A),eb=edges(B);
 function take(u,v){const d=Math.hypot(u[0]-v[0],u[1]-v[1]);if(d<gap){gap=d;from=u;to=v}}
 for(let [u,v] of ea)for(let [p,q] of eb){
  const a=side2(p,q,u),b=side2(p,q,v),c=side2(u,v,p),d=side2(u,v,q);
  if(a*b<=0&&c*d<=0&&Math.abs(a-b)>1e-8){let w=u.map((x,i)=>x+(v[i]-x)*a/(a-b));take(w,w)}
 }
 for(let [P,E,rev] of [[A,eb,false],[B,ea,true]])for(let p of P){
  if(E.every(([a,b])=>side2(a,b,p)>=-1e-6))take(p,p);
  for(let [u,v] of E){
   let dx=v[0]-u[0],dy=v[1]-u[1],s=ct(((p[0]-u[0])*dx+(p[1]-u[1])*dy)/(dx*dx+dy*dy||1),0,1);
   let q=[u[0]+s*dx,u[1]+s*dy];if(rev)take(q,p);else take(p,q)
  }
 }
 const z=t=>!orig()&&st.draft.route[t.ri]?.type==='slide'?st.draft.route[t.ri].z:t.hi[2];
 return {gap:num(gap),from,to,dz:num(z(b)-z(a)),centers:num(Math.hypot(b.center[0]-a.center[0],b.center[1]-a.center[1]))}
}
let ruler=null;
function readRuler(){
 let pair=ruler&&ruler.mode===st.mode?ruler.pair:!orig()&&sel>0?[sel-1,sel]:null;
 if(!pair||pair.some(i=>!Number.isInteger(i)||i<0||i>=scene.lookup.length)||objId>=0)return null;
 const [a,b]=pair.map(i=>scene.brushes[scene.lookup[i]]),m=measure(a,b),label=i=>orig()?i+1:i===0?'起':i===scene.lookup.length-1?'终':i;
 m.title=label(pair[0])+' → '+label(pair[1]);return m
}
function updateRuler(){
 const m=readRuler();$('clearRuler').hidden=!ruler||ruler.mode!==st.mode;
 $('distance').textContent=m?m.title+'　净距 '+m.gap+'　高差 '+(m.dz>0?'+':'')+m.dz+'　中心距 '+m.centers+' u':'先选一块台，按住 Shift 再点另一块台量距。'
}
const routeColors={
 dark:{measure:'#ffde86',measureBg:'#222b30',axis:'#385157',gridMajor:'#27363d',gridMinor:'#1a282e',selectedWorld:'#796044b8',outer:'#42586524',brush:'#2c424bac',selectedEdge:'#ffc678',brushEdge:'#4e657192',teleport:'#8a79fe16',teleportEdge:'#a090d7',path:'#6c8f95',activeEdge:'#ffbe6a',slideEdge:'#92b7fd',doorEdge:'#6acbbb',fixedEdge:'#c5d4d7',active:'#eaa851',slide:'#355277',door:'#23645e',fixed:'#566c75',ring:'#f7c782',activeLabel:'#382513',label:'#f1f8f7',start:'#8fe6b0',finish:'#faac75',scale:'#9bb1b9'},
 light:{measure:'#874500',measureBg:'#fff3d9',axis:'#83afa8',gridMajor:'#c8d9e3',gridMinor:'#e1eaf0',selectedWorld:'#ffd79abc',outer:'#91b3c224',brush:'#b7cfdbac',selectedEdge:'#994a05',brushEdge:'#59809792',teleport:'#8064bb16',teleportEdge:'#774da3',path:'#597886',activeEdge:'#954700',slideEdge:'#355eab',doorEdge:'#00785e',fixedEdge:'#466779',active:'#ffce82',slide:'#b6d2ff',door:'#95dfc9',fixed:'#c2d8e3',ring:'#b35a09',activeLabel:'#382513',label:'#193440',start:'#006748',finish:'#a54b11',scale:'#496674'}
};
function drawRuler(g){
 const pal=uksLightCanvas()?routeColors.light:routeColors.dark;
 const m=readRuler();updateRuler();if(!m||!ruler||ruler.mode!==st.mode)return;
 let [x,y]=worldToScreen(m.from),[X,Y]=worldToScreen(m.to);g.save();g.lineWidth=2.3;g.strokeStyle=pal.measure;g.fillStyle=pal.measure;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke();
 for(let [a,b] of [[x,y],[X,Y]]){g.beginPath();g.arc(a,b,3.5,0,Math.PI*2);g.fill()}
 let t=m.gap+' u',u=(x+X)/2,v=(y+Y)/2-17;g.font='bold 12px Consolas,monospace';const w=g.measureText(t).width+14;
 g.fillStyle=pal.measureBg;g.fillRect(u-w/2,v-10,w,20);g.fillStyle=pal.measure;g.textAlign='center';g.textBaseline='middle';g.fillText(t,u,v);g.restore()
}
$('clearRuler').onclick=()=>{ruler=null;updateRuler();drawPlan()};

function drawPlan(){
 const pal=uksLightCanvas()?routeColors.light:routeColors.dark;
 if(view!=='top'||!scene)return;
 const w=vr.clientWidth,h=vr.clientHeight,d=Math.min(2,devicePixelRatio||1);if(!w||!h)return;
 const rw=Math.round(w*d),rh=Math.round(h*d);
 if(plan.width!==rw||plan.height!==rh){plan.width=rw;plan.height=rh}
 const g=plan.getContext('2d');g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h);
 const draw=(pts,fill,stroke,sw=1)=>{
  if(pts.length<3)return;g.beginPath();pts.forEach((p,i)=>{const [x,y]=worldToScreen(p);i?g.lineTo(x,y):g.moveTo(x,y)});g.closePath();if(fill){g.fillStyle=fill;g.fill()}if(stroke){g.strokeStyle=stroke;g.lineWidth=sw;g.stroke()}
 };
 let step=16;while(step*flat.s<18)step*=2;
 for(let ax=0;ax<2;ax++){
  const dim=ax?h:w,origin=worldToScreen([0,0])[ax],sz=step*flat.s;
  for(let i=Math.floor(-origin/sz);i<=(dim-origin)/sz;i++){g.fillStyle=i===0?pal.axis:i%4===0?pal.gridMajor:pal.gridMinor;const p=Math.round(origin+i*sz);g.fillRect(ax?0:p,ax?p:0,ax?w:1,ax?1:h)}
 }
 if($('showWorld').checked){
  for(const b of [...scene.brushes].filter(b=>b.ri<0&&!skip(b)&&b.cls==='worldspawn').sort((a,b)=>a.hi[2]-b.hi[2])){
   for(let f of b.fs)if(f.n[2]>.05)draw(f.poly,b.id===objId?pal.selectedWorld:b.size[0]*b.size[1]>650000?pal.outer:pal.brush,b.id===objId?pal.selectedEdge:pal.brushEdge)
  }
 }
 if($('showTeleport').checked)for(const b of scene.brushes.filter(b=>b.cls==='trigger_teleport'))for(const f of b.fs)if(f.n[2]>.4)draw(f.poly,pal.teleport,pal.teleportEdge);
 if(!orig()){g.setLineDash([4,4]);g.strokeStyle=pal.path;g.lineWidth=1.5;g.beginPath();st.draft.route.forEach((p,i)=>{const xy=worldToScreen(held&&i===sel?selectBrush().center:[p.x,p.y]);i?g.lineTo(...xy):g.moveTo(...xy)});g.stroke();g.setLineDash([])}
 g.textAlign='center';g.textBaseline='middle';g.font='bold 11px Consolas,monospace';
 for(let [i,id] of scene.lookup.entries()){
  let b=scene.brushes[id],v=selectBrush().id===id,door=b.cls==='func_door',slide=!orig()&&st.draft.route[i].type==='slide';
  const [x,y]=worldToScreen(b.center);
  const color=v?pal.activeEdge:slide?pal.slideEdge:door?pal.doorEdge:pal.fixedEdge;
  for(let f of b.fs)if(f.n[2]>.03)draw(f.poly,v?pal.active:slide?pal.slide:door?pal.door:pal.fixed,color,v?2:1.2);
  if(v){g.strokeStyle=pal.ring;g.lineWidth=1.2;g.beginPath();g.arc(x,y,Math.min(55,Math.max(13,Math.max(b.size[0],b.size[1])*flat.s*.64)),0,Math.PI*2);g.stroke()}
  if($('showLabels').checked&&(v||Math.min(b.size[0],b.size[1])*flat.s>13)){g.fillStyle=v?pal.activeLabel:pal.label;g.fillText(orig()?i+1:i===0?UKSI18N.translate('起'):i===scene.lookup.length-1?UKSI18N.translate('终'):i,x,y)}
 }
 if(orig())for(let b of scene.brushes.filter(x=>x.cls==='func_button')){
  const [x,y]=worldToScreen(b.center);let t=b.label.startsWith('起');g.fillStyle=t?pal.start:pal.finish;g.beginPath();g.arc(x,y,5,0,7);g.fill();g.textAlign='left';g.fillText(t?'START':'END',x+8,y-(t?12:0));g.textAlign='center'
 }
 drawRuler(g);g.fillStyle=pal.scale;g.fillRect(18,h-21,flat.s*step,1.5);g.textAlign='left';g.fillText(step+' u',18,h-32)
}
function hit(p){
 let best=-1,score=Infinity;
 scene.lookup.forEach((id,i)=>{const b=scene.brushes[id],d=Math.hypot(b.center[0]-p[0],b.center[1]-p[1]);if(d<score&&Math.abs(b.center[0]-p[0])<Math.max(b.size[0]/2,8/flat.s)&&Math.abs(b.center[1]-p[1])<Math.max(b.size[1]/2,8/flat.s)){best=i;score=d}});return best
}
// During a drag, change the display copy only. Saving or auto-backup must
// never capture an intermediate pointer position or create extra undo steps.
let routeFrame=0;
function queuePlan(){
 if(!routeFrame)routeFrame=requestAnimationFrame(()=>{routeFrame=0;drawPlan()})
}
function endPlanDrag(commit,e){
 const d=held||pan;if(!d||e&&d.pointerId!==e.pointerId)return;
 const moving=held;held=pan=null;
 plan.style.cursor='';
 if(plan.hasPointerCapture(d.pointerId))plan.releasePointerCapture(d.pointerId);
 if(!moving){if(!commit)flat=d.flat;drawPlan();return}
 if(d.scene!==scene)return;
 scene.brushes[d.base.id]=d.base;
 if(d.base.id!==selectBrush().id){drawPlan();return}
 if(commit&&(d.dx||d.dy)){
  mark();position(d.p.x+d.dx,d.p.y+d.dy,d.p.z);
  say('已移动，回传区和台间衔接请再检查。');if(!refresh())goBackInvalid()
 }else{$('x').value=num(d.p.x);$('y').value=num(d.p.y);drawPlan()}
}
plan.oncontextmenu=e=>e.preventDefault();
plan.onpointerdown=e=>{
 if(held||pan||e.button>2||e.isPrimary===false)return;
 e.preventDefault();plan.focus({preventScroll:true});
 const w=cursorPos(e),id=e.button===0?hit(w):-1;
 if(e.shiftKey&&id>=0&&objId<0&&id!==sel){ruler={mode:st.mode,pair:[sel,id]};drawPlan();say('量的是两块台水平投影的最短净距。高差按顶面计算，草稿滑坡采用中心高度。');return}
 try{plan.setPointerCapture(e.pointerId)}catch{}
 const d={x:e.clientX,y:e.clientY,pointerId:e.pointerId,mask:[1,4,2][e.button]};
 if(id>=0){
  pick(id);held={...d,p:values(),base:selectBrush(),scene,dx:0,dy:0};
  plan.style.cursor='move'
 }else{pan={...d,flat:{...flat}};plan.style.cursor='grabbing'}
};
function movePlanDrag(e){
 const d=held||pan;if(!d||d.pointerId!==e.pointerId)return;
 const x=e.clientX-d.x,y=e.clientY-d.y;
 if(pan){flat.x=pan.flat.x-x/flat.s;flat.y=pan.flat.y+y/flat.s;queuePlan();return}
 if(Math.hypot(x,y)<3&&!d.dx&&!d.dy)return;
 const dx=snap(x/flat.s),dy=snap(-y/flat.s);if(dx===d.dx&&dy===d.dy)return;
 if(d.scene!==scene||d.base.id!==selectBrush().id){endPlanDrag(false,e);return}
 d.dx=dx;d.dy=dy;
 const b=d.base,shift=q=>[q[0]+dx,q[1]+dy,q[2]];
 scene.brushes[b.id]={...b,center:shift(b.center),lo:shift(b.lo),hi:shift(b.hi),fs:b.fs.map(f=>({...f,poly:f.poly.map(shift)}))};
 $('x').value=num(d.p.x+dx);$('y').value=num(d.p.y+dy);queuePlan()
}
plan.onpointermove=e=>{
 const d=held||pan;
 if(d){if(d.pointerId!==e.pointerId)return;if(e.isTrusted&&!(e.buttons&d.mask)){endPlanDrag(false,e);return}movePlanDrag(e)}
 const w=cursorPos(e),i=hit(w);$('hover').textContent='X '+snap(w[0])+'   Y '+snap(w[1])+(i<0?'':'    /    '+(orig()?'移动块 '+(i+1):'点位 '+i))
};
plan.onpointerup=e=>{movePlanDrag(e);endPlanDrag(true,e)};
plan.onpointercancel=plan.onlostpointercapture=e=>endPlanDrag(false,e);
function zoom(amount){if(view==='top'){flat.s=ct(flat.s*amount,.015,12);drawPlan()}else if(view==='three'){cam3.dist=ct(cam3.dist/amount,32,30000);render3()}else{cam.fov=ct(cam.fov/amount,40,110);cam.updateProjectionMatrix();render3()}}
plan.onwheel=e=>{e.preventDefault();if(held||pan)return;let [x,y]=cursorPos(e);flat.s=ct(flat.s*Math.exp(-e.deltaY*.0014),.015,12);let after=cursorPos(e);flat.x+=x-after[0];flat.y+=y-after[1];drawPlan()};
$('zoomOut').onclick=()=>zoom(.8);$('zoomIn').onclick=()=>zoom(1.25);$('fit').onclick=()=>{if(view==='top'){fitPlan();drawPlan()}else show3(true)};$('center').onclick=focusOn;
for(const id of ['showWorld','showLabels','showTeleport'])$(id).onchange=()=>view==='top'?drawPlan():show3(false);
function init3(){
 if(gl)return;
 installRouteFlight();
 gl=new THREE.WebGLRenderer({canvas:$('gl'),antialias:true,alpha:false,preserveDrawingBuffer:true});gl.setPixelRatio(Math.min(1.75,devicePixelRatio||1));gl.outputColorSpace=THREE.SRGBColorSpace;
 stage=new THREE.Scene();stage.background=new THREE.Color(uksLightCanvas()?0xdce7ef:0x22303a);
 stage.add(new THREE.AmbientLight(0xffffff,1.95));const sun=new THREE.DirectionalLight(0xfff4da,2.1);sun.position.set(-400,-500,840);stage.add(sun);
 cam=new THREE.PerspectiveCamera(55,1,1,50000);cam.up.set(0,0,1)
}
let renderedPlate=null,backView='top',savedCamera=null;
function inspectionUI(){
 const on=view==='inspect',p=scene.plate;
 $('seeStamp').textContent=on?'返回编辑':'观察签名';
 $('seeStamp').classList.toggle('on',on);
 $('location').textContent='地板下方 · 正面 −Z · 向上看'+'\n'+p.eye.join('   ');
 if(on){$('hover').textContent='观察视角　/　UKS';$('tips').textContent='拖动转头 · 滚轮缩放 · F 复位 · Esc 返回编辑';}
}
function pointAtSignature(){
 const p=scene.plate;
 cam3={eye:p.eye.slice(),a:Math.PI/2,t:Math.PI/2-.00001};
 cam.fov=2*Math.atan(Math.max(82,143*vr.clientHeight/Math.max(1,vr.clientWidth))*p.scale/(p.center[2]-p.eye[2]))*180/Math.PI
}
function exitInspection(){
 if(view!=='inspect')return;
 switchView(backView);
 if(backView!=='top'&&view===backView&&savedCamera){cam3=savedCamera.pose;cam.fov=savedCamera.fov;render3()}
 savedCamera=null;say('已返回编辑视角，工程未改变。')
}
function syncStamp(){
 const t=scene.plate.texture;
 if(renderedPlate===t)return;
 renderedPlate=t;
 const c=document.createElement('canvas');c.width=t.w;c.height=t.h;c.getContext('2d').putImageData(new ImageData(S.textureRGBA(t),t.w,t.h),0,0);
 textureTable[t.name]=c;
 if(texCache[t.name]){texCache[t.name].dispose();delete texCache[t.name]}
}
$('seeStamp').onclick=()=>{
 if(view==='inspect'){exitInspection();return}
 backView=view;savedCamera=view==='top'?null:{pose:copy(cam3),fov:cam.fov};switchView('inspect');
 if(view==='inspect')say('签名正面朝 −Z。观察点在正下方，面向 +Y 抬头可正读署名。')
};
function matTex(name){
 if(!textureTable[name])return null;
 if(!texCache[name]){const map=new THREE.CanvasTexture(textureTable[name]);map.wrapS=map.wrapT=THREE.RepeatWrapping;map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;texCache[name]=map}return texCache[name]
}
function show3(reset){
 if(view==='top')return;
 init3();
 if(meshGroup){stage.remove(meshGroup);meshGroup.traverse(m=>{m.geometry?.dispose();m.material?.dispose()})}
 meshGroup=new THREE.Group();stage.add(meshGroup);
 const chosen=selectBrush();
 for(const b of (view==='inspect'?scene.plate.shapes:scene.brushes)){
  const tele=b.cls==='trigger_teleport';if(!b.signature&&(skip(b)||tele&&!$('showTeleport').checked||b.ri<0&&b.cls==='worldspawn'&&!$('showWorld').checked))continue;
  const active=chosen.id===b.id&&view!=='first';
  for(const [i,f] of b.fs.entries()){
   if(f.poly.length<3||f.tex==='SKY'||f.tex==='NULL')continue;
   const vs=[],uv=[],a=f.axes,renderName=f.tex;
   for(let j=1;j<f.poly.length-1;j++)for(let p of [f.poly[0],f.poly[j],f.poly[j+1]]){
    vs.push(...p);const t=textureTable[renderName];uv.push((vec.dot(p,a.slice(0,3))/a[9]+a[3])/(t?.width||128),1-(vec.dot(p,a.slice(4,7))/a[10]+a[7])/(t?.height||128))
   }
   const geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.Float32BufferAttribute(vs,3));geom.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geom.computeVertexNormals();
   const mat=renderName===S.MARK?new THREE.MeshBasicMaterial({map:matTex(renderName)}):new THREE.MeshLambertMaterial({map:matTex(renderName),emissive:active&&i===faceId?0x593b08:active?0x302106:0x030504,transparent:tele,opacity:tele?.28:1,depthWrite:!tele});
   const mesh=new THREE.Mesh(geom,mat);mesh.userData={id:b.id,fi:i,tele};meshGroup.add(mesh);
   if(active){const g=new THREE.BufferGeometry().setFromPoints(f.poly.map(p=>new THREE.Vector3(...p)));meshGroup.add(new THREE.LineLoop(g,new THREE.LineBasicMaterial({color:0xffba50,depthTest:false,transparent:true,opacity:.9})))}
  }
 }
 if(view==='inspect'){if(reset||cam3.eye?.join(',')!==scene.plate.eye.join(','))pointAtSignature()}else if(reset){
  cam.fov=view==='first'?86:48;
  if(view==='first'){
   let i=chosen.ri<0?0:chosen.ri,b=scene.brushes[scene.lookup[i]],v=scene.brushes[scene.lookup[Math.min(scene.lookup.length-1,i+1)]];
   let eye=[b.center[0],b.center[1],b.hi[2]+64],diff=S.sub(v.center,b.center);
   cam3={eye,a:Math.atan2(diff[1],diff[0]),t:-.28};
   if(orig()&&i===0){const spawn=scene.entities.find(e=>e.attrs.classname==='info_player_start').attrs;cam3.eye=spawn.origin.split(' ').map(Number);cam3.eye[2]+=28;cam3.a=-Math.PI/2;cam3.t=-.18}
  }else{
   let [[x,X],[y,Y]]=limits(),zs=scene.lookup.map(n=>scene.brushes[n].hi[2]);cam3={a:-1.19,t:1.04,center:[(x+X)/2,(y+Y)/2,(Math.min(...zs)+Math.max(...zs))/2],dist:Math.max(400,(orig()?2.06:1.91)*Math.max(Y-y,(X-x)*vr.clientHeight/vr.clientWidth))}
  }
 }
 render3()
}
function render3(){
 if(!gl||view==='top')return;
 const w=vr.clientWidth,h=vr.clientHeight,ratio=gl.getPixelRatio();if(!w||!h)return;
 if(gl.domElement.width!==Math.floor(w*ratio)||gl.domElement.height!==Math.floor(h*ratio))gl.setSize(w,h,false);
 cam.aspect=w/h;cam.updateProjectionMatrix();
 const {a,t,dist,center,eye}=cam3,d=[Math.cos(a)*Math.cos(t),Math.sin(a)*Math.cos(t),Math.sin(t)];
 if(view==='first'||view==='inspect'){cam.position.set(...eye);cam.lookAt(...S.add(eye,d))}
 else{cam.position.set(...S.add(center,d.map(x=>x*dist)));cam.lookAt(...center)}
 gl.render(stage,cam)
}
window.addEventListener('uks-language-change',()=>{if(!$('classic').hidden&&view==='top')drawPlan()});
window.addEventListener('uks-theme',()=>{
 if(stage?.background)stage.background.setHex(uksLightCanvas()?0xdce7ef:0x22303a);
 if(!$('classic').hidden){if(view==='top')drawPlan();else render3()}
});
function switchView(v){
 stopRouteInput();
 view=v;plan.hidden=v!=='top';$('gl').hidden=v==='top';for(let id of ['top','three','first'])$(id).classList.toggle('on',v===id);
 sync();if(view==='top'){drawPlan();return}
 try{show3(true)}catch(e){view='top';plan.hidden=false;$('gl').hidden=true;switchView('top');say('三维视口未能启用 WebGL。请检查显卡驱动和硬件加速。仍可使用俯视编辑。',true)}
}
for(let v of ['top','three','first'])$(v).onclick=()=>switchView(v);
let orbit=null,routeFlight=null;
const renderCanvas=$('gl');
function clearRouteOrbit(){
 const o=orbit;orbit=null;
 if(o&&renderCanvas.hasPointerCapture(o.id))renderCanvas.releasePointerCapture(o.id)
}
function stopRouteInput(){
 routeFlight?.stop();clearRouteOrbit();endPlanDrag(false)
}
function installRouteFlight(){
 if(routeFlight||!window.uksBindFlight)return;
 // Orbit cameras point from eye to centre. A first-person camera stores eye
 // and its forward angles, so use a virtual pivot 128 units in front of it.
 routeFlight=window.uksBindFlight({
  canvas:renderCanvas,pane:vr,button:$('routeFly'),hint:$('hover'),
  available:()=>!!gl&&!$('classic').hidden&&(view==='three'||view==='first'),
  canWalk:()=>view==='first'&&!orbit,
  getPose(){
   if(view==='three')return {center:cam3.center.slice(),angle:cam3.a,pitch:cam3.t,dist:cam3.dist};
   const {eye,a,t}=cam3,dist=128,c=Math.cos(t)*dist;
   return {center:S.add(eye,[Math.cos(a)*c,Math.sin(a)*c,Math.sin(t)*dist]),angle:a+Math.PI,pitch:-t,dist}
  },
  setPose({center,angle,pitch,dist}){
   if(view==='three')cam3={center:center.slice(),a:angle,t:pitch,dist};
   else if(view==='first'){
    const c=Math.cos(pitch)*dist;
    cam3={eye:S.add(center,[Math.cos(angle)*c,Math.sin(angle)*c,Math.sin(pitch)*dist]),a:angle-Math.PI,t:-pitch}
   }
  },
  render:render3,cancelDrag:clearRouteOrbit
 })
}
window.addEventListener('blur',stopRouteInput);
window.addEventListener('pagehide',stopRouteInput);
document.addEventListener('focusin',e=>{if(e.target.closest?.('dialog'))stopRouteInput()});
// Forward cross-pane events in hosts that cannot capture a pointer.
for(const type of ['pointermove','pointerup','pointercancel'])window.addEventListener(type,e=>{
 const target=(held||pan)?.pointerId===e.pointerId?plan:orbit?.id===e.pointerId?renderCanvas:null;
 if(target&&target!==e.target){e.stopPropagation();target['on'+type](e)}
},true);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopRouteInput()});
new MutationObserver(()=>{if($('classic').hidden)stopRouteInput()}).observe($('classic'),{attributes:true,attributeFilter:['hidden']});
renderCanvas.oncontextmenu=e=>e.preventDefault();
renderCanvas.onpointerdown=e=>{
 if(routeFlight?.active||e.button===2&&view!=='inspect'||e.button>2||orbit||e.isPrimary===false)return;
 e.preventDefault();renderCanvas.focus({preventScroll:true});try{renderCanvas.setPointerCapture(e.pointerId)}catch{}
 orbit={id:e.pointerId,xy:local(e),old:copy(cam3),btn:e.button,mask:[1,4,2][e.button]}
};
renderCanvas.onpointermove=e=>{
 if(!orbit||e.pointerId!==orbit.id||routeFlight?.active)return;
 if(e.isTrusted&&!(e.buttons&orbit.mask)){clearRouteOrbit();return}
 const [dx,dy]=S.sub(local(e),orbit.xy),o=orbit.old;
 if(orbit.btn===1&&view!=='inspect'){
  const s=2*(o.dist||128)*Math.tan(cam.fov*Math.PI/360)/Math.max(vr.clientHeight,1),m=cam.matrixWorld.elements;
  const key=view==='three'?'center':'eye';
  cam3[key]=o[key].map((q,i)=>q+(-dx*m[i]+dy*m[i+4])*s)
 }else{cam3.a=o.a-dx*.007;cam3.t=ct(o.t+dy*(view!=='three'?-.005:.006),view==='inspect'?-1.57078:-1.55,view==='inspect'?1.57078:1.55)}
 render3()
};
renderCanvas.onpointerup=e=>{
 if(!orbit||e.pointerId!==orbit.id||routeFlight?.active)return;
 let [x,y]=local(e);const moved=Math.hypot(...S.sub([x,y],orbit.xy))>4;clearRouteOrbit();if(moved||e.button!==0||view!=='three')return;
 let ray=new THREE.Raycaster();ray.setFromCamera({x:x/vr.clientWidth*2-1,y:1-y/vr.clientHeight*2},cam);
 let best=ray.intersectObjects(meshGroup.children.filter(t=>t.isMesh&&!t.userData.tele)).find(h=>orig()||scene.brushes[h.object.userData.id].ri>=0);
 if(!best)return;const {id,fi}=best.object.userData,b=scene.brushes[id];if(b.ri>=0){sel=b.ri;objId=-1}else objId=b.id;
 faceId=fi;sync();show3(false)
};
renderCanvas.onpointercancel=renderCanvas.onlostpointercapture=e=>{if(orbit?.id===e.pointerId)clearRouteOrbit()};
renderCanvas.onwheel=e=>{e.preventDefault();if(!routeFlight?.active&&!orbit)zoom(Math.exp(-e.deltaY*.0014))};
renderCanvas.ondblclick=e=>!routeFlight?.active&&e.button===0&&view==='three'&&focusOn();
document.addEventListener('keydown',e=>{
 if($('classic').hidden||uksModalKey(e)||e.defaultPrevented||e.isComposing)return;
 if(held||pan||orbit){
  if(e.key==='Escape'){e.preventDefault();stopRouteInput()}
  if(!['Shift','Control','Meta','Alt'].includes(e.key))e.preventDefault();
  return
 }
 if((e.metaKey||e.ctrlKey)&&UKSPrefs.shortcut(e)==='s'){e.preventDefault();$('save').click();return}
 if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
 const k=UKSPrefs.shortcut(e);if((e.metaKey||e.ctrlKey)&&k==='z'){e.preventDefault();travel(!e.shiftKey);return}
 if(k==='f'){focusOn();return}
 if(view==='inspect'){if(k==='escape')exitInspection();return}
 if(routeFlight?.active)return;
 if(k.startsWith('arrow')&&objId<0){
  e.preventDefault();let p=values(),n=+$('snap').value;mark();position(p.x+(k==='arrowleft'?-n:k==='arrowright'?n:0),p.y+(k==='arrowdown'?-n:k==='arrowup'?n:0),p.z);say('已按网格微调。');if(!refresh())goBackInvalid()
 }
});
const ref=$('ref'),drop=$('drop');
function paintRef(){
 if(!photo)return;const c=ref.getContext('2d');c.drawImage(photo,0,0,ref.width,ref.height);
 const size=ct(ref.width/34,5,25);
 for(let i=0;i<inks.length;i++){const [x,y]=inks[i];
 if(i){c.beginPath();c.moveTo(...inks[i-1]);c.lineTo(x,y);c.strokeStyle='#ffd482';c.lineWidth=size*.22;c.stroke()}
 c.beginPath();c.arc(x,y,size,0,Math.PI*2);c.fillStyle=i===0?'#76e9ad':i===inks.length-1?'#ffbe78':'#d3f9ef';c.fill();c.strokeStyle='#142f33';c.lineWidth=1.5;c.stroke();c.fillStyle='#102a29';c.textAlign='center';c.textBaseline='middle';c.font='bold '+Math.round(size*1.12)+'px sans-serif';c.fillText(i,x,y)}
 $('dots').textContent=inks.length+' 个点';$('trace').disabled=inks.length<3;$('back').disabled=!inks.length
}
async function openPic(file){
 if(!file)return;
 if(!/^image\/(png|jpeg|webp)$/.test(file.type)||file.size>24000000){say('请选小于 24 MB 的 JPG、PNG 或 WebP。',true);return}
 try{
 const img=await createImageBitmap(file),scale=Math.min(1,1000/Math.max(img.width,img.height));if(!img.width||!img.height)throw Error();
 photo=document.createElement('canvas');ref.width=photo.width=Math.max(1,Math.round(img.width*scale));ref.height=photo.height=Math.max(1,Math.round(img.height*scale));photo.getContext('2d').drawImage(img,0,0,photo.width,photo.height);img.close();
 inks=[];$('intro').hidden=true;ref.hidden=false;drop.classList.add('loaded');$('imgUI').hidden=false;paintRef();say('已载入参考图。可在图中按行进顺序点选，或识别红色标点。')
 }catch{say('图片解码失败。',true)}
}
bindImagePicker172($('picture'),'image',files=>openPic(files[0]),e=>say(e.message,true));$('replace').onclick=()=>$('picture').click();
drop.onclick=e=>{if(!photo){$('picture').click();return}if(e.target!==ref)return;
 const box=ref.getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top,r=Math.min(box.width/ref.width,box.height/ref.height),u=(x-(box.width-ref.width*r)/2)/r,v=(y-(box.height-ref.height*r)/2)/r;
 if(u<0||v<0||u>ref.width||v>ref.height)return;
 if(inks.length>=42){say('当前草稿最多支持 40 个中间台。',true);return}inks.push([u,v]);paintRef()
};
drop.ondragover=e=>e.preventDefault();drop.ondrop=e=>{e.preventDefault();openPic(e.dataTransfer.files[0])};drop.onkeydown=e=>{if(e.key==='Enter')$('picture').click()};
$('back').onclick=()=>{inks.pop();paintRef()};$('clearDots').onclick=()=>{inks=[];paintRef()};
function detectRed(data,w,h){
 const seen=new Uint8Array(w*h),arr=[],red=i=>data[i*4+3]>100&&data[i*4]>172&&data[i*4+1]<104&&data[i*4+2]<108;
 for(let i=0;i<w*h;i++)if(!seen[i]&&red(i)){
  let q=[i],x=0,y=0,minx=w,miny=h,maxx=0,maxy=0;seen[i]=1;
  for(let j=0;j<q.length;j++){
   const u=q[j],a=u%w,b=Math.floor(u/w);x+=a;y+=b;minx=Math.min(a,minx);maxx=Math.max(a,maxx);miny=Math.min(b,miny);maxy=Math.max(b,maxy);
   for(let n of [u-1,u+1,u-w,u+w])if(n>=0&&n<w*h&&Math.abs(n%w-a)<=1&&!seen[n]&&red(n)){seen[n]=1;q.push(n)}
  }
  const dx=maxx-minx+1,dy=maxy-miny+1;if(q.length>=9&&q.length<w*h*.04&&dx/dy>.52&&dx/dy<1.9&&q.length/(dx*dy)>.42)arr.push([x/q.length,y/q.length])
 }
 return arr.sort((a,b)=>a[0]-b[0])
}
$('auto').onclick=()=>{
 const a=detectRed(photo.getContext('2d').getImageData(0,0,ref.width,ref.height).data,ref.width,ref.height);
 if(a.length<3||a.length>42){say('找到 '+a.length+' 个候选红点。请用简洁红点图，或按行进顺序手工点选 3–42 个点。',true);return}inks=a;paintRef();say('已按 X 从小到大排列 '+inks.length+' 个点，请确认顺序后按点排台。')
};
$('trace').onclick=()=>{if(inks.length<3)return;const m=ct(+$('span').value,512,6400)/ref.width;generate(inks.map(([x,y])=>[snap((x-ref.width/2)*m),snap((ref.height/2-y)*m)]))};
$('imgWall').onclick=()=>{
 const ctx=photo.getContext('2d'),w=photo.width,h=photo.height,data=ctx.getImageData(0,0,w,h).data;
 let rgb=[0,0,0],n=0,values=[];
 for(let j=0;j<5;j++)for(let i=0;i<23;i++){
  let total=0,c=0;for(let v=Math.floor(j*h/5);v<Math.max(Math.floor(j*h/5)+1,Math.floor((j+1)*h/5));v++)for(let u=Math.floor(i*w/23);u<Math.max(Math.floor(i*w/23)+1,Math.floor((i+1)*w/23));u++){
    let idx=(v*w+u)*4;if(data[idx+3]<50)continue;total+=.25*data[idx]+.65*data[idx+1]+.1*data[idx+2];c++;for(let k=0;k<3;k++)rgb[k]+=data[idx+k];n++
  }values[(4-j)*23+i]=c?total/c/255:.5
 }
 if(!n){say('参考图没有可读的颜色。',true);return}
 const max=Math.max(...values),min=Math.min(...values);mark();st.ridges=values.map(v=>max-min<.02?.5:(v-min)/(max-min));st.rgb=rgb.map(c=>ct(Math.round(c/n),44,218));
 st.draft.rock=true;st.draft.wall='UB_TINT';st.mode='draft';sel=1;objId=faceId=-1;
 if(!refresh(true)){goBackInvalid();return}switchView('three');say('已用参考图的明暗分布生成背墙，用平均色生成 UB_TINT 材质。原图路线保持不变。')
};
$('makeTex').onclick=()=>{
 if(!photo)return;
 try{
  const c=document.createElement('canvas');c.width=c.height=256;
  const g=c.getContext('2d'),s=Math.min(photo.width,photo.height),mirror=$('mirror').checked,n=mirror?128:256;
  g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
  for(let x=0;x<(mirror?2:1);x++)for(let y=0;y<(mirror?2:1);y++){
   g.setTransform(x?-1:1,0,0,y?-1:1,x*256,y*256);
   g.drawImage(photo,(photo.width-s)/2,(photo.height-s)/2,s,s,0,0,n,n)
  }
  const data=S.indexPhoto(g.getImageData(0,0,256,256).data);mark();st.tile=data;refresh();
  say('已制作 UB_PHOTO，含 4 级纹理。点击左栏“贴到所选顶面”，或在右边选择墙面、侧面、单面。')
 }catch(e){say(e.message,true)}
};
$('applyTex').onclick=()=>{if(st.tile){$('tex1').value='UB_PHOTO';texture('tex1')}};
function saveBlob(name,raw){
 if(window.uksDesktop){
  const data=raw instanceof Blob?raw:new Blob([raw]);
  return data.arrayBuffer().then(buf=>window.uksDesktop.save(name,new Uint8Array(buf))).then(r=>{
   if(r.error)throw Error(r.error);return !!r.ok
  }).catch(e=>{alert(UKSI18N.message('保存失败。{0}',UKSI18N.translate(e.message||'请确认文件夹可写。')));return false})
 }
 const a=document.createElement('a'),url=URL.createObjectURL(raw instanceof Blob?raw:new Blob([raw],{type:'application/octet-stream'}));a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);return true
}
function project(){return JSON.stringify({...st,editor:S.credit,prompt:UKSI18N.exampleSource($('prompt'))},null,2)}
const mapText=()=>scene.text.replace(/\r?\n/g,'\r\n');
const fileBase=()=>orig()?'lidu_edit':'route_draft';
$('save').onclick=async()=>{
 const snapshot=project(),saved=await saveBlob(fileBase()+'.json',snapshot);
 if(saved){window.UKS?.Backup.savedRoute(snapshot);say('已保存路线工程。下次用“打开工程”载入。')}
 else say('已取消或未完成保存。')
};
$('export').onclick=async()=>{
 if(!valid)return;const name=fileBase();
 if(await saveBlob(name+'.zip',S.zip({[name+'.map']:mapText(),'studio.wad':S.mapWad(st,scene),[name+'.json']:project()})))say('已导出带 UKS 隐藏签名的 MAP、配套 WAD 和工程 JSON。解压到同一目录后再编译。')
};
function verify(st0){
 if(st0?.mode==='original'&&!old.brushes.length)throw Error('这份旧工程依赖个人底图。请先在三视图中载入单独交付的原图工程。');
 const f=Number.isFinite,good=(v,a,b)=>f(v)&&v>=a&&v<=b,fail=()=>{throw Error('工程格式或参数不受支持。请使用 Unbobo KZ Studio 保存的 JSON。')};
 if(st0?.version!==1||!['draft','original'].includes(st0.mode)||typeof st0.prompt!=='string'||st0.prompt.length>4000||!Array.isArray(st0.rgb)||st0.rgb.length!==3||st0.rgb.some(x=>!good(x,0,255))||!st0.edits||!st0.draft||!Array.isArray(st0.draft.route)||st0.draft.route.length<3||st0.draft.route.length>42)fail();
 if(st0.tile!=null){if(typeof st0.tile!=='string'||st0.tile.length>120000||!st0.tile)fail();S.photoTexture(st0.tile)}
 if(st0.ridges&&(!Array.isArray(st0.ridges)||st0.ridges.length!==115||st0.ridges.some(v=>!good(v,0,1))))fail();
 for(const [key,a]of Object.entries(st0.edits)){
  if(!/^\d+$/.test(key)||!old.brushes[key]||typeof a!=='object'||a===null)fail();
  for(let k of ['move','factor'])if(a[k]&&(!Array.isArray(a[k])||a[k].length!==3||a[k].some(v=>!good(v,k==='move'?-8192:.0001,k==='move'?8192:500))))fail();
  for(let k of ['speed','wait','lip'])if(a[k]!=null&&!good(a[k],-256,2000))fail();
  if(a.surfaces&&Object.values(a.surfaces).some(t=>!palette.includes(t)))fail()
 }
 st0.draft.route.forEach((a,i)=>{if(!a||!['x','y','z'].every(k=>good(a[k],-4095,4095))||!['w','h','d'].every(k=>good(a[k],4,1024))||!['wait','speed','lip'].every(k=>good(a[k],-256,2000))||!palette.includes(a.top)||!palette.includes(a.side)||!(i===0?a.type==='start':i===st0.draft.route.length-1?a.type==='end':['stand','bhop','slide'].includes(a.type)))fail()});
 if(!palette.includes(st0.draft.floor)||!palette.includes(st0.draft.wall))fail();
 if(st0.mode==='original')S.rebuild({...st0,mode:'draft'});S.rebuild(st0);return st0
}
$('load').onclick=()=>$('json').click();$('json').onchange=async e=>{
 try{let f=e.target.files[0];if(!f)return;if(f.size>1500000)throw Error('请选择本工具导出的工程 JSON。');
 const next=verify(JSON.parse(await f.text()));mark();ruler=null;st=next;sel=0;faceId=objId=-1;UKSI18N.userValue($('prompt'),st.prompt);spec();say('已打开 '+f.name);refresh(true)}catch(e){say(e.message,true)}e.target.value=''
};
function editorFetch(path,options){
 return window.UKSWebView?.request(path,options)??fetch(path,options);
}
async function api(path,data={}){
 const res=await editorFetch(path,{method:'POST',headers:{'Content-Type':'application/json','X-UKS':'local'},body:JSON.stringify(data),credentials:'omit'});if(!res.ok)throw Error('接口未连接。请从 Windows 版程序重新打开。');return res.json()
}
let statusRevision=0;
async function status(){
 if(window.UKS?.BuildView?.busy)return;
 const revision=++statusRevision;
 let state=null;
 if(host)try{const r=await api('status');if(typeof r.ready==='boolean')state=r}catch{}
 if(window.UKS?.BuildView?.busy||revision!==statusRevision)return;
 features=state;
 const compilerName=features?.source==='embedded'?'内置 VHLT':'外部 VHLT';
 $('runtime').textContent=features?features.ready?'●　'+compilerName+' 已就绪':'●　本机已连接 · 可在设置中配置 VHLT':'●　离线编辑模式';
 const paths=$('paths'),value=path=>{
  if(!path)return '未配置';
  const span=UKSI18N.protect(document.createElement('span'));span.textContent=path;return span
 };
 if(features)paths.replaceChildren('VHLT   ',value(features.tools),'　'+(features.ready?'✓':features.tools?'需要检查':''),'\nMAPS   ',value(features.maps),'　'+(features.game?'✓':'未找到 maps 目录'));
 else paths.textContent='未连接本机服务。请保存工程后重新打开 UKS.exe。';
 $('buildInfo').textContent=features?(features.ready?compilerName+' 已就绪。BSP 会保存在程序旁的 builds 文件夹中。':features.source==='none'?'生成 BSP 需要配置外部 VHLT。已有工具包可以直接选择目录。':features.Detail||'请检查 VHLT 目录。'):'当前没有连接本机服务。可以导出 MAP 与 WAD，稍后再编译。';
 $('buildControls').hidden=!features;$('compile').disabled=$('buildFilePick').disabled=!features?.ready;$('install').disabled=!features?.game;if(!$('install').dataset.changed||!features?.game)$('install').checked=!!features?.game;
 window.UKSCompiler?.render(features)
}
$('test').onclick=()=>window.UKS.BuildView.openBuild();
$('refresh').onclick=status;$('close').onclick=()=>$('build').close();
$('compile').onclick=()=>window.UKS.BuildView.compile();
$('launch').onclick=async()=>{try{const r=await api('launch',{Name:last});$('report').append('\n',r.Detail)}catch{$('report').append('\n请手动在游戏控制台输入 map '+last)}};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText('map '+last);$('copy').textContent='已复制';setTimeout(()=>$('copy').textContent='复制换图命令',1800)}catch{$('report').append('\n请直接复制：map '+last)}};
new ResizeObserver(()=>{if(scene){if(view==='top')drawPlan();else render3()}}).observe(vr);
refresh(true);switchView('top');status();say('在左侧生成路线，调整跳台后点“送入三视图”继续编辑。');
let queued=null;
function batchParse(text){
 let s=UKSCommands.batch(text).toUpperCase().replace(/\s+/g,''),m=s.match(/第?(\d+)(?:[号块台跳个]*?(?:到|至|–|~|—|-|～)第?(\d+))?/);
 if(!m)throw Error('请指定移动块编号，例如“第 1 到 7 块，右移 16”。');
 let first=+m[1],last=m[2]?+m[2]:first,limit=orig()?scene.lookup.length:scene.lookup.length-2;
 if(first<1||first>last||last>limit)throw Error('当前允许的中间台编号为 1–'+limit+'。');
 const offsets=[0,0,0],rules=[[/右移|向右|X\+/,0,1],[/左移|向左|X-/,0,-1],[/前移|向前|Y\+/,1,1],[/后移|向后|Y-/,1,-1],[/抬高|升高|上移|上升|向上|Z\+/,2,1],[/降低|下降|下移|向下|Z-/,2,-1]];
 for(const [re,k,dir] of rules){let f=s.match(new RegExp('(?:'+re.source+')(?:移动|移)?([0-9]+)'));if(f)offsets[k]+=dir*+f[1]}
 const tex=s.match(/(?:顶面|台面)(?:贴图|纹理)?(?:改成|换成|改为|设为|=|：|:)?([A-Z0-9_+-]+)/)?.[1];
 if(tex&&(!palette.includes(tex)||(tex==='UB_PHOTO'&&!st.tile)))throw Error('没有这张纹理。请使用右侧下拉框中的贴图名。');
 if(!tex&&!offsets.some(Boolean))throw Error('没有识别到位移或顶面材质。例：第 1 到 3 块，抬高 8，顶面 KB_TILE。');
 if(offsets.some(v=>Math.abs(v)>2048))throw Error('单次移动上限为 2048 u。');
 return {first,last,offsets,tex}
}
function resetBatch(){queued=null;$('batch').textContent='预览改动';$('batchHint').textContent='左右对应 X，前后对应 Y，升降对应 Z。可整批撤销。'}
$('command').oninput=resetBatch;
$('batch').onclick=()=>{
 try{
 const spec=batchParse($('command').value),{first,last,offsets,tex}=spec;
 const key=JSON.stringify([spec,st]);if(queued!==key){queued=key;$('batch').textContent='应用到 '+(last-first+1)+' 块';$('batchHint').textContent='编号 '+first+'–'+last+'　位移 XYZ = '+offsets.join(' / ')+' u'+(tex?'　顶面 '+tex:'');return}
 const edits=copy(st);for(let i=first;i<=last;i++){
  if(orig()){
   const id=scene.lookup[i-1],b=old.brushes[id],ed=edits.edits[id]??={};ed.move=S.add(ed.move||[0,0,0],offsets);
   if(tex){ed.surfaces??={};b.fs.forEach((f,j)=>{if(f.n[2]>.1)ed.surfaces[j]=tex})}
  }else{
   const p=edits.draft.route[i];p.x+=offsets[0];p.y+=offsets[1];p.z+=offsets[2];if(tex)p.top=tex
  }
 }
 const preview=S.rebuild(edits);if(preview.brushes.some(b=>[...b.hi,...b.lo].some(t=>Math.abs(t)>4095)))throw Error('批量调整会越界，未应用。');
 mark();st=edits;objId=faceId=-1;sel=orig()?first-1:first;resetBatch();say('已修改 '+(last-first+1)+' 个移动块或跳台，Ctrl+Z 可整批恢复。');refresh();
 }catch(e){resetBatch();say(e.message,true)}
};
