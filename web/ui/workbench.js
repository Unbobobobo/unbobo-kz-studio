(()=>{
'use strict';
const apiPricing=$('apiPricing').textContent;
const kzMode=()=>UKSPrefs.prefs.kzEnhanced;
const jackKeys166=()=>UKSPrefs.prefs.keyProfile==='jack';
const routeDisabled='当前为普通 CS 1.6 地图模式。要设计 KZ 路线，请在设置中开启“KZ 地图创作增强”。';
const B=Build,I=IO,T=window.THREE,b=id=>$('b'+id),el=(tag,txt,cls)=>{let e=document.createElement(tag);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;return e},listen=(id,fn)=>b(id).onclick=()=>guard(fn),bad=m=>{throw Error(m)},q=s=>Array.from(document.querySelectorAll('#bench '+s)),round=n=>+n.toFixed(3),axes=[[0,1,2],[0,2,1],[1,2,0]],names=['X','Y','Z'],snap=n=>Math.round(n/+b('snap').value)*+b('snap').value;
const icons={
 new:'M5 3h10l4 4v14H5z M12 9v8m-4-4h8',open:'M2 8V5h7l2 2h9v3M2 8v12h17l3-10H6L2 20',save:'M4 3h13l4 4v14H3V3zM8 3v7h8V3M7 21v-7h10v7',route:'M6 17a3 3 0 1 0 .1 0M18 3a3 3 0 1 0 .1 0M9 20h7a4 4 0 0 0 0-8H8a3 3 0 0 1 0-6h7',magic:'M11 3l2.5 7L21 12l-7.5 2.4L11 22l-2.6-7.6L1 12l7.4-2zM19 2v5m-2.5-2.5h5',down:'M12 3v13m-5-5 5 5 5-5M4 16v5h16v-5',play:'M6 3l14 9-14 9z',undo:'M8 5l-5 5 5 5M4 10h10q7 0 7 8',redo:'M16 5l5 5-5 5M20 10H10q-7 0-7 8',cursor:'M4 3l16 8-7 2 5 7-3 2-5-7-3 6z',box:'M12 2 2 7v10l10 5 10-5V7zM2 7l10 5 10-5M12 12v10',poly:'M4 9l11-6 6 10-9 8-8-3zM2 7h4v4H2zM13 1h4v4h-4zM19 11h4v4h-4z',cut:'M3 4h6M3 4v14h5M16 4h5v15H15M16 1 8 23',pin:'M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13M12 6a3 3 0 1 0 .01 0',fit:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5M9 9h6v6H9z',room:'M3 20V5h18v15zM3 5l5 5h8l5-5M8 10v6h8v-6M3 20l5-4m8 0 5 4',help:'M12 2a10 10 0 1 0 .01 0M9 9a3 3 0 1 1 4 3l-1 2m0 3v.3',edit:'M14 5l5 5M3 21l5-1L21 7l-4-4L4 16z',max:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',min:'M3 9h6V3m6 0v6h6M3 15h6v6m6 0v-6h6'
};
const icon=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round"><path d="'+icons[k]+'"/></svg>';
q('[data-ic]').forEach(n=>n.insertAdjacentHTML('afterbegin',icon(n.dataset.ic)));
const baseLib=new Map(S.lib([121,153,162]).concat(Starter.library()).map(t=>[t.name,t])),thumbs=new WeakMap(),baseDoc=()=>[I.ent()],demo=Starter.demo;
let isolated=null,surfaceTool=null,directTool=null,Preview13=null,DimensionUI14=null,Quick14=null,Gizmo170=null,MapTabs=null,projectKey14={};
const projectsWithHiddenDetail166=new WeakSet();
const hideDetail166=()=>jackKeys166()&&projectsWithHiddenDetail166.has(projectKey14);
const toolLabel=UKSPrefs.keyLabel;
const startKZ=kzMode();
let doc=startKZ?I.readMAP(S.rebuild(S.initial()).text).all:baseDoc();
if(!startKZ)B.room(doc,false);
let file=startKZ?'ubo_hb_lidu':'untitled',custom=new Map(),items=B.flatten(doc),selIds=startKZ?[95]:[],fi=startKZ?items[95].g.fs.findIndex(f=>f.n[2]>.99):-1,mat=startKZ?items[95].g.fs[fi].tex:'KB_TILE',mode='select',active=0,drag=null,poly=null,pending=null,history=[],next=[],revision=0,dirty=false,hiddenShell=true,inspection=null,sceneBounds=B.bounds(items);
const selected=()=>selIds.map(i=>items[i]).filter(Boolean),material=n=>n===S.MARK?S.sealTexture:custom.get(n)||baseLib.get(n),pickFrom=(refs)=>{const set=new Set(refs);return B.flatten(doc).filter(it=>set.has(it.lines||it.e)).map(it=>it.id)};
function msg(t,w=false){b('msg').textContent=b('msg').title=t;b('msg').classList.toggle('warn',w)}
function guard(fn){const report=e=>{if(b('modal').open)b('error').textContent=e.message;else msg(e.message,true)};try{let x=fn();if(x?.catch)x.catch(report);return x}catch(e){report(e)}}
function popup(title,desc,actions=[['知道了']],fields=[]){
 b('modal').classList.remove('bwide');b('title').textContent=title;b('desc').textContent=desc;b('fields').replaceChildren(...fields);b('error').textContent='';
 b('actions').replaceChildren(...actions.map(([name,fn],i)=>{let btn=el('button',name,i===actions.length-1?'primary':'');btn.onclick=async()=>{try{btn.disabled=true;await fn?.();b('modal').close()}catch(e){b('error').textContent=e.message}finally{btn.disabled=false}};return btn}));b('modal').showModal()
}
q('[data-dismiss]').forEach(k=>k.onclick=()=>k.closest('dialog').close());
const texNames=()=>Array.from(new Set([...custom.keys(),...baseLib.keys()])),used=()=>new Set(items.flatMap(i=>i.g.fs.map(f=>f.tex))),missing=()=>[...used()].filter(n=>!material(n));
function snapState(){return {projectKey14,meta:sceneMeta,doc:doc.map(e=>({kv:{...e.kv},solids:e.solids.slice()})),file,ids:selIds.slice(),fi,mat,custom:new Map(custom)}}
function loadState(x){Quick14?.close();projectKey14=x.projectKey14;doc=x.doc;file=x.file;selIds=x.ids;fi=x.fi;mat=x.mat;custom=x.custom;items=B.flatten(doc);sceneBounds=B.bounds(items);setSceneMeta(x.meta);}
let planRevision=0;
function cleanPlan(){Cut107.clear();b('visionAdjust').hidden=true;planRevision++;pending=null;SpaceUI.clear();LandUI.clear();RefineUI.clear();b('spaceAdjust').hidden=true;b('planinfo').hidden=true;b('accept').hidden=true;b('planRoute').hidden=true}
function edit(fn,notice,fit=false,after){
 if(Gizmo170?.dragging)cancelGesture();
 Quick14?.close();
 if(Preview13?.immersive)bad('请先退出预览再编辑地图。');
 directTool?.cancel();surfaceTool?.cancel();
 let prev=snapState(),owners=doc.slice(),track=startSceneEdit(),iso=isolated?.map(id=>items[id]?.e);try{fn();items=B.flatten(doc);sceneBounds=B.bounds(items);
 if(items.length>45000)bad('对象过多，已还原。');
 const sameProject=projectKey14===prev.projectKey14;
 if(sameProject)Edit16.guard(prev,track.items,items);
 const remapped=sameProject?Edit16.validate(prev,track.items,items):[];
 finishSceneEdit(track);after?.();
 if(sameProject&&prev.meta.locked16===sceneMeta.locked16&&remapped.length)sceneMeta={...sceneMeta,locked16:remapped};
 Workbench16.trackSources(prev);Save16.guard(doc,custom);
 if(!after&&file===prev.file&&track.detached)
  notice+=' 已单独修改的路径解除参数关联，撤销可恢复。';
 }catch(e){
  // Open tools can retain item.e. Restore that identity so a corrected retry
  // still writes to the live document after a guard has rejected the edit.
  tagSources=null;
  prev.doc=prev.doc.map((state,i)=>Object.assign(owners[i],state));
  loadState(prev);refreshAll();throw e
 }
 if(isolated){if(file!==prev.file||items.length!==prev.doc.reduce((n,e,i)=>n+Math.max(e.solids.length,i?1:0),0)||isolated.some((id,j)=>items[id]?.e!==iso[j]))isolated=null}history.push(prev);if(history.length>60)history.shift();next=[];revision++;dirty=true;Backup.changed('edit');JumpView.clear();BuildView.clear();cleanPlan();inspection=null;drag=poly=null;refreshAll(fit);msg(notice)
}
function travel2(back){if(Preview13?.immersive)return;if(Gizmo170?.dragging)cancelGesture();directTool?.cancel();surfaceTool?.cancel();let a=back?history:next,c=back?next:history;if(!a.length)return;let s=a.pop(),fit=s.file!==file;if(dirty&&s.projectKey14!==projectKey14)Backup.flush('edit');c.push(snapState());isolated=null;loadState(s);revision++;dirty=true;Backup.changed('edit');JumpView.clear();BuildView.clear();cleanPlan();drag=poly=inspection=null;refreshAll(fit);MacroUI14.history(back);msg(back?'已撤销上一步。':'已重做。')}
function syncHistory(){
 const draft=directTool?.historyState;
 for(const [id,stack,label] of [['undo',history,'撤销'],['redo',next,'重做']]){
  b(id).disabled=draft?!draft[id]:!stack.length;
  b(id).title=label+(draft?'折线预览':'')+(id==='undo'?' Ctrl+Z':' Ctrl+Shift+Z')
 }
}
function stepHistory(back){
 if(directTool?.historyState)directTool.travelDraft(back);
 else travel2(back)
}
listen('undo',()=>stepHistory(true));listen('redo',()=>stepHistory(false));
function setMode2(k){
 const refreshMarkers=mode==='point'||k==='point';
 if(k==='point'&&boxMode)toggleBox();
 if(Gizmo170?.dragging)cancelGesture();directTool?.stop();surfaceTool?.stop();Snap110UI.clear();FaceDrag.stop();Cut107.clear();mode=k;poly=drag=null;q('[data-mode]').forEach(n=>n.classList.toggle('active',n.dataset.mode===k));b('point').hidden=k!=='point';b('thickLabel').hidden=k==='point';
 msg(({vertex:'紫色圆点拖顶点，橙色方块拖整边。多选联动共用顶点。Alt 取高层，Shift 取低层。',hole:'在所选物体上拖出矩形，沿当前视图方向贯穿挖孔。',select:'拖动可移动物体，Shift 多选，右键平移，滚轮缩放。',block:'在三视图中拖出矩形。起面和厚度控制垂直于画面的第三轴。',poly:'单击描出轮廓，按 Enter 闭合并挤出。Backspace 回退一个点，Esc 取消。',cut:'拖线预览，拖端点微调。'+toolLabel('c')+' 切换保留侧，Enter 应用，Esc 取消。',point:'3D 单击固体表面放置，右键点实体改类别和属性。二维视图沿用起面值。'})[k]);
 views.forEach(v=>v.c.style.cursor=k==='select'?'default':'crosshair');
 draw();
 if(refreshMarkers){
  v3.style.cursor=k==='point'?'crosshair':'';
  highlight()
 }
}
q('[data-mode]').forEach(n=>n.onclick=()=>{if(!directTool?.solo(n.dataset.mode))setMode2(n.dataset.mode)});
function choose(id,add=false,face=-1){
 if(Gizmo170?.dragging)cancelGesture();
 directTool?.cancel();surfaceTool?.cancel();
 Cut107.clear();
 if(!Array.isArray(id)&&id!=null&&!visibleItem(items[id]))return;
 if(Array.isArray(id)){selIds=id.filter(n=>visibleItem(items[n]));face=-1}
 else if(id!=null&&sceneGroup(id).length>1&&face<0&&!ignoreGroups){const set=sceneGroup(id);selIds=!add?set:set.every(n=>selIds.includes(n))?selIds.filter(n=>!set.includes(n)):[...new Set([...selIds,...set])]}else if(id==null){if(!add)selIds=[]}else if(add){selIds=selIds.includes(id)?selIds.filter(x=>x!==id):selIds.concat(id)}else selIds=[id];
 fi=selIds.length===1?face:-1;
 if(fi>=0){const name=items[id]?.g.fs[fi]?.tex;if(material(name))mat=name}
 if(pending){cleanPlan();world3()}else if(!b('planinfo').hidden)cleanPlan();else planRevision++;inspect();draw();highlight();directTool?.refresh()
}
function append(blocks){doc[0].solids.push(...blocks);selIds=pickFrom(blocks);fi=-1}
function removeItems(list){
 const gone=new Set(list.map(it=>it.lines||it.e));
 doc=doc.filter((e,i)=>{if(gone.has(e))return false;let n=e.solids.length;e.solids=e.solids.filter(t=>!gone.has(t));return !i||!n||e.solids.length});selIds=[];fi=-1
}
listen('delete',()=>{if(selIds.length)edit(()=>removeItems(selected()),'已删除所选对象。')});
listen('dup',()=>Repeat112.copy());
listen('rot',()=>{if(selIds.length)Repeat112.rotate(axes[active])});
listen('room',()=>{if(items.some(i=>i.cls==='info_player_start')&&items.length>5)popup('添加封闭外壳','当前地图已有出生点。加外壳会在全部物体外再建一层房间，请确认是否需要。',[['取消'],['添加外壳',room]]);else room()});
function room(){edit(()=>{B.room(doc,kzMode());selIds=[]},'已补齐房间外壳，并检查出生点与照明。',true)}
function setDoc(d,name,library=new Map(),meta=null){if(dirty)Backup.flush('edit');projectKey14={};MacroUI14.stop();directTool?.stop();surfaceTool?.reset();FaceDrag.stop();VisionUI.clear();TextureLabUI.clear();stopSingle();refSource=null;invalidateTexture();b('ref').getContext('2d').clearRect(0,0,42,42);doc=d;setSceneMeta(meta,B.flatten(d));file=name;custom=library;selIds=[];fi=-1;mat='KB_TILE';setMode2('select');b('search').value=''}
listen('new',()=>{let f=el('input');f.value='untitled';f.maxLength=40;f.style.width='100%';function create(k){
 if(!/^[\w-]{1,40}$/.test(f.value))bad('请使用英文字母、数字、横线或下划线命名。');
 const fresh=k===2?demo():baseDoc();
 if(k===1)B.room(fresh,kzMode());
 MapTabs.create(fresh,f.value);
 if(k!==2)setMode2('block')
}
popup('新建地图',kzMode()?'输入工程名，选择从空白、带灯光与出生点的房间或 KZ 示例开始。':'普通 CS 1.6 地图。基础房间带照明和两队各一个出生点，也可从完全空白开始。',[...(kzMode()?[['KZ 示例',()=>create(2)]]:[]),['基础房间',()=>create(1)],['完全空白',()=>create(0)]],[f]);f.onkeydown=e=>{if(e.key==='Enter')b('actions').lastElementChild.click()};f.select()});
function field(label,value,type='number'){let n=el('label',label),x=el('input');x.type=type;x.value=value;n.append(x);return [n,x]}
for(const size of [0,1]){let row=el('div',null,'trip');b('trans').append(el('span',size?'尺寸　/ u':'最小坐标　/ u','labelb'),row);
 names.forEach((axis,i)=>{let [lab,x]=field(axis,0);x.id='bn'+size+i;x.step='any';row.append(lab);
 x.onchange=()=>{let a=selected(),box=B.bounds(a),n=+x.value;try{if(!a.length||!x.value||!Number.isFinite(n))bad('请输入有效数值。');if(size)edit(()=>B.resize(a,i,n),'已更新 '+axis+' 轴尺寸。');else Repeat112.move(names.map((_,j)=>i===j?n-box.lo[i]:0))}catch(e){msg(e.message,true);inspect()}}})}
function inspect(){
 let a=selected(),box=B.bounds(a),it=a[0],one=a.length===1,f=one&&it.g.fs[fi];
 LandUI.inspect();RefineUI.inspect();Repeat112.inspect();directTool?.inspectPath();
 b('fileName').textContent=file+(dirty?' •':'');b('fileName').title=file+' · 双击重命名';b('selnum').textContent=a.length?'已选 '+a.length+' 项':'未选择';
 MapTabs?.sync();
 b('isolate').textContent=isolated?'全部显示':'隔离';b('isolate').classList.toggle('active',!!isolated);b('isolate').disabled=!isolated&&!a.length;
 b('meter').hidden=!(a.length===2&&a.every(i=>!i.point));
 if(!b('meter').hidden){let m=measure(a[0].g,a[1].g);b('meter').textContent='水平净距 '+m.gap+' u　顶高差 '+(m.dz>0?'+':'')+m.dz+' u';b('meter').title='中心距 '+m.centers+' u · 按水平轮廓与最高点计算，仅作几何参考。'}
 b('class').textContent=one?(it.point?it.cls:it.cls+'  #'+(it.id+1))+(f?'  / 面 '+(fi+1):''):a.length?'多选 · '+a.length+' 个对象':'点选物体或编辑世界属性';
 for(let j of [0,1])for(let i of [0,1,2]){let x=b('n'+j+i);x.value=a.length?round((j?box.size:box.lo)[i]):'';x.disabled=!a.length||!!(j&&!box.size[i])}
 for(const id of ['dup','delete','rot','focus'])b(id).disabled=!a.length;
 b('similar14').disabled=!one;b('convert').disabled=!a.length||a.some(i=>i.point);b('face').disabled=b('uv').disabled=!f;b('face').title=f?f.tex:'请在 3D 视口中点击一个面';b('all').disabled=!a.some(i=>!i.point);
 b('material').textContent=mat;b('material').title=mat+'　'+material(mat)?.w+' × '+material(mat)?.h;
 Workbench16.inspect();q('#btiles button').forEach(n=>n.classList.toggle('active',n.title===mat));syncHistory();
 b('count').textContent=items.filter(it=>!it.point).length+' 块几何　'+doc.length+' 实体（含世界）';
}
const entityTypes={
 func_wall:{},func_door:{angles:'90 0 0',speed:'100',wait:'1',lip:'4',spawnflags:'0'},func_button:{target:'',wait:'1',spawnflags:'1'},func_illusionary:{rendermode:'0',renderamt:'255'},func_ladder:{},func_train:{target:'',speed:'100'},func_water:{rendermode:'2',renderamt:'100'},func_wall_toggle:{spawnflags:'0'},trigger_teleport:{target:''},trigger_multiple:{target:'',wait:'1'},trigger_once:{target:''},trigger_push:{angles:'0 0 0',speed:'100'}
};
listen('convert',()=>{
 let a=selected();if(!a.length||a.some(i=>i.point))bad('请先选择世界 Brush 或实体的 Brush。');
 const choice=el('select'),kv=el('textarea'),hint=el('div',null,'note'),wrap=el('div');choice.id='bentityType';kv.id='bentityKV';kv.rows=6;choice.style.width='100%';wrap.style.cssText='display:grid;gap:10px';
 for(let k of Object.keys(entityTypes).filter(inPalette))choice.add(entityOption168(k));
 let current=a[0].e,oneEntity=a.every(i=>i.e===current)&&a[0].ei>0;
 if(oneEntity){let name=current.kv.classname;if(!Object.hasOwn(entityTypes,name)||!inPalette(name))choice.add(new Option(name,name));choice.value=name}
 function reset(){let t=choice.value,from=oneEntity&&t===current.kv.classname?current.kv:entityTypes[t];kv.value=Object.entries({targetname:'',...from}).filter(([k])=>k!=='classname').map(([k,v])=>k+'='+v).join('\n');hint.textContent=t==='func_detail'?'编译时并入世界，适合非封闭细节。保留碰撞为默认值，不能修复无效固体。不要用它封闭地图。':t==='func_door'?'默认向下移动。speed 为速度，wait 为复位延时，lip 为保留厚度。':t==='func_button'?(kzMode()?'填写 target。计时起点用 counter_start，终点用 counter_off。':'填写 target 以触发同名实体。'):csRegions.has(t)?'这是游戏任务区域。请保留默认的区域隐藏设置，并在 CS 1.6 中测试范围。':t.startsWith('trigger_')?'按需设置 target 与目标实体的 targetname。触发区域可在三视图中选择。':'每行一组 key=value，可增删参数。'}
 choice.onchange=reset;reset();wrap.append(choice,hint,kv);
 function apply(toWorld){
 let props={classname:choice.value};if(!toWorld)for(let l of kv.value.split(/\r?\n/)){
 if(!l.trim())continue;let p=l.indexOf('='),k=l.slice(0,p).trim(),v=l.slice(p+1).trim();
 if(p<1||!/^[A-Za-z0-9_#+.-]+$/.test(k)||['classname','__proto__','prototype','constructor','wad'].includes(k.toLowerCase())||/["\0]/.test(v))bad('请检查键值行 '+l);if(v)props[k]=v}
 edit(()=>{let solids=a.map(i=>i.lines);removeItems(a);if(toWorld)doc[0].solids.push(...solids);else doc.push({kv:props,solids});selIds=pickFrom(solids);fi=-1},toWorld?'已转回世界几何。':'已将 '+a.length+' 个 Brush 绑定为一个 '+props.classname+'。')
 }
 let act=[['取消']];if(a.some(i=>i.ei))act.push(['转回世界',()=>apply(true)]);act.push(['绑定实体',()=>apply(false)]);
 popup('Brush 实体 · 已选 '+a.length+' 块','将选中的几何合入同一个实体。改类别会使用新的预设，未选中的部分保留原归属。',act,[wrap])
});

// Construction tools and an FGD-driven property sheet.
const E=EditTools,defs=new Map(),fieldNames={classname:'实体类别',targetname:'名称',target:'触发目标',origin:'位置',angles:'角度',angle:'朝向',speed:'速度',wait:'复位延时',lip:'保留厚度',spawnflags:'标志位',_light:'光色与亮度',pitch:'俯仰角',skyname:'天空盒名称',rendermode:'渲染模式',renderamt:'透明度',rendercolor:'渲染颜色',message:'消息或资源',style:'灯光样式',sounds:'声音编号',health:'生命值',dmg:'伤害',delay:'延迟',model:'模型路径'};
const typeNames={light:'点光源',light_spot:'聚光灯',light_environment:'环境光',info_player_start:'CT 出生点',info_player_deathmatch:'T 出生点',info_teleport_destination:'传送落点',info_target:'定位点',ambient_generic:'环境音',env_glow:'光晕',func_wall:'实体墙',func_door:'移动门／跳台',func_button:'按钮',func_illusionary:'无碰撞装饰',func_ladder:'梯子',func_train:'轨道移动体',func_water:'水体',func_wall_toggle:'开关墙',trigger_hurt:'接触触发区',func_detail:'编译细节',func_group:'编译世界组',trigger_teleport:'传送区',trigger_multiple:'重复触发区',trigger_once:'单次触发区',trigger_push:'推力区'};
const pointTypes={light:{_light:'255 239 213 400'},light_spot:{_light:'255 240 215 500',pitch:'-90',_cone:'30',_cone2:'50'},light_environment:{_light:'255 244 210 200',pitch:'-60'},info_player_start:{angles:'0 0 0'},info_player_deathmatch:{angles:'0 0 0'},info_teleport_destination:{angles:'0 0 0'},info_target:{},ambient_generic:{message:''},env_glow:{renderamt:'200',rendermode:'5'}};
// Externally loaded definitions always win and survive a workspace switch.
const csDefaults=E.readFGD(DATA.cs16).roots,csNames=new Set(csDefaults.map(d=>d.name)),csRegions=new Set(csDefaults.filter(d=>d.kind==='solidclass').map(d=>d.name)),explicitFGD=new Set();
const inPalette=k=>!kzMode()||!csNames.has(k)||explicitFGD.has(k);
function labelType(k){
 const label=!kzMode()&&k==='func_door'?'移动门':typeNames[k]||defs.get(k)?.desc||'';
 return label?label+' · '+k:k
}
function entityOption168(n){const opt=new Option(labelType(n),n);return explicitFGD.has(n)&&!typeNames[n]?UKSI18N.protect(opt):opt}
function listEntities(){let k=b('point').value;b('point').replaceChildren(...Object.keys(pointTypes).filter(inPalette).map(entityOption168));if(k in pointTypes&&inPalette(k))b('point').value=k}
listEntities();
function fieldsFor(name,seen=new Set()){
 if(seen.has(name)||seen.size>90)return [];seen.add(name);let def=defs.get(name);if(!def)return [];
 return [...def.bases.flatMap(k=>fieldsFor(k,seen)),...def.fields]
}
function loadFGD(files,builtin=false){
 let a=files.map(x=>E.readFGD(x)),roots=a.flatMap(x=>x.roots);if(!roots.length)bad('没有读到 GoldSrc 的 @PointClass、@SolidClass 或 @BaseClass。');
 for(let t of roots)if(!['__proto__','prototype','constructor'].includes(t.name)){defs.set(t.name,t);if(!builtin){explicitFGD.add(t.name);for(const f of t.fields)f.external168=true}}
 let cnt=0;for(let [k,t] of defs){if(t.kind==='baseclass'||k==='worldspawn')continue;let map=t.kind==='pointclass'?pointTypes:entityTypes;
 let defaults=Object.fromEntries(fieldsFor(k).filter(f=>f.def!==''&&f.key!=='origin').map(f=>[f.key,f.def]));
 map[k]={...(map[k]||{}),...defaults};if(inPalette(k))cnt++}
 listEntities();let missingBases=[...new Set([...defs.values()].flatMap(d=>d.bases).filter(k=>!defs.has(k)))];return '已载入 '+roots.length+' 项定义。当前 FGD 包含 '+cnt+' 种可创建实体。'+(missingBases.length?'\n缺少基类 '+missingBases.slice(0,8).join('、')+'，请补充导入依赖。':'')+'\n'+a.flatMap(x=>x.warnings).join('\n')
}
loadFGD([DATA.fgd,DATA.cs16],true);
listen('fgd',()=>b('fgdfile').click());b('fgdfile').onchange=async e=>{let files=[...e.target.files];e.target.value='';if(!files.length)return;try{let a=[];for(let f of files){if(f.size>4e6)bad('单份 FGD 最大 4 MB。');a.push(I.text(new Uint8Array(await f.arrayBuffer())))}popup('FGD 实体定义',loadFGD(a)+'\n定义在本次会话有效。工程保留已设置的键值。')}catch(e){popup('未能加载 FGD',e.message)}};
function formFor(e,txt){
 let grid=el('div',null,'attrgrid'),cls=e.kv.classname,all=new Map(),root=cls==='worldspawn';
 let defaults=root?{skyname:'',MaxRange:'4096',sounds:''}:{targetname:'',target:'',...pointTypes[cls],...entityTypes[cls],spawnflags:'0'};
 for(let k of new Set([...Object.keys(defaults),...Object.keys(e.kv)])){
  if(['classname','mapversion','wad','_uks_credit','_uks_view'].includes(k))continue;
  all.set(k,{key:k,label:fieldNames[k]||k,def:defaults[k]||'',options:[]})
 }
 for(let f of fieldsFor(cls))all.set(f.key,f);
 const fields16=new Map();
 const update=(key,value)=>{let rows=txt.value.split(/\r?\n/).filter(row=>row.split('=')[0].trim()!==key);if(value!=='')rows.push(key+'='+value);txt.value=rows.join('\n')};
 for(let f of all.values()){
  let lab=el('label'),key=f.key,name=fieldNames[key]||f.label||key;lab.append(el('span',name+(name===key?'':' · '+key)));
  if(f.external168&&!fieldNames[key])UKSI18N.protect(lab.firstChild);
  let val=e.kv[key]??'',input=el('input');input.value=val;input.placeholder=f.def||'未设置';
  if(f.external168&&f.def)UKSI18N.protect(input);
  if(f.type==='choices'&&f.options.length){input=el('select');input.add(new Option('未设置',''));for(let [id,label] of f.options){const option=new Option(label+'  '+id,id);input.add(f.external168?UKSI18N.protect(option):option)}if(!f.options.some(o=>o[0]===val)&&val)input.add(UKSI18N.protect(new Option(val,val)));input.value=val}
  input.dataset.key16=key;
  const flags=[];fields16.set(key,{input,flags});
  if(f.type==='flags'&&f.options.length){lab=el('div',null,'flagscol');lab.append(el('span',name+' · '+key));let wrap=el('div',null,'flaglist');if(f.external168){UKSI18N.protect(wrap);if(!fieldNames[key])UKSI18N.protect(lab.firstChild)}lab.append(input,wrap);
   for(let [id,caption] of f.options){let check=el('input'),o=el('label',null,'inline');check.type='checkbox';flags.push([check,+id]);check.checked=!!(+val&+id);o.append(check,document.createTextNode(caption));wrap.append(o);check.onchange=()=>{input.value=String((check.checked?+input.value|+id:+input.value&~+id)>>>0);update(key,input.value)}}
  }else lab.append(input);
  input.oninput=()=>{update(key,input.value);for(const [cb,bit] of flags)cb.checked=!!(+input.value&bit)};
  grid.append(lab)
 }
 txt.oninput=()=>{
  const values=new Map();
  for(const row of txt.value.split(/\r?\n/)){
   const i=row.indexOf('=');if(i>0)values.set(row.slice(0,i).trim(),row.slice(i+1))
  }
  for(const [key,{input,flags}] of fields16){
   const val=values.get(key)??'';
   if(input.tagName==='SELECT'&&val&&![...input.options].some(o=>o.value===val))input.add(new Option(val,val));
   input.value=val;
   for(const [cb,bit] of flags)cb.checked=!!(+val&bit)
  }
 };
 let advanced=el('details');advanced.append(el('summary','高级 · 直接编辑全部键值'),txt);return [grid,advanced]
}
function oneBrush(){let a=selected();if(a.length!==1||a[0].point)bad('请先选中一个 Brush。');return a[0]}
function pieces(it,rows){rows.forEach(row=>inheritTags(row,it.lines));it.e.solids.splice(it.bi,1,...rows);selIds=pickFrom(rows);fi=-1}
const editorColors={
 dark:{vertex:'#bd9deb',vertexEdge:'#2e2142',vertexLine:'#ffc687',vertexTip:'#ffce8a',axisX:'#73474c',axisY:'#28645a',gridMajor:'#263344',gridMinor:'#192431',label:'#576b80',ghost:'#c5a0ff',selected:'#80ffcf',lamp:'#ffd18b',point:'#89b8fb',trigger:'#a581c5',shell:'#517086',entity:'#f2b67b',rock:'#688d9d',pad:'#e1b574',brush:'#7db5cf',corner:'#74edc5',size:'#b1f8da',measure:'#ffc26a',measureTip:'#ffd188',handle:'#12252b',handleEdge:'#8dffdb',resize:'#e9b1ff',cut:'#ff997c',draw:'#73ebc6',fill:'#6ce5bf24',tip:'#87ffdb'},
 light:{vertex:'#8651bb',vertexEdge:'#4c256b',vertexLine:'#a9550b',vertexTip:'#b6640d',axisX:'#c27c79',axisY:'#60a78e',gridMajor:'#c8d9e3',gridMinor:'#e1eaf0',label:'#5e7586',ghost:'#8242b9',selected:'#007858',lamp:'#b56000',point:'#2969ba',trigger:'#764da5',shell:'#8ba1b1',entity:'#a85713',rock:'#55798b',pad:'#975409',brush:'#396986',corner:'#017758',size:'#005742',measure:'#994e0a',measureTip:'#b45804',handle:'#f7fffc',handleEdge:'#007656',resize:'#8538ae',cut:'#bf402d',draw:'#08745c',fill:'#00785924',tip:'#006b51'}
};
listen('hollow',()=>{let i=oneBrush(),[lab,f]=field('向内壁厚 / u',16);popup('实体挖空','保留外轮廓，把内部挖空。生成的每一片内壁都可继续编辑。',[['取消'],['向内挖空',()=>{let r=E.hollow(i,+f.value,mat);edit(()=>pieces(i,r),'已挖空，生成 '+r.length+' 块内壁。')}]],[lab])});
listen('sky',()=>{let [lab,f]=field('天空盒名 · skyname',doc[0].kv.skyname||'desert','text'),[lab2,z]=field('天顶高出场景 / u',384);
 let a=selected();let actions=[['取消']];const validate=()=>{f.value=Sky16.nameOf(f.value)};
 const assignSky=()=>{doc[0].kv.skyname=f.value;if(sceneMeta.sky16&&!Sky16.panels(sceneMeta.sky16,f.value)){sceneMeta={...sceneMeta};delete sceneMeta.sky16}};
 if(a.length&&a.every(i=>i.ei===0))actions.push(['所选改为天空墙',()=>{validate();edit(()=>{B.paint(a,'SKY');assignSky()},'所选世界 Brush 已设为 SKY。')}]);
 actions.push(['生成天空外壳',()=>{validate();if(+z.value<96||+z.value>4096)bad('请填写 96 至 4096 之间的高度。');edit(()=>{
 const a=B.bounds(items),lo=a.lo.map((x,j)=>Math.floor((x-(j===2?96:160))/16)*16),hi=a.hi.map((x,j)=>Math.ceil((x+(j===2?+z.value:160))/16)*16);
 let [x,y,l]=lo,[X,Y,H]=hi,rows=[[x-16,y-16,l-16,X+16,Y+16,l],[x-16,y-16,H,X+16,Y+16,H+16],[x-16,y-16,l,x,Y+16,H],[X,y-16,l,X+16,Y+16,H],[x,y-16,l,X,y,H],[x,Y,l,X,Y+16,H]];
 append(rows.map((r,i)=>B.block(r.slice(0,3),r.slice(3),i?'SKY':'KB_SIDE')));assignSky();
 if(!doc.some(e=>e.kv.classname==='light_environment'))doc.push(B.point('light_environment',[x+80,y+80,H-64],{_light:'245 236 218 265',pitch:'-60',angles:'0 45 0'}))
 },'已生成地板、五面天空和环境光，请检查出生点。',true)}]);
 popup('天空墙与天空盒','可将选中的世界物体整体刷成 SKY，或为露天草图生成外壳。已有封闭房间时请直接替换旧墙。要生成或更换六面图，请打开“地图 → 选择或制作天空盒”。',actions,[lab,lab2])
});
function audit(){
 let issues=[],count=k=>doc.filter(e=>e.kv.classname===k).length,add=(why,fix,id)=>issues.push({why,fix,id}),m=missing();
 if(!items.some(i=>i.ei===0))add('缺少世界几何','创建地板和边界，或使用「加外壳」。');
 if(m.length)add('缺少 '+m.length+' 张贴图','导入对应 WAD 或替换 '+m.slice(0,5).join('、'),items.find(i=>i.g.fs.some(f=>m.includes(f.tex)))?.id);
 let n=count('info_player_start');if(!n)add('没有 CT 出生点','按 '+toolLabel('e')+' 选择 info_player_start，放在地面上方约 40 u。');else if(kzMode()&&n<16)add('CT 出生点只有 '+n+' 个','可以继续试编译。按社区规则，投稿前请补到至少 16 个。');
 if(!kzMode()&&!count('info_player_deathmatch'))add('没有 T 出生点','按 '+toolLabel('e')+' 选择 info_player_deathmatch，放在地面上方约 40 u。');
 if(!doc.some(e=>/^light($|_spot|_environment)/.test(e.kv.classname)))add('没有常用光源','用实体工具放置灯光，或检查是否使用自发光纹理。');
 if(kzMode()&&!doc.some(e=>KZ115.timer(e)==='start'))add('未发现常用起点按钮','确认计时器兼容性。可用 func_button 设置 target=counter_start。');
 if(kzMode()&&!doc.some(e=>KZ115.timer(e)==='finish'))add('未发现常用终点按钮','确认计时器兼容性。可用 func_button 设置 target=counter_off。');
 for(const {title,detail,id} of KZCheck115.scan(doc,items,{kz:kzMode(),limit:80-issues.length}))add(title,detail,id);
 for(const {title,detail,id} of KZ16.audit(doc,items,{kz:kzMode(),limit:80-issues.length}))add(title,detail,id);
 if(issues.length<80)issues.push(...Diagnostics.geometry(items,80-issues.length));
 for(let i of items){if(issues.length>=80)break;let k=i.e.kv,g=i.g;
  if(i.point&&k.origin!=null&&!['info_player_start','info_player_deathmatch','info_teleport_destination'].includes(k.classname)){
   const p=String(k.origin).trim().split(/\s+/).map(Number);
   if(p.length!==3||p.some(x=>!Number.isFinite(x)||Math.abs(x)>4095.01))
    add(k.classname+' 的坐标无效','按 Alt+Enter 查看属性，把 origin 改为三个用空格分隔的数值，范围为 ±4095 u。',i.id)
  }
  if(kzMode()&&i.bi===0&&KZCheck115.down(k)&&k.lip!==undefined&&+k.lip===0)add('移动块的 lip 为零','检查复位后是否有贴图闪烁，可先尝试 4。',i.id);
  if(!i.point&&g.fs.some(f=>f.tex==='SKY')&&g.fs.some(f=>f.tex!=='SKY'))add('天空与普通贴图混用','整块改为 SKY，避免编译时出现混合内容。',i.id);
  if(!i.point&&g.fs.some(f=>Math.abs(vec.dot(f.n,vec.cross(f.axes.slice(0,3),f.axes.slice(4,7))))<.00001))add('贴图轴与表面方向冲突','检查该面的 UV 或重新切割。',i.id);
 }
 return issues.slice(0,80)
}
listen('check',()=>{let issues=audit(),list=el('div');list.style.cssText='display:grid;gap:8px;max-height:52vh;overflow:auto';
 const checkedAt=revision;
 for(let x of issues){let line=el('div',null,'auditline');line.append(el('b',x.why),el('div',x.fix,'note'));if(x.id!=null){let jump=el('button','定位 #'+(x.id+1));jump.onclick=()=>{if(hiddenItems.has(x.id)){b('error').textContent='对象在隐藏组中。请到“分组管理”显示对应组再定位。';return}b('modal').close();isolated=null;choose(x.id);b('focus').click()};line.append(jump);
  const item=items[x.id];
  if(item&&!item.point&&!Locked16.has(item.id)&&!hiddenItems.has(item.id)&&/重复平面|冗余平面/.test(x.why)){
   const repair=Edit16.repair(item);
   if(repair){
    const fix=wbtn('移除 '+repair.remove.length+' 个冗余面',()=>{
     if(checkedAt!==revision||items[x.id]?.lines!==item.lines)bad('对象已变化，请重新检查。');
     if(directTool?.pending||surfaceTool?.pending||poly||pending||Cut107.pending)bad('请先完成或取消建造草稿，再修复。');
     edit(()=>{B.change(item,repair.lines);fi=-1},'已清理 #'+(x.id+1)+' 的冗余平面。几何范围未改变，Ctrl+Z 可撤销。');
     b('modal').close();b('check').click()
    });
    fix.dataset.repair165=String(x.id);fix.title='已核对保留的顶点、贴图和范围。移除面序号 '+repair.remove.map(i=>i+1).join('、')+'，可撤销。';
    line.append(fix)
   }
  }
 }list.append(line)}
 popup('地图检查 · '+issues.length+' 项提醒',issues.length?(issues.length>=80?'本次最多显示 80 项，修正后请再次检查。':'')+'点击定位可选中相关对象。'+(kzMode()?'投稿建议不阻止试编译。':'')+'漏光和密封性以 BSP 编译日志为准。':'基础项目未发现异常。仍需编译检查泄漏并在游戏中测试。',[['关闭']],[list])});

listen('props',()=>Workbench16.properties());
function editEntity16(a,focusItem=null){
 let e=focusItem?.e||a[0]?.e||doc[0],w=e===doc[0],txt=el('textarea'),draftSky=sceneMeta.sky16;txt.style.height='168px';
 const start=revision,owner=projectKey14,index=doc.indexOf(e);
 const current=()=>{if(start!==revision||owner!==projectKey14||!doc[index])bad('工程已变化，请重新查看属性。');return doc[index]};
 txt.value=Object.entries(e.kv).filter(([k])=>!['wad','_uks_credit','_uks_view'].includes(k)).map(([k,v])=>k+'='+v).join('\n');
 let pointForm=null;
 const readDraft=()=>{
 const entity=current(),kv=Object.fromEntries(Object.entries(entity.kv).filter(([k])=>['wad','_uks_credit','_uks_view'].includes(k)));
 for(const [n,row] of txt.value.split(/\r?\n/).entries()){
  if(!row.trim())continue;
  const p=row.indexOf('='),k=row.slice(0,p).trim(),v=row.slice(p+1);
  if(p<1||!/^[^"\s=\0]+$/.test(k)||/["\0]/.test(v)||['wad','_uks_credit','_uks_view','__proto__','constructor','prototype'].includes(k.toLowerCase()))bad('第 '+(n+1)+' 行格式无效，请使用 key=value。');
  if(Object.hasOwn(kv,k))bad('第 '+(n+1)+' 行的 '+k+' 重复，已保留草稿。请删除多余行或更改键名。');
  kv[k]=v
 }
 if(!/^[\w.-]+$/.test(kv.classname||'')||w!==(kv.classname==='worldspawn'))bad('请保留有效的实体 classname。');
 if(!w&&!entity.solids.length&&entity.kv.origin&&!kv.origin)bad('点实体需要 origin，请保留三个坐标。');
 if(kv.origin&&kv.origin!==entity.kv.origin){
  const xyz=kv.origin.trim().split(/\s+/).map(Number);
  if(xyz.length!==3||!xyz.every(Number.isFinite))bad('origin 需包含三个数值。');
  if(xyz.some(x=>Math.abs(x)>4095.01))bad('origin 超出 ±4095 u，请修改坐标后再保存。')
 }
 if(w&&kv.skyname&&!/^[a-z0-9_-]{1,31}$/i.test(kv.skyname))bad('天空盒名称仅填写文件前缀，最多 31 个英文字母、数字、下划线或短横线。');
 if(pointForm&&kv.classname!==pointForm.classname)bad('请在点实体类别下拉框中更换类别。');
 if(!w&&!pointForm&&kv.classname!==entity.kv.classname)bad('请通过转实体更改类别，避免遗留不兼容参数。');
 return kv
 };
 const save=()=>{
 const entity=current(),kv=readDraft();
 if(kv.classname==='cycler_sprite'&&kv.model&&kv.model!==entity.kv.model){
  const path=Assets.normalPath(kv.model);
  if(!/^(?:models\/.+\.mdl|sprites\/.+\.spr)$/.test(path))bad('请使用 models/ 下的 MDL 路径或 sprites/ 下的 SPR 路径。');
  kv.model=kv.model.replace(/\\/g,'/')
 }
 edit(()=>{entity.kv=kv;if(w){sceneMeta={...sceneMeta};if(draftSky&&kv.skyname&&Sky16.panels(draftSky,kv.skyname))sceneMeta.sky16=draftSky;else delete sceneMeta.sky16}},w?'已保存地图属性。':'已保存实体键值。')};
 let actions=[['取消']];if(a.length&&a.every(it=>it.e===e&&!it.point))actions.push([w?'转为 func_wall':'移回世界',()=>edit(()=>{current();let solids=a.map(i=>i.lines);removeItems(a);if(w)doc.push({kv:{classname:'func_wall'},solids});else doc[0].solids.push(...solids);selIds=pickFrom(solids)},'物体归属已变更。可在实体属性中继续调整类别。')]);
 const locked=!w&&items.some(i=>i.e===e&&Locked16.has(i.id));
 if(!locked&&!w&&!e.solids.length)pointForm=PointPlacement.properties(e,txt,readDraft);
 const parts=pointForm?.parts||formFor(e,txt);
 if(w){
  const input=parts[0].querySelector('[data-key16=skyname]');
  const btn=wbtn('选择或制作天空盒…',()=>SkyUI16.open({name:input.value.trim(),record:draftSky,onChoose:(name,record)=>{draftSky=record;input.value=name;input.dispatchEvent(new Event('input'));btn.textContent='天空盒 · '+name+'　更换…'}}));
  btn.id='bskyChoose16';parts.unshift(btn)
 }else if(focusItem)parts.unshift(Workbench16.info(focusItem));
 if(locked){
  for(const part of parts)for(const control of part.querySelectorAll('input,select,textarea'))control.disabled=true;
  popup('实体属性 · '+e.kv.classname+' · 只读','此实体包含锁定对象。查看参数后，可在编辑菜单中解锁。',[['关闭']],parts);return
 }
 actions.push(['保存属性',save]);popup(w?'地图属性 · worldspawn':'实体属性 · '+e.kv.classname,w?'编辑当前地图的天空和世界参数。更换天空后点保存属性生效。':pointForm?'切换类别保留位置、名称和目标，其余参数使用所选类别的设置。':'此处修改会作用于整个实体。高级编辑可直接查看和增删键值。',actions,parts)
}
listen('uv',()=>{let i=selected()[0],f=i.g.fs[fi],a=f.axes.slice(),fs=[3,7,9,10,8].map((k,j)=>field(['U 偏移','V 偏移','U 缩放','V 缩放','旋转角度'][j],round(a[k])));let grid=el('div');grid.style.cssText='display:grid;grid-template-columns:1fr 1fr;gap:8px';grid.append(...fs.map(v=>v[0]));
 popup('当前面 · '+f.tex,'旋转按相对角度更新现有的 Valve 220 纹理轴。',[['取消'],['应用',()=>{let [u,v,x,y,r]=fs.map(v=>v[1].valueAsNumber);if(![u,v,x,y,r].every(Number.isFinite)||!x||!y)bad('缩放不能为零。');let d=(r-a[8])*Math.PI/180,c=Math.cos(d),s=Math.sin(d),uv=a.slice();for(let j=0;j<3;j++){uv[j]=a[j]*c-a[j+4]*s;uv[j+4]=a[j]*s+a[j+4]*c}uv[3]=u;uv[7]=v;uv.splice(8,3,r,x,y);edit(()=>B.change(i,i.lines.map((row,j)=>j===fi?I.line(f.points,f.tex,uv):row)),'已调整当前面的纹理坐标。')}]], [grid])});
function paint2(one){let a=selected();if(!a.length||one&&fi<0)bad('请先选择对应的物体或面。');edit(()=>B.paint(a,mat,one?fi:-1),'已贴上 '+mat);MacroUI14.paint(a,one?fi:-1,mat)}
listen('face',()=>paint2(true));listen('all',()=>paint2(false));
listen('missing',()=>{
 const list=missing(),select=el('select'),dialog=b('modal');
 for(const m of list)select.add(new Option(m,m));
 popup('缺少 '+list.length+' 张纹理','建议导入原图配套 WAD。也可选择一个缺失名称，将全图同名表面替换为 '+mat+'。',[
  ['取消'],['导入 WAD'],['替换这个名称',()=>edit(()=>{for(const i of items)if(i.g.fs.some(f=>f.tex===select.value))B.change(i,i.g.fs.map(f=>f.tex===select.value?I.line(f.points,mat,f.axes):f.line))},'已替换 '+select.value)]
 ],[select]);
 // The picker owns only the nested action. Keep this prompt open on cancel.
 const pick=b('actions').children[1];
 pick.onclick=()=>guard(async()=>{
  if(!window.uksDesktop?.nativeOpen){
   const field=el('input');field.type='file';field.multiple=true;field.accept='.wad';
   field.onchange=()=>{const files=[...field.files];if(files.length&&dialog.open&&pick.isConnected){dialog.close();readFiles(files)}};
   field.click();return
  }
  const files=await window.uksDesktop.nativeOpen('wad');
  if(!files.length||!dialog.open||!pick.isConnected)return;
  dialog.close();await readFiles(files)
 })
});
function canvas(w,h=w){const c=el('canvas');c.width=w;c.height=h;return c}
function thumb(t){if(!thumbs.has(t)){let c=canvas(t.w,t.h);c.getContext('2d').putImageData(new ImageData(S.textureRGBA(t),t.w,t.h),0,0);thumbs.set(t,c)}return thumbs.get(t)}
function tiles(){
 const grid=b('tiles'),all=Workbench16.groupList();
 grid.replaceChildren(...all.map(name=>{let h=UKSI18N.protect(el('button'));h.title=name;let c=canvas(112,82);c.getContext('2d').drawImage(thumb(material(name)),0,0,112,82);h.append(c,document.createTextNode(name));h.classList.toggle('active',mat===name);h.onclick=()=>{const previous=mat;if(mat!==name)invalidatePlan();mat=name;inspect();surfaceTool?.materialChanged();directTool?.materialChanged(previous);msg('当前材质 '+mat+(directTool?.painting?'。在 3D 视口中点涂或拖刷。':directTool?.pathActive?'。确认建造后应用到整条路径。':'。双击缩略图可直接贴到所选面或物体。'))};h.ondblclick=()=>{if(!directTool?.painting&&!directTool?.pathActive)guard(()=>paint2(fi>=0))};return h}));
 if(!all.length)grid.append(el('span','没有匹配的纹理','note'));
}
b('search').oninput=tiles;
listen('extract',()=>saveBlob(mat+'.wad',S.wad([material(mat)])));
// Synchronized orthogonal cameras. A convex hull is also the hit target for slanted solids.
const views=[],panes=[],v3=canvas(1),hulls=new WeakMap();let isMax=-1;
for(let j of [0,3,1,2]){
 let p=el('div',null,'pane'),c=j===3?v3:canvas(1),h=el('div',null,'ph'),caption=el('span',null,'badge'),hint=el('span',null,'viewhint');
 c.tabIndex=-1;c.setAttribute('aria-label',['俯视图','正视图','侧视图','3D 透视图'][j]);c.id=['bxyView','bxzView','byzView','bperspective'][j];
 caption.append(el('b',['XY','XZ','YZ','3D'][j]),['俯视','正视','侧视','透视'][j]);p.append(c,h,hint);h.append(caption,el('div',null,'spc'));panes[j]=p;
 if(j===3){const fly=el('button','飞行 Z','smallb');fly.id='bfly';fly.title='切换持续飞行（Z） · 也可按住右键临时飞行。WASD 移动，Q 降 E 升，Shift 加速，滚轮调速，Esc 退出。';h.append(fly);let hide=el('button','剖开外壳','smallb active'),sign=el('button','署名','smallb');sign.id='bstamp';hide.id='bshell';h.append(hide,sign);hide.onclick=()=>{hiddenShell=!hiddenShell;hide.classList.toggle('active',hiddenShell);world3()};sign.onclick=()=>guard(()=>{inspection=inspection?null:I.signed(doc).plate;world3();msg(inspection?'署名朝向 −Z · 观察点 '+inspection.eye.join(' ')+' · 朝 +Y 抬头查看。':'已返回三维场景。')});hint.textContent='右键菜单 · 按住飞行 · 左拖旋转 · 中拖平移'}
 let mx=el('button');mx.innerHTML=icon('max');mx.title='切换单视图';mx.onclick=()=>maximize(j);h.append(mx);p.mx=mx;b('views').append(p);
 if(j!==3)views[j]={j,c,hint,ax:axes[j],x:0,y:0,z:1,w:0,h:0}
}
function maximize(j){if(j!==3)directTool?.stop();isMax=isMax===j?-1:j;b('views').classList.toggle('solo',isMax!==-1);panes.forEach((p,k)=>{p.classList.toggle('maxed',isMax===k);p.mx.innerHTML=icon(k===isMax?'min':'max')});directTool?.syncBar();resizeAll()}
function hull(it,j){
 let cache=hulls.get(it.g);if(!cache)hulls.set(it.g,cache=[]);if(cache[j])return cache[j];
 let [u,v]=axes[j],ps=it.g.fs.flatMap(f=>f.poly.map(p=>[p[u],p[v]])).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 function half(arr){const r=[];for(let p of arr){while(r.length>1){let a=r.at(-2),b=r.at(-1);if((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])>.00001)break;r.pop()}r.push(p)}r.pop();return r}
 return cache[j]=half(ps).concat(half(ps.reverse()))
}
const xy=(v,p)=>[(p[0]-v.x)*v.z+v.w/2,(v.y-p[1])*v.z+v.h/2],coord=(v,p)=>[(p[0]-v.w/2)/v.z+v.x,(v.h/2-p[1])/v.z+v.y],loc=(e,c)=>{let r=c.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
const isTrigger=i=>/^trigger_/.test(i.cls)||i.g.fs.every(f=>['AAATRIGGER','CLIP','NULL'].includes(f.tex));
function shell(i){
 if(items.length<=1||i.point||i.cls!=='worldspawn')return false;
 let {lo,hi,size}=sceneBounds,g=i.g;
 if(g.size[0]>size[0]*.6&&g.size[1]>size[1]*.6&&g.size[2]<66&&g.lo[2]>lo[2]+size[2]*.55)return true;
 return [0,1,2].some(j=>(Math.abs(g.hi[j]-hi[j])<1||j!==2&&Math.abs(g.lo[j]-lo[j])<1)&&g.size[j]<=Math.max(40,size[j]*.11)&&g.size.every((v,k)=>k===j||v>=size[k]*.64))
}
function hit(v,p,e){
 const [u,w]=v.ax,inside=(a,r)=>{let c=false;for(let j=0,k=r.length-1;j<r.length;k=j++){let x=r[j],y=r[k];if((x[1]>a[1])!==(y[1]>a[1])&&a[0]<(y[0]-x[0])*(a[1]-x[1])/(y[1]-x[1])+x[0])c=!c}return c};
 const cand=items.filter(it=>{if(!visibleItem(it))return false;let g=it.g;if(it.point)return Math.hypot(p[0]-g.center[u],p[1]-g.center[w])*v.z<7;
 if(p[0]<g.lo[u]-.01||p[0]>g.hi[u]+.01||p[1]<g.lo[w]-.01||p[1]>g.hi[w]+.01)return false;return inside(p,hull(it,v.j))});
 const score=i=>(i.point?-2:isTrigger(i)?1e10:0)+i.g.size[u]*i.g.size[w];
 cand.sort((a,b)=>score(a)-score(b));if(e.altKey&&cand.length){let j=cand.findIndex(i=>selIds.includes(i.id));return cand[(j+1)%cand.length]}return cand[0]
}
function handles(v){
 let i=selected()[0];if(selIds.length!==1||i.point)return [];
 const [u,y]=v.ax,g=i.g,pts=[];
 if(g.size[u]*v.z<26||g.size[y]*v.z<26)return pts;
 for(let x of [-1,0,1])for(let z of [-1,0,1])if(x||z)pts.push({dirs:[x,z],xy:xy(v,[g.center[u]+x*g.size[u]/2,g.center[y]+z*g.size[y]/2])});return pts
}
function plan2(v){
 const pal=uksLightCanvas()?editorColors.light:editorColors.dark;
 if(!v.w||!v.c.clientWidth)return;
 const {c,w,h,z,j,ax:[u,y]}=v,ctx=c.getContext('2d');ctx.setTransform(c.width/w,0,0,c.height/h,0,0);ctx.clearRect(0,0,w,h);
 drawBackdrop(v,ctx);let step=+b('snap').value;while(step*z<10)step*=2;
 let min=coord(v,[0,h]),max=coord(v,[w,0]);ctx.lineWidth=1;ctx.font='10px Consolas, monospace';
 for(let k of [0,1])for(let i=Math.ceil(min[k]/step);i<=Math.floor(max[k]/step);i++){
 let n=Math.floor(k?v.h/2+(v.y-i*step)*z:v.w/2+(i*step-v.x)*z)+.5;
 ctx.strokeStyle=i===0?(k?pal.axisX:pal.axisY):i%4===0?pal.gridMajor:pal.gridMinor;ctx.beginPath();ctx.moveTo(k?0:n,k?n:0);ctx.lineTo(k?w:n,k?n:h);ctx.stroke();
 if(!(i%8)&&n>45){ctx.fillStyle=pal.label;ctx.fillText(i*step,k?5:n+3,k?n-3:h-6)}
 }
 function path(arr,close=true){if(!arr.length)return;ctx.beginPath();arr.forEach((q,k)=>ctx[k?'lineTo':'moveTo'](...xy(v,q)));if(close)ctx.closePath()}
 function display(it,sel,ghost=false,offset=[0,0]){
 if(!ghost&&(pending?.replacing?.has(it.id)||directTool?.replacing?.has(it.id)))return;
 const g=it.g;if(g.hi[u]+offset[0]<min[0]-20||g.lo[u]+offset[0]>max[0]+20||g.hi[y]+offset[1]<min[1]-20||g.lo[y]+offset[1]>max[1]+20)return;
 let pos=xy(v,[g.center[u]+offset[0],g.center[y]+offset[1]]),trig=!it.point&&isTrigger(it),name=g.fs[0]?.tex||'',rock=name==='KB_ROCK'&&g.fs.length<6,outer=shell(it),color=ghost?pal.ghost:sel?pal.selected:it.point?it.cls.startsWith('light')?pal.lamp:pal.point:trig?pal.trigger:outer?pal.shell:it.ei?pal.entity:rock?pal.rock:name==='SL_PAD'||name==='SL_GOLD'?pal.pad:pal.brush;
 if(!sel&&!ghost&&groupColor.has(it.id))color=groupColor.get(it.id);ctx.lineWidth=sel?2:ghost?1.6:1;ctx.strokeStyle=color;ctx.fillStyle=color+(sel?'38':ghost?'29':it.point?'66':outer||trig?'04':rock?'0b':'10');
 if(it.point){let [x,y]=pos,r=sel?6:3.4;ctx.beginPath();ctx.moveTo(x-r,y);ctx.lineTo(x,y-r);ctx.lineTo(x+r,y);ctx.lineTo(x,y+r);ctx.closePath()}else path(hull(it,j).map(p=>[p[0]+offset[0],p[1]+offset[1]]));ctx.fill();ctx.stroke();
 if(sel&&!it.point&&!ghost&&selIds.length===1){ctx.fillStyle=pal.corner;for(let p of hull(it,j)){let [x,y]=xy(v,p);ctx.fillRect(x-2.3,y-2.3,4.6,4.6)}
 let [x,y0]=xy(v,[g.hi[u],g.hi[y]]),tag=round(g.size[u])+' × '+round(g.size[y]);ctx.fillStyle=pal.size;ctx.font='11px Consolas,monospace';ctx.fillText(tag,Math.min(x+6,w-92),Math.max(52,y0-6))}
 }
 let ids=new Set(selIds);for(let it of items)if(!ids.has(it.id)&&visibleItem(it))display(it,false);for(let it of selected())display(Gizmo170?.preview?.get(it.id)||it,true);
 if(!Gizmo170?.preview&&!pending?.replacing&&j===0&&selIds.length===2&&selected().every(i=>!i.point)){let [a,b]=selected(),m=measure(a.g,b.g);if(m.from&&m.to){ctx.save();path([m.from,m.to],false);ctx.lineWidth=2;ctx.strokeStyle=pal.measure;ctx.stroke();ctx.fillStyle=pal.measureTip;for(let p of [m.from,m.to]){let [x,y]=xy(v,p);ctx.beginPath();ctx.arc(x,y,3,0,7);ctx.fill()}ctx.restore()}}
 if(!Gizmo170?.preview&&!pending?.replacing&&mode==='select'&&selIds.length===1&&!selected()[0].point){for(let h0 of handles(v)){let [x,y]=h0.xy;ctx.fillStyle=pal.handle;ctx.strokeStyle=pal.handleEdge;ctx.lineWidth=1.4;ctx.fillRect(x-3.5,y-3.5,7,7);ctx.strokeRect(x-3.5,y-3.5,7,7)}}
 if(drag?.type==='stretch'&&drag.box){let {lo,hi}=drag.box;path([[lo[u],lo[y]],[hi[u],lo[y]],[hi[u],hi[y]],[lo[u],hi[y]]]);ctx.strokeStyle=pal.resize;ctx.lineWidth=2;ctx.stroke()}
 if(pending){for(let it of pending.items)display(it,false,true);SpaceUI.draw(v,ctx,pending);RefineUI.draw(v,ctx,pending)}
 if(drag?.type==='move'&&drag.delta)for(let it of selected())display(it,false,true,[drag.delta[u],drag.delta[y]]);
 vertexDraw(v,ctx);let line,closed=false;
 if(drag?.v===v){let [x,y]=drag.a,[X,Y]=drag.b;if(['block','hole'].includes(drag.type)){line=[[x,y],[X,y],[X,Y],[x,Y]];closed=true}}
 if(poly?.v===v)line=poly.pts.concat([poly.cursor||poly.pts.at(-1)]);
 if(line){ctx.lineWidth=2;ctx.strokeStyle=mode==='cut'?pal.cut:pal.draw;ctx.fillStyle=pal.fill;path(line,closed);if(closed)ctx.fill();ctx.stroke();ctx.fillStyle=pal.tip;for(let p of line){let [x,y]=xy(v,p);ctx.fillRect(x-2,y-2,4,4)}}
 directTool?.draw2(v,ctx);surfaceTool?.draw2(v,ctx);FaceDrag.draw2(v,ctx);BuildView.draw(v,ctx);JumpView.draw(v,ctx);drawPaths(v,ctx);Cut107.draw2(v,ctx);Snap110UI.draw(v,ctx);Quick14?.draw2(v,ctx);v.hint.textContent=step===+b('snap').value?'每格 '+step+' u':'步长 '+b('snap').value+' u · 线距 '+step+' u'
}
function draw(){views.forEach(plan2)}
function fit2(box=sceneBounds,focus=false){for(let v of views){let [u,y]=v.ax;v.x=box.center[u];v.y=box.center[y];v.z=ct(Math.min((v.w-60)/Math.max(box.size[u]+(focus?160:0),32),(v.h-74)/Math.max(box.size[y]+(focus?160:0),32)),.01,6)}draw()}
function place(v,pt,depth=+b('level').value){let p=[0,0,0];v.ax.forEach((j,i)=>p[j]=i===2?depth:pt[i]);return p}
function closePoly(){if(!poly||poly.pts.length<3)bad('请先画出至少三个点。');let {v,pts}=poly,thick=+b('thick').value;if(thick<1)bad('厚度至少为 1。');
 let blocks=B.shape(pts,v.ax,+b('level').value,thick,mat);edit(()=>append(blocks),'轮廓已挤出，生成 '+blocks.length+' 个凸 Brush。')}
// Keep the gesture tied to its original pane, even across pane boundaries.
// Geometry changes are committed only by the matching pointer release.
let dragFrame=0,redrawAll=false,redrawView=null,orbitPointer=null;
function dragPaint(v){
 if(v)redrawView=v;else redrawAll=true;
 if(!dragFrame)dragFrame=requestAnimationFrame(()=>{
  dragFrame=0;if(redrawAll)draw();else if(redrawView)plan2(redrawView);redrawAll=false;redrawView=null
 })
}
function releasePlane(){
 const d=drag;drag=null;Snap110UI.clear();
 if(!d)return;
 if(d.type==='cut')Cut107.release(d);
 if(d.type==='vertex'){msg('已结束顶点预览。');highlight()}
 d.v.c.classList.remove('uksPanning');
 if(d.v.c.hasPointerCapture?.(d.pointer))d.v.c.releasePointerCapture(d.pointer);
 draw()
}
function endOrbit(){
 const id=orbitPointer;orbitPointer=null;orbit2=null;cancelBox();
 if(id!=null&&v3.hasPointerCapture?.(id))v3.releasePointerCapture(id)
}
function cancelGesture(){Gizmo170?.cancel();directTool?.interrupt();surfaceTool?.cancel();releasePlane();FaceDrag.cancel();endOrbit()}
function startPointer(c,e){
 c.focus({preventScroll:true});
 try{c.setPointerCapture(e.pointerId)}catch{}
}
for(let v of views){let c=v.c;
 c.oncontextmenu=e=>e.preventDefault();
 c.onwheel=e=>{e.preventDefault();if(drag)return;let p=loc(e,c),a=coord(v,p);v.z=ct(v.z*Math.exp(-e.deltaY*.0017),.01,28);let d=coord(v,p);v.x+=a[0]-d[0];v.y+=a[1]-d[1];plan2(v)};
 c.onpointerdown=e=>guard(()=>{if(drag||orbitPointer!=null||e.button>2)return;e.preventDefault();if(e.button===0){directTool?.stop();surfaceTool?.stop()}startPointer(c,e);active=v.j;let p=loc(e,c),q=coord(v,p),a=Snap110UI.point(v,p,e,null),multi=e.shiftKey||e.metaKey||e.ctrlKey;
 let d={a,b:a,v,p,orig:[v.x,v.y],menu14:e.button===2&&Quick14?.available(),pointer:e.pointerId,mask:[1,4,2][e.button]};
 if(e.button!==0||e.buttons===4){c.classList.add('uksPanning');drag={...d,type:'pan'};return}
 if(mode==='select'){
 let h=handles(v).find(h=>Math.hypot(...S.sub(p,h.xy))<6);
 if(h&&!multi&&!e.altKey){drag={...d,type:'stretch',dirs:h.dirs};return}
 let i=hit(v,q,e);if(!i){choose(null,multi);return}
 if(!selIds.includes(i.id)||multi||e.altKey)choose(i.id,multi);if(!multi)drag={...d,type:'move'};return}
 if(mode==='vertex'){vertexStart(e,v,p,d);return}
 if(mode==='hole')oneBrush();
 if(mode==='point'){PointPlacement.placeEntity(place(v,a));return}
 if(mode==='poly'){if(poly&&poly.v!==v)bad('先完成当前轮廓或按 Esc 取消。');poly??={v,pts:[]};let last=poly.pts.at(-1);
 if(last&&last[0]===a[0]&&last[1]===a[1])return;
 if(poly.pts.length>=3&&a.every((x,j)=>x===poly.pts[0][j])){closePoly();return}poly.pts.push(a);poly.cursor=a;draw();return}
 if(mode==='cut'&&(!selIds.length||selected().some(i=>i.point)))bad('请选择一个或多个 Brush 后再切割。');
 if(mode==='cut'){Cut107.start(e,v,p,d);return}
 drag={...d,type:mode}
 });
 c.onpointermove=e=>{if(drag&&drag.pointer!==e.pointerId)return;let p=loc(e,c),a=Snap110UI.point(v,p,e,drag);b('coord').textContent=names[v.ax[0]]+' '+round(a[0])+'　'+names[v.ax[1]]+' '+round(a[1]);
 if(poly?.v===v){poly.cursor=a;dragPaint(v)}if(!drag||drag.v!==v){if(mode==='select')c.style.cursor=handles(v).some(h=>Math.hypot(...S.sub(p,h.xy))<6)?'nwse-resize':'default';return}drag.b=a;drag.last=p;
 if(drag.type==='vertex'){Vertex107UI.move(drag,a,p);dragPaint();return}
 if(drag.type==='cut'){Cut107.move(drag,a,p,e);return}
 if(drag.type==='stretch'){let box=B.bounds(selected());drag.dirs.forEach((dir,k)=>{let j=v.ax[k];if(dir<0)box.lo[j]=Math.min(a[k],box.hi[j]-1);if(dir>0)box.hi[j]=Math.max(a[k],box.lo[j]+1)});drag.box=box;msg('尺寸预览　'+S.sub(box.hi,box.lo).map(round).join(' × ')+' u');dragPaint();return}
 if(drag.type==='pan'){
  if(drag.menu14&&Math.hypot(...S.sub(p,drag.p))<=4)return;
  drag.menu14=false;v.x=drag.orig[0]-(p[0]-drag.p[0])/v.z;v.y=drag.orig[1]+(p[1]-drag.p[1])/v.z;dragPaint(v);return}
 if(drag.type==='move'){drag.delta=place(v,Snap110UI.translation(drag,p),0);dragPaint()}else dragPaint(v)};
 c.onpointerup=e=>guard(()=>{let d=drag;if(!d||d.v!==v||d.pointer!==e.pointerId)return;
 const end=loc(e,c);if(end.some((n,i)=>n!==(d.last||d.p)[i]))c.onpointermove(e);
 releasePlane();let [x,y]=d.a,[X,Y]=d.b;
 if(d.type==='pan'&&d.menu14&&e.button===2&&Math.hypot(...S.sub(end,d.p))<=4){
  Quick14.plane(v,e);return
 }
 if(d.type==='stretch'&&d.box)edit(()=>B.stretch(selected(),d.box.lo,d.box.hi),'已按控制点缩放。');
 if(d.type==='move'&&d.delta?.some(Boolean))Repeat112.move(d.delta);
 if(d.type==='block'){if(x===X||y===Y)bad('请拖出具有宽度和高度的矩形。');let lo=place(v,[Math.min(x,X),Math.min(y,Y)]),size=place(v,[Math.abs(X-x),Math.abs(Y-y)],+b('thick').value);
 edit(()=>{let line=B.fill(doc,lo.concat(size),mat);selIds=pickFrom([line]);fi=-1},'新建 Brush　'+size.join(' × ')+' u')}
 if(d.type==='vertex')Vertex107UI.finish(d,[X,Y],end);
 if(d.type==='hole'){let it=oneBrush(),r=E.hole(it,v.ax,d.a,[X,Y],mat);edit(()=>pieces(it,r),'已贯穿挖孔，生成 '+r.length+' 块几何。');setMode2('select')}
 if(d.type==='cut')Cut107.finish(d,[X,Y],end,e);
 });
 c.onpointercancel=c.onlostpointercapture=e=>{if(drag?.v===v&&drag.pointer===e.pointerId)releasePlane()};c.ondblclick=()=>guard(()=>{if(mode==='poly'&&poly)closePoly()})
}
// One mesh per material with per-triangle object and face indices.
let ren,cam2,world,model,over,orbit2=null,pose={center:[0,0,0],angle:-1.96,pitch:.54,dist:1060};
function init3d(){try{ren=new T.WebGLRenderer({canvas:v3,antialias:true,alpha:false});ren.setPixelRatio(Math.min(devicePixelRatio,2));world=new T.Scene();world.background=new T.Color(uksLightCanvas()?0xdce7ef:0x15202c);cam2=new T.PerspectiveCamera(48,1,.5,48000);world.add(new T.HemisphereLight(0xffffff,0xb5c2e1,1.85));let sun=new T.DirectionalLight(0xfff4da,2.3);sun.position.set(-.45,-.4,1);world.add(sun);let fill=new T.DirectionalLight(0xaddbff,.7);fill.position.set(1,.5,.35);world.add(fill)}catch(e){ren=null;panes[3].querySelector('.viewhint').textContent='3D 需要开启 WebGL　'+e.message}}
function clear3(o){if(!o)return;world.remove(o);o.traverse(m=>{m.geometry?.dispose();m.material?.map?.dispose();m.material?.dispose()})}
function geom3(vertices){let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));return g}
function world3(){
 if(Preview13?.mode==='baked')return;
 b('fly').disabled=!!inspection||!ren;b('stamp').textContent=inspection?'退出署名':'署名';b('stamp').classList.toggle('active',!!inspection);if(!ren)return;AssetView.reset();clear3(model);model=new T.Group();world.add(model);let batches=new Map();
 const playing=!!Preview13?.playing,shading=inspection?'edit':Preview13?.mode||'edit';
 Preview13?.prepareWorld();
 let list=inspection?inspection.shapes.map(g=>({g,id:g.id,cls:'worldspawn'})):items;
 for(const i of list){
 if(i.point||!inspection&&directTool?.replacing?.has(i.id)||!inspection&&pending?.replacing?.has(i.id)||!inspection&&!playing&&!visibleItem(i)||!inspection&&(playing?isTrigger(i):isolated?!isolated.includes(i.id):hiddenShell&&shell(i)||isTrigger(i)))continue;
 for(const [j,f]of i.g.fs.entries()){
 if(f.poly.length<3||['SKY','NULL','CLIP','AAATRIGGER'].includes(f.tex))continue;
 let name=f.tex,t=material(name),a=f.axes;let batchKey=inspection?name:AssetView.key(i,name);if(playing&&Preview13.moving(i.id))batchKey+='\x00play'+i.id;let group=batches.get(batchKey);if(!group)batches.set(batchKey,group={name,t,i,vs:[],uv:[],ids:[]});
 for(let k=1;k<f.poly.length-1;k++){let tri=[f.poly[0],f.poly[k],f.poly[k+1]];for(let p of tri){group.vs.push(...p);group.uv.push((vec.dot(p,a.slice(0,3))/a[9]+a[3])/(t?.w||128),1-(vec.dot(p,a.slice(4,7))/a[10]+a[7])/(t?.h||128))}group.ids.push([i.id,j])}
 }}
 for(let {name,t,i,vs,uv,ids} of batches.values()){let g=geom3(vs);g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();let map=null;
 if(t){map=new T.CanvasTexture(thumb(t));map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;map.anisotropy=4}
 let M=inspection||shading!=='edit'||/LIGHT/.test(name)?T.MeshBasicMaterial:T.MeshLambertMaterial,mesh=new T.Mesh(g,new M({map,color:t?0xffffff:0xef60a0,side:T.FrontSide}));mesh.userData={ids};model.add(mesh);if(!inspection){AssetView.surface(mesh,i,name,t);Preview13?.surface(mesh,i,name)}}
 if(!inspection&&!items.length&&!surfaceTool?.enabled&&!directTool?.polygon){let grid=new T.GridHelper(1280,40,uksLightCanvas()?0x4e8f95:0x5b8995,uksLightCanvas()?0x9db6c6:0x334455);grid.rotation.x=Math.PI/2;model.add(grid)}
 if(!inspection)AssetView.populate(items.filter(i=>i.point&&(playing||visibleItem(i))));highlight()
}
function highlight(){
 if(!ren)return;clear3(over);over=new T.Group();world.add(over);
 if(!inspection&&!Preview13?.immersive){
 function outline(list,color,ghost){let vs=[],face=[];for(let it of list){
 let g=it.g;if(it.point){for(let j=0;j<3;j++){let p=g.center.slice(),q=g.center.slice();p[j]-=12;q[j]+=12;vs.push(...p,...q)}}else for(let [j,f] of g.fs.entries()){
 let poly=f.poly;poly.forEach((p,k)=>vs.push(...p,...poly[(k+1)%poly.length]));if(ghost||j===fi&&list.length===1)for(let k=1;k<poly.length-1;k++)face.push(...poly[0],...poly[k],...poly[k+1])}}
 if(vs.length)over.add(new T.LineSegments(geom3(vs),new T.LineBasicMaterial({color,depthTest:false,transparent:true,opacity:.94})));
 if(face.length)over.add(new T.Mesh(geom3(face),new T.MeshBasicMaterial({color,transparent:true,opacity:ghost?.24:.4,polygonOffset:true,polygonOffsetUnits:-3,polygonOffsetFactor:-1,depthWrite:false,side:T.DoubleSide})))}
 if(mode==='point')PointPlacement.drawMarkers(over);
 directTool?.draw3(over);surfaceTool?.draw3(over);FaceDrag.draw3(over);Cut107.draw3(over);Vertex107UI.draw3(over);BuildView.lines(over);Quick14?.draw3(over);outline(selected().filter(i=>!pending?.replacing?.has(i.id)&&!directTool?.replacing?.has(i.id)).map(i=>Gizmo170?.preview?.get(i.id)||i),0x53ffcd,false);if(pending){if(pending.landscape)LandUI.ghost(over,pending);else if(!pending.scope||pending.scope.target==='all')outline(pending.items,0xba91ff,true);
 else{
  const active=[],rest=[];pending.items.forEach((it,i)=>(RefineUI.targeted(pending,i)?active:rest).push(it));
  outline(rest,0xa38aca,true);outline(active,0xedd8ff,true)
 }
 SpaceUI.lines(over,pending)}}
 render()
}
function render(){
 if(!ren||!v3.clientWidth||!v3.clientHeight)return;let w=v3.clientWidth,h=v3.clientHeight;cam2.aspect=w/h;
 if(inspection){let p=inspection;cam2.up.set(0,-1,0);cam2.position.set(...p.eye);cam2.lookAt(...p.center);cam2.fov=2*Math.atan(Math.max(84,145/cam2.aspect)*p.scale/(p.center[2]-p.eye[2]))*180/Math.PI}
 else{let {center:[x,y,z],angle:a,pitch:p,dist:r}=pose;cam2.up.set(0,0,1);cam2.position.set(x+r*Math.cos(p)*Math.cos(a),y+r*Math.cos(p)*Math.sin(a),z+r*Math.sin(p));cam2.lookAt(x,y,z);cam2.fov=48}
 Preview13?.prepareCamera(cam2);cam2.updateProjectionMatrix();AssetView.align();ren.render(world,cam2);DimensionUI14?.refresh();Gizmo170?.refresh()
}
function fit3(box=sceneBounds,focus=false){inspection=null;pose.center=box.center.slice();pose.dist=Math.max(focus?210:520,Math.max(box.size[0]/Math.max(.4,v3.clientWidth/Math.max(v3.clientHeight,1)),box.size[1],box.size[2],Math.hypot(...box.size)*.65)*(focus?(directTool?.enabled?Math.max(2.12,1.8*v3.clientHeight/Math.max(120,v3.clientHeight-88)):1.88):1.58));world3()}
function resizeAll(){
 for(let v of views){let w=v.c.clientWidth,h=v.c.clientHeight;if(!w||!h)continue;let d=Math.min(devicePixelRatio||1,2);v.w=w;v.h=h;v.c.width=Math.floor(w*d);v.c.height=Math.floor(h*d)}
 if(ren&&v3.clientWidth)ren.setSize(v3.clientWidth,v3.clientHeight,false);draw();render()
}
v3.oncontextmenu=e=>e.preventDefault();
v3.onwheel=e=>{e.preventDefault();if(inspection||Gizmo170?.dragging||FaceDrag.dragging||directTool?.wheel(e)||surfaceTool?.wheel(e))return;pose.dist=ct(pose.dist*Math.exp(.0015*e.deltaY),8,22000);render()};
v3.onpointerdown=e=>{if(Preview13?.immersive||inspection||!ren||e.button>1||drag||orbitPointer!=null)return;e.preventDefault();startPointer(v3,e);orbitPointer=e.pointerId;if(Gizmo170?.start(e)||directTool?.start(e)||surfaceTool?.start(e)||FaceDrag.start(e))return;if(!e.button&&(e.shiftKey||e.ctrlKey||e.metaKey||boxMode)){startBox(e);return}orbit2={x:e.clientX,y:e.clientY,btn:e.button,pose:B.copy(pose),mode,revision}};
v3.onpointermove=e=>{if(Gizmo170?.move(e)||directTool?.move(e)||surfaceTool?.move(e))return;if(orbitPointer!==e.pointerId)return;if(FaceDrag.move(e))return;if(boxDrag){moveBox(e);return}if(!orbit2||inspection)return;let {x,y,btn,pose:p}=orbit2,dx=e.clientX-x,dy=e.clientY-y;
 if(orbit2.mode==='point'&&!btn&&!orbit2.moved){
  if(Math.hypot(dx,dy)<=4)return;
  orbit2.moved=true
 }
 if(!btn){pose.angle=p.angle-dx*.009;pose.pitch=ct(p.pitch+dy*.009,-1.55,1.55)}
 else{let m=cam2.matrixWorld.elements;pose.center=p.center.map((v,i)=>v+(-dx*m[i]+dy*m[i+4])*.9*p.dist/v3.clientHeight)}render()};
v3.onpointercancel=v3.onlostpointercapture=e=>{if(orbitPointer===e.pointerId)cancelGesture()};
v3.onpointerup=e=>{if(orbitPointer!==e.pointerId)return;orbitPointer=null;if(Gizmo170?.finish(e)||directTool?.finish(e)||surfaceTool?.finish(e)||FaceDrag.finish(e))return;if(boxDrag&&finishBox(e))return;let o=orbit2;orbit2=null;if(!o||o.btn||inspection||o.moved||o.mode!==mode||o.revision!==revision||Math.hypot(o.x-e.clientX,o.y-e.clientY)>4)return;
 if(mode==='point'){guard(()=>PointPlacement.surfaceClick(e));return}
 let p=loc(e,v3),ray=new T.Raycaster();ray.setFromCamera({x:p[0]/v3.clientWidth*2-1,y:1-p[1]/v3.clientHeight*2},cam2);
 let hit=ray.intersectObjects(model.children.filter(m=>m.userData.ids||m.userData.assetId!=null))[0];if(!hit){choose(null);return}if(hit.object.userData.assetId!=null){choose(hit.object.userData.assetId,e.shiftKey||e.ctrlKey,-1);return}let [id,j]=hit.object.userData.ids[hit.faceIndex];if(!ignoreGroups&&!e.altKey&&mode==='select'&&sceneGroup(id).length>1){choose(id,e.shiftKey||e.ctrlKey);return}choose(id,e.shiftKey||e.ctrlKey,j);msg('已选中第 '+(id+1)+' 个对象的第 '+(j+1)+' 面 · '+items[id].g.fs[j].tex)};
window.addEventListener('blur',cancelGesture);
window.addEventListener('pagehide',cancelGesture);
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelGesture()});
document.addEventListener('focusin',e=>{if(e.target.closest?.('dialog'))cancelGesture()});
for(const type of ['pointermove','pointerup','pointercancel'])window.addEventListener(type,e=>{
 // A host without native capture may still deliver events to another pane.
 const c=drag&&drag.pointer===e.pointerId?drag.v.c:orbitPointer===e.pointerId?v3:null;
 if(!c)return;
 // A release outside a window without pointer capture may be unobservable.
 // The first real move with the button up cancels that unfinished gesture.
 if(type==='pointermove'&&e.isTrusted&&!(e.buttons&(drag?.mask||(orbit2?.btn===1?4:1)))){
  cancelGesture();return
 }
 if(e.target!==c){e.stopPropagation();c['on'+type](e)}
},true);
listen('isolate',()=>{isolated=isolated?null:selIds.slice();let box=isolated?B.bounds(selected()):sceneBounds;fit2(box,!!isolated);fit3(box,!!isolated);inspect();msg(isolated?'仅显示选区。再按 I 恢复全图。':'已恢复全部对象。')});
listen('fit',()=>{isolated=null;inspect();fit2();fit3()});listen('focus',()=>{let a=selected();if(a.length){let bounds=B.bounds(a);fit2(bounds,true);fit3(bounds,true)}});
v3.ondblclick=e=>guard(()=>{if(mode==='point'||Preview13?.immersive||Gizmo170?.hit(e))return;if(!inspection&&!surfaceTool?.enabled&&directTool?.reopenAt(e))return;if(!surfaceTool?.enabled&&!directTool?.enabled)b('focus').click()});b('snap').onchange=()=>{draw();directTool?.refresh()};
function refreshAll(fit=false){
 Resource16.changed();
 if(fit){resizeAll();fit2();fit3()}else{draw();world3()}let m=missing();b('missing').hidden=!m.length;b('missing').textContent='缺少 '+m.length+' 张贴图 · 解决';b('missing').title=m.join(', ');
 tiles();inspect();directTool?.refresh()
}
function decodeImport(files){
 let maps=files.filter(f=>!/\.wad$/i.test(f.name));if(maps.length>1)bad('一次可打开一份地图和多份配套 WAD。');
 let note=[],d=null,meta=null,project16=false,lib=maps.length?new Map():new Map(custom),name=file;
 if(maps.length){let f=maps[0];name=f.name.replace(/\.[^.]+$/,'').replace(/[^\w-]/g,'_').slice(0,45)||'untitled';
 if(/\.json$/i.test(f.name)){
 let p=JSON.parse(I.text(f.bytes));if((p.version===2||p.schemaVersion===2)&&p.editor==='UKS'&&typeof p.source==='string'){
 d=I.readMAP(p.source).all;meta=p.meta||null;project16=true;
 if(p.library){
  const archive=I.readWAD(S.base64ToBytes(p.library));
  if(archive.skipped)bad('工程含有无法恢复的纹理，请先检查配套 WAD。当前工程未改动。');
  for(const t of archive.items)lib.set(t.name,t)
 }
 if(typeof p.name==='string'&&/^[\w-]{1,45}$/.test(p.name))name=p.name
 }else{let s=verify(p);d=I.readMAP(S.rebuild(s).text).all;for(let t of S.lib(s.rgb,s.tile))if(!baseLib.has(t.name)||/^UB_/.test(t.name))lib.set(t.name,t);note.push('已将 KZ 路线 JSON 转为独立 Brush。'+(kzMode()?'要继续修改路线参数，请在“KZ 路线”页打开原文件。':'如需编辑路线参数，请先在设置里开启“KZ 地图创作增强”。'))}
 }else{let result=I.parseFile(f.name,f.bytes);d=result.all;meta=result.meta||null;note.push(result.format+' · '+result.count+' 个 Brush，'+(d.length-1)+' 个实体。',...result.warnings);if(result.wad)note.push('原 WAD 引用　'+result.wad.split(';').filter(Boolean).map(n=>n.split(/[\\/]/).pop()).join('、').slice(0,400))}
 }
 for(let f of files.filter(f=>/\.wad$/i.test(f.name))){let r=I.readWAD(f.bytes),over=0;for(let t of r.items){if(lib.has(t.name)||baseLib.has(t.name))over++;t.source16=f.name.split(/[\\/]/).pop().slice(0,128);lib.set(t.name,t)}note.push(f.name+'　读入 '+r.items.length+' 张，跳过 '+r.skipped+' 项，同名覆盖 '+over+' 张。')}
 return {d,name,lib,meta,project16,note}
}
function importContent(files,quiet=false,handle16=null){
 if(!files.length)return;
 if(files.filter(f=>!/\.wad$/i.test(f.name)).length>1)return MapTabs.open(files,{quiet});
 const {d,name,lib,meta,project16,note}=decodeImport(files);
 Save16.snapshot(d||doc,lib,name,d?meta:sceneMeta,'{{UKS_NUMBER}}',false,true);
 edit(()=>{if(d)setDoc(d,name,lib,meta);else{custom=lib;b('search').value=''}},'已载入 '+files.length+' 份文件。',!!d);
 if(project16&&files.length===1&&handle16)Save16.bind(handle16);
 reportImport(note,quiet)
}
function reportImport(note,quiet){
 let m=missing();if(m.length)note.push('缺少 '+m.length+' 张贴图。请再导入原 WAD 或在材质库中替换。');
 if(!quiet&&note.length)popup('导入结果',note.join('\n'),m.length&&(features?.ready||features?.game)?[['关闭'],['从游戏目录匹配',async()=>{await resolveLocal();if(missing().length)bad('仍有 '+missing().length+' 张未找到，请手动导入配套 WAD。')}]]:[['知道了']])
}
async function readFiles(list,reportsOnly=false,keepCurrent=false){
 try{
  list=Array.from(list);
  if(list.some(f=>/\.res$/i.test(f.name)))return await ArchiveView.checkFiles(list);
  if(list.some(f=>/\.(zip|bsp)$/i.test(f.name))){
   if(list.length!==1)bad('每次请选择一份 ZIP 或 BSP。普通源文件可与 WAD 一起导入。');
   return await ArchiveView.load(list[0],[],keepCurrent)
  }
  if(reportsOnly)bad('请选一份 RES 和配套资源，或单独选择一个 BSP 或 ZIP。');
  const start=revision;
  const plan=MapTabs.plan(list,keepCurrent);
  const a=[];
  for(const f of list){
   if(f.size>128*1024*1024)bad('单个工程或 WAD 上限为 128 MiB。');
   const bytes=new Uint8Array(await f.arrayBuffer());
   const handle=plan.kind==='maps'&&plan.canBindFile?await Save16.openHandle(f,bytes):null;
   a.push({name:f.name,bytes,handle})
  }
  if(start!==revision)bad('读取期间工程发生变化，请重新选择文件。');
  MapTabs.open(a,{keepCurrent})
 }catch(e){popup('未导入',e.message)}
}
for(const [button,input,mode,reportsOnly,keepCurrent] of [['open','files','map'],['openOther','otherFiles','map',false,true],['wad','wfile','wad'],['review171','reviewFiles171','map',true]]){
 listen(button,async()=>{
  if(keepCurrent)MapTabs.requireSpace();
  const nativeOpen=window.uksDesktop?.nativeOpen;
  if(!nativeOpen){b(input).click();return}
  const start=revision;
  const chosen=await nativeOpen(mode);
  if(chosen.length&&start!==revision)bad('读取期间工程发生变化，请重新选择文件。');
  if(chosen.length)await readFiles(chosen,reportsOnly,keepCurrent);
 });
 b(input).onchange=e=>{const files=[...e.target.files];e.target.value='';if(files.length)readFiles(files,reportsOnly,keepCurrent)};
}
b('views').ondragover=e=>e.preventDefault();b('views').ondrop=e=>{e.preventDefault();if(Preview13?.immersive)return;readFiles([...e.dataTransfer.files])};
function project2(verify=false){return Save16.snapshot(doc,custom,file,sceneMeta,'{{UKS_NUMBER}}',verify===true)}
function pack(){
 const m=missing();if(m.length)bad('请先补齐贴图。缺少 '+m.slice(0,6).join('、')+(m.length>6?' 等':''));
 const set=used();set.add('KB_SIDE');if(set.has(S.MARK))bad('署名纹理为保留名称。');
 for(let n of [...set])if(/^[-+]./.test(n))for(let k of texNames())if(k[0]===n[0]&&k.slice(2)===n.slice(2))set.add(k);
 let map=I.signed(doc).text.replace(/\r?\n/g,'\r\n'),wad=S.wad([...Array.from(set,material),S.sealTexture]);return {map,wad}
}
function payload(){let {map,wad}=pack();
 const name=doc[0].kv.skyname,sky=sceneMeta.sky16,include=name&&Sky16.panels(sky,name);
 return {...(include?{SkyName:name,SkyFaces:sky.images}:{}),MapName:file,Map:map.replace(/^("(?:model|sound|message|noise\d*|sprite|gibmodel)" ")([^"\r\n]*)"/gmi,(_,k,v)=>k+v.replace(/\\/g,'/')+'"'),Wad:S.bytesTo64(wad)}}
b('fileName').ondblclick=()=>{let x=el('input');x.value=file;x.maxLength=45;x.style.width='100%';popup('重命名工程','使用英文字母、数字、下划线或横线。',[['取消'],['重命名',()=>{if(!/^[A-Za-z0-9_-]{1,45}$/.test(x.value))bad('名称无效。');edit(()=>{file=x.value},'工程名已更新。')}]],[x]);x.select()};
function unconfirmedPath(){return directTool?.pathActive&&directTool.pending}
function requirePathDecision(){
 if(unconfirmedPath())bad('路径预览尚未写入地图。请先按 Enter 确认或按 Esc 取消，再保存、导出或编译。')
}
listen('save',()=>Save16.save());
listen('zip',async()=>{requirePathDecision();try{let {map,wad}=pack();if(await saveBlob(file+'.zip',S.zip({[file+'.map']:map,'studio.wad':wad,[file+'.uks.json']:project2(),...(doc[0].kv.skyname?Sky16.entries(sceneMeta.sky16,doc[0].kv.skyname):{})})))msg('已导出 Valve 220 MAP、studio.wad 和 UKS 工程。')}catch(e){popup('导出前需处理',e.message)}});
async function resolveLocal(){
 if(!(features?.ready||features?.game)||!missing().length)return;
 let source=revision,wanted=missing(),r=await api('match',{Names:wanted});if(!r.wad)return;
 if(source!==revision)bad('地图已变更，请在当前工程中重新查找贴图。');
 let rows=I.readWAD(S.base64ToBytes(r.wad)).items;
 const imported=rows.filter(t=>!material(t.name));if(!imported.length)return;
 const lib=new Map(custom);
 for(const t of imported){t.source16='本机匹配';lib.set(t.name,t)}
 Save16.snapshot(doc,lib,file,sceneMeta,'{{UKS_NUMBER}}',false,true);
 edit(()=>{custom=lib},'已从本机匹配 '+imported.length+' 张缺失纹理。Ctrl+Z 可撤销本次匹配。')
}
function showBuildError(message){$('report').hidden=false;$('report').textContent=message}
function afterBuild(){
 $('downloadBsp').hidden=true;$('openBuildDir').hidden=true;
 $('buildFilePick').hidden=!$('classic').hidden;$('buildCurrent').textContent=$('classic').hidden?file:fileBase();
}
async function openWorkbenchBuild166(){
 requirePathDecision();
 afterBuild();$('report').hidden=true;$('play').hidden=true;
 await $('test').onclick()
}
listen('compile',openWorkbenchBuild166);
$('directFiles').onchange=async e=>{
 let entries=[...e.target.files];e.target.value='';if(!entries.length)return;
 try{
  let files=[];for(let f of entries){if(f.size>128*1024*1024)bad('单个文件上限 128 MB。');files.push({name:f.name,bytes:new Uint8Array(await f.arrayBuffer())})}
  if(files.filter(f=>/\.(map|rmf|jmf|json)$/i.test(f.name)).length!==1)bad('请选择一份地图文件及配套 WAD。');
  if(files.some(f=>/\.(rmf|jmf)$/i.test(f.name))&&!confirm(UKSI18N.translate('将载入可编辑的 Brush 和实体并立即编译。分组和相机等编辑信息仅保留在工程中。BSP 不包含编辑器信息。继续吗？')))return;
  importContent(files,true);$('buildCurrent').textContent=file;
  await resolveLocal();if(missing().length)bad('缺少配套 WAD 纹理，请关闭此窗口，在“纹理”菜单点“导入 WAD”后再生成 BSP。\n'+missing().slice(0,18).join('、'));
  await $('compile').onclick()
 }catch(err){showBuildError(err.message)}
};
$('buildFilePick').onclick=()=>$('directFiles').click();
$('openBuildDir').onclick=async()=>{try{let r=await api('reveal');if(!r.OK)showBuildError(r.Detail)}catch(e){showBuildError(e.message)}};
$('downloadBsp').onclick=async()=>{
 if(window.uksDesktop){
  try{const res=await editorFetch('bsp',{credentials:'omit',cache:'no-store'});if(!res.ok)throw Error('未找到本次编译结果。');
   await saveBlob($('downloadBsp').dataset.filename||'level.bsp',await res.blob())}catch(e){showBuildError(e.message)}return
 }
 let a=el('a');a.href='bsp';a.download=$('downloadBsp').dataset.filename||'level.bsp';document.body.append(a);a.click();a.remove()};

listen('classic',()=>{if(!kzMode())return;directTool?.stop();surfaceTool?.stop();$('bench').hidden=true;$('classic').hidden=false;refresh(true);if(view==='top'){fitPlan();drawPlan()}window.scrollTo(0,0)});
listen('return',()=>{Backup.captureRoute(true);$('classic').hidden=true;$('bench').hidden=false;resizeAll();window.scrollTo(0,0)});
listen('send',()=>{if(!kzMode())return;if(!valid)bad('路线未通过几何检查。');let d=I.readMAP(scene.text).all,lib=new Map(S.lib(st.rgb,st.tile).filter(t=>/^UB_/.test(t.name)||orig()&&!baseLib.has(t.name)).map(t=>[t.name,t]));b('return').click();edit(()=>setDoc(d,orig()?'ubo_hb_lidu':'route_draft',lib),'路线副本已转入三视图，后续自由编辑与路线参数相互独立。',true)});
// All construction entry points share one non-mutating preview and a single undo record.
// The workspace belongs to this installation. Never reload or rewrite a
// document, route, selection, texture library or edit history on mode changes.
function applyMapMode(changed){
 const on=kzMode();
 for(const id of ['classic','refOpen','jump'])b(id).hidden=b(id).disabled=!on;
 b('planRoute').disabled=!on;
 b('modeLabel').hidden=on;
 b('basicEntity').title=(on?'独立 Bhop 跳台、出生点、回血区、计时按钮、':'')+'回传区、落点和点光源 · Ctrl+Shift+T';
 b('prompt').placeholder=on?'选中一个跳台，输入「向右生成 6 级台阶，每级升高 16」':'输入「石拱门，宽 384，高 368」';
 b('spatial').title=on?'用选区定位岩壁、地形或拱门，检查跳台净空和周围固体':'用选区定位岩壁、地形或拱门，避开已有固体和出生点';
 b('vision').title=on?'从俯视草图、红点或高度图生成固体，也可使用自己的视觉 API':'从俯视草图或高度图生成固体，也可使用自己的视觉 API';
 b('rockify').title=on?'选中固体，生成岩石并保护原落脚面':'选中固体，生成岩石并保留原顶面';
 $('quality').options[0].textContent=(on?'快速试跳':'快速测试')+' · VIS Fast / 1 次反弹';
 $('installLabel').textContent=on?'复制独立试跳副本到游戏':'复制独立测试副本到游戏';
 $('buildPublish').textContent=on?'投稿打包':'资源打包';
 listEntities();VisionUI.modeChanged();
 if(!on){
  JumpView.clear();
  if(!$('classic').hidden)b('return').click();
  if(b('refGuide').open)b('refGuide').close();
  if(!b('planinfo').hidden&&b('planinfo').dataset.kind==='route'){
   b('planinfo').hidden=true;b('planRoute').hidden=true;b('planinfo').dataset.kind='';
  }
 }
 if(changed){
  draw();msg(on?'已开启 KZ 地图创作增强。':'已切换到普通 CS 1.6 地图模式。当前地图保持不变。')
 }
}
function localPlan(text){
 const p=Wish.parse(text);
 if(/选中|选区/.test(text)&&!selected().length)bad('请先选中用作起点的固体，或去掉选区要求后以起面为基准。');
 return p
}
function makePlan(p){return PlanGeometry.make(p,selected(),Number(b('level').value),mat)}
function planNote(kind,title,detail=''){
 const row=b('planinfo');
 row.hidden=false;row.dataset.kind=kind;
 b('planTitle').textContent=title;
 b('planDetail').textContent=detail;
 b('accept').hidden=!pending;
 b('planRoute').hidden=!kzMode()||kind!=='route';
 b('cancel').textContent=pending?'放弃':'收起';
 b('accept').textContent=kind==='warn'?'查看冲突':'应用到地图';
 b('spaceAdjust').hidden=true
}
function invalidatePlan(){
 const hadPlan=!!pending,replacing=pending?.replacing;
 cleanPlan();
 if(hadPlan){draw();if(replacing)world3();else highlight()}
}
const directionLabel={'+X':'向右','-X':'向左','+Y':'向前','-Y':'向后'};
function describeOperation(p){
 const dir=directionLabel[p.direction];
 if(p.kind==='stairs'||p.kind==='platforms'){
  const stairs=p.kind==='stairs',one=stairs?'级':'跳',d=p.rise;
  return [dir+' '+p.count+(stairs?' 级台阶':' 个静态跳台'),
   d===0?'等高':'每'+one+(d<0?'下降 ':'上升 ')+Math.abs(d),
   (stairs?'级间距 ':'净距 ')+p.gap,stairs?'进深 '+p.depth:'板厚 '+(p.thickness??24),
   ...(p.stagger?['交错']:[])].join(' · ')
 }
 const label={arch:'拱门外框',terrain:'地形',wall:'岩壁'}[p.kind];
 return label+' · '+dir+(p.kind==='arch'?' · 宽 '+p.width+' · 高 '+p.height:' · 起伏 '+p.amplitude+' · 种子 '+p.seed)
}
// Every preview is checked against the complete scene, including hidden solids.
function stagePlan(plan,title,detail,box,ctx=Spatial.context(items,selected(),128,kzMode())){
 directTool?.stop();surfaceTool?.stop();
 const check=SpaceUI.check(plan,ctx);
 if(plan.spatial&&check.blocked)bad('空间检查未通过。'+check.warning+'，请重新选位。');
 cleanPlan();
 pending={...plan,...check,texture:mat,level:b('level').value,indices:selIds.join(','),revision};
 if(check.blocked)planNote('warn','发现空间冲突　·　'+title,check.warning);
 else planNote('preview',title,detail);
 if(!plan.spatial&&!plan.landscape)SpaceUI.adjust(plan);
 RefineUI.start(pending,title,detail,box);
 fit2(box,true);fit3(box,true);
 msg(check.blocked?'橙色标记冲突区域。请核对位置后再应用。':plan.spatial?'紫色为新构件，青色为选区净空。应用后可按 Ctrl+Z 整批撤销。':'紫色为预览。应用后可按 Ctrl+Z 整批撤销。',check.blocked)
}
function preview(p){
 const plan=makePlan(p),bounds=B.bounds(plan.items);
 const detail=bounds.size.map(round).join(' × ')+' u　·　'+plan.blocks.length+' 个 Brush　·　'+mat;
 stagePlan({...plan,spec:p},describeOperation(p),detail,B.bounds([...plan.items,...selected()]))
}
function onlineReady(role='plan'){
 if(!AISettings.ready(role))bad('请从 UKS.exe 启动，在“设置 → AI 与 API”配置'+(role==='image'?'纹理生成':'建造规划')+'。');
 if(role==='image'&&isRef&&AISettings.noImageRef())bad('MiniMax 纹理仅开放文生图。请切换平台或改用本地模式。')
}
function routeOffer(prompt){
 if(!kzMode())bad(routeDisabled);
 const a=S.ideas(prompt),mode={bhop:'BHOP',stand:'Climb',mix:'综合',slide:'Slide'}[a.kind];
 planNote('route',mode+' · '+a.n+' 个中间台 · 台宽 '+a.width+' · 净距 '+a.gap+' · '+(a.dz===0?'等高':a.dz<0?'每跳下降 '+(-a.dz):'每跳上升 '+a.dz)+' · '+a.shape+(a.rock?' · 岩壁':''),
  '只带入文字，请在路线页核对参数后生成。当前三视图保持不变。');
 msg('已识别为 KZ 路线，使用本地路线工具，无需调用 API。')
}
async function propose(){
 if(pending?.landscape&&pending.workshopText===b('prompt').value){
  b('landAdjust').click();return
 }
 invalidatePlan();
 const original=b('prompt').value.trim(),prompt=UKSCommands.build(UKSI18N.exampleSource(b('prompt')).trim()),request=planRevision;
 try{
  if(directTool?.pathPrompt(prompt))return;
  if(ModelUI.fromPrompt(prompt)||RefineUI.fromPrompt(prompt,original))return;
  if(!kzMode()&&Wish.routeRequested(prompt))bad(routeDisabled);
  if(Refine.requested(prompt)&&/(?:第[\d一二三四五六七八九十两]+(?:个|级|块|到|至)|^(?:再(?:抬|高|宽|压|往|加高|低)|只把|只改|整体抬高|全部抬高|将第|把第))/.test(prompt))
   bad('请先预览构件，再在“继续修改”里输入要求。已有固体可在右侧点“文字修改选区”。');
  if(LandscapeText.requested(prompt)){LandUI.runText(prompt);return}
  if(Spatial.requested(prompt)){SpaceUI.runText(prompt);return}
  if(Wish.intent(prompt)==='route'){routeOffer(prompt);return}
  if(b('engine').value==='local'){preview(localPlan(prompt));return}
  onlineReady();
  const rev=revision,indices=selIds.join(),texture=mat,level=b('level').value,stamp=AISettings.stamp();
  b('preview').disabled=true;
  msg('正在请求 '+AISettings.name('plan')+' 建造参数…');
  const r=await api('plan',{prompt:original,...stamp});
  if(request!==planRevision)return;
  if(rev!==revision||indices!==selIds.join()||texture!==mat||level!==b('level').value||
    b('engine').value!=='online'||original!==b('prompt').value.trim()||stamp.revision!==AISettings.stamp().revision)
   bad('文字、地图、选区或设置已变化，请重新预览。');
  if(!r.plan)bad(r.Detail||'没有获得建造参数。');
  preview(r.plan)
 }catch(e){
  if(request!==planRevision)return;
  planNote('error','未生成预览',e.message);b('spaceAdjust').hidden=!SpaceUI.canRetry();b('landAdjust').hidden=!LandUI.canRetry();msg(e.message,true)
 }finally{b('preview').disabled=false}
}
listen('preview',propose);
b('prompt').onkeydown=e=>{
 if(e.isComposing||e.keyCode===229)return;
 if(e.key==='Enter'){e.preventDefault();b('preview').click()}
 if(e.key==='Escape'&&!b('planinfo').hidden){e.preventDefault();b('cancel').click()}
};
b('engine').onchange=()=>{
 invalidatePlan();
 if(b('engine').value!=='online')return;
 if(!AISettings.ready('plan'))return AISettings.open();
 popup('在线建造规划','预览单个构件时，输入的文字将发往 '+AISettings.name('plan')+'。识别为选区修改、'+(kzMode()?'KZ 路线、':'')+'地形工坊或空间建造的指令只在本地处理。\n\n'+apiPricing,[['配置 API',()=>{AISettings.open()}],['知道了']])
};
listen('planRoute',()=>{
 if(!kzMode())return;
 const prompt=b('prompt').value.trim();
 if(b('planinfo').dataset.kind!=='route'||Wish.intent(UKSCommands.build(prompt))!=='route')return;
 invalidatePlan();
 if($('prompt').value!==prompt){
  // Keep a previous, even ungenerated, draft instruction in route undo history.
  st.prompt=UKSI18N.exampleSource($('prompt'));mark();st.prompt=prompt;UKSI18N.userValue($('prompt'),prompt);spec()
 }
 b('classic').click();$('prompt').focus({preventScroll:true});
 say('已带入建造文字。请核对参数，再点“生成新路线”。')
});
listen('accept',()=>{
 const plan=pending;
 if(!plan)return;
 function apply(){
  if(plan!==pending||plan.revision!==revision||plan.indices!==selIds.join(',')||plan.texture!==mat||plan.level!==b('level').value){
   invalidatePlan();bad('地图、选区或材质已变化，请重新预览。')
  }
  if(plan.refineSelection)return RefineUI.applySelected(plan);
  if(plan.landscape)return LandUI.apply(plan);
  edit(()=>append(plan.blocks),'已加入 '+plan.blocks.length+' 个 Brush，可逐个编辑或按 Ctrl+Z 整批撤销。')
 }
 if(plan.blocked)popup('发现空间冲突',plan.warning+'。橙色框标出了已有物体或预留区域。若确实需要嵌入几何，可继续应用。'+(kzMode()?'静态检查无法判断路线是否可跳。':''),[['返回预览'],['仍然应用',apply]]);
 else apply()
});
listen('cancel',()=>{invalidatePlan();msg('已关闭建造预览，地图未变动。')});
b('prompt').oninput=invalidatePlan;
b('level').addEventListener('input',invalidatePlan);
// Material workshop. A reference is center-cropped on the client before any explicit remote request.
let isRef=false,refSource=null,outputImage=null,prepared=null,singleRequest=0;
function singleOutput(ready){
 for(const id of ['txSend','twad','tadd'])b(id).disabled=!ready
}
singleOutput(false);
function stopSingle(){
 singleRequest++;
 for(const id of ['textureEngine','texturePrompt','imageMode','textMode','refLoad','refCurrent','weight','seed','render','variation','textureAPI'])b(id).disabled=false;
 if(UKSI18N.source(b('tinfo'))==='正在生成…')b('tinfo').textContent='已忽略这次结果。已经发出的请求无法撤回。'
}
b('tex').addEventListener('close',()=>{if(!b('tex').open)stopSingle()});
function pixels(c){return c.getContext('2d').getImageData(0,0,c.width,c.height).data}
function square(img,n){let c=canvas(n),g=c.getContext('2d'),w=img.naturalWidth||img.width,h=img.naturalHeight||img.height,d=Math.min(w,h);g.fillStyle='#74777b';g.fillRect(0,0,n,n);g.imageSmoothingQuality='high';g.drawImage(img,(w-d)/2,(h-d)/2,d,d,0,0,n,n);return c}
function imageFromURL(url){return new Promise((ok,no)=>{let x=new Image();x.onload=()=>ok(x);x.onerror=()=>no(Error('无法解码图片。'));x.src=url})}
function setRef(x){invalidateTexture();refSource=square(x,Math.min(1024,Math.max(256,Math.min(x.naturalWidth||x.width,x.naturalHeight||x.height))));b('ref').getContext('2d').drawImage(refSource,0,0,42,42);b('tinfo').textContent='已载入参考图，按生成预览更新结果。'}
function invalidateTexture(){
 if(!prepared&&!outputImage)return;
 singleOutput(false);outputImage=prepared=null;b('out').getContext('2d').clearRect(0,0,512,512);b('tinfo').textContent='参数已修改，请点击生成预览。'
}
for(let id of ['texturePrompt','seed','weight'])b(id).addEventListener('input',invalidateTexture);
function texMode(ref){
 if(ref!==isRef)invalidateTexture();
 isRef=ref;b('textMode').classList.toggle('active',!ref);b('imageMode').classList.toggle('active',ref);b('refRow').hidden=!ref;b('weightLabel').hidden=!ref;
 let online=b('textureEngine').value==='online';b('seedLabel').hidden=online;b('variation').hidden=online;
 b('textureAPI').hidden=!online;
 b('privacy').textContent=online?(ref&&AISettings.noImageRef()?'MiniMax 纹理仅支持文生图，请切换平台或改用本地模式。':'点击生成时，将描述'+(ref?'和已裁切的参考图':'')+'发送到 '+AISettings.name('image')+'。'+apiPricing+(AISettings.ready('image')?'':'请先配置纹理 API。')):'离线生成。可描述砖墙、木板、金属、石岩、瓷砖、混凝土，支持颜色和 #RRGGBB。'+(ref?'强度 0 可保留原图。':'');
}
function previewTex(){
 if(!outputImage)return;let image=square(outputImage,256);if(b('mirror').checked){let c=canvas(256),g=c.getContext('2d');for(let x of [0,1])for(let y of [0,1]){g.setTransform(x?-1:1,0,0,y?-1:1,x?256:0,y?256:0);g.drawImage(image,0,0,128,128)}image=c}
 prepared=TexLab.make(pixels(image),{seam:'none'});singleOutput(true);let c=b('out'),g=c.getContext('2d'),r=b('repeat').checked?2:1;
 g.imageSmoothingEnabled=false;for(let x=0;x<r;x++)for(let y=0;y<r;y++)g.drawImage(thumb(prepared),x*512/r,y*512/r,512/r,512/r)
}
async function genTex(){
 const id=++singleRequest;
 const active=()=>id===singleRequest&&b('tex').open;
 let prompt=b('texturePrompt').value.trim(),online=b('textureEngine').value==='online',run=b('render');
 try{
 if(isRef&&!refSource)bad('请先选一张参考图，或使用当前纹理。');if(!prompt)bad('请填写纹理描述。');let strength=+b('weight').value/100;
 invalidateTexture();for(let n of ['textureEngine','texturePrompt','imageMode','textMode','refLoad','refCurrent','weight','seed'])b(n).disabled=true;run.disabled=b('variation').disabled=b('textureAPI').disabled=true;b('tinfo').textContent='正在生成…';
 if(online){onlineReady('image');let r=await api('image',{prompt,...AISettings.stamp(),image:isRef?refSource.toDataURL('image/png').split(',')[1]:'',strength});if(!active())return;if(!r.image)bad(r.Detail||'图片服务没有返回图像。');const decoded=await imageFromURL('data:'+(r.mime==='image/jpeg'?'image/jpeg':'image/png')+';base64,'+r.image);if(!active())return;outputImage=decoded}
 else{let rgba=B.procedural(UKSCommands.texture(UKSI18N.exampleSource(b('texturePrompt')).trim()),+b('seed').value,isRef?pixels(square(refSource,256)):null,strength);outputImage=canvas(256);outputImage.getContext('2d').putImageData(new ImageData(rgba,256,256),0,0)}
 previewTex();b('tinfo').textContent=(online?AISettings.name('image'):'本地')+' · 已生成 WAD3 预览，包含四级 mipmap。'
 }catch(e){if(active())b('tinfo').textContent=e.message}finally{if(active())stopSingle()}
}
function textureResult(){if(!prepared)bad('请先生成预览。');return TexLab.rename(prepared,b('tname').value.trim())}
listen('maker',()=>{b('tex').showModal();texMode(isRef);if(!outputImage&&b('textureEngine').value==='local'&&!isRef)genTex()});
listen('textMode',()=>texMode(false));listen('imageMode',()=>texMode(true));b('textureEngine').onchange=()=>{invalidateTexture();texMode(isRef)};
listen('refLoad',()=>b('refFile').click());listen('refCurrent',()=>setRef(thumb(material(mat))));
bindImagePicker172(b('refFile'),'image',async ([f])=>{const url=URL.createObjectURL(f);try{if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>24*1024*1024)bad('请选择不超过 24 MB 的 PNG、JPEG 或 WebP。');setRef(await imageFromURL(url))}catch(e){b('tinfo').textContent=e.message}finally{URL.revokeObjectURL(url)}},e=>{b('tinfo').textContent=e.message});
listen('render',genTex);listen('variation',()=>{b('seed').value=Math.floor(Math.random()*1e6);return genTex()});b('repeat').onchange=b('mirror').onchange=previewTex;
listen('twad',()=>{try{let t=textureResult();saveBlob(t.name+'.wad',S.wad([t]))}catch(e){b('tinfo').textContent=e.message}});
listen('tadd',()=>{try{let t=textureResult();if(material(t.name)&&!confirm(UKSI18N.translate('同名纹理将会更新整张地图。是否继续？')))return;
 edit(()=>{custom.set(t.name,t);mat=t.name;b('search').value=''},'已加入 '+t.name+'，可贴到当前面或所选物体。');b('tiles').scrollTop=0;b('tex').close()}catch(e){b('tinfo').textContent=e.message}});
// Keep help fragments separate so custom keys, mode and profile remain live.
listen('help',()=>{
 const intro=document.createDocumentFragment();
 for(const k of Object.keys(UKSPrefs.toolNames))intro.append(toolLabel(k)+' ',UKSPrefs.toolNames[k],'　');
 const fragments=[
  '\n\n定位与网格　Ctrl+3 定位 3D，Ctrl+E 让三个二维视图对准选区。[ 和 ] 调整网格步长，加 Shift 同步缩放三个视图。\n\n工程与对象　Ctrl+N 新建，Ctrl+S 保存，Ctrl+A 全选可见对象，Ctrl+H 隔离选区。Ctrl+C / X / V 复制、剪切和粘贴，Ctrl+Shift+V 原位粘贴。Alt+Enter 查看属性，Alt+P 地图检查，F9 打开编译窗口，Ctrl+4 恢复四视图。Alt+Backspace 撤销，加 Shift 重做。',
  jackKeys166()?'另存为和锁定在菜单中。J.A.C.K. 方案用 Ctrl+L 水平翻转。':'Ctrl+Shift+S 另存为，Ctrl+L 锁定或解锁。',
  ' 地图菜单可设置天空盒。\n\n快速编辑　在视口或材质缩略图上短按右键。3D 里按住右键或拖动可飞行，二维视图里拖动可平移。单选固体后双击悬浮的 X、Y、Z 尺寸即可修改。对象属性里的“选相似”可组合筛选，“编辑 → 操作录制”可保存步骤、预览并批量应用。\n\n3D 表面建造　按 ',
  toolLabel('r'),
  ' 后在可见面拖出矩形，松开预览。再向上或向下拖动调整厚度，松开建造。也可滚轮微调或输入宽、深、厚，按 Enter 确认。Alt 从水平起面画，Shift 单击复用上次尺寸。Esc 取消或退出。设置中可调整建模快捷键。\n\n即时试跳　F5 从视角试跳，Shift+F5 从出生点出发。WASD 移动，空格或向下滚轮跳，Ctrl 蹲，Shift 慢走，C 存点，V 读点，R 重置，E 操作计时按钮。对准平台按 F 返回编辑，修改后按 Alt+F5 回到存点或出发处。Esc 正常退出。物理为近似预览，以 CS 1.6 实测为准。\n\n智能布光　点 3D 视口的光照按钮，选择“智能布光”。可保留原灯补光、按路线重布或清除光源。先对比原图与方案，再应用，整批可撤销。\n\n光照预览　F6 轮换编辑、全亮、实时光照。F7 查看本次工程的编译光照，无有效结果时用 VHLT 编译副本。Home 定位出生点，按住 Tab 对照全亮，Esc 返回。\n\n路径建造　按 5 在 3D 中点出路径，可选岩壁、台阶、护栏或连拱门。选中成品点“编辑路径”或双击构件可重新调整，保存 .uks.json 可保留参数。\n\n3D 直接编辑　按 1 画轮廓，左键放点，Backspace 回退，点首点或按 Enter 闭合，调好厚度后再按 Enter 建造。按 2 编辑顶点与边，拖紫色圆点移顶点、橙色方块移整边，按住 Shift 开始拖动可只调高度。按 3 在面上拖线切割，按 ',
  toolLabel('c'),
  ' 切换保留侧，Enter 确认。Esc 取消预览或退出工具。放大 3D 为单视图时，工具栏的方块、轮廓、顶点和切割也会在 3D 中操作。\n\n3D 材质刷　按 4 在视口中点涂或拖刷，松开后可整笔撤销。Alt 单击取材，按住 Shift 起笔刷整块。可保留 UV、单面贴合，或取样后沿共面和相邻面续贴。\n\n3D 折线建造　按 5 点出路线，首点取可见表面高度，Alt 从水平起面画。拖动节点平移，Shift 拖动升降。右侧可改坐标、类型和尺寸。Backspace 退一点，Enter 整批建造，Esc 取消。\n\n基础实体　按 Ctrl+Shift+T 打开。',
  kzMode()?'多选平台可逐块绑定独立 Bhop 跳台，单选一块可设置起点或终点。':'',
  '回传区可连接已有落点，或一起新建落点。点“3D 取点”放置落点或光源，核对坐标后应用。Ctrl+T 仍将选区合为一个实体。\n\n三视图左拖建造或移动，右键或中键拖动平移，滚轮缩放。Esc 可取消拖拽。选中后拖动边框控制点调整尺寸。按 Shift 多选，选两块可量距，Alt 单击轮选重叠物体。按 I 单独显示选区。Ctrl+T 绑定为 Brush 实体。起面与厚度控制视图垂直轴。\n\n轮廓按 Enter 闭合，Backspace 退一点。',
  toolLabel('c'),
  ' 拖线预览切割，拖端点微调，',
  toolLabel('c'),
  ' 切换保留侧，Enter 确认，Esc 取消。',
  toolLabel('x'),
  ' 拖圆点移动顶点、拖方块移动整边。多选联动共用顶点，Alt 取高层，Shift 取低层。Ctrl+Alt+W 焊接单块顶点。G 管理分组，Ctrl+G 快速组合。3D 按 Shift 拖框追加选择。F 聚焦，A 全图，方向键微调，Ctrl+Z 撤销。',
  jackKeys166()?'J.A.C.K. 方案用 Shift+S/B/E/V/X 选择、方块、点实体、顶点和切割，Shift+Z 切换单视图。Ctrl+D 显隐细节，Ctrl+Shift+D 标记可选的世界固体为细节，Ctrl+Shift+S 恢复普通细节固体为结构，Ctrl+Shift+G 按编号定位。':'Ctrl+Shift+G 解组，Ctrl+D 复制并偏移，Ctrl+Shift+D 重复上一次平移、复制或旋转。',
  '\n\n选中固体点“岩石化”，或在底栏输入“把选中的方块变成不规则岩石，保留顶部平面”。快速建模可等分、倒角、挤出、内缩与阵列。按 ',
  toolLabel('t'),
  ' 切换面推拉，3D 拖面改变形状，Shift 拖面挤出。点“吸附”可对齐顶点、边、中点、面中心及平行面。\n\n3D 单击选面，左拖环绕，中拖平移，双击材质贴图。按住右键临时飞行，松开回到编辑。按 Z 或点“飞行”持续飞行。移动鼠标转向，WASD 移动，Q 降 E 升，Shift 加速，滚轮调速。Z 或 Esc 退出。\n\n用“打开”选择 MAP、JMF 或 RMF 及配套 WAD，也可拖入 ZIP。BSP 可只读检查。打开或拖入 RES 可自查清单，可与同名 BSP 一起选择，再核对资源目录。工程存为 JSON。可导出 MAP、JMF 或 RMF，随附 WAD。\n\n纹理工坊　单张制作可送入批量处理。多图支持框选取材、融合拼缝、分类命名和整包 WAD 导出。成套生成共用同一风格，可选本机或图像 API。\n智能建造示例　向右 6 级台阶，每级升 16。\n参考图建造　在底栏“智能建造”中打开，可离线识别俯视轮廓',
  kzMode()?'、红点跳台或':'或',
  '灰度高度图。复杂场景可选用自己的视觉 API。\n地形工坊示例　山脊，宽 896，深 512，高 256，网格 64。点“调整地形”可手绘，应用后选中一块可重新塑形。\n',
  kzMode()?'空间建造示例　按 Shift 依次选中跳台，输入“沿选中路线两侧生成岩壁，高 256，预留 80”。紫色表示新构件，青色表示保护区，橙色表示冲突。':['普通 CS 1.6 地图　',toolLabel('e'),' 放置两队出生点和任务点。选中区域后按 Ctrl+T 绑定任务区域。用“地图检查”核对出生点与几何。']
 ];
 popup('建造与视口快捷操作','');
 const desc=b('desc');
 desc.replaceChildren(intro);
 for(const part of fragments.flat())if(part){
  const span=el('span',part);
  if(!/^[\s、]/.test(part))span.className='helpSpace168';
  desc.append(span)
 }
});
function refreshDetail166(){
 const visible=selIds.filter(id=>visibleItem(items[id]));
 if(visible.length!==selIds.length)choose(visible);
 else{inspect();draw()}
 world3()
}
function toggleDetail166(){
 requireIdle166();
 const hidden=hideDetail166();
 if(hidden)projectsWithHiddenDetail166.delete(projectKey14);
 else projectsWithHiddenDetail166.add(projectKey14);
 refreshDetail166();
 msg(hidden?'已显示细节固体。':'已隐藏细节固体。再按 Ctrl+D 恢复。')
}
let previousJack166=jackKeys166();
window.addEventListener('uks-hotkeys-change',()=>{
 if(jackKeys166()===previousJack166)return;
 previousJack166=jackKeys166();
 if(projectsWithHiddenDetail166.has(projectKey14))refreshDetail166()
});
function hasDraft166(){
 return directTool?.pending||surfaceTool?.pending||FaceDrag.dragging||Cut107.pending||poly||pending
}
function requireIdle166(){
 if(drag||orbitPointer!=null||hasDraft166())bad('请先完成当前预览，或按 Esc 取消。');
 if(inspection)bad('请先退出署名查看。');
}
function selectAll166(){
 requireIdle166();
 const ids=items.filter(visibleItem).map(it=>it.id);
 choose(ids);msg('已选中 '+ids.length+' 个可见对象。')
}
function restoreViewLayout166(){
 requireIdle166();
 if(isMax>=0)maximize(isMax);
 else resizeAll();
 msg('已恢复四视图布局。')
}
function toggleFocusedView166(){
 requireIdle166();
 const focused=panes.findIndex(p=>p.contains(document.activeElement));
 const target=isMax>=0?isMax:focused>=0?focused:active;
 maximize(target);
 panes[target].querySelector('canvas').focus({preventScroll:true})
}
function flipHorizontal166(){
 requireIdle166();
 const list=selected();
 if(!list.length)bad('请先选择要翻转的对象。');
 const view=views.find(v=>v.c===document.activeElement);
 const axis=(view?.ax??axes[active])[0],matrix=Advanced.matrix('mirror',axis);
 edit(()=>Advanced.affine(list,matrix,B.bounds(list).center),'已沿 '+names[axis]+' 轴水平翻转选区。')
}
function setBrushDetail166(detail){
 requireIdle166();
 const list=selected();
 const matching=list.filter(it=>!it.point&&(detail?it.ei===0:it.cls==='func_detail'));
 // A named or configured detail entity can have collision or compiler behavior.
 // Its parameters cannot be represented on an individual world brush.
 const safe=detail?matching:matching.filter(it=>Object.entries(it.e.kv).every(([k,v])=>k==='classname'||v===''));
 if(!safe.length)bad(detail?'请先选中要标记为细节的世界固体。':matching.length?'所选细节实体带有参数，已保留。请通过实体属性处理。':'请先选中要恢复为结构的普通细节固体。');
 const unchanged=list.length-safe.length;
 const notice=(detail?'已标记 ':'已恢复 ')+safe.length+' 块'+(detail?'细节固体。':'结构固体。')+(unchanged?' 另有 '+unchanged+' 项保持原有归属。':'');
 edit(()=>{
  const changed=new Set(safe);
  const rows=safe.map(it=>it.lines),kept=list.filter(it=>!changed.has(it)).map(it=>it.lines||it.e);
  removeItems(safe);
  if(detail)doc.push({kv:{classname:'func_detail'},solids:rows});
  else doc[0].solids.push(...rows);
  const picked=new Set(rows.concat(kept));
  selIds=B.flatten(doc).filter(it=>picked.has(it.lines||it.e)&&!(hideDetail166()&&it.cls==='func_detail')).map(it=>it.id)
 },notice)
}
function locateBrush166(){
 requireIdle166();
 const [entityLabel,entityIndex]=field('实体编号',0);
 const [brushLabel,brushIndex]=field('固体编号',0);
 entityIndex.id='blocateEntity166';brushIndex.id='blocateBrush166';
 for(const input of [entityIndex,brushIndex]){input.min=0;input.step=1}
 popup('按编号定位固体','编号从 0 开始。实体 0 是世界。这里使用当前工程顺序，编译器合并后的编号可能不同。',[['取消'],['定位',()=>{
  const ei=entityIndex.valueAsNumber,bi=brushIndex.valueAsNumber;
  if(!Number.isInteger(ei)||ei<0||!Number.isInteger(bi)||bi<0)bad('请输入两个从 0 开始的整数编号。');
  const it=items.find(i=>!i.point&&i.ei===ei&&i.bi===bi);
  if(!it)bad('当前工程没有这个实体和固体编号。');
  if(hiddenItems.has(it.id)||hideDetail166()&&it.cls==='func_detail')bad('固体已隐藏，请先恢复所在组或细节固体的显示。');
  if(isolated&&!isolated.includes(it.id))isolated=null;
  choose([it.id]);b('focus').click();
  msg('已定位实体 '+ei+' 的固体 '+bi+'。')
 }]], [entityLabel,brushLabel]);
 entityIndex.select()
}
document.addEventListener('keydown',e=>{
 if(e.defaultPrevented||e.isComposing||e.keyCode===229||$('bench').hidden||Quick14?.opened||Preview13?.immersive||Flight.active||uksModalKey(e))return;
 let k=UKSPrefs.shortcut(e),mod=e.ctrlKey||e.metaKey;
 if(drag||orbitPointer!=null){if(k==='escape')cancelGesture();if(mod||k==='escape')e.preventDefault();return}
 const jack=jackKeys166(),typing=e.target.isContentEditable||e.target.closest?.('input,textarea,select,[contenteditable]');
 if(mod&&k==='s'&&!e.altKey&&!(jack&&e.shiftKey)){e.preventDefault();if(!e.repeat)guard(()=>Save16.save(e.shiftKey));return}
 if(typing)return;
 if(mod&&k==='tab'&&!e.altKey){e.preventDefault();if(!e.repeat)guard(MapTabs.toggle);return}
 // Handle both aliases before Backspace reaches any geometry tool.
 if(!mod&&e.altKey&&k==='backspace'){
  e.preventDefault();
  if(!e.repeat)guard(()=>{if(!directTool?.historyState)requireIdle166();stepHistory(!e.shiftKey)});
  return
 }
 let command;
 if(mod&&!e.altKey&&!e.shiftKey){
  if(k==='n')command=()=>{requireIdle166();b('new').click()};
  if(k==='a')command=selectAll166;
  if(k==='4'||e.code==='Digit4')command=restoreViewLayout166;
  if(k==='h')command=()=>{requireIdle166();if(!isolated&&!selIds.length)bad('请先选择要保留显示的对象。');b('isolate').click()};
  if(jack&&k==='d')command=toggleDetail166;
  if(jack&&k==='l')command=flipHorizontal166
 }else if(mod&&!e.altKey&&e.shiftKey&&jack){
  if(k==='d')command=()=>setBrushDetail166(true);
  if(k==='s')command=()=>setBrushDetail166(false);
  if(k==='g')command=locateBrush166
 }else if(!mod&&!e.shiftKey){
  if(e.altKey&&k==='p')command=()=>{requireIdle166();b('check').click()};
  if(!e.altKey&&k==='f9')command=()=>{requireIdle166();return openWorkbenchBuild166()}
 }else if(!mod&&!e.altKey&&e.shiftKey&&jack){
  const mode=({s:'select',b:'block',e:'point',v:'vertex'})[k];
  if(mode)command=()=>{requireIdle166();if(!directTool?.solo(mode))setMode2(mode)};
  if(k==='z')command=toggleFocusedView166
 }
 if(command){e.preventDefault();if(!e.repeat)guard(command);return}
 if(mod&&e.shiftKey&&!e.altKey&&k==='t'){e.preventDefault();if(!e.repeat)b('basicEntity').click();return}
 if(Gizmo170?.key(e)||directTool?.key(e)||surfaceTool?.key(e)||FaceDrag.key(e)||Cut107.key(e))return;
 if(mod&&e.shiftKey&&!e.altKey&&k==='d'){e.preventDefault();if(!e.repeat)guard(Repeat112.run);return}
 if(mod&&k==='g'){e.preventDefault();guard(()=>e.shiftKey?ungroup():newGroup('group'));return}if(!mod&&k==='g'){openGroups();return}if(k==='escape'&&boxMode){toggleBox();return}
 if(mod&&e.altKey&&k==='w'){e.preventDefault();guard(Vertex107UI.weld);return}
 if(mod){let key=({z:e.shiftKey?'redo':'undo',y:'redo',d:'dup',o:'open',t:'convert'})[k];if(key){e.preventDefault();b(key).click()}return}
 let action=({v:'select',b:'block',p:'poly',c:'cut',e:'point',x:'vertex',h:'hole'})[UKSPrefs.toolKey(e)];if(action&&!e.altKey&&!e.repeat&&!directTool?.solo(action,e))setMode2(action);
 if(k==='escape'){if(inspection)b('stamp').click();else if(!b('planinfo').hidden)b('cancel').click();else if(poly||mode!=='select')setMode2('select');else if(isMax!==-1)maximize(isMax);else choose(null)}
 if(k==='i')b('isolate').click();if(k==='a')b('fit').click();if(k==='f')b('focus').click();
 if(k==='enter'&&e.altKey){e.preventDefault();b('props').click();return}
 if(k==='enter'&&poly){e.preventDefault();guard(closePoly)}
 if(k==='backspace'&&!e.altKey&&poly){e.preventDefault();poly.pts.pop();if(!poly.pts.length)poly=null;draw()}else if(!e.altKey&&(k==='delete'||k==='backspace'))b('delete').click();
 if(k.startsWith('arrow')&&selIds.length){e.preventDefault();let delta=[0,0,0];delta[axes[active][/up|down/.test(k)?1:0]]=(/up|right/.test(k)?1:-1)*(e.shiftKey?1:+b('snap').value);guard(()=>Repeat112.move(delta))}
});
function needsCloseConfirmation(){
 return dirty||MapTabs?.otherDirty||unconfirmedPath()||Backup.routeUnsaved()||BuildView.busy||Save16.writing;
}
window.UKSWebView?.respondToClose(needsCloseConfirmation);
window.addEventListener('beforeunload',e=>{
 if(!window.UKSWebView&&needsCloseConfirmation()){e.preventDefault();e.returnValue=''}
});
/*SAVE16*/
/*GUIDE*/
listen('macro14',()=>MacroUI14.open());
window.addEventListener('uks-theme',()=>{
 if(world?.background)world.background.setHex(uksLightCanvas()?0xdce7ef:0x15202c);
 draw();
 if(ren){if(!inspection&&!items.length)world3();else render()}
});
init3d();resizeAll();refreshAll(true);
if(startKZ){pose.center=[-1275,865,-1380];pose.dist=620;pose.angle=1.72;pose.pitch=.52;render()}
window.addEventListener('uks-language-change',()=>{if(!$('bench').hidden){draw();render()}});
applyMapMode(false);window.addEventListener('uks-kz-change',()=>applyMapMode(true));
new ResizeObserver(()=>{if(!$('bench').hidden)resizeAll()}).observe(b('views'));
msg('三视图右拖平移 · 3D 按住右键配合 WASD 飞行 · F 聚焦选区。');
status().then(()=>b('conn').textContent=features?(features.ai?'本机 · AI 已配置':'本机已连接'):'离线编辑');
window.UKS={Resource16,Gizmo170,SkyUI16,Workbench16,Locked16,Flight,Preview13,DimensionUI14,MacroUI14,Quick14,LightingUI15,VisionUI,QuickRef,PublishView,ArchiveView,AssetView,SolidUI,Backup,BuildView,JumpView,get meta(){return sceneMeta},visibleItem,version:'{{UKS_NUMBER}}',displayVersion:'{{UKS_VERSION}}',resolveLocal,loadFGD,audit,payload,pack,project:project2,importContent,localPlan,makePlan,preview,selected,views,choose,get doc(){return doc},get items(){return items},get webgl(){return !!ren},get texture(){return prepared},get mat(){return mat},get plan(){return pending}};
})();
