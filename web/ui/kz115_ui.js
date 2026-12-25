// Author-directed entity operations only. The text planner never calls these
// commands. Keep one immutable selection while the dialog temporarily yields
// the viewport to KZPick115, then validate the live document again on commit.
const BasicEntity115=(()=>{
 'use strict';
 const names={bhop:'Bhop 跳台',start:'起点',finish:'终点',return:'回传区',landing:'落点',light:'点光源',spawn:'出生点',heal:'回血区'};
 const classes={bhop:'func_door',start:'func_button',finish:'func_button',return:'trigger_teleport',landing:'info_teleport_destination',light:'light',spawn:'info_player_start',heal:'trigger_hurt'};
 const art={
  spawn:'M12 3v4m0 10v4M3 12h4m10 0h4 M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M10 12h4m-2-2v4',
  heal:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z',
  bhop:'M3 6h18v4H3z M4 19h3m3 0h4m3 0h3 M12 11v5m-3-3 3 3 3-3',
  start:'M5 21V3m0 1h13l-3 4 3 4H5',
  finish:'M5 21V3m0 1h14v10H5 M12 4v10 M5 9h14 M8.5 4v5 M15.5 9v5',
  return:'M9 5 4 10l5 5 M4 10h11a5 5 0 0 1 0 10h-4',
  landing:'M19 10c0 5-7 11-7 11s-7-6-7-11a7 7 0 1 1 14 0 M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  light:'M9 17c0-4-4-4-4-9a7 7 0 1 1 14 0c0 5-4 5-4 9H9z M10 21h4'
 };
 const id=key=>'bkz115'+key,cap=s=>s[0].toUpperCase()+s.slice(1);
 function open(){
  if(inspection)bad('请返回可编辑的 3D 视口。');
  if(drag||orbitPointer!=null||directTool?.pending||surfaceTool?.pending||pending||poly)
   bad('请先确认当前建造，或按 Esc 取消预览后再设置实体。');
  const list=selected(),one=list.length===1?list[0]:null,kv=one?.e.kv,original=doc,rev=revision,ids=selIds.join(),kz=kzMode();
  const valid=()=>doc===original&&rev===revision&&ids===selIds.join()&&kzMode()===kz;
  const types=kz?Object.keys(names):['return','landing','light'];
  const timers={start:[],finish:[]},destinations=[];
  for(const e of doc){
   const t=KZ115.timer(e);if(t)timers[t].push(e);
   if(e.kv.classname===classes.landing&&e.kv.targetname&&!e.solids.length)destinations.push(e)
  }
  const prior=one?.point?(one.cls==='light'?'light':one.cls===classes.landing?'landing':''):'';
  const initial=prior||(kz&&list.length&&list.every(i=>i.cls===classes.heal&&KZ16.healing(i.e.kv))?'heal':'')||(list.length&&list.every(it=>it.cls==='trigger_teleport')?'return':'')||
   (kz&&KZ115.timer(kv))||(kz&&list.length?'bhop':!kz&&list.length?'return':'light');
  let kind=initial,applied=false;
  const root=el('div',null,'kz115'),tabs=el('div',null,'keTabs'),toolbar=el('div',null,'keHeading');
  root.id=id('Panel');tabs.setAttribute('role','group');tabs.setAttribute('aria-label','基础实体类型');
  const headline=el('strong'),code=el('code'),caption=el('div',null,'keNote'),summary=el('div',null,'keSummary');
  const buttons={},blocks={},fields={};
  const box=(cls,parent=root)=>{const n=el('div',null,cls);parent.append(n);return n};
  function button(key,text,click){
   const n=wbtn(text,click);n.id=id(key);return n
  }
  function field(key,text,val,container,type='number'){
   const input=el('input');input.id=id(key);input.type=type;if(type==='number')input.step='any';
   input.value=val;fields[key]=input;
   const lab=el('label');lab.append(el('span',text),input);container.append(lab);
   if(type==='number')input.onfocus=()=>input.select();
   return input
  }
  for(const k of types){
   const n=button(cap(k),names[k],()=>switchTo(k));
   n.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+art[k]+'"/></svg>';
   n.append(el('span',names[k]));n.title=classes[k];tabs.append(n);buttons[k]=n
  }
  toolbar.append(headline,code);root.append(tabs,toolbar,caption);
  const controls=box('keControls');
  const common=(key,val)=>{
   const all=list.map(i=>i.cls==='func_door'?i.e.kv[key]:undefined);
   return all.length&&all[0]!=null&&all.every(v=>v===all[0])?all[0]:val
  };
  const bhop=blocks.bhop=box('keCols',controls);
  field('Speed','移动速度 · u/s',common('speed',100),bhop);
  field('Wait','复位等待 · 秒',common('wait',1),bhop);
  field('Lip','保留厚度 lip · u',common('lip',4),bhop);
  const spawn=blocks.spawn=box('keSpawn',controls),heal=blocks.heal=box('keCols',controls);
  const existing=items.filter(i=>i.point&&i.cls===classes.spawn).length;
  const targetCount=field('Total','CT 目标总数',16,spawn);
  targetCount.min=1;targetCount.max=32;targetCount.step=1;
  const spacing=field('Step','中心间距 · u',48,spawn);spacing.min=32;spacing.max=256;
  const spawnYaw=field('SpawnYaw','朝向 · °',0,spawn);
  const healMode=options10([['top','保留地板，在顶面新建'],['brush','将所选固体转成回血区']],list.length&&list.every(it=>!it.point&&(it.ei===0||['func_wall','func_detail'].includes(it.cls)))?'top':'brush');
  healMode.id=id('HealMode');heal.append(lab10('创建方式',healMode));
  if(list.some(it=>it.cls===classes.heal)){healMode.options[1].textContent='修改所选回血区';healMode.disabled=true}
  healMode.onchange=()=>render();
  const strength=field('Strength','回血强度',one?.cls===classes.heal&&+kv.dmg<0?-kv.dmg:100,heal);
  strength.min=1;strength.max=9999;strength.step=1;
  let floor=one&&!one.point?one:null,anchorPoint=null;
  const spawnPick=button('SpawnPick','3D 选面',()=>{
   if(!valid())bad('地图或选区已变化，请重新打开基础实体。');
   b('modal').close();
   try{KZPick115.begin({kind:'spawn',onPick:(p,it)=>{floor=it;anchorPoint=p;show()},onCancel:show})}
   catch(e){show();throw e}
  });
  spawn.append(spawnPick);
  const preview=box('keSpawnPreview',spawn),map=el('canvas'),desc=el('div',null,'keNote');
  map.id=id('Grid');map.width=320;map.height=166;map.setAttribute('aria-label','新增出生点俯视预览');
  preview.append(map,desc);
  function drawGrid(plan){
   const c=map.getContext('2d'),w=map.width,h=map.height;
   c.clearRect(0,0,w,h);preview.hidden=!plan;
   if(!plan)return;
   const points=[...plan.places,...plan.skip],x=plan.origin[0],y=plan.origin[1];
   const scale=Math.min(1.8,(w/2-9)/Math.max(24,...points.map(p=>Math.abs(p[0]-x)+16)),(h/2-9)/Math.max(24,...points.map(p=>Math.abs(p[1]-y)+16)));
   c.save();c.translate(w/2,h/2);c.scale(scale,-scale);c.translate(-x,-y);
   c.fillStyle=uksLightCanvas()?'#e6edee':'#263743';c.beginPath();
   for(const p of plan.top.poly)c.lineTo(...p);
   c.closePath();c.fill();
   c.strokeStyle=uksLightCanvas()?'#aa5320':'#f5b775';c.lineWidth=2.7/scale;
   for(const [px,py] of plan.skip){c.beginPath();for(const k of [-1,1]){c.moveTo(px-9,py-9*k);c.lineTo(px+9,py+9*k)}c.stroke()}
   c.fillStyle=uksLightCanvas()?'#087261':'#79ddc1';
   for(const [px,py] of plan.places)c.fillRect(px-14,py-14,28,28);
   c.restore();
   desc.textContent='俯视 · 上方为 +Y，右侧为 +X。绿色方块为新增点位，叉号为避开的占用区。地板 #'+(floor.id+1)+'，中心位置 '+plan.origin.map(round).join(' / ')+'，出生高度 Z '+round(plan.top.z+40)+' u。'
  }
  function planSpawn(){return KZ16.spawn(doc,items,floor,{target:targetCount.valueAsNumber,step:spacing.valueAsNumber,yaw:spawnYaw.valueAsNumber,anchor:anchorPoint})}
  const selectedIds=new Set(list.map(i=>i.id));
  const linked=rows=>(rows||[]).filter(r=>r.members.some(i=>selectedIds.has(i))).length;
  const pathRows=(sceneMeta.constructions||[]).filter(r=>r.members.some(id=>selectedIds.has(id)));
  const paths=pathRows.length,terrains=linked(sceneMeta.landscapes);
  const retained=pathRows.filter(r=>r.binding==='bhop'||r.kind==='platform'&&r.members.every(id=>selectedIds.has(id))).length;
  const missingPlatforms=pathRows.filter(r=>r.kind==='platform'&&!r.binding).flatMap(r=>r.members.filter(id=>!selectedIds.has(id)));
  // Expanding a partial selection is explicit. Reopen with a fresh immutable
  // selection and carry over the three values the author has already typed.
  const wholePath=button('WholePath','选齐整排（+'+missingPlatforms.length+'）',()=>{
   if(!valid()||kind!=='bhop')bad('地图或选区已变化，请重新打开基础实体。');
   if(missingPlatforms.some(id=>!visibleItem(items[id])))bad('路径中有隐藏的平台，请先显示整排再选取。');
   if(missingPlatforms.some(id=>Locked16.has(id)))bad('路径中有锁定的平台，请先解锁再选取。');
   const typed=['Speed','Wait','Lip'].map(k=>[k,fields[k].value]);
   b('modal').close();selIds=[...selIds,...missingPlatforms];fi=-1;inspect();draw();highlight();open();
   for(const [k,v] of typed)$(id(k)).value=v;
   $(id('Speed')).dispatchEvent(new Event('input',{bubbles:true}))
  });
  const timer=blocks.timer=box('keTimer',controls);
  const target=el('code'),locate=button('Locate','定位已有按钮',()=>{
   const e=timers[kind]?.[0];if(!e||!valid())bad('请重新打开基础实体。');
   const it=items.find(i=>i.e===e&&!hiddenItems.has(i.id));
   if(!it)bad('该按钮在隐藏组里，请先显示对应组。');
   b('modal').close();isolated=null;choose(it.id);b('focus').click()
  });
  timer.append(target,locate);
  const mode=blocks.mode=box('keChoice',controls);
  const update=options10([['edit','编辑所选点'],['new','另外新建']]);
  update.id=id('Action');mode.append(lab10('操作',update));
  const links=blocks.links=box('keChoice',controls);
  const link=options10([['','同时新建落点'],...destinations.map((e,i)=>[String(i+1),'连接到 '+e.kv.targetname+'　·　'+(e.kv.origin||'坐标未设')])]);
  link.id=id('Link');links.append(lab10('连接方式',link));
  const oldLink=destinations.findIndex(e=>one?.cls===classes.return&&e.kv.targetname===kv.target);
  if(oldLink>=0)link.value=String(oldLink+1);
  const naming=blocks.naming=box('keName',controls),auto=KZ115.uniqueName(doc);
  const name=field('Name','落点名称 · targetname',auto,naming,'text');name.maxLength=63;
  const light=blocks.light=box('keLight',controls);
  const swatch=field('Color','灯光颜色','#ffffff',light,'color');
  const rgb=['Red','Green','Blue'].map((k,i)=>field(k,['红','绿','蓝'][i],255,light));
  const brightness=field('Brightness','亮度',400,light);
  const syncColor=()=>{
   if(rgb.every(f=>Number.isInteger(f.valueAsNumber)&&f.valueAsNumber>=0&&f.valueAsNumber<=255))
    swatch.value='#'+rgb.map(f=>f.valueAsNumber.toString(16).padStart(2,'0')).join('')
  };
  swatch.oninput=()=>rgb.forEach((f,i)=>f.value=parseInt(swatch.value.slice(1+i*2,3+i*2),16));
  for(const f of rgb)f.oninput=syncColor;
  if(prior==='light'){
   const a=String(kv._light||'255 255 255 400').trim().split(/\s+/).map(Number);
   if(a.length===4||a.length===3)rgb.forEach((f,i)=>f.value=a[i]);
   if(a.length===1||a.length===4)brightness.value=a.at(-1);
   syncColor()
  }
  const position=blocks.position=box('kePosition',controls);
  const coords=['X','Y','Z'].map(k=>field(k,k+' · u','',position));
  const yaw=field('Yaw','朝向 · °',0,position);
  const note=el('div',null,'keNote');
  const pick=button('Pick','3D 取点',()=>{
   if(!valid())bad('地图或选区已变化，请重新打开基础实体。');
   b('modal').close();
   try{
    KZPick115.begin({kind:kind==='light'?'light':'landing',
     onPick:p=>{coords.forEach((f,i)=>f.value=p[i]);show()},onCancel:show})
   }catch(e){show();throw e}
  });
  position.append(pick);pick.title='在 3D 中单击，返回这里核对点位。Esc 返回。';
  const geometry=list.filter(i=>!i.point),bounds=B.bounds(geometry);
  const anchor=geometry.length?[...bounds.center.slice(0,2),bounds.hi[2]]:[0,0,Number(b('level').value)||0];
  const readYaw=()=>Number(kv?.angles?.trim().split(/\s+/)[1]??kv?.angle??0)||0;
  const forms=new Map();
  function setPoint(){
   const editing=prior===kind&&update.value==='edit',same=forms.get(kind+'-'+editing);
   const p=editing?one.g.center:kind==='return'?['','','']:[anchor[0],anchor[1],anchor[2]+(kind==='light'?64:4)].map(round);
   coords.forEach((f,i)=>f.value=same?same.xyz[i]:p[i]);
   yaw.value=same?same.yaw:editing?readYaw():0;
   name.value=editing?kv.targetname||'':same?same.name:auto;
   name.readOnly=editing
  }
  const remember=editing=>forms.set(kind+'-'+editing,{xyz:coords.map(f=>f.value),yaw:yaw.value,name:name.value});
  update.onchange=()=>{remember(update.value!=='edit');setPoint();render()};
  link.onchange=()=>render();
  function switchTo(next){
   if(kind===next)return;
   remember(prior===kind&&update.value==='edit');kind=next;setPoint();render()
  }
  summary.setAttribute('role','status');root.append(note,summary);
  function options(){
   return {kind,origin:coords.map(f=>f.valueAsNumber),yaw:yaw.valueAsNumber,update:prior===kind&&update.value==='edit',
    create:kind==='return'&&!link.value,name:kind==='return'&&link.value?destinations[+link.value-1].kv.targetname:name.value,
    speed:fields.Speed.valueAsNumber,wait:fields.Wait.valueAsNumber,lip:fields.Lip.valueAsNumber,
    color:rgb.map(f=>f.valueAsNumber),brightness:brightness.valueAsNumber}
  }
  function apply(){
   if(applied||!valid())bad('地图或选区已变化，请重新打开基础实体。');
   if((kind==='spawn'||kind==='heal')&&!kz)bad('请先开启 KZ 地图创作增强。');
   const plan=kind==='spawn'?planSpawn():kind==='heal'?KZ16.heal(doc,list,strength.valueAsNumber,healMode.value==='top'):KZ115.plan(doc,list,options()),{entities,remove}=plan;
   if(plan.why)bad(plan.why);
   edit(()=>{
    // Updating an existing door or point must not renumber unrelated entities.
    // Only world brushes change owners. Converted brushes keep their group tags.
    const detach=[],created=[];
    for(const [i,e] of entities.entries()){
     const it=remove[i];
     if(it)inheritTags(e.solids[0]||e,it.lines||it.e);
     if(it?.ei)doc[it.ei]=e;
     else{if(it)detach.push(it);created.push(e)}
    }
    if(detach.length)removeItems(detach);
    doc.push(...created);selIds=pickFrom(entities.flatMap(e=>e.solids.length?e.solids:[e]));fi=-1
   },plan.notice+(kind==='bhop'&&retained?' 已保留 '+retained+' 组路径，选中任一跳台即可编辑路径。':'')+' 可用 Ctrl+Z 撤销。');
   applied=true
  }
  function render(){
   b('error').textContent='';
   for(const [key,btn] of Object.entries(buttons)){
    btn.classList.toggle('active',key===kind);btn.setAttribute('aria-pressed',String(key===kind))
   }
   const o=options(),isTimer=!!timers[kind],point=kind==='light'||kind==='landing'||o.create;
   const visible={spawn:kind==='spawn',heal:kind==='heal',bhop:kind==='bhop',timer:isTimer,mode:prior===kind,links:kind==='return',naming:kind==='landing'||o.create,light:kind==='light',position:point};
   for(const [key,node] of Object.entries(blocks))node.hidden=!visible[key];
   yaw.parentElement.hidden=kind==='light';position.classList.toggle('keNoYaw',kind==='light');
   controls.classList.toggle('keInline',!!(visible.links||visible.mode)&&visible.naming);
   code.textContent=classes[kind];note.hidden=false;
   let label,info,why='',n=list.length;
   const action=b('kz115Apply');
   if(kind==='spawn'){
    headline.textContent='补齐 CT 出生点';
    caption.textContent='选择一块地板，或点“3D 选面”指定排列中心。保留原有出生点，只在选定顶面增加安全点位。';
    note.textContent='已有 '+existing+' 个 CT 出生点。按 32 × 32 × 72 u 检查，自动避开障碍、回传区与已有点位。';
    label='补齐出生点';
    try{
     const plan=planSpawn();drawGrid(plan);why=plan.why;
     info='新增 '+plan.entities.length+' 个，应用后共有 '+targetCount.valueAsNumber+' 个 CT 出生点。';
     if(!why)label='添加 '+plan.entities.length+' 个出生点'
    }catch(e){drawGrid(null);why=e.message}
   }else if(kind==='heal'){
    headline.textContent='设置接触回血区';
    caption.textContent=healMode.value==='top'?'原地板保持不变。在水平顶面生成同轮廓、高 24 u 的无碰撞回血区。':healMode.disabled?'保留触发区的几何和其他属性，仅调整回血参数及工具纹理。':'专用触发体会转成无碰撞区域。请勿选承重地板或封闭地图的墙。';
    note.textContent='填正整数，UKS 自动写入负值 dmg。常规回血不保证突破生命上限，服务器效果与投稿要求请另行核对。';
    label='设置回血区';info='已选 '+n+' 块  →  '+n+' 个独立回血区';
    try{KZ16.heal(doc,list,strength.valueAsNumber,healMode.value==='top')}catch(e){why=e.message}
   }else if(kind==='bhop'){
    headline.textContent='逐块绑定下沉跳台';
    caption.textContent='每块跳台独立触发，统一向下移动。也可以多选已有的独立下沉跳台，一次修改参数。';
    note.textContent='保留厚度越大，下沉距离越短。横移、联动及多固体机关请通过对象属性编辑。';
    const different=['speed','wait','lip'].some(key=>new Set(list.filter(it=>it.cls==='func_door').map(it=>it.e.kv[key])).size>1);
    if(different)note.textContent='选中跳台的原参数不同，应用后会统一为上方填写的数值。';
    info='已选 '+n+' 块  →  '+n+' 个独立 func_door';
    label='应用到 '+n+' 块跳台'
   }else if(isTimer){
    const role=names[kind],key=kind==='start'?'counter_start':'counter_off',old=timers[kind];
    headline.textContent='绑定计时'+role+'按钮';
    caption.textContent='将一块世界固体设为固定按钮。按钮目标沿用 ubo_hb_lidu 的命名，计时由服务器插件处理。';
    target.textContent='target = '+key;locate.hidden=!old.length;
    note.textContent='参数沿用示例地图，wait 为 3 秒，speed 为 5。绑定后可在对象属性里继续调整。';
    if(old.length)why='已有 '+old.length+' 个'+role+'按钮，请定位检查，无需重复设置。';
    else if(n!==1)why='请只选一块固体作为'+role+'按钮。';
    info='将所选固体绑定为'+role+'按钮';label='绑定'+role+'按钮'
   }else if(kind==='return'){
    headline.textContent='把回传区连接到落点';
    caption.textContent='每块固体成为独立回传区，共用一个落点。新区域自动使用 AAATRIGGER，已有单块回传区可改绑。';
    note.textContent=o.create?'请在回传区外选择安全的位置，或手动填写坐标。朝向 0° 为 +X，90° 为 +Y。':'共用落点时，只更新所选区域的目标。其他回传区和落点保持不变。';
    info=n+' 个回传区  →  '+(o.name||'请填写落点名称');label=o.create?'创建并配对':'连接落点'
   }else if(kind==='landing'){
    headline.textContent=(o.update?'编辑':'新建')+'回传落点';
    caption.textContent='在可站立的水平顶面上取点，或输入实体原点坐标。创建后可供多个回传区共用。';
    note.textContent=o.update?'修改位置会影响所有连接至此处的回传区，原名称保持不变。':'朝向 0° 为 +X，90° 为 +Y。请预留玩家站立和转身的空间。';
    info='落点名称  ·  '+(o.name||'未命名');label=o.update?'保存落点':'放置落点'
   }else{
    headline.textContent=(o.update?'编辑':'放置')+'点光源';
    caption.textContent='从灯具、墙面或天花板取点，也可直接输入坐标。点色块选色，或填写 RGB 分量。';
    note.textContent='取点时可调整离面距离。点光源只提供照明，灯具造型由你制作。编译后进游戏检查实际亮度。';
    info='_light  ·  '+[...o.color,o.brightness].map(v=>Number.isFinite(v)?v:'—').join('  ');label=o.update?'保存光源':'放置光源'
   }
   if((['bhop','start','finish','return'].includes(kind)||kind==='heal'&&healMode.value==='brush')&&(paths||terrains)){
    const keep=kind==='bhop'?retained:0,drop=paths-keep;
    const groups=[drop?drop+' 组路径':'',terrains?terrains+' 组地形':''].filter(Boolean).join('和');
    const partial=kind==='bhop'&&missingPlatforms.length>0;
    const risk=groups?(partial?'只转换部分平台，':'')+'应用后将解除整组参数关联，涉及 '+groups+'。'+(partial?'要保留路径，请先选齐整排。':'可撤销恢复。'):'';
    const preserved=keep?'保留 '+keep+' 组 Bhop 路径。可选中任一跳台编辑整排，各块实体参数独立保存。':'';
    note.textContent=risk+preserved+note.textContent;
    if(partial)note.append(' ',wholePath)
   }
   if(!why&&!['light','landing','spawn'].includes(kind)&&(!n||n!==geometry.length))why='请先在视口选择'+(isTimer?'一块':'要绑定的')+'固体。';
   if(!why&&point&&o.origin.some(v=>!Number.isFinite(v)||Math.abs(v)>4095))why='请在 3D 取点，或填写有效的 X、Y、Z 坐标。';
   summary.textContent=why||info;summary.classList.toggle('incomplete',!!why);action.textContent=label;action.disabled=!!why
  }
  function show(){
   if(!valid()||applied){msg('地图已变化，请重新打开基础实体。',true);return}
   popup('基础实体','',[['取消'],['应用',apply]],[root]);wide10();
   const applyBtn=b('actions').lastElementChild;applyBtn.id=id('Apply');render()
  }
  root.addEventListener('input',render);
  setPoint();show()
 }
 listen('basicEntity',open);
 return {open}
})();
