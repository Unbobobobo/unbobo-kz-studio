// Group membership follows immutable brush references and point entities through an edit.
// Snapshots store plain item indices with their original document, not pointers to stale objects.
let sceneMeta=SceneTools.read({},items.length),tagSources=null,hiddenItems=new Set(),groupColor=new Map(),linksById=new Map(),ignoreGroups=false;
const wbtn=(txt,fn,cls='')=>{const n=el('button',txt,cls);n.onclick=()=>guard(fn);return n};
const options10=(rows,v)=>{let s=el('select');for(const [k,name] of rows)s.add(new Option(name,k));if(v!=null)s.value=v;return s};
const wrap10=(...nodes)=>{const panel=el('div',null,'ukform');panel.append(...nodes);return panel};
const row10=(...nodes)=>{const n=el('div',null,'rowb ukrow');n.append(...nodes);return n};
const lab10=(txt,control)=>{const l=el('label',txt);l.append(control);return l};
const wide10=()=>b('modal').classList.add('bwide');
const check10=(label,checked=false)=>{const l=el('label',null,'inline'),x=el('input');x.type='checkbox';x.checked=checked;l.append(x,document.createTextNode(label));return [l,x]};
function cmd10(label,detail,fn,mark=''){
 const n=wbtn('',()=>{b('modal').close();return fn()},'ukcmd');n.append(el('strong',label),el('small',detail),el('span',mark||'›'));return n
}
function sceneIndex(list){
 hiddenItems=new Set();groupColor=new Map();linksById=new Map();
 for(const g of sceneMeta.groups)for(const id of g.members){
   if(!g.visible)hiddenItems.add(id);
   if(g.kind==='group'&&(!linksById.has(id)||g.members.length>linksById.get(id).length))linksById.set(id,g.members);
   if(g.kind==='vis'||!groupColor.has(id))groupColor.set(id,g.color)
 }
 selIds=selIds.filter(id=>list[id]&&!hiddenItems.has(id)&&!(hideDetail166()&&list[id].cls==='func_detail'));if(selIds.length!==1)fi=-1
}
// Invalid optional metadata must never replace the live MAP geometry. Retain
// only a transient warning for the affected brushes, not a second copy of MAP.
const unlinkedBhop165=new WeakSet();
function readSceneMeta(meta,list){
 const sceneMeta=SceneTools.read(meta,list.length);
 if(Object.hasOwn(sceneMeta,'landscapes')){
  const rows=LandscapeText.records(sceneMeta.landscapes,list.length);
  sceneMeta.landscapes=rows.filter(r=>r.members.every(k=>list[k].ei===0)&&
   LandscapeText.fingerprint(r.members.map(k=>list[k].lines))===r.fingerprint)
 }
 if(Object.hasOwn(sceneMeta,'constructions')){
  const rows=Construction12.read(sceneMeta.constructions,list,(sceneMeta.landscapes||[]).flatMap(r=>r.members));
  const raw=sceneMeta.constructions;
  if(Array.isArray(raw)&&raw.length<=22500&&rows.length<raw.length){
   const valid=new Set(rows.flatMap(r=>r.members));let checked=0;
   for(const r of raw){
    if(r?.binding!=='bhop'||!Array.isArray(r.members)||r.members.length>256)continue;
    if((checked+=r.members.length)>90000)break;
    for(const id of r.members)if(Number.isInteger(id)&&list[id]?.lines&&!valid.has(id))unlinkedBhop165.add(list[id].lines)
   }
  }
  if(rows.length)sceneMeta.constructions=rows;else delete sceneMeta.constructions
 }
 return sceneMeta
}
function setSceneMeta(meta,list=items){
 sceneMeta=readSceneMeta(meta,list);
 sceneIndex(list);reloadBackdrop()
}
function visibleItem(i){return !!i&&!hiddenItems.has(i.id)&&!(hideDetail166()&&i.cls==='func_detail')&&(!isolated||isolated.includes(i.id))}
function sceneGroup(id){return (linksById.get(id)||[id]).filter(n=>visibleItem(items[n]))}
function startSceneEdit(){
 tagSources=new WeakMap();
 return {meta:sceneMeta,items}
}
function inheritTags(next,old){
 if(tagSources&&next&&old)tagSources.set(next,tagSources.get(old)||old)
}
B.onChange=inheritTags;
function finishSceneEdit(old){
 if(old.meta===sceneMeta&&sceneMeta.groups.length){
  const oldIndex=new Map(old.items.map(i=>[i.lines||i.e,i.id])),map=new Map();
  for(const i of items){
   const ref=i.lines||i.e,k=oldIndex.get(tagSources.get(ref)||ref);if(k==null)continue;
   if(!map.has(k))map.set(k,[]);map.get(k).push(i.id)
  }
  const groups=sceneMeta.groups.map(g=>({...g,members:[...new Set(g.members.flatMap(id=>map.get(id)||[]))]}));
  sceneMeta={...sceneMeta,groups}
 }
 if(old.meta.landscapes?.length&&sceneMeta.landscapes===old.meta.landscapes){
  const landscapes=LandscapeText.remap(old.meta.landscapes,old.items,items);
  sceneMeta={...sceneMeta,landscapes}
 }
 if(old.meta.constructions?.length&&sceneMeta.constructions===old.meta.constructions){
  const constructions=Construction12.remap(old.meta.constructions,old.items,items);
  old.detached=constructions.length<old.meta.constructions.length;
  sceneMeta={...sceneMeta,constructions};if(!constructions.length)delete sceneMeta.constructions
 }
 tagSources=null;sceneIndex(items)
}
function sceneSet(changes,notice){edit(()=>{sceneMeta={...sceneMeta,...changes};if(changes.backdrops)reloadBackdrop()},notice)}
function newGroup(kind,name,color){
 if(!selIds.length)bad('先在视图中选择要加入组的物体。');
 const id=1+sceneMeta.groups.reduce((n,g)=>Math.max(n,g.id),0);
 const fresh={kind,id,parent:0,name:name?.trim()||(kind==='group'?'组合 ':'可见组 ')+id,color:color||'#399dac',visible:true,members:[...selIds]};
 let groups=sceneMeta.groups;
 if(kind==='group')groups=groups.map(g=>g.kind==='group'?{...g,members:g.members.filter(n=>!selIds.includes(n))}:g).filter(g=>g.kind!=='group'||g.members.length);
 sceneSet({groups:[...groups,fresh]},'已创建 '+fresh.name+' · '+selIds.length+' 项。')
}
function ungroup(){
 const hit=sceneMeta.groups.filter(g=>g.kind==='group'&&g.members.some(i=>selIds.includes(i)));
 if(!hit.length)bad('请选择组合里的物体。');
 sceneSet({groups:sceneMeta.groups.filter(g=>!hit.includes(g)).map(g=>hit.some(h=>h.id===g.parent)?{...g,parent:0}:g)},'已解除 '+hit.length+' 个组合。')
}
function openGroups(){
 const [nameBox,name]=field('组名','', 'text');name.maxLength=54;name.placeholder='如 北侧岩壁';name.id='bgroupName';
 const color=el('input');color.type='color';color.value=uksLightCanvas()?'#197a87':'#67d2ca';
 const list=el('div',null,'uklist'),[ig,cb]=check10('只选组内单个物体',ignoreGroups);cb.onchange=()=>ignoreGroups=cb.checked;
 const apply=(g,patch,notice)=>{sceneSet({groups:sceneMeta.groups.map(t=>t===g?{...g,...patch}:t)},notice);renderGroups()};
 function renderGroups(){
  list.replaceChildren();
  if(!sceneMeta.groups.length)list.append(el('p','还没有组。先选中一组物体，再创建组合或可见组。'));
  for(let g of sceneMeta.groups){
   const t=el('input');t.value=g.name;t.maxLength=54;t.setAttribute('aria-label','组名');t.onchange=()=>apply(g,{name:t.value.trim()||g.name},'已重命名。');
   let c=el('input');c.type='color';c.value=g.color;c.title='修改线框颜色';c.onchange=()=>apply(g,{color:c.value},'已更改颜色。');
   const pick=wbtn('选择',()=>{cleanPlan();isolated=null;selIds=g.members.filter(i=>!hiddenItems.has(i));fi=-1;b('modal').close();refreshAll();msg('选中 '+selIds.length+' 项，隐藏成员不参与选择。')});
   const add=wbtn('加入',()=>{if(!selIds.length)bad('当前未选中物体。');apply(g,{members:[...new Set([...g.members,...selIds])]},'已加入可见组。')});
   const remove=wbtn('移出',()=>apply(g,{members:g.members.filter(n=>!selIds.includes(n))},'已移出可见组。'));
   const del=wbtn(g.kind==='group'?'解组':'删除组',()=>{sceneSet({groups:sceneMeta.groups.filter(t=>t!==g).map(t=>t.parent===g.id?{...t,parent:0}:t)},'已移除组，地图几何保留。');renderGroups()},'ghost');
   const line=row10(c,t,el('small',(g.kind==='vis'?'可见组':'组合')+' · '+g.members.length),wbtn(g.visible?'隐藏':'显示',()=>apply(g,{visible:!g.visible},'已切换组可见性。'),g.visible?'':'active'),pick,...(g.kind==='vis'?[add,remove]:[]),del);
   line.classList.add('groupLine');list.append(line)
  }
 }
 const make=kind=>{newGroup(kind,name.value,color.value);name.value='';renderGroups()};
 const top=row10(nameBox,lab10('颜色',color),wbtn('新建组合',()=>make('group')),wbtn('新建可见组',()=>make('vis'),'primary'));
 const bar=row10(ig,el('span',null,'spc'),wbtn('显示所有组',()=>{sceneSet({groups:sceneMeta.groups.map(g=>({...g,visible:true}))},'全部组已显示。');renderGroups()}));
 renderGroups();popup('分组管理','组合可在三视图里联选。可见组可以重叠，任一所属组隐藏时，该物体不会显示。隐藏不影响导出与编译。',[['完成']],[wrap10(top,bar,list)]);wide10()
}
function copyLinked(offset,notice){
 if(!selIds.length)return;
 const src=selected(),clones=new Map(),refs=[],initial=doc.slice();
 edit(()=>{
  for(const it of src){
   let dest=doc[0];
   if(it.ei){
    if(!clones.has(it.e)){const e={kv:{...it.e.kv},solids:[]};clones.set(it.e,e);doc.push(e)}
    dest=clones.get(it.e)
   }
   if(it.point){inheritTags(dest,it.e);refs.push(dest)}
   else{const a=it.lines.slice();inheritTags(a,it.lines);dest.solids.push(a);refs.push(a)}
  }
  SceneTools.relay(initial,[...clones.values()]);
  selIds=pickFrom(refs);fi=-1;
  const fresh=B.flatten(doc);B.move(selIds.map(i=>fresh[i]),offset);
  if(sceneMeta.groups.length){
   const fresh2=B.flatten(doc),lookup=new Map(fresh2.map(i=>[i.lines||i.e,i.id]));
   const originals=new Map(items.map(i=>[i.id,lookup.get(i.lines||i.e)]));
   const copied=new Map(),sourceIndex=new Map(src.map(i=>[i.lines||i.e,i.id]));for(const it of fresh2){let old=tagSources.get(it.lines||it.e);if(!old)continue;const id=sourceIndex.get(old);if(id!=null)copied.set(id,it.id)}
   const groups=sceneMeta.groups.map(g=>({...g,members:g.members.map(i=>originals.get(i)).filter(Number.isInteger)}));
   let nextID=1+groups.reduce((m,g)=>Math.max(m,g.id),0);const parents=new Map();
   for(const [idx,g] of sceneMeta.groups.entries()){
    let members=g.members.map(n=>copied.get(n)).filter(Number.isInteger);if(!members.length)continue;
    if(g.kind==='vis')groups[idx].members.push(...members);
    else{parents.set(g.id,nextID);groups.push({...g,id:nextID++,name:g.name+' 副本',members})}
   }
   for(let g of groups.slice(sceneMeta.groups.length))g.parent=parents.get(g.parent)||0;
   sceneMeta={...sceneMeta,groups};
  }
 },notice+(src.some(it=>it.ei&&it.e.kv.targetname)?' 已为副本分配独立名称，并更新选区内的目标引用。':''))
}
function entityList(){
 const search=el('input');search.type='search';search.placeholder='查类别、名称、目标、键值或实体编号';search.id='bentityFind';
 const list=el('div',null,'uklist'),summary=el('small'),filter=options10([['all','全部实体'],['brush','实体几何'],['point','点实体'],['linked','有连接'],['lost','目标未找到']]);
 function renderList(){
  const byName=new Set(doc.map(e=>e.kv.targetname).filter(Boolean)),hits=[],term=search.value.trim().toLowerCase();
  for(const [ei,e] of doc.entries()){
   const k=e.kv,v=filter.value;
   if(!ei||v==='brush'&&!e.solids.length||v==='point'&&e.solids.length||v==='linked'&&!k.target&&!k.targetname||v==='lost'&&(!k.target||byName.has(k.target)||/^counter_/.test(k.target)))continue;
   if(!term||UKSI18N.matches(term,labelType(k.classname))||(ei+' '+JSON.stringify(k)).toLowerCase().includes(term))hits.push([ei,e]);
  }
  list.replaceChildren();summary.textContent=hits.length+' 项'+(hits.length>250?' · 先列 250 项，请搜索缩小范围':'');
  for(const [ei,e] of hits.slice(0,250)){
   const k=e.kv,find=(kind)=>{
    const matches=items.filter(i=>kind===1?k.target&&i.e.kv.targetname===k.target:kind===2?k.targetname&&i.e.kv.target===k.targetname:i.e===e);
    if(!matches.length){summary.textContent='没有找到匹配目标，可能由插件处理。';return}
    const chosen=matches.filter(i=>!hiddenItems.has(i.id));if(!chosen.length){summary.textContent='目标在隐藏组里，请先显示该组。';return}
    b('modal').close();cleanPlan();isolated=null;selIds=chosen.map(i=>i.id);fi=-1;inspect();b('focus').click();if(kind===3)b('props').click()
   };
   const txt=el('div',null,'grow10'),ref=el('small');
   ref.append(k.targetname?UKSI18N.protect(el('span',k.targetname)):'未命名');
   if(k.target)ref.append('　→　',UKSI18N.protect(el('span',k.target)));
   const label=el('strong','#'+ei+'　'+labelType(k.classname));if(explicitFGD.has(k.classname)&&!typeNames[k.classname])UKSI18N.protect(label);txt.append(label,ref);
   list.append(row10(txt,...(k.targetname?[wbtn('来源',()=>find(2),'ghost')]:[]),...(k.target?[wbtn('目标',()=>find(1),'ghost')]:[]),wbtn('定位',()=>find(0)),wbtn('属性',()=>find(3))))
  }
 }
 search.oninput=filter.onchange=renderList;renderList();
 popup('实体管理','按实体查看绑定的全部 Brush。用“来源”和“目标”检查按钮、机关与传送链。',[['完成']],[wrap10(row10(search,filter),summary,list)]);wide10();search.focus()
}
function pathEditor(){
 const [label,name]=field('路径前缀','track1','text'),type=options10([['path_corner','path_corner · 移动平台'],['path_track','path_track · 轨道']]);
 const [loop,cycle]=check10('闭合回路'),[bind,train]=check10('把选中的 func_train 连接到第一点');
 const area=el('textarea');area.rows=7;area.id='bpathPoints';area.placeholder='每行一组 X Y Z 坐标';
 const chosen=selected().map(it=>it.g.center.map(round).join(' '));area.value=chosen.join('\n');
 const sel=options10([['-1','按选择顺序取中心'],...sceneMeta.paths.map((p,i)=>[i,(p.name||'导入路径')+' · '+p.nodes.length+' 点'])]);
 sel.onchange=()=>{let p=sceneMeta.paths[+sel.value];area.value=p?p.nodes.map(n=>n.position.map(round).join(' ')).join('\n'):chosen.join('\n');if(p){name.value=p.name||'track1';type.value=p.type==='path_track'?'path_track':'path_corner';cycle.checked=p.direction===1}};
 const reverse=wbtn('反转',()=>area.value=area.value.split(/\r?\n/).reverse().join('\n'));
 popup('路径工具','按选中顺序填入中心坐标，也可输入或导入路径。每行一组 X Y Z。生成实体后，路径线会显示在三视图中。',[['取消'],['生成节点实体',()=>{
  const nodes=area.value.trim().split(/\n/).map(s=>s.trim().split(/[\s,，]+/).map(Number));
  const list=SceneTools.path(nodes,name.value.trim(),cycle.checked,type.value);
  const used=new Set(doc.map(e=>e.kv.targetname)),trains=[...new Set(selected().filter(i=>i.cls==='func_train').map(i=>i.e))];
  if(list.some(e=>used.has(e.kv.targetname)))bad('节点名称与现有实体冲突，请修改前缀。');
  if(train.checked&&(!trains.length||type.value!=='path_corner'))bad('请选择 func_train，并使用 path_corner 路径。');
  edit(()=>{if(train.checked)for(let e of trains)e.kv.target=list[0].kv.targetname;doc.push(...list);selIds=pickFrom(list);fi=-1},'已生成 '+nodes.length+' 个路径节点。')
 }]], [wrap10(row10(label,lab10('节点类型',type)),row10(sel,reverse),area,loop,bind)])
}
function drawPaths(v,ctx){
 const path=items.filter(it=>it.point&&/^path_(corner|track)$/.test(it.cls)&&visibleItem(it));if(!path.length)return;
 const dest=new Map(path.map(i=>[i.e.kv.targetname,i]));ctx.save();ctx.setLineDash([5,4]);ctx.strokeStyle=uksLightCanvas()?'#8a4b12':'#ffb96c';ctx.beginPath();
 for(const i of path){const p=dest.get(i.e.kv.target);if(!p||!i.e.kv.target)continue;
 for(const [idx,k] of [i,p].entries())ctx[idx?'lineTo':'moveTo'](...xy(v,v.ax.slice(0,2).map(j=>k.g.center[j])))}
 ctx.stroke();ctx.restore()
}
const backdropCache=new Map();
function reloadBackdrop(){
 const current=new Set((sceneMeta.backdrops||[]).map(t=>t?.src));for(const k of backdropCache.keys())if(!current.has(k))backdropCache.delete(k);
 for(const d of sceneMeta.backdrops||[])if(d&&typeof d.src==='string'&&d.src.length<=6e6&&/^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(d.src)&&!backdropCache.has(d.src)){
  const pic=new Image();pic.onload=()=>draw();pic.src=d.src;backdropCache.set(d.src,pic)
 }
}
function drawBackdrop(v,ctx){
 const d=sceneMeta.backdrops?.[v.j],pic=backdropCache.get(d?.src);
 if(!d?.visible||!pic?.naturalWidth||![d.width,d.x,d.y,d.opacity].every(Number.isFinite))return;
 const [x,y]=xy(v,[d.x,d.y]),w=d.width*v.z,h=w*pic.naturalHeight/pic.naturalWidth;ctx.save();ctx.globalAlpha=ct(d.opacity/100,0,1);ctx.drawImage(pic,x-w/2,y-h/2,w,h);ctx.restore()
}
function getCamera(){
 let {center,angle:a,pitch:p,dist:r}=pose;
 return {eye:S.add(center,[r*Math.cos(p)*Math.cos(a),r*Math.cos(p)*Math.sin(a),r*Math.sin(p)]),target:center.slice()}
}
function cameraMenu(){
 const [nl,name]=field('视角名称','','text');name.maxLength=60;UKSI18N.example(name,'相机 '+(sceneMeta.cameras.length+1));
 const list=el('div',null,'uklist');
 const sync=()=>{
  list.replaceChildren();
  for(let [i,c] of sceneMeta.cameras.entries()){
   const use=wbtn('切换',()=>{const d=vec.sub(c.eye,c.target),r=Math.hypot(...d);if(r<.01)bad('该相机没有有效的朝向。');
    pose={center:c.target.slice(),dist:r,angle:Math.atan2(d[1],d[0]),pitch:Math.asin(ct(d[2]/r,-1,1))};inspection=null;b('modal').close();world3()});
   list.append(row10(c.name?UKSI18N.protect(el('span',c.name,'grow10')):el('span','相机 '+(i+1),'grow10'),use,wbtn('更新',()=>{sceneSet({cameras:sceneMeta.cameras.map((t,k)=>k===i?{...c,...getCamera()}:t)},'已更新相机。');sync()}),wbtn('删除',()=>{sceneSet({cameras:sceneMeta.cameras.filter(t=>t!==c)},'已删除相机。');sync()},'ghost')))
  }
 };
 const add=wbtn('保存当前视角',()=>{if(inspection)bad('请先退出署名视角。');sceneSet({cameras:[...sceneMeta.cameras.map(c=>({...c,active:false})),{name:name.value.trim()||UKSI18N.translate('自定相机'),...getCamera(),active:true}]},'已保存当前视角。');sync();UKSI18N.example(name,'相机 '+(sceneMeta.cameras.length+1))},'primary');
 sync();
 const axis=options10([[0,'XY 俯视'],[1,'XZ 正视'],[2,'YZ 侧视']],active),pick=el('input');pick.type='file';pick.accept='image/png,image/jpeg,image/webp,image/bmp';
 const [wl,width]=field('图宽 / u',1024),[xl,x]=field('中心横坐标',0),[yl,y]=field('中心纵坐标',0),[ol,opacity]=field('不透明度 %',35);
 let src='',fileLabel=el('small');
 const read=()=>{let d=sceneMeta.backdrops[+axis.value];src=d?.src||'';width.value=d?.width||1024;x.value=d?.x||0;y.value=d?.y||0;opacity.value=d?.opacity??35;fileLabel.textContent=src?'此视口已有底图':'此视口未设置底图'};
 read();axis.onchange=read;
 bindImagePicker172(pick,'backdrop',async ([f])=>{const url=URL.createObjectURL(f),j=axis.value;
  try{if(f.size>24<<20)throw Error('请选择小于 24 MB 的底图。');const img=await imageFromURL(url),scale=Math.min(1,2048/Math.max(img.width,img.height)),c=canvas(Math.max(1,Math.round(img.width*scale)),Math.max(1,Math.round(img.height*scale)));c.getContext('2d').drawImage(img,0,0,c.width,c.height);if(axis.value===j&&pick.isConnected){const candidate=c.toDataURL('image/webp',.91);if(candidate.length>6e6)throw Error('压缩后的底图过大。');src=candidate;fileLabel.textContent=f.name+' · '+c.width+' × '+c.height}}
  catch(e){fileLabel.textContent=e.message}finally{URL.revokeObjectURL(url)}},e=>{fileLabel.textContent=e.message});
 const update=drop=>{const backdrops=[...sceneMeta.backdrops],nums=[width,x,y,opacity].map(e=>e.valueAsNumber);
   if(!drop&&(!src||!nums.every(Number.isFinite)||nums[0]<=0||nums[0]>65536||nums[3]<0||nums[3]>100))bad('请先选择图片，填写正宽度、中心坐标和 0–100 的不透明度。');
   backdrops[+axis.value]=drop?null:{src,visible:true,width:nums[0],x:nums[1],y:nums[2],opacity:nums[3]};
   sceneSet({backdrops},drop?'底图已移除。':'底图已对齐到世界坐标，保存工程即可保留。');read()
 };
 const panel=wrap10(row10(nl,add),list,el('strong','三视图参考底图'),row10(axis,wbtn('选择图片',()=>pick.click()),pick,fileLabel),row10(wl,xl,yl,ol));
 popup('相机与底图','存下 3D 视角，或给三视图分别添加有比例的参考图。底图保存在 UKS 工程中，不参与编译。',[['关闭'],['移除底图',()=>update(true)],['应用底图',()=>update(false)]],[panel]);wide10()
}
let boxMode=false,boxDrag=null;
const boxBtn=wbtn('框选',toggleBox,'smallb');boxBtn.id='bbox3';boxBtn.title='框住 3D 物体中心，Shift 拖动可追加';panes[3].querySelector('.ph').insertBefore(boxBtn,b('stamp'));
function toggleBox(){boxMode=!boxMode;boxBtn.classList.toggle('active',boxMode);v3.style.cursor=boxMode?'crosshair':'';msg(boxMode?'拖出矩形选择投影中心在框内的物体。Shift 追加，Esc 退出。':'已切回 3D 环绕。')}
function startBox(e){
 const n=el('div',null,'box10');panes[3].append(n);boxDrag={n,start:loc(e,v3),add:e.shiftKey||e.ctrlKey||e.metaKey,single:e.altKey}
}
function moveBox(e){
 const [x,y]=loc(e,v3),[a,d]=boxDrag.start;Object.assign(boxDrag.n.style,{left:Math.min(x,a)+'px',top:Math.min(y,d)+'px',width:Math.abs(x-a)+'px',height:Math.abs(y-d)+'px'})
}
function cancelBox(){boxDrag?.n.remove();boxDrag=null}
function finishBox(e){
 const {start:[a,d],add,single}=boxDrag,[x,y]=loc(e,v3);cancelBox();
 if(Math.hypot(a-x,d-y)<=4){orbit2={x:e.clientX,y:e.clientY,btn:0};return false}
 const set=new Set(add?selIds:[]);
 for(const i of items){if(!visibleItem(i)||!isolated&&!i.point&&(hiddenShell&&shell(i)||isTrigger(i)))continue;
  const t=new T.Vector3(...i.g.center).project(cam2);if(t.z< -1||t.z>1)continue;const xx=(1+t.x)*v3.clientWidth/2,yy=(1-t.y)*v3.clientHeight/2;
  if((xx-a)*(xx-x)<=0&&(yy-d)*(yy-y)<=0){
   if(!single&&!ignoreGroups)for(const member of sceneGroup(i.id))set.add(member);else set.add(i.id)
  }
 }
 selIds=[...set];fi=-1;cleanPlan();inspect();draw();world3();msg('已框选 '+selIds.length+' 项，按 F 聚焦。');return true
}
