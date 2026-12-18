// All compiler paths come from the local runner. Only the main process can
// submit a newly chosen directory, and only after a native folder dialog.
(()=>{
 const settings=$('compilerDialog'),support=$('supportDialog');
 const names=['hlcsg','hlbsp','hlvis','hlrad'];
 let selecting=false;
 const busy=()=>!!window.UKS?.BuildView?.busy;
 const native=()=>typeof window.uksDesktop?.chooseCompiler==='function';
 function welcomeHint(f){
  if(!f)return '将地图编译为 BSP 需要 VHLT。编辑和保存工程无需编译器。';
  if(f.ready)return (f.source==='embedded'?'内置 VHLT V34':'外部 VHLT')+' 已就绪，可直接将地图编译为 BSP，供 CS 1.6 加载。';
  if(f.source==='none')return '首次编译 BSP 前，请先配置 VHLT。编辑和保存工程无需编译器。';
  if(f.source==='embedded')return '内置 VHLT 未就绪。编译 BSP 前，请检查缺失的程序或选择外部目录。';
  return '当前 VHLT 目录不可用。编译 BSP 前，请检查目录和所需程序。';
 }
 function controls(){
  const disabled=selecting||busy()||!native();
  $('compilerChoose').disabled=$('buildCompilerChoose').disabled=disabled;
  $('compilerClose').disabled=selecting;
  $('compilerRestore').disabled=disabled||!window.uksDesktop?.restoreCompiler;
  $('compile').disabled=$('buildFilePick').disabled=busy()||selecting||!features?.ready;
  $('refresh').disabled=busy()||selecting;
  $('compilerChoose').textContent=selecting?'正在检查…':features?.source==='embedded'?'选择外部目录':'选择目录';
 }
 function render(f,candidate=null){
  const ready=!!f?.ready;
  const diagnostic=candidate||f;
  const embedded=f?.source==='embedded';
  const label=!f?'未连接本机':ready?(embedded?'内置 · 已就绪':'已就绪'):f.source==='none'?'未配置':'需要检查';
  $('compilerRestore').hidden=!f?.personal||embedded;
  $('compilerSteps').hidden=embedded&&ready;
  $('compilerStepsTitle').textContent=ready?'更换外部编译器':'首次配置';
  $('embeddedHint').hidden=!(embedded&&ready);
  $('compilerStatus').textContent=candidate?'缺少程序 · 未保存':label;
  $('compilerStatus').dataset.ready=String(ready);
  $('settingsCompilerState').textContent='VHLT · '+label;
  const hint=welcomeHint(f);
  if(UKSI18N.source($('welcomeCompilerHint'))!==hint)$('welcomeCompilerHint').textContent=hint;
  $('compilerPath').translate=!(diagnostic?.tools&&!(embedded&&ready));
  $('compilerPath').title=diagnostic?.tools||'';
  $('compilerPath').textContent=embedded&&ready?'内置 VHLT V34 · Windows x64':diagnostic?.tools||(f?.Detail&&f.source!=='none'?f.Detail:'尚未选择工具目录');
  const files=diagnostic?.compilers||[];
  $('compilerPrograms').replaceChildren(...names.map(name=>{
   const li=document.createElement('li'),file=files.find(file=>file===name||file===name+'.exe'||file===name+'_x64.exe');
   const checked=diagnostic&&diagnostic.source!=='none';
   li.dataset.state=file?'found':checked?'missing':'unknown';
   li.textContent=(file?'✓  ':checked?'×  ':'–  ')+name;
   li.title=file||(!checked?'待选择目录':'缺少或不可用')+' · '+name;
   li.setAttribute('aria-label',name+' '+(file?'已找到':checked?'缺少或不可用':'待检查'));
   return li
  }));
  $('buildCompilerSetup').hidden=ready;
  if(ready)$('buildCompilerFeedback').textContent='';
  if(!native()){
   const hint='请在桌面版选择目录，或手动设置 paths.ini 中的 VHLT 路径后刷新。';
   $('compilerFeedback').textContent=$('buildCompilerFeedback').textContent=hint
  }else if(busy())$('compilerFeedback').textContent='编译结束后可以更换目录。';
  else if(!selecting&&UKSI18N.source($('compilerFeedback'))==='编译结束后可以更换目录。')$('compilerFeedback').textContent='';
  controls()
 }
 async function choose(feedback,restore=false){
  if(selecting||busy()||!native())return;
  selecting=true;controls();feedback.textContent='';
  try{
   const result=await (restore?window.uksDesktop.restoreCompiler():window.uksDesktop.chooseCompiler());
   if(result?.canceled)return;
   await status();
   if(result?.OK&&features?.ready){
    feedback.textContent=restore?'已恢复内置 VHLT。':'已保存目录。下次启动将继续使用。';
   }else if(result?.OK){
    feedback.textContent='已写入目录，但尚未检测到完整的工具。请刷新路径。'
   }else{
    if(!restore&&!features?.ready&&result?.tools&&result.missing?.length)render(features,result);
    feedback.textContent=(result?.Detail||'未能设置编译器。')+(features?.ready?' 已保留原来的可用目录。':'')
   }
  }catch{feedback.textContent='无法选择目录，请检查本机服务后重试。'}
  finally{selecting=false;controls()}
 }
 $('welcomeCompiler').onclick=$('settingsCompiler').onclick=event=>{
  $('compilerClose').textContent=event.currentTarget===$('welcomeCompiler')?'返回欢迎页':'返回设置';
  $('compilerFeedback').textContent='';
  settings.showModal();settings.querySelector('.compilerBody').scrollTop=0;
  render(features);status()
 };
 $('compilerRestore').onclick=()=>choose($('compilerFeedback'),true);
 $('compilerChoose').onclick=()=>choose($('compilerFeedback'));
 $('buildCompilerChoose').onclick=()=>choose($('buildCompilerFeedback'));
 $('compilerClose').onclick=()=>settings.close();
 settings.addEventListener('cancel',e=>{if(selecting)e.preventDefault()});
 $('build').addEventListener('close',()=>{$('buildCompilerFeedback').textContent=''});
 $('settingsSupport').onclick=()=>{support.showModal();support.querySelector('.supportBody').scrollTop=0};
 $('supportClose').onclick=()=>support.close();
 window.UKSCompiler=Object.freeze({render,get selecting(){return selecting}});
 render(features);
})();
