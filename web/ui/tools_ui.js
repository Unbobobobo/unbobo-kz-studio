listen('geometry',()=>{
 const section=(title,...nodes)=>[el('h3',title,'geometryTitle166'),...nodes];
 const panel=wrap10(
  ...section('切割与布尔',
   cmd10('3D 面上切割','在固体表面画切线，预览并选择保留侧',()=>directTool.open('cut'),'3'),
   cmd10('切割设置','拖线预览并微调，切换保留侧，按 Enter 应用',SolidUI.cutOptions,toolLabel('c')),
   cmd10('矩形挖孔','在选中固体上拖出矩形并贯穿整块',()=>setMode2('hole'),toolLabel('h')),
   cmd10('挖空','按壁厚保留固体外壳',()=>b('hollow').click()),
   cmd10('批量 CSG 挖孔','用一块凸固体给其他选中固体挖孔，预览后确认',CarveUI.open)
  ),
  ...section('3D 建造',
   cmd10('3D 表面建造','拖矩形、拉出厚度，按住 Shift 复用尺寸',()=>surfaceTool.toggle(true),toolLabel('r')),
   cmd10('3D 面推拉','在透视图拖面，按住 Shift 拖出独立固体',()=>FaceDrag.toggle(true),toolLabel('t')),
   cmd10('3D 轮廓拉伸','在平面或斜面上逐点描边，闭合后向外拉伸',()=>directTool.open('poly'),'1'),
   cmd10('3D 折线建造','岩壁、台阶、护栏、连拱门与平台，支持重编路径',()=>directTool.open('path'),'5')
  ),
  ...section('选区编辑',
   cmd10('3D 顶点与边','拖动顶点或边中点，按住 Shift 调整高度',()=>directTool.open('vertex'),'2'),
   cmd10('多顶点编辑','精确移动、旋转与缩放，自动重建非共面表面',SolidUI.vertices,toolLabel('x')),
   cmd10('顶点焊接','选中一个固体，合并两个或多个顶点',Vertex107UI.weld,'Ctrl+Alt+W'),
   cmd10('变换选区','任意角旋转、镜像、倾斜、缩放及自定中心',SolidUI.transform),
   cmd10('凸包合并','合并同一实体内的凸体，先检查填补的空间',SolidUI.merge),
   Repeat112.command()
  )
 );
 panel.classList.add('geometryMenu110');
 popup('几何工具','几何修改可通过 Ctrl+Z 撤销。',[['关闭']],[panel]);wide10()
});
listen('groups',openGroups);listen('uvPlus',SolidUI.uv);listen('entities',entityList);listen('paths',pathEditor);
listen('cameras',cameraMenu);listen('assets',AssetView.open);listen('jump',JumpView.open);
listen('native',()=>{
 requirePathDecision();
 const sel=options10([['jmf','J.A.C.K.　·　JMF 122'],['rmf','Hammer　·　RMF 2.2'],['both','JMF 和 RMF']]);
 sel.id='bnativeKind';
 const [strip,remove]=check10('清除原 JMF 中的本机底图和导出路径',true);
 const tips=el('small','附带 studio.wad 和可继续编辑的 .uks.json。不会覆盖原始文件。');
 popup('导出编辑器工程','常规 Brush、实体、可见组、相机和路径可以导出。RMF 每个物体只保留一个可见组。编辑器特有信息可能有差异，请保留原件。',[['取消'],['导出 ZIP',async()=>{
   let meta=remove.checked?{...sceneMeta,backgrounds:[],exports:[]}:sceneMeta;
   const files={'studio.wad':pack().wad,[file+'.uks.json']:JSON.stringify({...JSON.parse(project2()),meta})};
   for(const ext of sel.value==='both'?['jmf','rmf']:[sel.value]){
    const bytes=NativeIO.write(ext,doc,meta,material),check=I.parseFile('check.'+ext,bytes);
    if(check.count!==items.filter(i=>!i.point).length||check.all.length!==doc.length)bad('导出回读与当前地图数量不同，已中止。');
    files[file+'.'+ext]=bytes
   }
   if(await saveBlob(file+'_'+sel.value+'.zip',S.zip(files)))msg('已回读导出文件并核对几何与实体数量。配套 WAD 已一并打包。')
 }]], [wrap10(lab10('编辑器格式',sel),strip,tips)])
});
 function collectOperations(ops,online,build=makePlan){
  if(!Array.isArray(ops)||ops.length<1||ops.length>24)bad('需要 1–24 组有效构件。');
  const blocks=[],keys=['kind','direction','stagger','count','width','depth','height','rise','gap','amplitude','seed','x','y','z'];
  for(const [j,op] of ops.entries()){
   try{
    const allowed=online?keys:keys.concat('targetHeight','thickness');
    if(!op||typeof op!=='object'||Object.keys(op).some(k=>!allowed.includes(k))||!keys.every(k=>Object.hasOwn(op,k))||typeof op.stagger!=='boolean')bad('构件字段不完整或包含未知参数。');
    const offset=[op.x,op.y,op.z];
    if(offset.some(n=>!Number.isFinite(n)||Math.abs(n)>8190||(online&&!Number.isInteger(n))))bad('偏移值无效。');
    const p=build(op),draft=[{kv:{classname:'worldspawn'},solids:p.blocks}];
    B.move(B.flatten(draft),offset);blocks.push(...draft[0].solids);
    if(blocks.length>4500)bad('组合超过 4500 个 Brush，请分两批建造。')
   }catch(e){bad('第 '+(j+1)+' 组 · '+e.message)}
  }
  const list=B.flatten([{kv:{classname:'worldspawn'},solids:blocks}]),bounds=B.bounds(list);
  if(!blocks.length||[...bounds.lo,...bounds.hi].some(n=>!Number.isFinite(n)||Math.abs(n)>4095))bad('组合位置超出地图范围，请缩小尺寸或调整偏移。');
  const desc=ops.length+' 组构件 · '+blocks.length+' 个 Brush · '+bounds.size.map(round).join(' × ')+' u';
  return {blocks,items:list,desc,bounds}
 }
function layoutEditor(){
 invalidatePlan();
 const t=el('textarea'),mode=options10([['local','本地规则 · 离线'],['online',AISettings.name('plan')+' · 在线规划']],'local'),hint=el('small'),help=el('small'),picker=el('input'),chooseImage=el('button','选择参考图'),erase=el('button','移除图片'),thumb=canvas(112,68),imageText=el('small','参考图可选'),progress=el('small');
 const configure=el('button','配置 API');configure.id='blayoutAPI';
 const row=row10(picker,chooseImage,erase,thumb,imageText,configure);
 mode.id='blayoutMode';picker.id='blayoutImage';erase.id='blayoutClear';chooseImage.id='blayoutChoose';hint.id='blayoutHint';progress.id='blayoutProgress';
 t.rows=5;t.id='blayoutText';t.maxLength=6000;
 const sample='岩壁，宽 640，高 320，起伏 96 @ 0 224 0\n石拱门，宽 384，高 368 @ 0 -160 0\n向右 6 级台阶，每级升高 16 @ 0 0 0';
 if(b('prompt').value.trim())t.value=b('prompt').value.trim();else UKSI18N.example(t,sample);
 picker.type='file';picker.accept='image/png,image/jpeg,image/webp';
 thumb.style.cssText='display:block;max-width:96px;height:56px;object-fit:contain;background:var(--bg);border:1px solid var(--border);border-radius:5px';
 row.style.flexWrap='wrap';hint.style.lineHeight='1.7';progress.setAttribute('role','status');progress.hidden=true;
 let previewImage='',loading=false,seq=0,busy=false;
 const dialog=b('modal'),panel=wrap10(lab10('规划方式',mode),t,help,row,hint,progress);
 popup('组合建造','一次预览台阶、跳台、地形、岩壁和拱门。确认后写入地图，可以整批撤销。',[['取消'],['预览组合']],[panel]);wide10();
 const run=b('actions').lastElementChild;run.id='blayoutPreview';
 const live=()=>dialog.open&&panel.isConnected;
 const update=()=>{
  const online=mode.value==='online';
  mode.options[1].textContent=AISettings.name('plan')+' · 在线规划';configure.disabled=busy;
  row.hidden=!online;thumb.hidden=erase.hidden=!previewImage;
  run.textContent=busy?'规划中…':online?'在线预览':'预览组合';
  run.disabled=busy||online&&loading;
  for(const x of [mode,t,picker,chooseImage,erase])x.disabled=busy;
  t.placeholder=online?'例如，按图片中的山谷布局规划一段上坡台阶、石拱门和两侧岩壁。':'每行一个构件，可在末尾加 @ X Y Z';
  help.textContent=online?'可描述整体场景，或逐行指定构件和 @ X Y Z 偏移。参考图仅用于推断结构与比例，最多返回 24 组可编辑构件。':'每行一个构件，末尾 @ X Y Z 是相对选区或原点的偏移。可省略偏移。最多 24 行。';
  hint.textContent=online?'仅在点击“在线预览”后，将本框描述和所选参考图发送至 '+AISettings.name('plan')+'。图片按原比例缩到长边不超过 1024 像素。不会自动发送工程、选区坐标或贴图库。'+apiPricing+(AISettings.ready('plan')?'':'请先配置建造 API。'):'本地规则只处理文字，不联网，也不会发送图片。';
  hint.style.color=online?'var(--gold)':'var(--light)';
  progress.hidden=!busy&&!loading;
  progress.textContent=loading?'正在本地处理图片…':busy?'正在请求在线规划，关闭窗口将丢弃返回结果。':''
 };
 mode.onchange=()=>{
  if(mode.value==='online'&&UKSI18N.exampleSource(t)===sample)UKSI18N.userValue(t,'');
  else if(mode.value==='local'&&!t.value.trim())UKSI18N.example(t,sample);
  b('error').textContent='';update()
 };
 configure.onclick=()=>AISettings.open(update);
 chooseImage.onclick=()=>picker.click();
 erase.onclick=()=>{seq++;previewImage='';loading=false;imageText.textContent='参考图可选';picker.value='';b('error').textContent='';update()};
 bindImagePicker172(picker,'image',async ([f])=>{
  const id=++seq;loading=true;previewImage='';b('error').textContent='';imageText.textContent='正在读取…';update();
  let url;
  try{
   if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>24*1024*1024)bad('请选择不超过 24 MB 的 PNG、JPEG 或 WebP。');
   url=URL.createObjectURL(f);
   const img=await imageFromURL(url);if(id!==seq||!live())return;
   const w=img.naturalWidth,h=img.naturalHeight;if(!(w&&h)||w*h>48000000)bad('图片尺寸过大，请先缩小到 4800 万像素以内。');
   const r=Math.min(1,1024/Math.max(w,h)),c=canvas(Math.max(1,Math.round(w*r)),Math.max(1,Math.round(h*r))),ctx=c.getContext('2d');
   ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,c.width,c.height);
   const tc=thumb.getContext('2d'),k=Math.min(thumb.width/c.width,thumb.height/c.height);
   tc.clearRect(0,0,thumb.width,thumb.height);tc.drawImage(c,(thumb.width-c.width*k)/2,(thumb.height-c.height*k)/2,c.width*k,c.height*k);
   previewImage=c.toDataURL('image/png').split(',')[1];if(!previewImage)bad('参考图转换失败，请重新选择。');
   imageText.textContent=c.width+' × '+c.height+' 像素'
  }catch(e){if(id===seq&&live()){imageText.textContent='未选图片';b('error').textContent=e.message}}
  finally{if(url)URL.revokeObjectURL(url);if(id===seq&&live()){loading=false;update()}}
 },e=>{b('error').textContent=e.message});
 function localOperations(text){
  const rows=text.split(/\n|；|;/).map(v=>v.trim()).filter(Boolean);if(!rows.length||rows.length>24)bad('请输入 1–24 个构件。');
  return rows.map((line,index)=>{
   const ps=line.split(/[@＠]/),d=ps.length===1?[0,0,0]:ps[1].trim().split(/[\s,，]+/).map(Number);
   if(ps.length>2||d.length!==3||d.some(n=>!Number.isFinite(n)||Math.abs(n)>8190))bad('第 '+(index+1)+' 行偏移应为 X Y Z 三个坐标。');
   ps[0]=UKSCommands.build(ps[0]);
   try{if(LandscapeText.requested(ps[0]))bad('请在底栏单独输入地貌指令，或打开“建造 → 地形工坊”。');if(Spatial.requested(ps[0]))bad('请把需要自动选位的构件单独放入底栏“智能建造 → 空间建造”。组合建造可用 @ X Y Z 手动定位。');Wish.intent(ps[0],true);return {...localPlan(ps[0]),x:d[0],y:d[1],z:d[2]}}catch(e){bad('第 '+(index+1)+' 行 · '+e.message)}
  })
 }
 function projectOperations(ops,online){
  const built=collectOperations(ops,online);
  stagePlan(built,built.desc,'每组偏移均相对同一参考点。请核对位置和交叠。',built.bounds)
 }
 // Own this button so a late async result cannot close a different open dialog.
 run.onclick=async()=>{
  if(busy||!live())return;
  const online=mode.value==='online',source=t.value,trimmed=source.trim(),image=previewImage;
  b('error').textContent='';
  try{
   if(!kzMode()&&Wish.routeRequested(trimmed))bad(routeDisabled);
   if(!online)projectOperations(localOperations(trimmed),false);
   else{
    onlineReady();
    if(loading)bad('请等待参考图加载完成。');
    if(!trimmed&&!image)bad('请输入场景描述或选择一张参考图。');
    const prompt=trimmed||'根据参考图中的空间关系，用允许的结构规划一段可编辑的 '+(kzMode()?'KZ':'CS 1.6')+' 场景。';
    if(new TextEncoder().encode(prompt).length>8000)bad('描述过长，请缩短到 8000 字节以内。');
    const rev=revision,selection=selIds.join(','),before=pending,texture=mat,z=b('level').value;
    busy=true;update();
    const result=await api('plan',{prompt,layout:true,...AISettings.stamp(),...(image?{image}:{})});
    if(!live())return;
    if(revision!==rev||selection!==selIds.join(',')||before!==pending||texture!==mat||z!==b('level').value||source!==t.value||mode.value!=='online'||previewImage!==image)bad('输入、地图或选区已变化，请重新预览。');
    if(!result.plan||Object.keys(result.plan).length!==1)bad(result.Detail||'没有获得有效的组合规划。');
    projectOperations(result.plan.operations,true)
   }
   if(live())dialog.close()
  }catch(e){if(live())b('error').textContent=e.message}
  finally{busy=false;if(live())update()}
 };
 update()
}
listen('layout',layoutEditor);
