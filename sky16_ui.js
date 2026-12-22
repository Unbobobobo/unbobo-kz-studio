// A self-contained modal may be opened over the map properties form. A selection
// made there only updates its draft. The standalone mode commits one undo step.
const SkyUI16=(()=>{
 const G=Sky16,angles=[[0,0],[180,0],[90,0],[-90,0],[0,90],[0,-90]],axes=['+X','−X','+Y','−Y','+Z','−Z'];
 function files(name){
  if(typeof name!=='string'||!name.trim()||name.trim().toLowerCase()!==String(doc[0].kv.skyname||'').trim().toLowerCase())return [];
  return Object.entries(G.entries(sceneMeta.sky16,name)).map(([path,data])=>new File([data],path.split('/').pop(),{type:'image/x-tga'}))
 }
 async function bitmap(file,pano){
  const limit=pano?64:24;
  if(!file.size||file.size>limit*1024*1024)bad('图片为空或超过 '+limit+' MB。');
  if(/\.tga$/i.test(file.name)){
   const b=new Uint8Array(await file.arrayBuffer());
   if(b.length>=18&&!pano){const d=new DataView(b.buffer);if(Math.max(d.getUint16(12,true),d.getUint16(14,true))>2048)bad('单面图片最大为 2048 × 2048。')}
   return Assets.readTGA(b)
  }
  if(!/\.(png|jpe?g|webp)$/i.test(file.name))bad('请选择 PNG、JPEG、WebP 或 TGA 图片。');
  let img;
  try{img=await createImageBitmap(await imageFile172(file))}catch{bad('图片无法解码，请检查文件格式和内容。')}
  try{
   const w=img.width,h=img.height;
   if(!w||!h||w>(pano?8192:2048)||h>(pano?4096:2048))bad(pano?'全景图最大为 8192 × 4096。':'单面图片最大为 2048 × 2048。');
   if(pano?w!==2*h:w!==h)bad(pano?'请使用 2:1 的全景图，例如 4096 × 2048。':'每张六面图都应为正方形。');
   const c=canvas(w,h),g=c.getContext('2d',{alpha:false});
   g.drawImage(img,0,0);const rgba=g.getImageData(0,0,w,h).data;c.width=c.height=1;
   return {w,h,rgba}
  }finally{img.close()}
 }
 function open(opts={}){
  if(b('sky16Dialog')?.open)return;
  b('sky16Dialog')?.remove();
  const dlg=el('dialog'),bind=(n,id)=>{n.id='bsky16'+id;return n},button=(t,id,cls)=>bind(el('button',t,cls),id);
  bind(dlg,'Dialog');dlg.setAttribute('aria-labelledby','bsky16Title');dlg.setAttribute('aria-describedby','bsky16Status');
  const header=el('div',null,'sky16Head'),title=bind(el('strong','天空盒'),'Title'),close=button('×','Close','ghost');
  close.title='关闭';close.setAttribute('aria-label','关闭天空盒');header.append(title,el('span','256 × 256　/　24 位 TGA　/　6 面'),close);
  const body=el('div',null,'sky16Body'),left=el('div',null,'sky16Stage'),bar=el('div',null,'sky16Bar'),viewport=bind(canvas(568,260),'View'),label=bind(el('span'),'Heading'),reset=button('复位视角','Reset','ghost');
  viewport.tabIndex=0;viewport.setAttribute('aria-label','拖动或用方向键环视天空');viewport.title='拖动或按方向键环视，双击复位';
  bar.append(label,el('span','拖动环视 · 单击下方切换方向'),reset);
  const tiles=el('div',null,'sky16Tiles'),thumbs=G.sides.map((k,i)=>{
   const n=button('','Face'+i),pic=canvas(256);n.append(pic,el('span',k+'  '+axes[i]));n.title='望向 '+axes[i];
   n.onclick=()=>look(...angles[i]);tiles.append(n);return pic
  });
  left.append(viewport,bar,tiles);
  const form=el('fieldset',null,'sky16Form'),sel=bind(el('select'),'Source'),name=bind(el('input'),'Name'),imports=el('div',null,'sky16Picks');
  name.spellcheck=false;name.setAttribute('autocomplete','off');name.placeholder='例如 mountain_dawn';name.maxLength=31;
  const wrap=(t,n)=>{const l=el('label',t);l.append(n);form.append(l)};
  wrap('天空来源',sel);form.append(imports);
  const note=el('small','六面图使用同一前缀，文件名以 rt、lf、bk、ft、up、dn 结尾。');
  form.append(note);wrap('天空名称  ·  skyname',name);
  const ranges=el('div',null,'sky16Ranges');
  function range(id,text,min,max,value,suffix){
   const row=el('label'),n=bind(el('input'),id),valueText=el('output');
   n.type='range';n.min=min;n.max=max;n.value=value;valueText.htmlFor=n.id;
   const refresh=()=>valueText.textContent=n.value+suffix;n.oninput=()=>{refresh();schedule()};refresh();
   row.append(el('span',text),n,valueText);ranges.append(row);return {n,row,refresh}
  }
  const yaw=range('Yaw','旋转',-180,180,0,'°'),light=range('Light','亮度',40,160,100,'%'),clouds=range('Clouds','云量',0,100,48,'%');
  const variation=button('换一片山景','Variation'),zero=button('重置参数','Defaults','ghost'),extra=el('div',null,'sky16Extra');
  extra.append(variation,zero);form.append(ranges,extra);
  const message=bind(el('div',null,'sky16Message'),'Status'),footer=el('div',null,'sky16Foot'),cancel=button('取消','Cancel'),save=button('导出六面图 ZIP','Export'),apply=button(opts.onChoose?'选用此天空':'应用到地图','Apply','primary');
  message.setAttribute('role','status');
  const hint=el('small','游戏中需有可见的 SKY 表面。设置天空不会自动开洞、创建天空墙或改变光照。');
  footer.append(hint,save,cancel,apply);body.append(left,form);dlg.append(header,body,message,footer);$('bench').append(dlg);
  const current=String(opts.name??doc[0].kv.skyname??'').trim(),embedded=Object.hasOwn(opts,'record')?opts.record:sceneMeta.sky16;
  const local=G.panels(embedded,current),recipe=local&&G.readRecipe(embedded.recipe),catalog=AssetView.skyCatalog();
  let source,faces,seed=23,spin=0,tilt=5,grip=null,raf=0,timer=0,busy=false,saving=false,manual=false,upload=null,baseNote='',block='';
  function notice(text,err=false){message.textContent=text;message.classList.toggle('sky16Error',err)}
  function refresh(){
   let err=block;
   if(!err)try{G.nameOf(name.value)}catch(e){err=e.message}
   save.disabled=apply.disabled=!!err||busy||saving||!faces;
   if(err)notice(err,true);else if(busy)notice('正在处理天空图…');else if(!saving)notice(baseNote)
  }
  name.oninput=()=>{manual=true;refresh()};
  function render(){
   if(!faces||!dlg.open)return;
   const w=viewport.width,h=viewport.height;
   viewport.getContext('2d').putImageData(new ImageData(G.view(faces,spin,tilt,w,h),w,h),0,0);
   label.textContent='朝向 '+((Math.round(spin)%360+360)%360)+'°　仰角 '+Math.round(tilt)+'°'
  }
  function look(x=0,y=5){
   spin=x;tilt=Math.max(-90,Math.min(90,y));
   if(!raf)raf=requestAnimationFrame(()=>{raf=0;render()})
  }
  reset.onclick=viewport.ondblclick=()=>look();
  viewport.onpointerdown=e=>{
   if(e.button!==0)return;
   viewport.setPointerCapture(e.pointerId);grip={id:e.pointerId,x:e.clientX,y:e.clientY,spin,tilt}
  };
  viewport.onpointermove=e=>{
   if(grip?.id===e.pointerId){const scale=105/viewport.clientWidth;look(grip.spin+(e.clientX-grip.x)*scale,grip.tilt+(e.clientY-grip.y)*scale)}
  };
  viewport.onlostpointercapture=viewport.onpointercancel=()=>grip=null;
  viewport.onkeydown=e=>{
   const d={ArrowUp:[0,10],ArrowDown:[0,-10],ArrowLeft:[10,0],ArrowRight:[-10,0]}[e.key];
   if(d){look(spin+d[0],tilt+d[1]);e.preventDefault();e.stopPropagation()}
  };
  const parameters=()=>({yaw:+yaw.n.value,brightness:+light.n.value,clouds:+clouds.n.value,seed});
  function generate(saved=null){
   clearTimeout(timer);if(!dlg.open)return;
   try{
    if(saved)faces=saved;
    else{
     const paint=G.generator(source,parameters());faces=G.sides.map(k=>paint(k))
    }
    for(const [i,img] of faces.entries())thumbs[i].getContext('2d').putImageData(new ImageData(img.rgba,img.w,img.h),0,0);
    block='';render()
   }catch(e){faces=null;block=e.message}
   busy=false;refresh()
  }
  function schedule(){
   if(!source)return;busy=true;block='';refresh();clearTimeout(timer);timer=setTimeout(generate,70)
  }
  function defaults(data=null){
   seed=data?.seed??23;yaw.n.value=data?.yaw??0;light.n.value=data?.brightness??100;clouds.n.value=data?.clouds??48;
   for(const r of [yaw,light,clouds])r.refresh()
  }
  variation.onclick=()=>{seed+=873;generate()};zero.onclick=()=>{defaults();generate()};
  function opt(key,title,disabled=false){
   const n=new Option(title,key);n.disabled=disabled;sel.add(n);return n
  }
  if(local)opt('project','工程内嵌 · '+current);
  for(const p of G.presets)opt(p.key,'原创 · '+p.title);
  for(const [i,row] of catalog.entries())opt('lib'+i,'预览库 · '+row.name+(row.missing.length?'（缺 '+row.missing.join('、')+'）':''),!!row.missing.length);
  const customOpt=opt('upload','本次导入');customOpt.hidden=true;
  const prefix=String(file||'').toLowerCase().replace(/[^\w-]/g,'').slice(0,18)||'sky';
  const suggested=k=>'uks_'+prefix+'_'+k;
  function choose(){
   clearTimeout(timer);source=null;faces=null;busy=false;block='';
   const key=sel.value;let proposed;
   try{
    if(key==='project'){source=recipe?{kind:'preset',preset:recipe.preset}:{kind:'faces',faces:local};proposed=current}
    else if(key.startsWith('lib')){
     const row=catalog[+key.slice(3)];source={kind:'faces',faces:row.read()};proposed=row.name
    }else if(key==='upload'&&upload){source=upload.source;proposed=upload.name}
    else{source={kind:'preset',preset:key};proposed=suggested(key)}
    if(!manual)name.value=proposed;
    defaults(key==='project'?recipe:null);clouds.row.hidden=variation.hidden=source.kind!=='preset';
    const type=source.kind==='pano'?'全景图中心对应 +X，向右为 −Y。':source.kind==='faces'?'六面图按方向匹配。':'本机生成，无需接入 API。';
    baseNote=type+'应用后随 UKS 工程保存。导出 ZIP 可解压到 cstrike 文件夹。';
    generate(key==='project'?local:null)
   }catch(e){block=e.message;refresh()}
  }
  sel.onchange=()=>{if(!G.presets.some(p=>p.key===sel.value))manual=false;choose()};
  async function load(list,pano){
   if(!list.length||form.disabled)return;
   clearTimeout(timer);busy=true;block='';form.disabled=true;refresh();
   try{
    let next;
    if(pano){
     if(list.length!==1)bad('请只选一张 2:1 全景图。');
     const image=await bitmap(list[0],true);
     if(image.w!==2*image.h)bad('请使用 2:1 的全景图。');
     next={source:{kind:'pano',image},name:suggested('pano')}
    }else{
     const set=G.selection(list),loaded=[];
     for(const f of set.files){if(!dlg.open)return;loaded.push(await bitmap(f,false))}
     next={source:{kind:'faces',faces:G.validate(loaded)},name:set.name}
    }
    if(!dlg.open)return;
    upload=next;customOpt.hidden=false;customOpt.textContent=pano?'本次导入 · 全景图':'本次导入 · '+next.name;
    manual=false;sel.value='upload';choose()
   }catch(e){
    busy=false;block=e.message+' 请重新导入或重新选择来源。';refresh()
   }finally{form.disabled=false}
  }
  function picker(title,id,pano){
   const pick=button(title,id),input=bind(el('input'),id+'Files');input.type='file';input.multiple=!pano;
   input.accept='.tga,.png,.jpg,.jpeg,.webp';pick.onclick=()=>input.click();
   bindImagePicker172(input,pano?'panorama':'skyFaces',list=>load(list,pano),e=>{block=e.message;refresh()});
   imports.append(pick,input)
  }
  picker('导入六面图','Six',false);picker('导入 2:1 全景图','Pano',true);
  const stop=e=>{e.preventDefault();e.stopPropagation()};
  dlg.ondragover=stop;dlg.ondrop=e=>{stop(e);const list=Array.from(e.dataTransfer.files);load(list,list.length===1)};
  close.onclick=cancel.onclick=()=>dlg.close();
  dlg.onclose=()=>{clearTimeout(timer);cancelAnimationFrame(raf);dlg.remove()};
  apply.onclick=()=>{
   if(apply.disabled)return;
   try{
    const key=G.nameOf(name.value),controls=source.kind==='preset'?{version:1,preset:source.preset,...parameters()}:null;
    const record=G.record(key,faces,controls);
    if(opts.onChoose)opts.onChoose(key,record);
    else if(key!==current||!local||!embedded.images.every((v,i)=>v===record.images[i])||
      JSON.stringify(recipe)!==JSON.stringify(controls))edit(()=>{
     sceneMeta={...sceneMeta,sky16:record};doc[0].kv.skyname=key
    },'已应用天空 '+key+'。六面图随工程保存，可撤销。');
    dlg.close()
   }catch(e){notice(e.message,true)}
  };
  save.onclick=async()=>{
   if(save.disabled)return;
   saving=true;form.disabled=true;refresh();
   try{
    const key=G.nameOf(name.value),content=G.entries(G.record(key,faces),key);
    if(Object.keys(content).length!==6)bad('六面图校验失败，请重新生成。');
    const done=await saveBlob(key+'-sky.zip',S.zip(content));baseNote=done?'已导出 gfx/env 下的六张 TGA。仅导出不会修改地图。':'已取消或未完成导出。'
   }catch(e){block=e.message}finally{form.disabled=false;saving=false;refresh()}
  };
  const find=String(opts.libraryName||current).toLowerCase(),index=catalog.findIndex(c=>!c.missing.length&&c.name.toLowerCase()===find);
  sel.value=local&&!opts.libraryName?'project':index>=0?'lib'+index:'dawn';
  dlg.showModal();choose();sel.focus();
  if(current&&!local&&index<0&&!block){
   baseNote='当前天空 '+current.slice(0,31)+' 未载入完整六面，现预览原创示例。可从预览库选择或导入本地图片。';refresh()
  }
 }
 return {open,files}
})();
