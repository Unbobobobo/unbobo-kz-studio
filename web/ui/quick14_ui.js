// Context actions and non-destructive matching share one viewport popover.
// Opening it must never alter the real selection, active material or undo stack.
Quick14=(()=>{
 'use strict';
 const Q=QuickTools14,root=el('section'),bench=$('bench');
 root.id='bquick14';root.hidden=true;root.tabIndex=-1;root.setAttribute('role','dialog');
 root.oncontextmenu=e=>e.preventDefault();bench.append(root);
 let token=null,preview=[],clip=null;
 const valid=()=>token&&token.rev===revision&&token.project===projectKey14&&token.ids===selIds.join()&&!bench.hidden;
 const available=()=>!bench.hidden&&!inspection&&!Preview13?.immersive&&!Preview13?.busy&&
  !drag&&orbitPointer==null&&!poly&&!pending&&!Cut107.pending&&!boxMode&&!FaceDrag.dragging&&
  !surfaceTool?.enabled&&!directTool?.enabled&&!b('push3').classList.contains('active')&&!document.querySelector('dialog[open]');
 function repaint(ids){
  if(ids.length===preview.length&&ids.every((id,i)=>id===preview[i]))return;
  preview=ids;draw();highlight()
 }
 function close(focus=false){
  if(root.hidden)return;
  const target=token?.source;
  root.hidden=true;root.replaceChildren();token=null;repaint([]);
  if(focus&&target?.isConnected)target.focus({preventScroll:true})
 }
 function start(x,y,title,source,kind='menu'){
  close();
  token={rev:revision,project:projectKey14,ids:selIds.join(),x,y,source};
  root.dataset.page=kind;root.setAttribute('aria-label',title);
  const head=el('div',null,'qTitle14'),quit=el('button','×','ghost');
  quit.title='关闭 · Esc';quit.setAttribute('aria-label','关闭');quit.onclick=()=>close(true);
  const h=el('strong',title);h.title=title;head.append(h,quit);root.append(head)
 }
 function position(focus=true){
  root.hidden=false;root.style.left='0';root.style.top='0';
  const {x,y}=token,w=root.offsetWidth,h=root.offsetHeight;
  const left=x+w+12>innerWidth?x-w-6:x+6;
  root.style.left=ct(left,6,Math.max(6,innerWidth-w-6))+'px';
  root.style.top=ct(y-6,6,Math.max(6,innerHeight-h-6))+'px';
  if(focus){root.scrollTop=0;root.focus({preventScroll:true})}
 }
 function action(id,label,run,key='',hover,parent=root){
  const n=el('button',null,'qItem14 ghost');n.dataset.action=id;
  n.append(el('span',label));if(key)n.append(el('small',key));
  n.onclick=()=>guard(()=>{
   const ok=valid();close(true);
   if(!ok||!available())bad('视图或选区已变化，请重新打开右键菜单。');
   return run()
  });
  if(hover){n.onpointerenter=()=>repaint(hover());n.onpointerleave=()=>repaint([])}
  parent.append(n);return n
 }
 function advanced(fill){
  const more=el('button',null,'qItem14 ghost qDisclosure166'),panel=el('div',null,'qAdvanced166');
  more.dataset.action='advanced';panel.id='bqAdvanced166';panel.hidden=true;
  more.setAttribute('aria-controls',panel.id);more.setAttribute('aria-expanded','false');
  more.append(el('span','进阶操作'),el('small','›'));
  fill((id,label,run,key='',hover)=>action(id,label,run,key,hover,panel));
  if(!panel.children.length)return;
  more.onclick=()=>{
   if(!valid()){close(true);return}
   panel.hidden=!panel.hidden;
   more.setAttribute('aria-expanded',String(!panel.hidden));
   position(false);more.focus({preventScroll:true});more.scrollIntoView({block:'nearest'})
  };
  root.append(more,panel)
 }
 function select(ids,face=-1){
  if(!ids.length||ids.some(id=>!visibleItem(items[id])))bad('没有可用的匹配项，请重新筛选。');
  if(mode!=='select')setMode2('select');
  selIds=[...new Set(ids)];fi=selIds.length===1?face:-1;planRevision++;
  inspect();draw();highlight()
 }
 function similar(it,index,x,y,source){
  if(!available()||!it||!visibleItem(it))bad('请结束当前工具，再选一个可见对象作为样本。');
  const pool=items.filter(visibleItem),keys=Q.choices(it,kzMode());
  const chosen=new Set(),buttons=new Map(),texlist=Q.textures(it,index);
  const texture=options10(texlist.map(t=>[t,t]),texlist[0]);texture.id='bqTexture14';
  start(x,y,'选择相似',source,'match');
  const note=el('div','#'+(it.id+1)+' · '+(it.point?labelType(it.cls):it.g.size.map(round).join(' × ')+' u'),'qNote14');
  const stats=el('output',''),group=el('div',null,'qFilters14'),foot=el('div',null,'qActions14');
  const apply=el('button','选中','primary'),add=el('button','追加到选区');
  apply.id='bqApply14';add.id='bqAdd14';stats.id='bqCount14';stats.setAttribute('aria-live','polite');
  root.append(note,group);
  // Scope caches to one menu. Repeated focus / hover only intersects the
  // precomputed sets, even if the map has thousands of complex brushes.
  const hits=new Map();
  function matches(criteria){
   if(!criteria.length)return [];
   const sets=criteria.map(k=>{
    if(!hits.has(k))hits.set(k,new Set(Q.find(pool,it,[k],texture.value)));
    return hits.get(k)
   }).sort((a,b)=>a.size-b.size);
   const [first,...rest]=sets;
   return rest.length?[...first].filter(id=>rest.every(s=>s.has(id))):[...first]
  }
  function update(hover=''){
   const trial=hover&&!chosen.has(hover)?[...chosen,hover]:[...chosen];
   const ids=matches(trial);
   for(const [k,n] of buttons){
    n.setAttribute('aria-pressed',String(chosen.has(k)));n.classList.toggle('active',chosen.has(k));
    n.lastElementChild.textContent=matches(chosen.has(k)?[...chosen]:[...chosen,k]).length
   }
   stats.textContent=!trial.length?'悬停预览，点选条件可组合':(trial.length>chosen.size?'预览 ':'匹配 ')+ids.length+' 项 · 含样本';
   apply.disabled=add.disabled=!chosen.size;
   repaint(ids)
  }
  for(const k of keys){
   const n=el('button',null,'qItem14 ghost');n.dataset.filter=k;
   const title=k==='level'&&it.point?'相同 Z 坐标':Q.labels[k];
   const detail=({shape:'保留方向与比例，忽略位置和等比例缩放',size:'比较 X、Y、Z 三向尺寸',level:'Z = '+round(it.g.hi[2])+' u',type:it.cls,texture:'任意面使用下方纹理',bhop:'单独向下移动的 func_door'})[k];
   n.title=detail;n.append(el('span',title),el('small'));
   n.onclick=()=>{if(chosen.has(k))chosen.delete(k);else chosen.add(k);update()};
   n.onpointerenter=n.onfocus=()=>update(k);n.onpointerleave=n.onblur=()=>update();
   buttons.set(k,n);group.append(n)
  }
  if(texlist.length){
   const row=lab10('匹配贴图',texture);row.className='qTexture14';root.append(row);
   texture.onchange=()=>{hits.delete('texture');chosen.add('texture');update()}
  }
  function commit(append){
   guard(()=>{
    const ok=valid(),ids=matches([...chosen]).filter(id=>visibleItem(items[id]));
    close(true);
    if(!ok||!available())bad('工程或选区已改变，请重新选择样本。');
    select(append?selIds.concat(ids):ids);
    msg('匹配 '+ids.length+' 项，当前选中 '+selIds.length+' 项。隐藏组和隔离范围外的对象已跳过。')
   })
  }
  apply.onclick=()=>commit(false);add.onclick=()=>commit(true);
  foot.append(add,apply);root.append(stats,foot);update();position()
 }
 const sep=()=>root.append(el('hr'));
 // Use an internal clipboard: no system text, files, API calls or scene
 // references are read. Clipboard replacement only follows a successful cut.
 function copySelection(list,cut=false){
  if(!available()||Flight.active)bad('请结束当前工具，再复制或剪切选区。');
  if(!list.length||list.some(i=>!visibleItem(i)))bad('请先选择可见的地图对象。');
  if(cut&&list.some(i=>Locked16.has(i.id)))bad('选区含有锁定对象，请先解锁再剪切。');
  const next=Clip16.capture(list,sceneMeta,material,texNames());
  if(cut&&next.absent.length)bad('选区缺少纹理，请先补齐 WAD 再剪切。');
  const n=next.count,note=(cut?'已剪切 ':'已复制 ')+n+' 项，可跨工程粘贴。'+
   (next.partial.length?'局部路径和地形按普通固体粘贴。':'')+
   (next.absent.length?'缺少 '+next.absent.length+' 张纹理，请在目标工程补齐。':'');
  if(cut)edit(()=>removeItems(list),note);
  else msg(note,!!next.absent.length);
  clip=next
 }
 function pasteSelection(at){
  if(!available()||Flight.active)bad('请结束当前工具，再粘贴地图对象。');
  const result=Clip16.plan(clip,doc,sceneMeta,material,texNames(),at);
  const library=new Map(custom);for(const [k,t] of result.imports)library.set(k,t);
  const note='已粘贴 '+result.indices.length+' 项。'+
   (result.refs.size?'已更新 '+result.refs.size+' 个重名目标及选区内引用。':'')+
   (result.rename.size?'已为 '+result.rename.size+' 张同名纹理另取名称。':'')+
   (clip.partial.length?'局部路径和地形保留为普通固体。':'')+'Ctrl+Z 可撤销。';
  edit(()=>{
   doc[0].solids.push(...result.world);doc.push(...result.entities);
   custom=library;selIds=result.indices;fi=-1
  },note,false,()=>{
   // Groups on previously existing entities must be reindexed first by
   // finishSceneEdit. New groups then use the final flattened indices.
   if(result.groups.length)sceneMeta={...sceneMeta,groups:sceneMeta.groups.concat(result.groups)};
   if(result.paths.length)sceneMeta={...sceneMeta,constructions:[...(sceneMeta.constructions||[]),...result.paths]};
   sceneIndex(items);
   Save16.snapshot(doc,custom,file,sceneMeta,'{{UKS_NUMBER}}',false,true)
  })
 }
 const inPlace=()=>pasteSelection({delta:[0,0,0]});
 function pasteOption(point,normal,label,face=false){
  if(!clip)return;
  if(point)action('paste',label,()=>pasteSelection({point,normal,grid:+b('snap').value,face}),'Ctrl+V');
  action('pasteInPlace','原位粘贴',inPlace,'Ctrl+Shift+V')
 }
 function gapEdit(list){
  const [a,d]=list,m=measure(a.g,d.g),dis=Math.hypot(m.to[0]-m.from[0],m.to[1]-m.from[1]);
  if(dis<.001)bad('两块固体的水平轮廓已重叠或相接，请先将它们分开。');
  const [row,n]=field('新的水平净距 / u',round(dis));n.id='bqGap14';n.step='any';n.min=0;n.max=8190;
  const direction=m.to.map((x,i)=>(x-m.from[i])/dis);
  popup('调整台间距','固定先选的 #'+(a.id+1)+'，沿水平最短连线移动 #'+(d.id+1)+'，保持顶面高度。',[['取消'],['应用',()=>{
   if(!n.value||!n.checkValidity())bad('请填写 0–8190 u 的距离。');
   const shift=direction.map(x=>x*(n.valueAsNumber-dis)).concat(0);
   if(Math.abs(n.valueAsNumber-dis)>.0001)edit(()=>B.move([d],shift),'已将水平净距调整为 '+n.valueAsNumber+' u。')
  }]],[row]);n.select()
 }
 function open(e,source,it,index,point,normal){
  if(!available())return;
  const d3=source===v3,x=e.clientX,y=e.clientY,face=it?.g.fs[index];
  const list=it?(selIds.includes(it.id)&&selIds.length>1?selected():[it]):[];
  const single=list.length===1,brushes=list.length&&list.every(i=>!i.point);
  const use=fn=>()=>{select(list.map(i=>i.id),single?index:-1);return fn()};
  const head=it?(single?(it.point?labelType(it.cls):'#'+(it.id+1)+' · '+(face?.tex||it.cls)):'已选 '+list.length+' 项'):d3?'3D 视口':'二维视图';
  start(x,y,head,source);
  if(!it){
   action('block','新建固体',()=>d3?surfaceTool.toggle(true):setMode2('block'),d3?toolLabel('r'):toolLabel('b'));
   action('entity',d3?'实体预设':'放置点实体',()=>{choose(null);if(d3)BasicEntity115.open();else setMode2('point')},d3?'Ctrl+Shift+T':toolLabel('e'));
   pasteOption(point,normal,'在起面粘贴');
   if(Preview13.canRetry)action('retry','回到试跳存点',()=>Preview13.retry(),'Alt+F5');
   action('play','从视角试跳',()=>Preview13.begin(false),'F5');
   action('fit','显示全图',()=>b('fit').click(),'A');
   advanced(add=>add('macro','操作录制',()=>MacroUI14.open()));
   position();return
  }
  if(it.point)action('props','查看实体属性',use(()=>b('props').click()),'Alt+Enter');
  else action('brushInfo','查看笔刷属性',use(()=>Workbench16.properties(it.id)),'Alt+Enter');
  action('similar','选择相似',()=>similar(it,index,x,y,source),'›');
  if(brushes){
   if(single&&d3)action('dimension','修改尺寸',use(()=>DimensionUI14.open(face?face.n.map(Math.abs).indexOf(Math.max(...face.n.map(Math.abs))):0)),'XYZ');
   if(list.length===2&&kzMode()){
    action('gap','调整台间距',use(()=>gapEdit(list)),measure(list[0].g,list[1].g).gap+' u');
    action('jump','两台跳跃试算',use(()=>b('jump').click()))
   }
   if(kzMode()&&list.every(i=>i.ei===0||Q.isDoor(i)))action('bhop','设置 Bhop 跳台',use(()=>{BasicEntity115.open();b('kz115Bhop')?.click()}));
   if(single&&JumpLab.solid(it))action('stand','从这块试跳',()=>Preview13.startOn(it.id));
   action('cut',d3?'面上切割':'切割',use(()=>d3?directTool.open('cut'):setMode2('cut')),d3?'3':toolLabel('c'));
  }
  if(single&&it.point&&it.cls==='light')action('light','颜色与亮度',use(()=>BasicEntity115.open()));
  sep();
  const batch=single&&!selIds.includes(it.id)&&!ignoreGroups?sceneGroup(it.id).map(id=>items[id]):list;
  action('copy','复制到剪贴板',()=>copySelection(batch),'Ctrl+C');
  action('cutSelection','剪切到剪贴板',()=>copySelection(batch,true),'Ctrl+X');
  pasteOption(point,normal,d3&&face?'粘贴到此面':'在起面粘贴',!!(d3&&face));
  action('lock16',list.every(x=>Locked16.has(x.id))?'解锁选区':'锁定选区',use(()=>Locked16.toggle()),jackKeys166()?'':'Ctrl+L');
  advanced(add=>{
   add('duplicate','复制并偏移',use(()=>Repeat112.copy()),jackKeys166()?'':'Ctrl+D');
   add('focus','聚焦',use(()=>b('focus').click()),'F');
   if(!brushes)return;
   if(face&&single){
    add('extrude','沿面挤出',use(()=>ModelUI.open('extrude')));
    add('inset','面内缩',use(()=>ModelUI.open('inset')));
    add('uv','贴图与对齐',use(()=>b('uvPlus').click()),'UV')
   }
   add('bevel','倒角',use(()=>ModelUI.open('bevel')));
   if(single)add('hollow','挖空',use(()=>b('hollow').click()));
   if(list.every(JumpLab.solid))add('fill15','给选区补光',use(()=>LightingUI15.open(true)));
   if(Preview13.canRetry)add('retry','回到试跳存点',()=>Preview13.retry(),'Alt+F5');
   add('macro',MacroUI14.recording?'停止并查看录制':'操作录制',use(()=>MacroUI14.open()))
  });
  position()
 }
 function plane(v,e){
  const cursor=coord(v,loc(e,v.c)),normal=[0,0,0];normal[v.ax[2]]=1;
  const it=hit(v,cursor,e);open(e,v.c,it,-1,place(v,cursor),normal)
 }
 function viewTarget(e){
  const p=loc(e,v3),ray=new T.Raycaster();
  ray.setFromCamera({x:2*p[0]/v3.clientWidth-1,y:1-2*p[1]/v3.clientHeight},cam2);
  const h=ray.intersectObjects(model.children.filter(m=>m.userData.ids||m.userData.assetId!=null))[0];
  const [id,index]=h?.object.userData.ids?.[h.faceIndex]||[h?.object.userData.assetId,-1],it=items[id];
  const f=it?.g.fs[index];
  const plane=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,0,1),-Number(b('level').value)),new T.Vector3());
  return {it,index,point:f?h.point.toArray():plane?.toArray(),normal:f?.n||[0,0,1],face:!!f}
 }
 function view(e){
  const hit=viewTarget(e);
  const marker=PointPlacement.pickMarker(e);
  const point=marker||(hit.it?.point?hit.it:null);
  if(mode==='point'&&point){
   choose([point.id]);Workbench16.properties(point.id);return
  }
  if(marker)open(e,v3,marker,-1,marker.g.center,[0,0,1]);
  else open(e,v3,hit.it,hit.index,hit.point,hit.normal)
 }
 // Recompute from the current camera at paste time, including after a zoom.
 let cursor=null;
 document.addEventListener('pointermove',e=>{
  cursor={target:e.target,clientX:e.clientX,clientY:e.clientY}
 },true);
 window.addEventListener('blur',()=>{cursor=null});
 function atCursor(aim=true){
  const grid=+b('snap').value;
  if(aim&&cursor&&document.elementFromPoint(cursor.clientX,cursor.clientY)===cursor.target){
   if(cursor.target===v3&&ren){
    const hit=viewTarget(cursor);
    if(!hit.point)bad('此处没有可用表面，请指向固体或使用 Ctrl+Shift+V 原位粘贴。');
    return {...hit,grid}
   }
   const v=views.find(v=>v.c===cursor.target);
   if(v){
    const normal=[0,0,0];normal[v.ax[2]]=1;
    return {point:place(v,coord(v,loc(cursor,v.c))),normal,grid}
   }
  }
  return {delta:[grid,grid,0]}
 }
 function clipboardStatus(){
  const list=selected(),ready=available()&&!Flight.active;
  const copy=ready&&list.length>0&&list.every(visibleItem);
  return {copy,cut:copy&&!list.some(it=>Locked16.has(it.id)),paste:ready&&!!clip}
 }
 function clipboard(command,aim=false){
  if(command==='inPlace')return inPlace();
  if(command==='paste')return pasteSelection(atCursor(aim));
  if(command==='copy'||command==='cut')return copySelection(selected(),command==='cut')
 }
 window.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.isComposing||!(e.ctrlKey||e.metaKey)||e.altKey||!root.hidden||Workbench16.menuOpen||
     e.target.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)||
     !available()||Flight.active)return;
  const k=UKSPrefs.shortcut(e);
  if(!['c','x','v'].includes(k)||e.shiftKey&&k!=='v')return;
  if(k==='c'&&window.getSelection()?.toString())return;
  e.preventDefault();e.stopImmediatePropagation();if(e.repeat)return;
  guard(()=>clipboard(k==='v'?(e.shiftKey?'inPlace':'paste'):k==='x'?'cut':'copy',true))
 },true);
 function tile(e,n){
  const tex=n.title,t=material(tex);if(!t||!available())return;
  const ids=items.filter(i=>visibleItem(i)&&i.g.fs.some(f=>f.tex===tex)).map(i=>i.id);
  start(e.clientX,e.clientY,tex,n);
  if(ids.length){
   action('uses','选中使用此纹理的固体',()=>{select(ids);n.scrollIntoView({block:'nearest'});msg('已选中 '+ids.length+' 块使用 '+tex+' 的可见固体。')},ids.length,()=>ids);
   action('replace','批量替换此纹理',()=>{
    select(ids);b('uvPlus').click();b('advUvOp').value='replace';b('advFrom').value=tex;
    b('advUvScope').value='all';b('advUvOp').dispatchEvent(new Event('change'))
   })
  }
  if(fi>=0&&selIds.length===1)action('face','贴到当前面',()=>{n.click();paint2(true)});
  action('variant','制作纹理变体',()=>{
   setRef(thumb(t));texMode(true);
   let name=tex.replace(/[^A-Za-z0-9_]/g,'').slice(0,10)||'UKS',i=1;
   while(material(name+'_'+i))i++;
   b('tname').value=name+'_'+i;b('tex').showModal()
  });
  action('wad','导出这张纹理',()=>saveBlob(tex+'.wad',S.wad([t])),'WAD');
  position()
 }
 function draw2(v,ctx){
  if(!preview.length)return;
  ctx.save();ctx.strokeStyle=uksLightCanvas()?'#a84b00':'#ffbd58';ctx.fillStyle=ctx.strokeStyle+'22';ctx.lineWidth=2;
  for(const id of preview){
   const it=items[id];if(!it)continue;
   const points=it.point?[v.ax.slice(0,2).map(i=>it.g.center[i])]:hull(it,v.j);
   ctx.beginPath();
   for(const p of points){
    const [x,y]=xy(v,p);
    if(it.point)ctx.arc(x,y,7,0,Math.PI*2);else ctx.lineTo(x,y)
   }
   ctx.closePath();ctx.fill();ctx.stroke()
  }
  ctx.restore()
 }
 function draw3(group){
  if(!preview.length)return;
  const arr=[];
  for(const id of preview){
   const it=items[id];if(!it)continue;
   if(it.point){
    for(let j=0;j<3;j++){const a=it.g.center.slice(),b=a.slice();a[j]-=13;b[j]+=13;arr.push(...a,...b)}
   }else for(const f of it.g.fs)f.poly.forEach((p,j)=>arr.push(...p,...f.poly[(j+1)%f.poly.length]))
  }
  const line=new T.LineSegments(geom3(arr),new T.LineBasicMaterial({color:0xffb74c,depthTest:false,depthWrite:false,transparent:true,opacity:.94}));
  line.renderOrder=78;group.add(line)
 }
 b('similar14').onclick=()=>guard(()=>{
  const n=b('similar14'),r=n.getBoundingClientRect();similar(selected()[0],fi,r.left,r.bottom+4,n)
 });
 b('tiles').addEventListener('contextmenu',e=>{
  const n=e.target.closest('button');if(!n)return;
  e.preventDefault();guard(()=>tile(e,n))
 });
 window.addEventListener('resize',()=>close());
 window.addEventListener('blur',()=>close());
 document.addEventListener('pointerdown',e=>{if(!root.hidden&&!root.contains(e.target))close()},true);
 document.addEventListener('focusin',e=>{if(!root.hidden&&!root.contains(e.target))close()},true);
 root.addEventListener('contextmenu',e=>e.preventDefault());
 window.addEventListener('keydown',e=>{
  if(root.hidden)return;
  if(e.key==='Escape'){e.stopImmediatePropagation();e.preventDefault();close(true);return}
  const nodes=[...root.querySelectorAll('button:not([disabled]),select')].filter(node=>node.offsetWidth>0);
  if(e.key==='Tab'||e.target.tagName!=='SELECT'&&['ArrowUp','ArrowDown'].includes(e.key)){
   e.preventDefault();const d=e.shiftKey||e.key==='ArrowUp'?-1:1,index=nodes.indexOf(document.activeElement);
   nodes[(index<0?d<0?nodes.length-1:1:(index+d+nodes.length)%nodes.length)]?.focus();return
  }
  if(e.target.tagName!=='SELECT'&&!['Enter',' '].includes(e.key)){e.preventDefault();e.stopImmediatePropagation()}
 },true);
 return {view,plane,available,close,draw2,draw3,clipboard,clipboardStatus,get opened(){return !root.hidden},get matches(){return preview.slice()}}
})();
