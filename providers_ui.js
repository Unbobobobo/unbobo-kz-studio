// The UI retains only server-supplied public metadata. Temporary keys are read
// directly from password controls for a single same-origin POST, then discarded.
const AISettings=(()=>{
 const dialog=$('apiDialog'),grid=$('apiGrid'),notice=$('apiNotice'),save=$('apiSave'),close=$('apiClose');
 const roles=['plan','image'],ui={};
 let state=null,opening=0,saving=false,after=null,testing=false;
 const byID=id=>state?.catalog.find(v=>v.id===id);
 const name=role=>byID(state?.[role]?.provider)?.label||'在线服务';
 const ready=role=>state?state[role].ready:!host&&!!features?.ai;
 const stamp=()=>state?{revision:state.revision}:{};
 function note(text,error=false){notice.textContent=text;notice.dataset.error=error?'yes':'no'}
 function wipe(){for(const f of Object.values(ui))f.key.value=''}
 function paint(){
  if(!state)return;
  b('engine').options[1].textContent=name('plan')+' · 在线';
  b('engine').title='建造规划 · '+name('plan')+' '+state.plan.model;
  b('textureEngine').options[1].textContent=name('image')+' · 在线';
  b('conn').textContent=state.plan.ready||state.image.ready?'本机 · AI 已配置':'本机已连接';
  b('conn').title='建造规划　'+name('plan')+(state.plan.ready?' · 已填密钥':' · 未配置')+'\n纹理生成　'+name('image')+(state.image.ready?' · 已填密钥':' · 未配置');
  if(b('tex').open)texMode(isRef);
  after?.()
 }
 function accept(s){
  if(!s?.OK||!Array.isArray(s.catalog)||!s.plan||!s.image)throw Error(s?.Detail||'无法读取本机配置。');
  if(state&&s.revision<state.revision)return;
  state=s;paint()
 }
 function info(role){
  const f=ui[role],v=byID(f.provider.value);if(!v)return;
  const current=state[role],same=v.id===current.provider,active=same&&current.ready&&!f.clear;
  f.status.dataset.ready=active?'yes':'no';
  f.status.textContent=f.clear?'待清除':!same?'待应用':active?(current.source==='session'?'本次已配置':'来自环境变量'):'未配置';
  f.key.placeholder=active?'已配置，留空保留':'粘贴此平台的 API Key';
  f.help.textContent=role==='plan'?'用于智能建造、组合建造、参考图建造和 AI 配光建议。识图需选择支持图片输入的模型。':v.id==='minimax'?'当前仅开放文生图。制作图生图纹理请切换平台。':'纹理工坊可用文生图和图生图，预览后可保存为 WAD3。';
  f.probe.disabled=!active||testing||!!f.key.value||current.model!==f.model.value.trim();
  f.probe.title=f.probe.disabled?'请先应用该项配置':'发送示例描述。'+apiPricing;
  f.env.textContent=v.env;f.link.href=v.portal;f.link.title=v.label+' 官方控制台';
  f.remove.disabled=!(f.clear||same&&current.source==='session'||f.key.value);
  f.remove.textContent=f.clear?'撤销清除':'清除临时密钥';
  f.model.placeholder=v[role]
 }
 function field(role){
  const title=role==='plan'?'建造规划':'纹理生成',tag=role==='plan'?'Plan':'Image',p='api'+tag;
  const box=el('fieldset');box.setAttribute('aria-label',title);
  // All markup is fixed, independent of provider data.
  box.innerHTML='<div class="apiLine"><h3>'+title+'</h3><span class="apiState" id="'+p+'Status"></span></div>'+
   '<p class="apiHelp" id="'+p+'Help"></p>'+
   '<div class="apiField"><div class="apiLine"><label for="'+p+'Provider">服务商</label><a id="'+p+'Portal" target="_blank" rel="noreferrer noopener">官方控制台 ↗</a></div><select id="'+p+'Provider"></select></div>'+
   '<div class="apiField"><div class="apiLine"><label for="'+p+'Model">模型 ID</label><button id="'+p+'Default" class="apiMini">恢复默认</button></div><input id="'+p+'Model" maxlength="128" autocomplete="off" spellcheck="false"></div>'+
   '<div class="apiField"><div class="apiLine"><label for="'+p+'Key">API Key</label><button id="apiClear'+tag+'" class="apiMini">清除临时密钥</button></div><input type="password" id="'+p+'Key" maxlength="4096" autocomplete="new-password" spellcheck="false" autocapitalize="none"></div>'+
   '<div class="apiEnv"><code id="'+p+'Env" title="Windows 密钥环境变量"></code><button class="apiMini" id="'+p+'Probe">测试'+(role==='plan'?'规划':'生图')+'</button></div>';
  grid.append(box);
  const f=ui[role]={box,provider:$(p+'Provider'),model:$(p+'Model'),key:$(p+'Key'),help:$(p+'Help'),status:$(p+'Status'),remove:$('apiClear'+tag),link:$(p+'Portal'),env:$(p+'Env'),probe:$(p+'Probe'),clear:false};
  f.probe.onclick=()=>probe(role);
  f.provider.onchange=()=>{
   f.key.value='';f.clear=false;
   const v=byID(f.provider.value);
   f.model.value=v.id===state[role].provider?state[role].model:v[role];
   info(role);note('切换平台不会带入原密钥。点“应用配置”生效。')
  };
  $(p+'Default').onclick=()=>{f.model.value=byID(f.provider.value)[role];info(role);note('已填回默认模型，点“应用配置”生效。')};
  f.remove.onclick=()=>{f.key.value='';f.clear=!f.clear;info(role);note(f.clear?'应用后将移除这项临时密钥。':'已撤销清除。')};
  f.key.oninput=()=>{f.clear=false;info(role);note('点“应用配置”在本机保存，本次操作不调用模型。')};
  f.model.oninput=()=>{info(role);note('请填写此账户能使用的模型 ID。')}
 }
 // Tests are explicit, paid-capable sample generations. The form contains no
 // project data and cannot send a pending replacement key or stale model.
 const trial=$('apiTry'),send=$('apiTrySend'),dismiss=$('apiTryClose'),preview=$('apiTryPicture'),outcome=$('apiTryStatus');
 let trialID=0;
 dismiss.onclick=()=>trial.close();
 trial.onclose=()=>{trialID++;preview.removeAttribute('src');preview.hidden=true};
 function probe(role){
  if(!host||testing||!ready(role)||ui[role].probe.disabled)return;
  const isPlan=role==='plan',saved=state[role],rev=state.revision,id=++trialID;
  const sample=UKSI18N.translate(isPlan?'向右生成 4 级台阶，每级升高 16，宽 96。':'青灰色砖墙，浅灰勾缝，无缝平铺。');
  $('apiTryTitle').textContent=isPlan?'测试建造规划':'测试纹理生成';
  $('apiTryTarget').textContent=name(role)+' · '+saved.model;
  $('apiTryPrompt').textContent=sample;
  outcome.textContent='会向该平台发送上面的示例描述和生成要求，调用一次模型。不会发送地图或你的参考图，也不会修改工程。\n\n'+apiPricing;
  dismiss.textContent='取消';send.hidden=false;preview.hidden=true;
  trial.showModal();
  send.onclick=async()=>{
   if(testing||id!==trialID||send.hidden)return;
   testing=true;send.hidden=true;dismiss.textContent='关闭';
   for(const f of Object.values(ui))f.probe.disabled=true;
   outcome.textContent='正在等待平台返回结果。关闭窗口不会撤回已发送的请求。';
   const start=performance.now();
   try{
    const r=await api(role,{prompt:sample,revision:rev});
    if(id!==trialID||!trial.open)return;
    if(isPlan?!r.plan:!r.image)throw Error(r.Detail||'没有收到有效结果。');
    if(!isPlan){
      preview.src='data:'+(r.mime==='image/jpeg'?'image/jpeg':'image/png')+';base64,'+r.image;
      await preview.decode();if(id!==trialID||!trial.open)return;preview.hidden=false
    }
    const kinds={stairs:'台阶',platforms:'跳台',terrain:'地形',arch:'拱门',wall:'岩壁'};
    const detail=isPlan?'收到可编辑参数 · '+(kinds[r.plan.kind]||'构件')+' × '+r.plan.count:'已收到图片 · '+preview.naturalWidth+' × '+preview.naturalHeight;
    outcome.textContent='本次调用成功，用时 '+((performance.now()-start)/1000).toFixed(1)+' 秒。'+detail+'。';
    if(rev===state.revision)note(name(role)+(isPlan?' 规划':' 生图')+'测试成功。')
   }catch(e){if(id===trialID&&trial.open)outcome.textContent='测试未通过。'+(e.message==='Failed to fetch'?'请确认 UKS.exe 仍在运行。':e.message)}
   finally{testing=false;if(state)for(const k of roles)info(k)}
  }
 }
 function render(){
  for(const role of roles){
   const f=ui[role],c=state[role];f.clear=false;f.key.value='';
   f.provider.replaceChildren(...state.catalog.filter(v=>v[role]).map(v=>new Option(v.label,v.id)));
   f.provider.value=c.provider;
   if(!f.provider.value)f.provider.selectedIndex=0;
   f.model.value=c.model||byID(f.provider.value)[role];info(role);
   f.box.disabled=false
  }
 }
 async function open(callback){
  if(dialog.open)return;
  const n=++opening;after=typeof callback==='function'?callback:null;
  wipe();save.disabled=true;for(const f of Object.values(ui))f.box.disabled=true;
  dialog.showModal();dialog.querySelector('.apiBody').scrollTop=0;
  if(!host){note('请从解压目录运行 UKS.exe 后再配置。独立网页只提供离线功能。',true);return}
  note('正在读取本机配置…');
  try{
   const s=await api('providers',{action:'get'});if(n!==opening||!dialog.open)return;
   accept(s);render();save.disabled=false;
   note('应用配置不会联网验证密钥或模型权限。')
  }catch{if(n===opening)note('未连接本机服务，请从 UKS.exe 重新打开。',true)}
 }
 save.onclick=async()=>{
  if(!host||!state||save.disabled||saving)return;
  const body={action:'set',revision:state.revision};
  for(const role of roles){
   const f=ui[role];
   body[role]={provider:f.provider.value,model:f.model.value.trim(),key:f.key.value.trim(),clear:f.clear};
  }
  saving=true;save.disabled=close.disabled=true;for(const f of Object.values(ui))f.box.disabled=true;
  note('正在应用…');
  try{
   const request=api('providers',body);wipe();
   for(const role of roles)body[role].key='';
   const s=await request;
   if(!s.OK){note(s.Detail||'配置未生效。请检查输入。',true);return}
   accept(s);render();note('配置已应用。本次未联网验证密钥或模型权限。')
  }catch{note('无法确认配置。请重新打开，检查本机服务。',true)}
  finally{wipe();saving=false;save.disabled=close.disabled=false;for(const f of Object.values(ui))f.box.disabled=false}
 };
 if(host)for(const role of roles)field(role);
 else{
  grid.hidden=true;
  dialog.querySelectorAll('.apiBody>p:not(#apiPricing)').forEach(p=>p.hidden=true);
  const help=el('p','当前为离线网页。使用 Windows 版时，运行 UKS.exe，再从开屏或右上角“设置”接入自己的 API。建造规划和纹理生成可以分开配置。');
  dialog.querySelector('.apiBody').append(help)
 }
 close.onclick=()=>{wipe();dialog.close()};
 dialog.oncancel=e=>{if(saving)e.preventDefault();else wipe()};
 dialog.onclose=()=>{opening++;wipe();after=null};
 window.addEventListener('pagehide',wipe);
 $('welcomeAPI').onclick=$('settingsAPI').onclick=b('textureAPI').onclick=()=>open();
 if(host)api('providers',{action:'get'}).then(accept).catch(()=>{});
 return {open,name,ready,stamp,noImageRef:()=>state?.image.provider==='minimax'}
})();
