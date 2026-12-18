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
 const title=q('.topb')[0],cmd=q('.commandBar')[0],nav=el('div',null,'rowb bar16');
 title.querySelector('.vr').after(nav);
 let current=null;
 function close(restore=false){
  if(!current)return;
  const old=current;current=null;old.panel.hidden=true;old.button.setAttribute('aria-expanded','false');
  if(restore)old.button.focus()
 }
 function group(id,name,rows,{anchor=nav,refresh=()=>{}}={}){
  const panel=el('div',null,'menu16'),button=el('button',name,'ghost');
  button.id='b'+id+'16';button.setAttribute('aria-haspopup','menu');button.setAttribute('aria-expanded','false');
  panel.id=button.id+'Menu';panel.hidden=true;panel.setAttribute('role','menu');panel.setAttribute('aria-label',name);
  button.setAttribute('aria-controls',panel.id);
  anchor.append(button);$('bench').append(panel);
  for(const entry of rows){
   if(entry==='-'){panel.append(el('hr'));continue}
   const [key,caption,fn,shortcut]=Array.isArray(entry)?entry:[entry],n=b(key)||wbtn(caption,fn);
   if(!n.id)n.id='b'+key;
   n.setAttribute('role','menuitem');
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
   panel.scrollTop=0;
   panel.querySelector('button:not([hidden]):not(:disabled)')?.focus({preventScroll:true})
  };
  panel.addEventListener('click',e=>{if(e.target.closest('button'))close(true)},true);
  return button
 }
 group('fileMenu','文件',[
  ['new',null,null,'Ctrl+N'],['open',null,null,'Ctrl+O'],['menuSave166','保存',()=>b('save').click(),'Ctrl+S'],
  ['saveAs',null,null,'Ctrl+Shift+S'],['portable165','导出可携工程 ZIP…',()=>Resource16.portable()],'backup','-','zip','native','fgd']);
 group('editMenu','编辑',[
  ['menuUndo166','撤销',()=>b('undo').click(),'Ctrl+Z'],['menuRedo166','重做',()=>b('redo').click(),'Ctrl+Y'],'-',
  ['selectAll166','全选可见对象',()=>selectAll166(),'Ctrl+A'],
  ['menuCopy166','复制',()=>Quick14.clipboard('copy'),'Ctrl+C'],['menuCut166','剪切',()=>Quick14.clipboard('cut'),'Ctrl+X'],
  ['menuPaste166','粘贴并偏移',()=>Quick14.clipboard('paste'),'Ctrl+V'],['menuPasteHere166','原位粘贴',()=>Quick14.clipboard('inPlace'),'Ctrl+Shift+V'],'-',
  ['lock16','锁定选区',()=>Locked16.toggle(),'Ctrl+L'],['unlock16','全部解锁',()=>Locked16.clear()],'groups',
  ['menuUngroup166','解组选区',()=>ungroup(),'Ctrl+Shift+G'],'macro14','-',
  ['center3','定位 3D 视图',()=>center(true),'Ctrl+3'],['center2','定位三个二维视图',()=>center(false),'Ctrl+E'],
  ['restoreView166','恢复四视图',()=>restoreViewLayout166(),'Ctrl+4'],
  ['scaleIn','同步放大三视图',()=>scale(1),'Shift+]'],['scaleOut','同步缩小三视图',()=>scale(-1),'Shift+[']],{refresh(){
   const status=Quick14.clipboardStatus();
   b('menuUndo166').disabled=b('undo').disabled;
   b('menuRedo166').disabled=b('redo').disabled;
   b('menuCopy166').disabled=!status.copy;
   b('menuCut166').disabled=!status.cut;
   b('menuPaste166').disabled=b('menuPasteHere166').disabled=!status.paste;
  }});
 group('makeMenu','建造',['geometry','model','-','landscape','rockify','room']);
 group('sceneMenu','地图',[
  ['map16','地图属性',()=>editEntity16([])],['sky16','选择或制作天空盒',()=>SkyUI16.open()],'sky','-','assets','cameras','-','entities','paths','jump','debug']);
 const materialTrigger=group('materialMenu','贴图工具',[
  ['materialBrush166','3D 材质刷',()=>directTool.open('paint'),'4'],
  'uvPlus',['faceUV166','当前面 UV',()=>b('uv').click()],
  ['applyFace166','贴到当前面',()=>b('face').click()],
  ['applySolid166','贴到所选物体',()=>b('all').click()]
 ],{anchor:b('material').parentElement,refresh(){
  for(const [id,source] of [['faceUV166','uv'],['applyFace166','face'],['applySolid166','all']])b(id).disabled=b(source).disabled;
 }});
 materialTrigger.classList.add('smallb');
 b('menuPaste166').title='从此菜单粘贴时，物体从原位偏移一个网格。将鼠标指向视口后按 Ctrl+V 可指定落点。';
 cmd.hidden=true;
 b('jump').textContent='两台跳跃试算';
 const assist=b('help');assist.before(b('basicEntity'));
 b('check').title='地图检查 · Alt+P';
 b('compile').title='生成 BSP · F9';
 b('snap').title='三个视图共用的网格步长 · [ 缩小，] 放大。按 Shift 同步缩放视图。';
 b('focus').title='全部视图聚焦 F · 3D 定位 Ctrl+3 · 二维定位 Ctrl+E';
 b('props').title='查看笔刷或实体属性 · Alt+Enter';
 b('classic').title='独立 KZ 路线草稿 · 按 5 在当前地图沿折线排台';
 function updateCommandHints(){
  const jack=UKSPrefs.prefs.keyProfile==='jack';
  for(const [id,shortcut] of [['saveAs','Ctrl+Shift+S'],['lock16','Ctrl+L'],['menuUngroup166','Ctrl+Shift+G']]){
   if(jack)delete b(id).dataset.shortcut;
   else b(id).dataset.shortcut=shortcut;
  }
 }
 updateCommandHints();
 window.addEventListener('uks-hotkeys-change',updateCommandHints);
 document.addEventListener('pointerdown',e=>{if(current&&!current.panel.contains(e.target)&&!current.button.contains(e.target)&&!nav.contains(e.target))close()},true);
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
    const list=[...current.panel.querySelectorAll('button:not([hidden]):not(:disabled)')].filter(x=>x.offsetWidth);
    const pos=list.indexOf(document.activeElement),dir=e.shiftKey||e.key==='ArrowUp'?-1:1;
    if(list.length)list[pos<0?(dir<0?list.length-1:0):(pos+dir+list.length)%list.length]?.focus();
    e.stopImmediatePropagation();e.preventDefault();return
   }
   e.stopImmediatePropagation();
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
