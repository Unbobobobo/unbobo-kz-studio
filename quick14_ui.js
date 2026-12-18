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
 function position(){
  root.hidden=false;root.style.left='0';root.style.top='0';
  const {x,y}=token,w=root.offsetWidth,h=root.offsetHeight;
  const left=x+w+12>innerWidth?x-w-6:x+6;
  root.style.left=ct(left,6,Math.max(6,innerWidth-w-6))+'px';
  root.style.top=ct(y-6,6,Math.max(6,innerHeight-h-6))+'px';
  root.scrollTop=0;root.focus({preventScroll:true})
 }
 function action(id,label,run,key='',hover){
  const n=el('button',null,'qItem14 ghost');n.dataset.action=id;
  n.append(el('span',label));if(key)n.append(el('small',key));
  n.onclick=()=>guard(()=>{
   const ok=valid();close(true);
   if(!ok||!available())bad('视图或选区已变化，请重新打开右键菜单。');
   return run()
  });
  if(hover){n.onpointerenter=()=>repaint(hover());n.onpointerleave=()=>repaint([])}
  root.append(n);return n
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
 function pasteOption(point,normal,label){
  if(!clip||clip.project!==projectKey14||!point)return;
  action('paste',label,()=>{
   const rows=Q.paste(clip.rows,point,normal,+b('snap').value);
   if(B.flatten([{kv:{classname:'worldspawn'},solids:rows}]).some(i=>i.g.fs.some(f=>!material(f.tex))))
    bad('复制的固体缺少纹理，请先补齐 WAD。');
   edit(()=>append(rows),'已粘贴 '+rows.length+' 块世界固体。Ctrl+Z 可撤销。')
  },clip.rows.length+' 块')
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
   action('entity','放置实体',()=>{choose(null);if(d3)BasicEntity115.open();else setMode2('point')},d3?'':toolLabel('e'));
   pasteOption(point,normal,'在起面粘贴');
   if(Preview13.canRetry)action('retry','回到试跳存点',()=>Preview13.retry(),'Alt+F5');
   action('play','从视角试跳',()=>Preview13.begin(false),'F5');
   action('fit','显示全图',()=>b('fit').click(),'A');
   action('macro','操作录制',()=>MacroUI14.open());
   position();return
  }
  action('similar','选择相似',()=>similar(it,index,x,y,source),'›');
  if(brushes){
   if(single&&d3)action('dimension','修改尺寸',use(()=>DimensionUI14.open(face?face.n.map(Math.abs).indexOf(Math.max(...face.n.map(Math.abs))):0)),'XYZ');
   if(list.length===2&&kzMode())action('gap','调整台间距',use(()=>gapEdit(list)),measure(list[0].g,list[1].g).gap+' u');
   if(kzMode()&&list.every(i=>i.ei===0||Q.isDoor(i)))action('bhop','设置 Bhop 跳台',use(()=>{BasicEntity115.open();b('kz115Bhop')?.click()}));
   if(list.every(JumpLab.solid))action('fill15','给选区补光',use(()=>LightingUI15.open(true)));
   if(single&&JumpLab.solid(it))action('stand','从这块试跳',()=>Preview13.startOn(it.id));
   if(Preview13.canRetry)action('retry','回到试跳存点',()=>Preview13.retry(),'Alt+F5');
   sep();
   if(face&&single){
    action('extrude','沿面挤出',use(()=>ModelUI.open('extrude')));
    action('inset','面内缩',use(()=>ModelUI.open('inset')));
    action('uv','贴图与对齐',use(()=>b('uvPlus').click()),'UV')
   }
   action('cut',d3?'面上切割':'切割',use(()=>d3?directTool.open('cut'):setMode2('cut')),d3?'3':toolLabel('c'));
   action('bevel','倒角',use(()=>ModelUI.open('bevel')));
   if(single)action('hollow','挖空',use(()=>b('hollow').click()));
   action('macro',MacroUI14.recording?'停止并查看录制':'操作录制',use(()=>MacroUI14.open()));
   sep()
  }
  if(single&&it.point&&it.cls==='light')action('light','颜色与亮度',use(()=>BasicEntity115.open()));
  if(single&&it.ei)action('props','实体属性',use(()=>b('props').click()),'Alt+Enter');
  if(brushes&&list.every(i=>i.ei===0))action('copy','复制到剪贴板',()=>{clip={project:projectKey14,rows:Q.capture(list)};msg('已复制 '+list.length+' 块固体，右键选目标位置粘贴。')});
  pasteOption(point,normal,d3&&face?'粘贴到此面':'在起面粘贴');
  action('duplicate','复制并偏移',use(()=>Repeat112.copy()),'Ctrl+D');
  action('focus','聚焦',use(()=>b('focus').click()),'F');position()
 }
 function plane(v,e){
  const cursor=coord(v,loc(e,v.c)),normal=[0,0,0];normal[v.ax[2]]=1;
  const it=hit(v,cursor,e);open(e,v.c,it,-1,place(v,cursor),normal)
 }
 function view(e){
  const p=loc(e,v3),ray=new T.Raycaster();
  ray.setFromCamera({x:2*p[0]/v3.clientWidth-1,y:1-2*p[1]/v3.clientHeight},cam2);
  const h=ray.intersectObjects(model.children.filter(m=>m.userData.ids||m.userData.assetId!=null))[0];
  const [id,index]=h?.object.userData.ids?.[h.faceIndex]||[h?.object.userData.assetId,-1],it=items[id];
  const f=it?.g.fs[index];
  const plane=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,0,1),-Number(b('level').value)),new T.Vector3());
  open(e,v3,it,index,f?h.point.toArray():plane?.toArray(),f?.n||[0,0,1])
 }
 function tile(e,n){
  const tex=n.title,t=material(tex);if(!t||!available())return;
  const ids=items.filter(i=>visibleItem(i)&&i.g.fs.some(f=>f.tex===tex)).map(i=>i.id);
  start(e.clientX,e.clientY,tex,n);
  if(ids.length){
   action('uses','选中使用此纹理的固体',()=>{select(ids);msg('已选中 '+ids.length+' 块使用 '+tex+' 的可见固体。')},ids.length,()=>ids);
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
  const nodes=[...root.querySelectorAll('button:not([disabled]),select')];
  if(e.key==='Tab'||e.target.tagName!=='SELECT'&&['ArrowUp','ArrowDown'].includes(e.key)){
   e.preventDefault();const d=e.shiftKey||e.key==='ArrowUp'?-1:1,index=nodes.indexOf(document.activeElement);
   nodes[(index<0?d<0?nodes.length-1:1:(index+d+nodes.length)%nodes.length)]?.focus();return
  }
  if(e.target.tagName!=='SELECT'&&!['Enter',' '].includes(e.key)){e.preventDefault();e.stopImmediatePropagation()}
 },true);
 return {view,plane,available,close,draw2,draw3,get opened(){return !root.hidden},get matches(){return preview.slice()}}
})();
