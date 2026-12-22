// The studio queue owns only temporary image data. A single editor transaction
// commits checked, round-tripped MIPTEX records to the document.
const TextureLabUI=(()=>{
 'use strict';
 const x=k=>b('tx'+k),dialog=x('Dialog'),L=TexLab,F=TexSet,limit=32;
 const labels={brick:'砖墙',stone:'岩石',wood:'木材',metal:'金属',concrete:'混凝土',tile:'地砖',ground:'地表',pad:'跳台',other:'其他'};
 const defaults=()=>({width:256,height:256,fit:'cover',seam:'blend',strength:100});
 const byKey={Width:'width',Height:'height',Fit:'fit',Seam:'seam',Strength:'strength'};
 let list=[],current=null,family=false,cropping=false,reference=null,refPixels=null;
 let ticket=0,task='',failures=[],notice='',warning='',timer=0,dragBox=null;
 const picks=()=>list.filter(row=>row.checked);
 const online=()=>x('Engine').value==='online';
 const roles=()=>F.roles.filter(r=>x('Roles').querySelector('[value="'+r.id+'"]').checked);
 const setting=()=>JSON.stringify([online(),x('Prompt').value,x('Seed').value,roles().map(r=>r.id),AISettings.stamp().revision]);
 const later=()=>new Promise(done=>setTimeout(done,8));
 const hide=(keys,flag)=>keys.split(' ').forEach(k=>x(k).hidden=!!flag);
 const lock=(keys,flag)=>keys.split(' ').forEach(k=>x(k).disabled=!!flag);
 function say(text='',problem=''){notice=text;warning=problem;update()}
 function wrap(fn){return async(...args)=>{try{await fn(...args)}catch(e){say('',e.message||'处理失败，请重新选择图片。')}}}
 function prefix(){
  const p=x('Prefix').value.trim().toUpperCase();
  if(!/^[A-Z0-9][A-Z0-9_]{0,9}$/.test(p)||!L.validName(p+'_01'))bad('前缀请用 1–10 位字母、数字或下划线，以字母或数字开头，避开工具纹理名。');
  return p
 }
 function available(except=[]){
  const names=new Set(texNames());names.add(S.MARK);
  for(const r of list)if(!except.includes(r))names.add(r.name);
  return names
 }
 function nameFor(category){return L.autoName(prefix(),category,available())}
 function problem(){
  const used=new Set();let problem='';
  for(const r of list){
   let why='';
   if(!L.validName(r.name))why='名称须为 1–15 位字母、数字或下划线，请避开工具纹理和署名。';
   else if(used.has(r.name))why='列表重名。请修改名称，或使用自动命名。';
   if(r.checked){used.add(r.name);if(why&&!problem)problem=why}
   r.el.classList.toggle('invalid',!!why&&r.checked)
  }
  return problem
 }
 function update(){
  const busy=!!task,r=current,selected=picks(),count=selected.length,cloud=online(),roleCount=roles().length;
  x('Batch').classList.toggle('active',!family);x('Set').classList.toggle('active',family);
  x('Batch').setAttribute('aria-pressed',String(!family));x('Set').setAttribute('aria-pressed',String(family));
  x('Options').hidden=family;x('Family').hidden=!family;
  x('Count').textContent='勾选 '+count+' / '+list.length;
  x('Export').textContent='导出 WAD'+(count?' ('+count+')':'');
  x('Add').textContent='加入材质库'+(count?' ('+count+')':'');
  x('Select').checked=count>0&&count===list.length;x('Select').indeterminate=count>0&&count<list.length;
  x('Power').hidden=x('Seam').value!=='blend';x('Percent').value=x('Strength').value+'%';
  x('Crop').textContent=cropping?'查看成品':'框选取材';x('Crop').classList.toggle('active',cropping);
  x('Reset').hidden=!r?.crop||family;x('Crop').hidden=family;x('Edit').hidden=!family||!r;
  x('Caption').textContent=cropping?'原图':r?(family?'预览 · ':'正在编辑 · ')+r.name:family?'材质示意':'图片取材';
  x('Caption').title=r?.sourceLabel||'';
  x('Clone').title='保留现有结果并在同一原图上重新框选';
  x('Dismiss').textContent=task==='generate'?'停止生成':'停止';
  x('Empty').hidden=!!r||family;x('Demo').hidden=!!r||!family;
  x('Preview').hidden=!r||cropping;x('Source').hidden=!r||!cropping;
  x('Drop').classList.toggle('loaded',!!r);
  if(!r)x('Info').textContent=family?'风格预览由本机生成，不调用 API。':'选择图片后可框选区域，或直接转换整张图。';
  else if(cropping)x('Info').textContent='在图上拖出矩形，松开后预览。可用「再取一块」保留多个区域。';
  else x('Info').textContent=r.texture.w+' × '+r.texture.h+' px　·　对边色差 '+r.before.toFixed(1)+' → '+r.after.toFixed(1);
  x('Info').title='对边色差为左右和上下边缘的平均 RGB 差值，数值越小颜色越接近。请用平铺预览检查图案是否自然。';
  x('RefThumb').hidden=x('RefClear').hidden=!reference;x('RefPick').textContent=reference?'换图':'选择参考图';
  hide('API',!cloud);hide('SeedLabel',cloud);x('Engine').options[1].textContent=AISettings.name('image')+' · API';
  x('Privacy').textContent=cloud?(!AISettings.ready('image')?'请先配置图像 API。':reference&&AISettings.noImageRef()?'MiniMax 仅支持文生图，请清除参考图或更换平台。':
   '确认后按用途逐张发送风格描述'+(reference?'和裁切后的参考图':'')+'。'+apiPricing):'本机按描述和种子生成，参考图用于提取配色。可输入两组 #RRGGBB 指定主色和辅色。';
  x('Generate').textContent=task==='generate'?'生成中…':'生成 '+roleCount+' 张纹理';
  x('Retry').hidden=!failures.length||busy;
  x('Retry').textContent='重试失败项 · '+failures.length+' 张';
  x('AllRoles').textContent=roleCount===F.roles.length?'取消全选':'全部选择';
  x('Dismiss').hidden=!busy||task==='save';
  lock('Single Batch Set Pick Current Prompt Engine RefPick RefClear API Seed AllRoles Prefix Retry',busy);
  lock('Pick Current',busy||list.length>=limit);lock('Select Clear',busy||!list.length);
  lock('Width Height Fit Seam Strength Category Name Crop Remove RefUse Reset Edit',busy||!r);
  lock('Auto',busy||!count);lock('AllApply',busy||list.length<2);lock('Repeat',!r||cropping);
  lock('Clone',!r||busy||list.length>=limit);
  lock('Generate',busy||!roleCount||!x('Prompt').value.trim()||list.length+roleCount>limit||(cloud&&(!AISettings.ready('image')||!!reference&&AISettings.noImageRef())));
  for(const c of x('Roles').querySelectorAll('input'))c.disabled=busy;
  for(const row of list){
   row.el.classList.toggle('current',row===r);row.check.checked=row.checked;row.check.disabled=row.button.disabled=busy;
   row.title.textContent=row.name||'尚未命名';
   row.button.setAttribute('aria-current',String(row===r));
   row.check.setAttribute('aria-label','导出或加入 '+(row.name||row.sourceLabel));
   row.detail.textContent=labels[row.category]+' · '+row.texture.w+' × '+row.texture.h
  }
  const invalid=problem(),conflict=selected.find(row=>material(row.name));
  lock('Export Grouped',busy||!count||!!invalid);lock('Add',busy||!count||!!invalid||!!conflict);
  x('Status').textContent=notice||(list.length?'已选 '+count+' 张，预计 WAD '+sizeOf(selected)+'。':'先预览，确认加入后才会写入工程。');
  const warn=invalid||warning||(conflict?conflict.name+' 已在材质库中。请自动命名后再加入，仍可单独导出。':
   family&&roleCount+list.length>limit?'本批最多 '+limit+' 张，请移除部分纹理。':'');
  x('Error').hidden=!warn;x('Error').textContent=warn
 }
 function sizeOf(rows){
  const bytes=12+rows.reduce((total,r)=>total+32+r.texture.bytes.length,0);
  return bytes>1048576?(bytes/1048576).toFixed(1)+' MB':Math.ceil(bytes/1024)+' KB'
 }
 function writeControls(){
  const opts=current?.opts||defaults();
  for(const [k,id] of Object.entries(byKey))x(k).value=opts[id];
  x('Category').value=current?.category||'other';x('Name').value=current?.name||''
 }
 function addNode(r){
  const line=r.el=el('div',null,'txItem'),btn=r.button=el('button'),check=r.check=el('input');
  check.type='checkbox';check.setAttribute('aria-label','选择 '+r.sourceLabel);
  check.onchange=()=>{r.checked=check.checked;say()};
  const text=el('span');r.title=el('b');r.detail=el('small');r.icon=canvas(72);
  text.append(r.title,r.detail);btn.append(r.icon,text);btn.title=r.sourceLabel;
  btn.onclick=()=>{if(!task)select(r)};line.append(check,btn);x('List').append(line)
 }
 function select(r,follow=true){
  current=r;cropping=false;dragBox=null;writeControls();say();draw();
  if(r&&follow)r.el.scrollIntoView({block:'nearest'})
 }
 function toCanvas(rgba,size=256){
  const c=canvas(size);c.getContext('2d').putImageData(new ImageData(rgba,size,size),0,0);return c
 }
 function normalize(img){
  const w=img.naturalWidth||img.width,h=img.naturalHeight||img.height;
  if(!w||!h||w*h>48000000)bad('图片超过 4800 万像素或尺寸无效，请先缩小。');
  const ratio=Math.min(1,1536/Math.max(w,h)),c=canvas(Math.max(1,Math.round(w*ratio)),Math.max(1,Math.round(h*ratio)));
  const g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(img,0,0,c.width,c.height);return c
 }
 async function fromFile(f){
  if(f&&!(f instanceof Blob))f=await imageFile172(f);
  if(!f||!['image/png','image/jpeg','image/webp'].includes(f.type)||!f.size||f.size>24*1024*1024)bad('请选择 24 MB 以内的 PNG、JPG 或 WebP。');
  const url=URL.createObjectURL(f);
  try{return normalize(await imageFromURL(url))}finally{URL.revokeObjectURL(url)}
 }
 function sample(r,opts=r.opts){
  const {width:w,height:h,fit}=opts,c=canvas(w,h),g=c.getContext('2d');
  let [left,top,sw,sh]=r.crop||[0,0,r.src.width,r.src.height];
  if(fit==='cover'){
   const k=Math.min(sw/w,sh/h);left+=(sw-w*k)/2;top+=(sh-h*k)/2;sw=w*k;sh=h*k
  }
  g.imageSmoothingQuality='high';g.drawImage(r.src,left,top,sw,sh,0,0,w,h);return pixels(c)
 }
 function process(r,opts=r.opts){
  const rgba=sample(r,opts),{width:w,height:h}=opts;
  const texture=L.make(rgba,opts);
  return {opts,texture,before:L.seamScore(rgba,w,h),after:L.seamScore(S.textureRGBA(texture),w,h)}
 }
 function redrawIcon(r){
  const ctx=r.icon.getContext('2d'),t=r.texture,side=Math.min(t.w,t.h);
  ctx.drawImage(thumb(t),(t.w-side)/2,(t.h-side)/2,side,side,0,0,72,72)
 }
 function push(src,sourceLabel,category='',opts=defaults(),manualName=''){
  if(list.length>=limit)bad('本批最多 '+limit+' 张，请先导出并移除已完成的纹理。');
  const r={src,sourceLabel,category,opts,checked:true,crop:null};
  if(!r.category)r.category=L.category(sourceLabel,sample(r),opts.width,opts.height);
  r.name=L.validName(manualName)&&!available().has(manualName.toUpperCase())?manualName.toUpperCase():nameFor(r.category);
  Object.assign(r,process(r));list.push(r);addNode(r);redrawIcon(r);select(r);return r
 }
 // Fit both portrait and landscape canvases without distorting the material.
 function fit(c){
  const drop=x('Drop'),scale=Math.min((drop.clientWidth-2)/c.width,(drop.clientHeight-2)/c.height);
  if(scale>0){c.style.width=c.width*scale+'px';c.style.height=c.height*scale+'px'}
 }
 function draw(){
  const r=current;if(!r){if(family)demo();return}
  if(cropping){
   const c=x('Source'),g=c.getContext('2d');c.width=r.src.width;c.height=r.src.height;
   g.drawImage(r.src,0,0);
   const bounds=dragBox?box(dragBox.a,dragBox.b):r.crop;
   if(bounds){
    g.fillStyle='#06101cb3';g.beginPath();g.rect(0,0,c.width,c.height);g.rect(...bounds);g.fill('evenodd');
    g.lineWidth=Math.max(1,Math.max(c.width,c.height)/310);g.strokeStyle='#61f5c0';g.strokeRect(...bounds)
   }
   fit(c);return
  }
  const t=r.texture,n=x('Repeat').checked?2:1,c=x('Preview');
  c.width=t.w*n;c.height=t.h*n;const g=c.getContext('2d');g.imageSmoothingEnabled=false;
  for(let i=0;i<n;i++)for(let j=0;j<n;j++)g.drawImage(thumb(t),i*t.w,j*t.h);
  fit(c)
 }
 new ResizeObserver(()=>{if(dialog.open&&current)fit(x(cropping?'Source':'Preview'))}).observe(x('Drop'));
 function revise(){
  if(!current||task)return;
  const opts={};
  for(const [k,id] of Object.entries(byKey))opts[id]=['Fit','Seam'].includes(k)?x(k).value:Number(x(k).value);
  Object.assign(current,process(current,opts));redrawIcon(current);say();draw()
 }
 const pointer=e=>{
  const c=x('Source'),rect=c.getBoundingClientRect();
  const pos=(v,o,span,d)=>Math.min(d,Math.max(0,Math.round((v-o)*d/span)));
  return [pos(e.clientX,rect.x,rect.width,c.width),pos(e.clientY,rect.y,rect.height,c.height)]
 };
 const box=(a,b)=>[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1])];
 const src=x('Source');
 src.onpointerdown=e=>{
  if(!cropping||task||e.button||dragBox)return;
  e.preventDefault();src.setPointerCapture(e.pointerId);const a=pointer(e);dragBox={a,b:a,id:e.pointerId}
 };
 src.onpointermove=e=>{if(dragBox?.id===e.pointerId){dragBox.b=pointer(e);draw()}};
 src.onpointerup=wrap(e=>{
  if(!current||dragBox?.id!==e.pointerId)return;
  const bounds=box(dragBox.a,pointer(e));dragBox=null;
  if(bounds[2]<4||bounds[3]<4){draw();bad('框选范围太小，请拖出至少 4 × 4 像素的区域。')}
  current.crop=bounds;cropping=false;revise();
  say('已取材 '+bounds[2]+' × '+bounds[3]+' px。点「再取一块」继续使用这张原图。')
 });
 src.onpointercancel=src.onlostpointercapture=()=>{if(dragBox){dragBox=null;draw()}};
 x('Crop').onclick=()=>{cropping=!cropping;dragBox=null;say();draw()};
 x('Reset').onclick=wrap(()=>{current.crop=null;cropping=false;revise()});
 x('Clone').onclick=wrap(()=>{
  const r=current;switchMode(false);push(r.src,r.sourceLabel,r.category,{...r.opts});cropping=true;update();draw()
 });
 function cancel(explain=true){
  const before=task;
  task='';ticket++;dragBox=null;
  if(explain&&before)say(before==='generate'?'已停止后续生成，保留已完成项。已发送的请求可能仍在处理。':'已停止处理，保留已完成项。')
 }
 function start(type){
  if(task)bad('请等待当前操作完成。');
  task=type;ticket++;say();return ticket
 }
 const live=id=>ticket===id&&dialog.open;
 function finish(id,text='',err=''){if(live(id)){task='';say(text,err)}}
 async function importImages(files){
  if(task||!files.length)return;
  prefix();const id=start('read'),capacity=limit-list.length,chosen=files.slice(0,capacity),errors=[];
  let added=0;
  try{
   for(const [i,file] of chosen.entries()){
    if(!live(id))return;
    say('正在处理 '+(i+1)+' / '+chosen.length+' 张…');
    try{
     const c=await fromFile(file);
     if(!live(id))return;
     push(c,file.name);added++
    }catch(e){errors.push(file.name.slice(0,42)+' · '+e.message)}
    await later()
   }
   if(files.length>capacity)errors.push('每批最多 '+limit+' 张，超出部分未载入。');
   finish(id,'已载入 '+added+' 张。'+(errors.length?'有 '+errors.length+' 项提示。':''),errors.slice(0,3).join('　'))
  }catch(e){finish(id,'',e.message)}
 }
 async function sync(){
  if(!current||task)return;
  const id=start('sync'),base={...current.opts},prepared=[];
  try{
   for(const [i,r] of list.entries()){
    if(!live(id))return;
    say('正在同步 '+(i+1)+' / '+list.length+' 张…');
    prepared.push(process(r,{...base}));await later()
   }
   if(!live(id))return;
   list.forEach((r,i)=>{Object.assign(r,prepared[i]);redrawIcon(r)});
   finish(id,'已同步全部 '+list.length+' 张，保留各自的框选、分类和名称。');draw()
  }catch(e){finish(id,'',e.message)}
 }
 function purge(){
  list=[];failures=[];x('List').replaceChildren();for(const key of ['Source','Preview'])x(key).width=x(key).height=1;
  select(null)
 }
 function clear(){
  cancel(false);clearTimeout(timer);family=false;reference=refPixels=null;purge();
  x('Prefix').value='UKS';UKSI18N.example(x('Prompt'),x('Prompt').defaultValue);x('Engine').value='local';x('Seed').value=31;
  x('RefThumb').getContext('2d').clearRect(0,0,64,64);x('Samples').replaceChildren();x('Repeat').checked=true;
  for(const [i,c] of [...x('Roles').querySelectorAll('input')].entries())c.checked=i<3;
  if(b('inspector').classList.contains('txExpanded'))x('Expand').click();
  if(dialog.open)dialog.close()
 }
 function validated(selected){
  if(!selected.length)bad('请先勾选要保存的纹理。');
  const issue=problem();if(issue)bad(issue);
  const records=selected.map(r=>L.rename(r.texture,r.name)),bytes=S.wad(records),check=I.readWAD(bytes);
  if(check.skipped||check.items.length!==records.length||check.items.some((t,i)=>
    t.name!==records[i].name||t.w!==records[i].w||t.h!==records[i].h||t.bytes.length!==records[i].bytes.length||
    !t.bytes.every((v,k)=>v===records[i].bytes[k])))bad('WAD 回读未通过，请检查名称和尺寸。');
  return {records:check.items,bytes}
 }
 async function save(grouped){
  if(task)return;
  const selected=picks(),{bytes}=validated(selected);
  const filePrefix=x('Prefix').value.trim().toLowerCase();
  const label=/^[a-z0-9][a-z0-9_]{0,9}$/.test(filePrefix)?filePrefix:'uks';
  let data=bytes,filename=label+'_textures.wad';
  if(grouped){
   const files={},index=['\ufeff'+UKSI18N.translate('UKS 纹理索引'),UKSI18N.translate('纹理名\t分类\t尺寸\t文件')];
   for(const [id,title] of Object.entries(labels)){
    const subset=selected.filter(r=>r.category===id);if(!subset.length)continue;
    const path=label+'_'+id+'.wad';files[path]=validated(subset).bytes;
    for(const r of subset)index.push([r.name,UKSI18N.translate(title),r.texture.w+' × '+r.texture.h,path].join('\t'))
   }
   files['index.txt']=index.join('\r\n')+'\r\n';data=S.zip(files);filename=label+'_materials.zip'
  }
  const id=start('save');
  try{
   const ok=await saveBlob(filename,data);
   finish(id,ok?'已导出 '+selected.length+' 张纹理，WAD 回读通过。':'已取消保存，列表保持不变。')
  }catch(e){finish(id,'',e.message)}
 }
 function add(){
  if(task)return;
  const selected=picks(),{records}=validated(selected);
  if(records.some(t=>material(t.name)))bad('材质库已有同名纹理，请先自动命名。');
  const next=new Map(custom);for(const t of records)next.set(t.name,t);
  const libBytes=[...next.values()].reduce((n,t)=>n+32+t.bytes.length,12);
  if(libBytes>84*1024*1024||next.size>32000)bad('材质库过大，请先分批导出 WAD，避免工程无法重新打开。');
  edit(()=>{custom=next;mat=records[0].name;b('search').value=''},'已加入 '+records.length+' 张纹理，当前选中 '+records[0].name+'。Ctrl+Z 可整批撤销。');
  b('tiles').scrollTop=0;
  for(const r of selected)r.checked=false;
  dialog.close()
 }
 // A style reference is kept separate from the ordinary batch-list photos.
 // Only this specific image may accompany an explicitly confirmed API request.
 function setReference(src){
  reference=src?square(src,Math.min(768,Math.min(src.width,src.height))):null;
  refPixels=reference?pixels(square(reference,256)):null;
  const g=x('RefThumb').getContext('2d');g.clearRect(0,0,64,64);
  if(reference)g.drawImage(reference,0,0,64,64);
  styleChanged()
 }
 async function loadRef(file){
  if(!file||task)return;
  const id=start('reference');setReference(null);say('正在读取风格参考…');
  try{
   const img=await fromFile(file);if(!live(id))return;
   setReference(img);finish(id,'参考图已在本机裁切。')
  }catch(e){finish(id,'',e.message)}
 }
 const localStyle=()=>UKSCommands.texture(UKSI18N.exampleSource(x('Prompt')).trim());
 function palette(){
  const colors=F.palette(localStyle(),refPixels);
  x('Palette').replaceChildren(...[colors.base,colors.accent].map((rgb,i)=>{
   const dot=el('i');dot.style.backgroundColor='rgb('+rgb.join(',')+')';
   dot.title=(i?'辅色':'主色')+' #'+rgb.map(n=>n.toString(16).padStart(2,'0')).join('').toUpperCase();
   return dot
  }))
 }
 function demo(){
  clearTimeout(timer);
  if(!family||current||!dialog.open)return;
  const text=localStyle(),seed=x('Seed').valueAsNumber;
  timer=setTimeout(()=>{
   if(!family||current||!dialog.open)return;
   x('Samples').replaceChildren(...F.roles.map(role=>{
    const tile=el('div'),src=toCanvas(F.local(role.id,text,Number.isInteger(seed)&&seed>=0&&seed<=999999?seed:31,refPixels));
    tile.append(src,el('span',role.label));return tile
   }))
  },100)
 }
 function styleChanged(){
  failures=[];palette();say();demo()
 }
 async function generate(retry=false){
  if(task)return;
  const cloud=online(),style=x('Prompt').value.trim(),seed=x('Seed').valueAsNumber;
  if(!style)bad('请先填写风格描述。');
  if(!cloud&&(!Number.isInteger(seed)||seed<0||seed>999999))bad('随机种子应为 0–999999 的整数。');
  prefix();
  if(cloud){
   if(!AISettings.ready('image'))bad('请先配置图像 API。');
   if(reference&&AISettings.noImageRef())bad('MiniMax 仅支持文生图，请清除参考图或更换平台。')
  }
  const snapshot=setting(),stamp=AISettings.stamp(),ref=reference,base=refPixels;
  const jobs=retry?failures.slice():roles().map(role=>({role,prompt:F.prompt(role.id,style,base),snapshot}));
  if(!jobs.length)bad('请勾选至少一种材质用途。');
  if(jobs.some(job=>job.snapshot!==snapshot))bad('风格或 API 配置已变化，请重新选择要生成的用途。');
  if(list.length+jobs.length>limit)bad('本批最多 '+limit+' 张，先移除已经保存的纹理。');
  if(cloud){
   const {message,translate,locale}=UKSI18N;
   const purposes=jobs.map(j=>translate(j.role.label)).join(locale==='zh-CN'?'、':', ');
   const details=message('将向 {0} 逐张请求 {1} 张纹理（{2}）。',AISettings.name('image'),jobs.length,purposes);
   const data=translate(ref?'每次发送风格描述、用途、配色及当前裁切后的参考图。':'每次发送风格描述、用途、配色。');
   if(!confirm(details+'\n'+data+'\n\n'+translate(apiPricing)+'\n\n'+translate(retry?'确认开始重试吗？':'确认开始生成吗？')))return;
  }
  const encoded=cloud&&ref?ref.toDataURL('image/png').split(',')[1]:'';
  failures=[];const id=start('generate'),errors=[];let made=0;
  try{
   for(const [i,job] of jobs.entries()){
    if(!live(id))return;
    if(snapshot!==setting()||reference!==ref)bad('配置或风格已变化，已停止后续生成。');
    const role=job.role;say('正在生成 '+(i+1)+' / '+jobs.length+' · '+role.label+'…');await later();
    if(!live(id))return;
    try{
     let c;
     if(cloud){
      const result=await api('image',{...stamp,prompt:job.prompt,image:encoded,strength:.64});
      if(!live(id))return;
      if(!result?.image)bad(result?.Detail||'在线服务未返回图片。');
      const mime=result.mime==='image/jpeg'?'image/jpeg':'image/png';
      const img=await imageFromURL('data:'+mime+';base64,'+result.image);
      if(!live(id))return;
      c=normalize(img)
     }else c=toCanvas(F.local(role.id,localStyle(),seed,base));
     if(snapshot!==setting()||reference!==ref)bad('已忽略过期的生成结果。');
     push(c,role.label,role.category,{...defaults(),seam:cloud?'blend':'none'});made++
    }catch(e){
     if(!live(id))return;
     failures.push(job);errors.push(role.label+' · '+e.message)
    }
   }
   finish(id,'已生成 '+made+' 张。'+(failures.length?'另有 '+failures.length+' 张未完成，可单独重试。':'可切换到批量处理继续调整。'),errors[0]||'')
  }catch(e){finish(id,'已保留本次生成的 '+made+' 张。',e.message)}
 }
 function switchMode(next){
  if(task)return;
  family=next;cropping=false;dragBox=null;
  writeControls();palette();say();draw();x('Side').scrollTop=0
 }
 function open(next=false){
  if(b('tex').open)b('tex').close();
  if(!dialog.open)dialog.showModal();
  switchMode(next)
 }
 function close(){cancel(false);clearTimeout(timer);dialog.close()}
 for(const [id,title] of Object.entries(labels))x('Category').add(new Option(title,id));
 for(const [i,r] of F.roles.entries()){
  const label=el('label',null,'txInline'),check=el('input');check.type='checkbox';check.value=r.id;check.checked=i<3;
  check.onchange=styleChanged;label.append(check,document.createTextNode(r.label));x('Roles').append(label)
 }
 x('AllRoles').onclick=()=>{
  const flag=roles().length!==F.roles.length;
  for(const c of x('Roles').querySelectorAll('input'))c.checked=flag;
  styleChanged()
 };
 x('Single').onclick=()=>{close();b('maker').click()};
 x('Batch').onclick=x('Edit').onclick=()=>switchMode(false);x('Set').onclick=()=>switchMode(true);
 x('Close').onclick=close;dialog.oncancel=e=>{
  if(cropping&&!task){e.preventDefault();cropping=false;dragBox=null;say();draw();return}
  cancel(false)
 };
 dialog.onclose=()=>{if(!dialog.open){cancel(false);clearTimeout(timer)}};
 x('Dismiss').onclick=()=>cancel();
 x('API').onclick=()=>AISettings.open(()=>{if(dialog.open){if(failures.length&&failures[0].snapshot!==setting())failures=[];update()}});
 x('Pick').onclick=x('Empty').onclick=()=>x('File').click();
 bindImagePicker172(x('File'),'images',importImages,e=>say('',e.message));
 x('Current').onclick=wrap(()=>{
  const t=material(mat);if(!t||t.name===S.MARK)bad('请先在地图中选择普通材质。');
  const opts=defaults();opts.seam='none';opts.fit='stretch';
  for(const [key,n] of [['width',t.w],['height',t.h]])if([64,128,256,512].includes(n))opts[key]=n;
  push(normalize(thumb(t)),t.name,'',opts)
 });
 x('Drop').ondragover=e=>{e.preventDefault();if(!task)x('Drop').classList.add('over')};
 x('Drop').ondragleave=()=>x('Drop').classList.remove('over');
 x('Drop').ondrop=wrap(e=>{e.preventDefault();x('Drop').classList.remove('over');return importImages([...e.dataTransfer.files])});
 dialog.onpaste=wrap(e=>{
  const files=[...e.clipboardData?.files||[]].filter(f=>f.type.startsWith('image/'));
  if(files.length){e.preventDefault();return importImages(files)}
 });
 const library=b('tiles').closest('.matb');
 x('Expand').onclick=()=>{
  const enlarged=b('inspector').classList.toggle('txExpanded');
  x('Expand').setAttribute('aria-pressed',String(enlarged));
  x('Expand').title=enlarged?'还原对象属性和材质库':'展开材质库，暂时收起对象属性';
  b('inspector').scrollTop=0
 };
 library.ondragover=e=>{
  if(!Array.from(e.dataTransfer.types).includes('Files'))return;
  e.preventDefault();library.classList.add('txDrag')
 };
 library.ondragleave=e=>{if(!library.contains(e.relatedTarget))library.classList.remove('txDrag')};
 library.ondrop=wrap(e=>{
  e.preventDefault();library.classList.remove('txDrag');
  const files=[...e.dataTransfer.files];if(!files.length)return;
  if(files.every(f=>/\.wad$/i.test(f.name)))return readFiles(files);
  open();return importImages(files)
 });
 x('List').onkeydown=e=>{
  if(task||!list.length||!['ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
  e.preventDefault();
  const idx=e.key==='Home'?0:e.key==='End'?list.length-1:
   Math.max(0,Math.min(list.length-1,list.indexOf(current)+(e.key==='ArrowUp'?-1:1)));
  select(list[idx]);list[idx].button.focus({preventScroll:true})
 };
 x('Select').onchange=()=>{for(const r of list)r.checked=x('Select').checked;say()};
 x('Remove').onclick=()=>{
  if(!current||task)return;
  const i=list.indexOf(current);current.el.remove();list.splice(i,1);select(list[Math.min(i,list.length-1)]||null)
 };
 x('Clear').onclick=()=>{if(!task&&confirm(UKSI18N.translate('清空当前处理列表？已加入地图或导出的纹理不受影响。')))purge()};
 x('Repeat').onchange=draw;
 for(const k of Object.keys(byKey))x(k).addEventListener(k==='Strength'?'input':'change',wrap(revise));
 x('Name').oninput=()=>{if(current){current.name=x('Name').value.toUpperCase();say()}};
 x('Name').onblur=()=>{if(current)x('Name').value=current.name};
 x('Category').onchange=()=>{if(current){current.category=x('Category').value;say('分类已修改，可自动命名或保留现有名称。')}};
 x('Prefix').oninput=()=>say();
 x('AllApply').onclick=wrap(sync);
 x('Auto').onclick=wrap(()=>{
  const selected=picks(),names=available(selected),tag=prefix();
  for(const r of selected){r.name=L.autoName(tag,r.category,names);names.add(r.name)}
  writeControls();say('已按分类命名 '+selected.length+' 张纹理。')
 });
 x('RefPick').onclick=()=>x('RefFile').click();
 bindImagePicker172(x('RefFile'),'image',files=>loadRef(files[0]),e=>say('',e.message));
 x('RefUse').onclick=wrap(()=>{if(current)setReference(thumb(current.texture))});
 x('RefClear').onclick=()=>setReference(null);
 x('Prompt').oninput=x('Seed').oninput=x('Engine').onchange=styleChanged;
 x('Generate').onclick=wrap(()=>generate());x('Retry').onclick=wrap(()=>generate(true));
 x('Export').onclick=wrap(()=>save(false));x('Grouped').onclick=wrap(()=>save(true));x('Add').onclick=wrap(add);
 listen('openBatch',()=>open());listen('openSet',()=>open(true));listen('txQuick',()=>open());
 x('Send').onclick=()=>{
  if(!prepared){b('tinfo').textContent='请先生成预览。';return}
  const c=outputImage&&!b('mirror').checked?normalize(outputImage):normalize(thumb(prepared)),name=b('tname').value.trim(),category=L.category(UKSCommands.texture(UKSI18N.exampleSource(b('texturePrompt'))),pixels(square(c,256)),256,256);
  open();wrap(()=>push(c,'单张制作',category,{...defaults(),seam:'none'},name))()
 };
 return {open,clear}
})();
