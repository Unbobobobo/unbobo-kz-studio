// One dialog, one immutable snapshot and one undo transaction. The optional
// planner can only change the proposed style, never an entity or a selection.
const LightingUI15=(()=>{
 'use strict';
 const L=Lighting15,d=el('dialog');d.id='blighting15';d.setAttribute('aria-labelledby','bl15Title');
 d.innerHTML=`
 <header class="l15head"><div><strong id="bl15Title">智能布光</strong><span id="bl15Scope"></span></div>
 <nav id="bl15Modes"><button data-op="fill">智能补光</button><button data-op="route">按路线重布</button><button data-op="clear">清除光源</button></nav>
 <button id="bl15Close" class="ghost" aria-label="关闭智能布光">×</button></header>
 <div class="l15body">
  <section class="l15visual">
   <div class="l15bar"><nav><button id="bl15Map">俯视图</button><button id="bl15View">3D 效果</button></nav><span class="spc"></span>
   <nav><button id="bl15Before">原图</button><button id="bl15After">方案</button></nav><button id="bl15Reset" class="ghost">复位</button></div>
   <div class="l15stage" id="bl15Stage"><canvas id="bl15Plane" aria-label="路线照明分布，可缩放并点击查看落脚点"></canvas>
    <canvas id="bl15Scene" aria-label="三维光照预览，可拖动环视" hidden></canvas>
    <span id="bl15Legend"><i></i>已覆盖<i></i>偏暗<i></i>光源</span>
    <span id="bl15Caption"></span>
   </div>
   <div class="l15bar l15step"><button id="bl15Prev" title="上一个采样点">‹</button><button id="bl15Next">下一落脚点</button><button id="bl15Dark">查看暗处</button>
    <span class="spc"></span><small>3D 为近似效果，应用后按 F7 复核</small></div>
   <div id="bl15Metrics"></div>
   <div id="bl15Notes" role="status"></div>
  </section>
  <aside class="l15settings">
   <div id="bl15Explain"></div>
   <label class="l15row" id="bl15RangeRow">补光范围<select id="bl15Range"><option value="all">全图</option><option value="selection">仅选中固体</option></select></label>
   <div id="bl15Looks">
    <div class="l15bar"><b>场景预设</b><span class="spc"></span><small id="bl15StyleHint"></small></div>
    <div id="bl15Presets"></div>
    <div class="l15bar l15colors"><label>主光<input type="color" id="bl15Main"></label><label>重点光<input type="color" id="bl15Accent"></label><span class="spc"></span><button class="ghost" id="bl15Restore">还原预设</button></div>
    <label class="l15slider">亮度<input type="range" id="bl15Power" min="120" max="650" step="1"><output id="bl15PowerVal"></output></label>
    <label class="l15slider">参考间距<input type="range" id="bl15Spacing" min="96" max="512" step="1"><output id="bl15SpacingVal"></output></label>
    <label class="l15row">本次最多新增<input id="bl15Limit" type="number" min="1" max="192" step="1" value="96"></label>
    <label class="l15check"><input id="bl15Fixtures" type="checkbox" checked>自动安装壁灯或吊灯</label>
   </div>
   <div id="bl15Keep">
    <div class="l15bar"><b>保留原灯</b><span class="spc"></span><button id="bl15All" class="ghost">取消所有保留</button></div>
    <label class="l15check"><input id="bl15Sun" type="checkbox"><span>环境光与太阳光</span></label>
    <label class="l15check"><input id="bl15Linked" type="checkbox"><span>带名称或联动的灯</span></label>
    <label class="l15check"><input id="bl15Picked" type="checkbox"><span>当前选中的光源</span></label>
    <label class="l15check"><input id="bl15Clean" type="checkbox" checked>一并移除对应的 UKS 灯具</label>
    <small>包括隐藏组的光源。普通建筑、手工灯具、发光贴图和编译器的光照设置不变。</small>
   </div>
   <details id="bl15AI"><summary>AI 配光建议<span>可选</span></summary>
    <small id="bl15Service"></small><textarea id="bl15Prompt" rows="2" maxlength="600" placeholder="例如，雨后的矿场，冷色主光，跳台转角用暖色"></textarea>
    <small>仅发送这段描述、预设、模式、尺寸及数量统计。不会上传地图文件、贴图或坐标。</small>
    <small id="bl15Price"></small><div class="l15bar"><button id="bl15Config">配置 API</button><button id="bl15Suggest">获取配光建议</button></div>
    <div id="bl15AIStatus" role="status"></div></details>
  </aside>
 </div>
 <footer><span id="bl15Result"></span><button id="bl15Cancel">取消</button><button id="bl15Apply" class="primary">应用方案</button></footer>`;
 $('bench').append(d);
 const n=id=>b('l15'+id),entry=wbtn('智能布光　›',()=>{b('lpClose').click();open()});
 entry.id='bsmart15';entry.title='智能补光、按路线重布或清除全图光源';entry.setAttribute('aria-haspopup','dialog');
 const related=el('div',null,'lightBlock171');
 related.append(entry,el('small','补光、按路线重布、清除光源和灯具安装'));
 b('lpBake').before(related);
 const state={preset:'factory',op:'fill',compare:false};
 let current=null,computed=null,full=null,local=null,anchor=null,generation=0,request=0,working=false;
 const valid=()=>d.open&&anchor&&revision===anchor.rev&&projectKey14===anchor.key&&items===anchor.items&&anchor.selected===selIds.join();
 const hex=rgb=>'#'+rgb.map(v=>v.toString(16).padStart(2,'0')).join('');
 const rgb=s=>s.slice(1).match(/../g).map(x=>parseInt(x,16));
 const buttons=Object.entries(L.presets).map(([id,preset])=>{
  const button=el('button');button.dataset.preset=id;button.title=preset.desc;
  const strip=el('span');strip.style.background='linear-gradient(100deg,'+hex(preset.main)+' 0% 58%,'+hex(preset.accent)+' 59% 100%)';
  button.append(strip,el('span',preset.name));button.onclick=()=>{palette(preset);refresh()};
  n('Presets').append(button);return button
 });
 function error(reason){n('Notes').textContent=reason;n('Notes').classList.add('l15warn')}
 const renderView=lightingView15(n('Stage'),n('Plane'),n('Scene'),n('Caption'),error);
 const pressed=(button,yes)=>{button.classList.toggle('active',yes);button.setAttribute('aria-pressed',String(yes))};
 function palette(s){
  state.preset=s.preset;n('Main').value=hex(s.main);n('Accent').value=hex(s.accent);
  n('Power').value=s.intensity;n('Spacing').value=s.spacing;
  for(const k of buttons)pressed(k,k.dataset.preset===s.preset);
  n('StyleHint').textContent=L.presets[s.preset].desc
 }
 function syncView(){
  pressed(n('Map'),!renderView.three);pressed(n('View'),renderView.three);
  pressed(n('Before'),state.compare);pressed(n('After'),!state.compare);
  n('Legend').hidden=renderView.three;
  if(current){
   n('Dark').disabled=!(state.compare?current.darkBefore:current.dark);
   n('Prev').disabled=n('Next').disabled=!current.points.length
  }
 }
 const onViewChange=()=>{if(d.open)syncView()};
 new MutationObserver(onViewChange).observe(n('Scene'),{attributes:true,attributeFilter:['hidden']});
 function viewOld(old){
  state.compare=old;syncView();if(current)renderView.set(current,old)
 }
 n('Before').onclick=()=>viewOld(true);n('After').onclick=()=>viewOld(false);
 n('Map').onclick=()=>{renderView.set3(false);syncView()};
 n('View').onclick=()=>{renderView.set3(true);syncView()};
 n('Reset').onclick=()=>renderView.reset();
 n('Prev').onclick=()=>renderView.target(true);n('Next').onclick=()=>renderView.target();n('Dark').onclick=()=>renderView.target(false,true);
 function apiState(){
  const ready=host&&AISettings.ready('plan');
  n('Service').textContent=ready?'建造规划 · '+AISettings.name('plan')+'　建议只更新预览。':'可在“AI 与 API”配置建造规划模型，也可以直接用本地预设。';
  n('Suggest').disabled=!ready||working||!current?.points.length||!valid();
  n('Suggest').textContent=working?'正在获取…':'获取配光建议';
  n('Config').disabled=working
 }
 function message(text){n('AIStatus').textContent=text}
 function input(){
  return {mode:state.op,preset:state.preset,main:rgb(n('Main').value),accent:rgb(n('Accent').value),intensity:+n('Power').value,spacing:+n('Spacing').value,
   limit:state.op==='clear'?96:n('Limit').valueAsNumber,fixtures:n('Fixtures').checked,keepSun:n('Sun').checked,
   keepLinked:n('Linked').checked,keepIds:n('Picked').checked?anchor.picked:[],cleanFixtures:n('Clean').checked}
 }
 function update(){
  const route=state.op==='route',fill=state.op==='fill',clear=state.op==='clear';
  n('Keep').hidden=fill;n('Looks').hidden=n('AI').hidden=clear;n('RangeRow').hidden=!fill;
  n('Explain').textContent=fill?'保留原灯，检查每个落脚点的直射光，只为估算偏暗的位置补光。':route?
   '按全图路线重新布光。替换未受保护的原灯，优先照亮起终点、回传和转角。':
   '清除全图的光源实体。可按下方类别保留部分灯，核对数量后再确认。';
  for(const x of n('Modes').children)pressed(x,x.dataset.op===state.op);
  n('PowerVal').textContent=n('Power').value;n('SpacingVal').textContent=n('Spacing').value+' u';
  n('Apply').disabled=true;current=null;n('Result').textContent='';
  if(!valid())bad('工程或选区已改变，请重新打开智能布光。');
  if(fill&&n('Range').value==='selection'){
   if(!anchor.brushes.length)bad('选区中没有固体。');
   computed=local??=L.inspect(items,anchor.brushes)
  }else computed=full??=L.inspect(items);
  const opt=input(),data=L.plan(computed,opt);
  current=data;
  n('Scope').textContent=(computed.ids?'选区':'全图')+' · '+data.points.length+' 个采样点';
  n('Metrics').replaceChildren();
  for(const [label,value]of [['原有光源',computed.src.lights.length],['移除光源',data.del.length],['新增光源',data.created.length],['新增灯具',data.placed.length],['估算暗处',data.darkBefore+' → '+data.dark]]){
   const block=el('div');block.append(el('small',label),el('b',value));n('Metrics').append(block)
  }
  const num=kind=>data.points.filter(q=>q.kind===kind).length;
  const parts=[];
  if(!clear&&data.points.length)parts.push(kzMode()?'下沉台 '+num('bhop')+'　坡面 '+num('slide')+'　回传 '+num('landing')+'　·　连线表示可能的路径':'按可站立表面与出生区估算');
  if(data.fixtures.length)parts.push('同时移除 '+data.fixtures.length+' 件 UKS 灯具。');
  if(clear)parts.push('按光源实体清理，无法消除贴图发光和编译时的环境亮度。');
  if(!clear&&fill&&!data.created.length&&!data.dark&&data.points.length)parts.push('采样点均已满足当前估算亮度，无需补光。');
  if(!clear&&data.points.length&&opt.fixtures&&data.placed.length&&!data.warnings.length)parts.push('灯具不挡人，可单独修改。');
  const alerts=clear?data.warnings.filter(s=>/联动灯|没有可清除/.test(s)):data.warnings;
  n('Notes').classList.remove('l15warn');n('Metrics').classList.toggle('l15darker',data.dark>data.darkBefore);n('Notes').replaceChildren();
  if(alerts.length)n('Notes').append(el('div',alerts.join(' '),'l15warn'));
  if(parts.length)n('Notes').append(el('div',parts.join('　')));
  n('Notes').scrollTop=0;
  const remains=data.retained.length+data.created.length;
  n('Result').textContent='应用后 '+remains+' 个光源　·　'+(data.canApply?'Ctrl+Z 可整批撤销':'没有可应用的改动');
  n('Apply').disabled=!data.canApply;n('Apply').textContent=clear?'确认清除 '+data.del.length+' 盏':route?'应用重布方案':'添加 '+data.created.length+' 盏灯';
  n('Apply').classList.toggle('l15delete',clear);
  viewOld(false);apiState()
 }
 function refresh(manual=true){
  generation++;
  if(manual&&!working)message('');
  try{update()}catch(e){error(e.message);n('Apply').disabled=true;apiState()}
 }
 function change(op){
  state.op=op;const clear=op==='clear';
  n('Sun').checked=n('Linked').checked=n('Picked').checked=!clear;
  n('Clean').checked=true;n('AI').open=false;d.querySelector('aside').scrollTop=0;refresh()
 }
 for(const btn of n('Modes').children)btn.onclick=()=>{if(state.op!==btn.dataset.op)change(btn.dataset.op)};
 for(const id of ['Power','Spacing','Limit','Main','Accent','Range','Fixtures','Sun','Linked','Picked','Clean'])n(id).oninput=()=>refresh();
 n('Restore').onclick=()=>{palette(L.presets[state.preset]);refresh()};
 n('All').onclick=()=>{n('Sun').checked=n('Linked').checked=n('Picked').checked=false;n('Clean').checked=true;refresh()};
 n('AI').ontoggle=()=>{if(n('AI').open){apiState();n('AI').scrollIntoView({block:'nearest'})}};
 n('Price').textContent=apiPricing;
 n('Config').onclick=()=>AISettings.open(()=>{if(d.open)apiState()});
 n('Prompt').oninput=()=>{generation++;if(!working)message('')};
 n('Suggest').onclick=async()=>{
  if(working||!valid()||!current?.points.length||state.op==='clear')return;
  const owner=++request,serial=generation,stamp=AISettings.stamp();
  try{
   onlineReady('plan');working=true;apiState();
   message('正在向 '+AISettings.name('plan')+' 请求建议，原图保持不变。');
   const summary=L.summary(computed,state.op,state.preset);
   const result=await api('lighting',{prompt:n('Prompt').value.trim(),...stamp,summary});
   if(request!==owner||!valid())return;
   if(serial!==generation||stamp.revision!==AISettings.stamp().revision){message('参数已改变，已忽略之前的建议。');return}
   if(!result.OK||!result.lighting)bad(result.Detail||'服务商没有返回可用的配光建议。');
   const design=L.style(result.lighting);palette(design);refresh(false);
   message('建议已预览。'+result.lighting.note)
  }catch(e){if(request===owner&&valid())message('保留本地方案。'+e.message)}
  finally{if(request===owner){working=false;apiState()}}
 };
 function close(){
  request++;working=false;renderView.release();current=anchor=full=local=computed=null;n('Prompt').value='';message('');
  if(d.open)d.close()
 }
 d.oncancel=e=>{e.preventDefault();close()};d.onclose=()=>{if(!d.open&&anchor)close()};
 n('Close').onclick=n('Cancel').onclick=close;
 n('Apply').onclick=()=>{
  try{
   if(!valid()||!current?.canApply)bad('工程或选区已改变，请重新打开智能布光。');
   const {remove,del,created,add,placed}=current;
   const keep=new Set(selected().map(i=>i.lines||i.e)),oldFace=fi;
   const remaining=doc.filter(e=>!remove.has(e));
   const answer=remaining.concat(add);
   if(del.some(i=>!doc.includes(i.e))||answer[0]!==doc[0])bad('地图已变更，请重新预览。');
   B.flatten(answer);
   edit(()=>{
    doc=answer;selIds=pickFrom([...keep]);fi=selIds.length===1?oldFace:-1
   },'智能布光已应用。移除 '+del.length+' 盏，新增 '+created.length+' 盏和 '+placed.length+' 件灯具。按 F7 复核，Ctrl+Z 可撤销。');
   close()
  }catch(e){error(e.message);n('Apply').disabled=true}
 };
 function open(scope=false){
  if(d.open)return;
  if(Preview13.immersive||Preview13.busy||inspection||BuildView.busy||pending||drag||poly||Cut107.pending||surfaceTool?.pending||directTool?.pending||directTool?.picking||FaceDrag.dragging)
   bad('请先结束当前预览、建造或编译，再打开智能布光。');
  Flight.stop();
  const lights=L.sources(items),picked=selected().filter(L.isLight).map(i=>i.id),brushes=selected().filter(i=>!i.point).map(i=>i.id);
  anchor={rev:revision,key:projectKey14,items,selected:selIds.join(),picked,brushes};
  n('Range').value=scope&&brushes.length?'selection':'all';n('Range').options[1].disabled=!brushes.length;n('Range').options[1].textContent='仅选中固体（'+brushes.length+'）';
  for(const [id,name,count]of [['Sun','环境光与太阳光',lights.sun.length],['Linked','带名称或联动的灯',lights.linked.length],['Picked','当前选中的光源',picked.length]]){
   n(id).disabled=!count;n(id).nextElementSibling.textContent=name+'（'+count+'）'
  }
  n('Clean').disabled=!lights.fixtures.length;n('Clean').parentElement.hidden=!lights.fixtures.length;
  n('Limit').value=96;palette(L.presets[state.preset]);d.showModal();change('fill')
 }
 return {open,close,get plan(){return current},get active(){return d.open}}
})();
