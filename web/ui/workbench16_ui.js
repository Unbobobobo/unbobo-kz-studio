const Locked16=(()=>{
 let current=null,set;
 function keys(){
  if(current!==sceneMeta){current=sceneMeta;set=new Set(Edit16.tracked(sceneMeta,items))}
  return set
 }
 const has=id=>keys().has(id);
 function update(ids,unlock=false){
  if(drag||orbitPointer!=null||FaceDrag.dragging||directTool?.pending||surfaceTool?.pending||poly||Cut107.pending||pending)
   bad('当前有尚未确认的草稿，请先完成或取消，再修改锁定状态。');
  if(!ids.length)bad('请先选择对象。');
  const locks=new Set(keys());
  for(const id of ids)if(unlock)locks.delete(id);else locks.add(id);
  const next={...sceneMeta};
  if(locks.size)next.locked16=[...locks].sort((a,b)=>a-b);else delete next.locked16;
  edit(()=>{sceneMeta=next},(unlock?'已解锁 ':'已锁定 ')+ids.length+' 项。锁定不影响查看、复制和编译。')
 }
 return {has,toggle:()=>update(selIds,selIds.every(has)),clear:()=>update([...keys()],true),get count(){return keys().size}}
})();
const Workbench16=(()=>{
 'use strict';
 const kind=it=>it.point?'点实体':it.ei?'实体固体':'基础固体';
 const listing=(parent,label,value)=>{
  const line=el('div');const content=el('span',String(value));
  if(['分组','纹理','当前面'].includes(label))content.translate=false;
  line.append(el('small',label),content);parent.append(line)
 };
 function info(it){
  const card=el('div',null,'brush16');card.id='bbrushInfo16';
  const names=[...new Set(it.g.fs.map(f=>f.tex))],groups=sceneMeta.groups.filter(g=>g.members.includes(it.id)).map(g=>g.name);
  listing(card,'对象',kind(it)+' #'+(it.id+1)+'　'+it.cls+(Locked16.has(it.id)?'　已锁定':''));
  if(it.ei)listing(card,'归属','实体 #'+it.ei+(it.point?'':'　共 '+it.e.solids.length+' 个固体'));
  listing(card,'中心坐标',it.g.center.map(round).join('　'));
  if(!it.point){
   listing(card,'尺寸',it.g.size.map(round).join(' × ')+' u　·　'+it.g.fs.length+' 面');
   listing(card,'碰撞',JumpLab.solid(it)?'参与本地碰撞预览':'不参与本地碰撞预览');
   listing(card,'纹理',names.join('、'));
   if(fi>=0&&it.g.fs[fi]&&selIds.length===1)listing(card,'当前面','#'+(fi+1)+'　'+it.g.fs[fi].tex);
  }
  if(groups.length)listing(card,'分组',groups.join('、'));
  if(it.ei){
   const kv=el('details'),pairs=Object.entries(it.e.kv);
   kv.append(el('summary','已写入的实体参数 · '+pairs.length),el('pre',pairs.map(([k,v])=>k+' = '+v).join('\n')));
   kv.querySelector('pre').translate=false;card.append(kv)
  }
  return card
 }
 function properties(id){
  const list=selected(),it=id==null?list[0]:items[id];
  if(!it)return editEntity16([]);
  if(id==null&&list.length>1){
   const rows=el('div',null,'uklist'),search=el('input');search.type='search';search.placeholder='筛选编号、类别或实体名';
   const refresh=()=>{
    const term=search.value.toLowerCase().trim();
    const matches=list.filter(t=>UKSI18N.matches(term,t.id+1,kind(t),t.cls,t.e.kv.targetname));
    rows.replaceChildren(el('small',matches.length+' 项'+(matches.length>120?'，显示前 120 项':'')));
    for(const t of matches.slice(0,120))rows.append(wbtn('#'+(t.id+1)+'　'+kind(t)+' · '+t.cls,()=>{b('modal').close();properties(t.id)}));
   };
   search.oninput=refresh;refresh();popup('选区属性','选中单项可查看实际归属与参数。',[['关闭']],[wrap10(search,rows)]);return
  }
  if(it.ei)return editEntity16([it],it);
  const act=[['关闭'],['地图属性',()=>setTimeout(()=>editEntity16([]),0)],['固体转实体…',()=>{choose(it.id,false,fi);selIds=[it.id];inspect();setTimeout(()=>b('convert').click(),0)}]];
  const locked=Locked16.has(it.id);
  if(locked)act.pop();
  popup('笔刷属性 · 基础固体',locked?'此固体已锁定，属于 worldspawn。请在编辑菜单或右键菜单解锁后再修改。':'属于 worldspawn，没有独立实体参数。可在右侧修改尺寸，也可将这块固体绑定为实体。',act,[info(it)])
 }
 const label=b('class');
 label.title='查看属性 · Alt+Enter';label.tabIndex=0;label.setAttribute('role','button');
 label.onclick=()=>guard(()=>properties());label.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();label.click()}};
 function inspect16(){
  const list=selected(),first=list[0],locked=list.filter(i=>Locked16.has(i.id)).length;
  const suffix=locked?' · 锁定 '+locked:'';
  label.textContent=list.length===1?(locked?'锁定 · ':'')+kind(first)+(first.ei?' · '+first.cls:' #'+(first.id+1)):list.length?'已选 '+list.length+' 项'+suffix:'地图属性';
  label.title=(first?kind(first)+' · '+first.cls+'　':'')+'查看属性 Alt+Enter';
  label.dataset.kind=first?.ei?'entity':'world';
  b('lock16').disabled=!list.length;b('lock16').textContent=locked&&locked===list.length?'解锁选区':'锁定选区';
  b('unlock16').disabled=!Locked16.count;
  b('unlock16').textContent='全部解锁'+(Locked16.count?' · '+Locked16.count:'');
  label.classList.toggle('locked16',!!locked);
  b('precise171').hidden=!list.length;
  if(locked)for(const x of q('#btrans input'))x.disabled=true
 }
 function trackSources(prev){
  const same=prev.projectKey14===projectKey14;
  if(same&&prev.custom.size===custom.size&&[...custom].every(([n,t])=>t===prev.custom.get(n)))return;
  const map=Edit16.sources(custom,sceneMeta.texSources16);
  if(Object.keys(map).length)sceneMeta={...sceneMeta,texSources16:map};
  else if(sceneMeta.texSources16){sceneMeta={...sceneMeta};delete sceneMeta.texSources16}
 }
 const source=b('source16');let page=0,priorKey=null;
 function groupList(){
  if(projectKey14!==priorKey){source.value='';page=0;priorKey=projectKey14}
  const first=source.value,all=texNames(),groups=new Map();
  const add=(key,n)=>{if(!groups.has(key))groups.set(key,[]);groups.get(key).push(n)};
  const linked=sceneMeta.texSources16;
  for(const n of all){
   const category=custom.has(n)?custom.get(n).source16||(linked&&Object.hasOwn(linked,n)&&linked[n])||'工程材质':'UKS 内置';
   add('file:'+String(category).slice(0,128),n);
  }
  const usedNames=used(),present=all.filter(n=>usedNames.has(n));
  source.replaceChildren(new Option('全部纹理 · '+all.length,''),new Option('图中已用 · '+present.length,'used'),new Option('工程导入 · '+custom.size,'import'));
  for(const [key,arr] of groups){
   const name=key.slice(5),opt=new Option(name+' · '+arr.length,key);
   if(!['UKS 内置','工程材质'].includes(name))UKSI18N.protect(opt);
   source.add(opt)
  }
  if(first==='used'||first==='import'||groups.has(first))source.value=first;
  const filtered=source.value==='used'?present:source.value==='import'?[...custom.keys()]:groups.get(source.value)||all;
  const pool=new Set(filtered);
  const order=source.value?filtered:[...new Set([...custom.keys(),'UKS_SHALE','UKS_PAVER','UKS_AMBER','UKS_ALLOY','UKS_LIME','UKS_SANDSTONE','UKS_TERRA','UKS_DECK','KB_ROCK','KB_TILE','KB_SIDE','KB_TRIM','UKS_SLIDE','UKS_HOP','UKS_LIGHT',...all].filter(n=>pool.has(n)))];
  const result=Edit16.page(order,b('search').value,page);
  page=result.at;b('page16').textContent=(page+1)+' / '+result.pages;
  b('prev16').disabled=page===0;b('next16').disabled=page+1>=result.pages;
  b('texnum').textContent=result.total+' 张';
  return result.items
 }
 source.onchange=b('search').oninput=()=>{page=0;tiles();b('tiles').scrollTop=0};
 b('prev16').onclick=()=>{page--;tiles();b('tiles').scrollTop=0};
 b('next16').onclick=()=>{page++;tiles();b('tiles').scrollTop=0};
 // Move the original controls. Existing shortcut handlers, enabled state and
 // dialog ownership must continue to refer to the same nodes after regrouping.
 const title=q('.topb')[0],cmd=q('.commandBar')[0],nav=el('nav',null,'rowb bar16');
 nav.setAttribute('aria-label','主菜单');
 title.querySelector('.vr').after(nav);
 let current=null;
 function close(restore=false){
  if(!current)return;
  const old=current;current=null;old.panel.hidden=true;old.button.setAttribute('aria-expanded','false');
  if(restore)old.button.focus({preventScroll:true})
 }
 const menuItems=panel=>[...panel.querySelectorAll('[role="menuitem"]:not([hidden]):not(:disabled)')].filter(n=>n.offsetWidth);
 const assigned=new Set();
 function group(id,name,rows,{anchor=nav,before=null,refresh=()=>{}}={}){
  const panel=el('div',null,'menu16'),button=el('button',name,'ghost menuTrigger171');
  button.id='b'+id+'16';button.setAttribute('aria-haspopup','menu');button.setAttribute('aria-expanded','false');
  panel.id=button.id+'Menu';panel.hidden=true;panel.setAttribute('role','menu');panel.setAttribute('aria-label',name);
  button.setAttribute('aria-controls',panel.id);
  anchor.insertBefore(button,before);$('bench').append(panel);
  for(const entry of rows){
   if(entry==='-'){panel.append(el('hr'));continue}
   const [key,caption,fn,shortcut]=Array.isArray(entry)?entry:[entry];
   const n=fn?wbtn(caption,fn):b(key);
   if(!n||assigned.has(key)||fn&&b(key))throw Error('Menu binding '+key);
   assigned.add(key);n.id='b'+key;n.setAttribute('role','menuitem');
   if(shortcut)n.dataset.shortcut=shortcut;
   panel.append(n)
  }
  button.onclick=()=>{
   const old=current;close();if(old?.button===button)return;
   refresh();
   current={panel,button};button.setAttribute('aria-expanded','true');
   const r=button.getBoundingClientRect();panel.hidden=false;
   panel.style.maxHeight='';
   const below=innerHeight-r.bottom-12,above=r.top-12;
   const showAbove=panel.offsetHeight>below&&above>below;
   panel.style.maxHeight=Math.max(68,showAbove?above:below)+'px';
   panel.style.top=(showAbove?r.top-panel.offsetHeight-6:r.bottom+6)+'px';
   panel.style.left=Math.max(6,Math.min(innerWidth-panel.offsetWidth-8,r.left))+'px';
   panel.scrollTop=0;menuItems(panel)[0]?.focus({preventScroll:true})
  };
  panel.addEventListener('click',e=>{if(e.target.closest('[role="menuitem"]'))close(true)},true);
  return button
 }
 group('fileMenu','文件',[
  ['new',null,null,'Ctrl+N'],['open',null,null,'Ctrl+O'],'openOther',
  ['closeMap','关闭当前地图',()=>MapTabs.closeCurrent()],'-',
  ['menuSave166','保存',()=>b('save').click(),'Ctrl+S'],
  ['saveAs',null,null,'Ctrl+Shift+S'],'-',['portable165','导出可携工程 ZIP…',()=>Resource16.portable()],'backup'],
  {refresh(){b('openOther').disabled=MapTabs.full}});
 group('editMenu','编辑',[
  ['menuUndo166','撤销',()=>b('undo').click(),'Ctrl+Z'],['menuRedo166','重做',()=>b('redo').click(),'Ctrl+Y'],'-',
  ['selectAll166','全选可见对象',()=>selectAll166(),'Ctrl+A'],
  ['menuCopy166','复制',()=>Quick14.clipboard('copy'),'Ctrl+C'],['menuCut166','剪切',()=>Quick14.clipboard('cut'),'Ctrl+X'],
  ['menuPaste166','粘贴并偏移',()=>Quick14.clipboard('paste'),'Ctrl+V'],['menuPasteHere166','原位粘贴',()=>Quick14.clipboard('inPlace'),'Ctrl+Shift+V'],
  ['dup',null,null,'Ctrl+D'],['delete',null,null,'Del'],'-',
  ['lock16','锁定选区',()=>Locked16.toggle(),'Ctrl+L'],['unlock16','全部解锁',()=>Locked16.clear()],['groups',null,null,'G'],
  ['menuUngroup166','解组选区',()=>ungroup(),'Ctrl+Shift+G'],'-','macro14'],{refresh(){
   const status=Quick14.clipboardStatus();
   b('menuUndo166').disabled=b('undo').disabled;
   b('menuRedo166').disabled=b('redo').disabled;
   b('menuCopy166').disabled=!status.copy;
   b('menuCut166').disabled=!status.cut;
   b('menuPaste166').disabled=b('menuPasteHere166').disabled=!status.paste
  }});
 group('viewMenu','视图',[
  ['isolate',null,null,'I'],['fit',null,null,'A'],'-',
  ['center3','定位 3D 视图',()=>center(true),'Ctrl+3'],['center2','定位三个二维视图',()=>center(false),'Ctrl+E'],
  ['restoreView166','恢复四视图',()=>restoreViewLayout166(),'Ctrl+4'],'-',
  ['scaleIn','同步放大三视图',()=>scale(1),'Shift+]'],['scaleOut','同步缩小三视图',()=>scale(-1),'Shift+[']
 ]);
 group('makeMenu','建造',['geometry','model','rot','-','landscape','rockify','room']);
 group('sceneMenu','地图',[
  ['map16','地图属性',()=>editEntity16([])],['sky16','选择或制作天空盒',()=>SkyUI16.open()],'sky','-',
  ['basicEntity',null,null,'Ctrl+Shift+T'],['convert',null,null,'Ctrl+T'],'entities','paths','fgd','-','assets','cameras','jump']);
 group('materialMenu','纹理',[
  'maker','txQuick','-','upkTextures','wad','extract','-',['materialBrush166','3D 材质刷',()=>directTool.open('paint'),'4'],'uv','uvPlus'
 ]);
 b('extract').textContent='导出当前纹理 WAD';
 b('extract').title='只导出材质库中当前选中的纹理';
 b('geometry').textContent='几何工具';
 const publish=()=>{
  if(!BuildView.currentLighting())bad('请先生成当前地图的 BSP。');
  return PublishView.open()
 };
 group('outputMenu','检查与发布',[
  ['check',null,null,'Alt+P'],'review171','debug','-',
  ['obj174','导出 OBJ + MTL',()=>OBJExportUI.open()],'zip','native','-',['publish171','投稿打包',publish]
 ],{anchor:title,before:b('compile'),refresh(){
  const n=b('publish171'),ready=BuildView.currentLighting();
  n.textContent=kzMode()?'投稿打包':'资源打包';n.disabled=!ready;
  if(ready)delete n.dataset.shortcut;else n.dataset.shortcut=UKSI18N.translate('先生成 BSP')
 }});
 const promptBar=b('prompt').parentElement;
 const smart=group('smartMenu','智能建造',[
  ['text171','文字建造',()=>b('prompt').focus()],'refineSelected','-','spatial','layout','vision'
 ],{anchor:promptBar,before:b('prompt')});
 smart.insertAdjacentHTML('afterbegin',icon('magic'));
 smart.title='选择建造方式，或直接在右侧输入文字';
 // Keep the original commands available to hotkeys and the context menu.
 // Hollow and subtract already have entries in Build > Geometry.
 cmd.append(b('hollow'),b('csg'));cmd.hidden=true;
 b('menuPaste166').title='从此菜单粘贴时，物体从原位偏移一个网格。将鼠标指向视口后按 Ctrl+V 可指定落点。';
 b('jump').textContent='两台跳跃试算';
 b('check').title='地图检查 · Alt+P';
 b('compile').title='生成 BSP · F9';
 b('snap').title='三个视图共用的网格步长 · [ 缩小，] 放大。按 Shift 同步缩放视图。';
 b('focus').title='全部视图聚焦 F · 3D 定位 Ctrl+3 · 二维定位 Ctrl+E';
 b('props').title='查看笔刷或实体属性 · Alt+Enter';
 b('classic').title='独立 KZ 路线草稿 · 按 5 在当前地图沿折线排台';
 function guide(){
  const panel=el('div',null,'uiGuide171');
  const rows=[
   ['打开两张地图、跨图复制','文件 → 打开，Ctrl+Tab 切换地图'],
   ['定位、隔离、全图、同步缩放','视图'],
   ['复制并偏移、删除、分组、锁定、操作录制','编辑'],
   ['旋转 90°、快速建模、地形工坊、岩石化、加外壳','建造'],
   ['挖空、批量 CSG 挖孔、焊接、精确变换','建造 → 几何工具'],
   ['实体预设、固体转实体、机关路径、载入 FGD','地图'],
   ['天空盒、天空墙、场景资源、相机与底图','地图'],
   ['纹理工坊、图片制纹理、WAD、材质刷、UV','纹理'],
   ['地图检查、资源核对、编译诊断、导出与打包','检查与发布'],
   ['文字修改选区、空间建造、组合建造、参考图建造','底栏 → 智能建造'],
   ['最小坐标、精确尺寸','对象属性 → 坐标与尺寸'],
   ['实时预览、智能布光、编译光照','3D 视口 → 光照']
  ];
  panel.setAttribute('role','table');panel.setAttribute('aria-label','工具与入口对照');
  for(const [i,[tool,path]] of [['原来的工具','现在的位置'],...rows].entries()){
   const row=el('div',null,'uiGuideRow171');row.setAttribute('role','row');
   for(const text of [tool,path]){
    const cell=el('span',text);cell.setAttribute('role',i?'cell':'columnheader');row.append(cell)
   }
   panel.append(row)
  }
  const note=el('div',null,'guideNote171');
  note.append(el('span','选中固体后，在 3D 视口按 6 移动、7 旋转、8 缩放、9 显示或隐藏手柄。'));
  if(kzMode())note.append(el('span','KZ 路线和 KZ 速查仍在顶栏。'));
  else note.append(el('span','在设置中开启 KZ 地图创作增强，即可显示 KZ 路线和 KZ 速查。'));
  const help=()=>setTimeout(()=>b('help').click(),0);
  popup('界面说明','按原来的工具名查找新位置。常用建模工具保留在第二行，按 F9 可直接打开“生成 BSP”。',[['操作帮助',help],['知道了']],[panel,note]);
  b('modal').scrollTop=0;
  b('actions').lastElementChild.focus({preventScroll:true})
 }
 listen('uiGuide',guide);
 function updateCommandHints(){
  const jack=UKSPrefs.prefs.keyProfile==='jack';
  for(const [id,shortcut] of [['saveAs','Ctrl+Shift+S'],['dup','Ctrl+D'],['lock16','Ctrl+L'],['menuUngroup166','Ctrl+Shift+G']]){
   if(jack)delete b(id).dataset.shortcut;
   else b(id).dataset.shortcut=shortcut;
  }
 }
 updateCommandHints();
 window.addEventListener('uks-hotkeys-change',updateCommandHints);
 document.addEventListener('pointerdown',e=>{if(current&&!current.panel.contains(e.target)&&!current.button.contains(e.target)&&!nav.contains(e.target))close()},true);
 window.addEventListener('uks-kz-change',()=>close());window.addEventListener('uks-language-change',()=>close());
 window.addEventListener('blur',()=>close());window.addEventListener('resize',()=>close());
 function center(three){
  if(!selIds.length)bad('请先选择要定位的对象。');
  if(isMax!==-1&&(three?isMax!==3:isMax===3))maximize(isMax);
  const box=B.bounds(selected());
  if(three)fit3(box,true);else{for(const v of views){v.x=box.center[v.ax[0]];v.y=box.center[v.ax[1]]}draw()}
  msg(three?'3D 视图已定位选区。':'三个二维视图已居中，缩放比例保持不变。')
 }
 function scale(dir){
  const v=views[active]||views[0],zoom=ct(v.z*(dir>0?1.25:.8),.01,28);
  for(const w of views)w.z=zoom;
  draw();msg('三个二维视图已同步缩放 · '+round(zoom)+' 像素/u')
 }
 window.addEventListener('keydown',e=>{
  if(current){
   if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close(true);return}
   if(['ArrowUp','ArrowDown','Tab'].includes(e.key)){
    const list=menuItems(current.panel);
    const pos=list.indexOf(document.activeElement),dir=e.shiftKey||e.key==='ArrowUp'?-1:1;
    if(list.length)list[pos<0?(dir<0?list.length-1:0):(pos+dir+list.length)%list.length]?.focus();
    e.stopImmediatePropagation();e.preventDefault();return
   }
   e.stopImmediatePropagation();
   if(e.key===' '&&current.panel.contains(e.target)&&e.target.matches('a[role="menuitem"]')){
    e.preventDefault();
    if(!e.repeat)e.target.click();
    return
   }
   if(!['Enter',' '].includes(e.key)){
    e.preventDefault();
    if(!e.isComposing&&!['Control','Shift','Alt','Meta'].includes(e.key))close(true)
   }
   return
  }
  if(e.isComposing||$('bench').hidden||document.querySelector('dialog[open]')||Quick14?.opened||Preview13?.immersive||Flight.active||drag||orbitPointer!=null||e.target.isContentEditable||e.target.closest?.('input,textarea,select,[contenteditable]'))return;
  const mod=e.ctrlKey||e.metaKey,k=UKSPrefs.shortcut(e);
  const bracket=['[','【','{'].includes(k)||e.code==='BracketLeft'?-1:[']','】','}'].includes(k)||e.code==='BracketRight'?1:0;
  let fn;
  if(!e.altKey&&!e.shiftKey&&mod){
   if(k==='3'||e.code==='Digit3')fn=()=>center(true);
   if(k==='e')fn=()=>center(false);
   if(k==='l'&&!jackKeys166())fn=()=>Locked16.toggle()
  }else if(!mod&&!e.altKey&&bracket){
   fn=()=>{if(e.shiftKey)return scale(bracket);
    const s=b('snap');s.selectedIndex=ct(s.selectedIndex+bracket,0,s.options.length-1);
    s.dispatchEvent(new Event('change',{bubbles:true}));msg('三个二维视图 · 网格步长 '+s.value+' u')
   }
  }
  if(fn){e.stopImmediatePropagation();e.preventDefault();if(!e.repeat||bracket)guard(fn)}
 },true);
 return {properties,info,inspect:inspect16,groupList,trackSources,center,scale,get menuOpen(){return !!current}}
})();
