// The readout and its ghost are viewport-only. No write is made until Apply.
DimensionUI14=(()=>{
 'use strict';
 const pane=panes[3],D=Dimension14,axisNames=['X','Y','Z'];
 const svgNS='http://www.w3.org/2000/svg';
 const guide=document.createElementNS(svgNS,'svg'),ghost=document.createElementNS(svgNS,'path'),line=document.createElementNS(svgNS,'path');
 guide.id='bdimGuide14';guide.setAttribute('aria-hidden','true');guide.append(ghost,line);
 const wrap=el('div'),strip=el('div',null,'dimRead14'),panel=el('div',null,'dimEdit14');
 wrap.id='bdim14';wrap.hidden=panel.hidden=true;wrap.setAttribute('role','group');wrap.setAttribute('aria-label','所选固体的世界轴尺寸');
 const btn=(id,label,title)=>{
  const n=el('button',label);n.id='bdim'+id;n.title=title;n.setAttribute('aria-label',title);n.type='button';return n
 };
 const toggle=btn('Toggle14','','收起悬浮尺寸');
 toggle.innerHTML='<svg viewBox="0 0 18 18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><rect x="1.5" y="5" width="15" height="8" rx="1.4"/><path d="M5 5v4m4-4v2m4-2v4"/></svg>';
 strip.append(toggle);
 let folded=false,session=null,hover=-1,activeItem=null;
 const anchors=['min','min','max'];
 const readouts=axisNames.map((name,a)=>{
  const n=btn(name+'14','',name+' 轴尺寸 · 双击修改'),k=el('strong',name),v=el('span','');
  n.dataset.axis=a;n.append(k,v);
  n.ondblclick=e=>{e.preventDefault();guard(()=>open(a))};
  n.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();guard(()=>open(a))}};
  n.onpointerenter=()=>{hover=a;refresh()};n.onpointerleave=()=>{hover=-1;refresh()};
  strip.append(n);return {n,v}
 });
 const unit=el('small','u');strip.append(unit);
 const row=el('div',null,'dimRow14'),pinRow=el('div',null,'dimRow14'),status=el('small'),axis=el('select'),value=el('input');
 axisNames.forEach(n=>axis.add(new Option(n,n)));axis.id='bdimAxis14';axis.setAttribute('aria-label','尺寸方向');
 value.id='bdimValue14';value.type='number';value.min=1;value.max=8190;value.step='any';value.setAttribute('aria-label','新尺寸，单位 u');
 const applyBtn=btn('Apply14','确定','应用尺寸 · Enter'),cancel=btn('Cancel14','×','取消调整 · Esc');
 applyBtn.className='primary';row.append(axis,value,el('small','u'),applyBtn,cancel);
 pinRow.append(el('span','固定'));
 const pins=['min','center','max'].map((id,i)=>{
  const n=btn('Anchor14'+i,'',['固定较小坐标端','固定中心','固定较大坐标端'][i]);
  n.onclick=()=>{if(session){anchors[session.axis]=id;update();value.focus();value.select()}};
  pinRow.append(n);return n
 });
 status.id='bdimStatus14';status.setAttribute('role','status');panel.append(row,pinRow,status);
 wrap.append(strip,panel);pane.append(guide,wrap);
 const projected=new T.Vector3();
 function project(p){
  const m=projected.set(...p).project(cam2);
  if(!Number.isFinite(m.x+m.y+m.z)||m.z< -1||m.z>1)return null;
  return [Math.round((m.x+1)*v3.clientWidth*.5),Math.round((1-m.y)*v3.clientHeight*.5)]
 }
 function footprint(g){
  let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
  for(const f of g.fs)for(const p of f.poly){
   const xy=project(p);if(!xy)continue;
   left=Math.min(left,xy[0]);right=Math.max(right,xy[0]);top=Math.min(top,xy[1]);bottom=Math.max(bottom,xy[1])
  }
  if(right<0||left>v3.clientWidth||bottom<0||top>v3.clientHeight)return null;
  return {left:Math.max(0,left),right:Math.min(v3.clientWidth,right),top:Math.max(0,top),bottom:Math.min(v3.clientHeight,bottom)}
 }
 function clearGuide(){guide.style.display='none'}
 function guides(g,a,changed){
  if(!(a>=0))return clearGuide();
  const from=g.center.slice(),to=from.slice();from[a]=g.lo[a];to[a]=g.hi[a];
  const p=project(from),q=project(to);
  let path='';
  if(changed)for(const f of g.fs){
   const points=f.poly.map(project);if(points.some(pt=>!pt))continue;
   path+='M'+points.join('L')+'Z'
  }
  ghost.setAttribute('d',path);line.setAttribute('d',p&&q?'M'+p+'L'+q:'');
  guide.dataset.axis=a;guide.style.display=''
 }
 function current(){
  if(!ren||Gizmo170?.dragging||$('bench').hidden||inspection||Preview13?.immersive||pending||mode!=='select'||boxMode||poly||
    directTool?.enabled||surfaceTool?.enabled||b('push3').classList.contains('active')||pane.classList.contains('uksFlying')||
    !b('lpMenu13')?.hidden||b('directTools')?.parentElement.classList.contains('expanded')||selIds.length!==1||
    !v3.clientWidth||!v3.clientHeight||Cut107.pending)return null;
  const item=items[selIds[0]];
  if(!item||item.point||!visibleItem(item)||!isolated&&(hiddenShell&&shell(item)||isTrigger(item)))return null;
  return item
 }
 function hide(){
  if(!wrap.hidden)wrap.hidden=true;
  if(session||activeItem){session=activeItem=null;hover=-1;clearGuide()}
 }
 function refresh(){
  const item=current();
  if(!item)return hide();
  const rect=footprint(item.g);
  if(!rect)return hide();
  if(activeItem!==item||session&&session.rev!==revision){
   activeItem=item;session=null;hover=-1;
   readouts.forEach(({n,v},a)=>{
    v.textContent=String(round(item.g.size[a]));
    n.title=axisNames[a]+' 轴 '+v.textContent+' u · 双击修改';n.setAttribute('aria-label',n.title)
   })
  }
  wrap.hidden=false;strip.hidden=!!session;panel.hidden=!session;
  const w=v3.clientWidth,h=v3.clientHeight;
  wrap.classList.toggle('dimCompact14',h<184);
  const [x,y]=D.position(rect,w,h,wrap.offsetWidth,wrap.offsetHeight);
  wrap.style.left=x+'px';wrap.style.top=y+'px';
  const plan=session?.plan;
  guides(plan?.g||item.g,session?.axis??(folded?-1:hover),!!plan?.changed)
 }
 function close(focus=true){
  session=null;hover=-1;refresh();
  if(focus)v3.focus({preventScroll:true})
 }
 function update(){
  if(!session)return;
  const {it,axis:a}=session,anchor=anchors[a],name=axisNames[a];
  pins.forEach((n,i)=>{
   const active=['min','center','max'][i]===anchor;
   n.textContent=['−'+name,'中心','+'+name][i];n.classList.toggle('active',active);n.setAttribute('aria-pressed',String(active));
   n.title=['固定较小坐标端','固定中心','固定较大坐标端'][i]+' · '+round([it.g.lo,it.g.center,it.g.hi][i][a])+' u'
  });
  session.plan=null;applyBtn.disabled=true;
  try{
   if(!value.value||!value.checkValidity())bad('请输入 1–8190 u 范围内的尺寸。');
   const p=session.plan=D.preview(it,a,value.valueAsNumber,anchor);
   status.textContent=name+' 范围　'+round(p.g.lo[a])+' → '+round(p.g.hi[a])+' u';
   applyBtn.disabled=!p.changed;status.classList.remove('dimError14')
  }catch(e){status.textContent=e.message;status.classList.add('dimError14')}
  status.title=status.textContent;refresh()
 }
 function open(a=0){
  const it=current();
  if(!it||!footprint(it.g))bad('先在 3D 视口中选中一个可见固体。');
  if(orbitPointer!=null||drag||boxDrag||document.querySelector('dialog[open]'))bad('请先结束当前操作。');
  if(![0,1,2].includes(a))a=0;
  refresh();hover=-1;session={it,axis:a,rev:revision};axis.value=axisNames[a];
  value.value=+it.g.size[a].toFixed(6);update();value.focus({preventScroll:true});value.select()
 }
 function commit(){
  if(!session)return;
  const {it,rev,axis:a}=session;
  if(current()!==it||rev!==revision){close();msg('选区或工程已改变，尺寸调整已取消。',true);return}
  update();const p=session?.plan;
  if(!p?.changed){value.focus();return}
  edit(()=>D.apply(it,p),'已将 '+axisNames[a]+' 轴尺寸调整为 '+round(p.g.size[a])+' u。');
  MacroUI14.resize(it,p);close()
 }
 toggle.onclick=()=>{
  folded=!folded;hover=-1;unit.hidden=folded;
  readouts.forEach(({n})=>n.hidden=folded);
  toggle.title=folded?'展开悬浮尺寸':'收起悬浮尺寸';toggle.setAttribute('aria-label',toggle.title);
  toggle.setAttribute('aria-expanded',String(!folded));refresh();v3.focus({preventScroll:true})
 };
 toggle.setAttribute('aria-expanded','true');
 axis.onchange=()=>guard(()=>open(axis.selectedIndex));value.oninput=update;
 applyBtn.onclick=()=>guard(commit);cancel.onclick=()=>close();
 wrap.oncontextmenu=e=>e.preventDefault();
 panel.addEventListener('focusout',e=>{if(session&&e.relatedTarget&&!panel.contains(e.relatedTarget))close(false)});
 panel.addEventListener('keydown',e=>{
  e.stopPropagation();if(e.isComposing)return;
  if(e.key==='Escape'){e.preventDefault();close()}
  else if(e.target===value&&e.key==='Enter'){e.preventDefault();if(!e.repeat)guard(commit)}
 });
 document.addEventListener('pointerdown',e=>{if(session&&!wrap.contains(e.target))close(false)},true);
 window.addEventListener('blur',()=>{if(session)close(false)});
 // Several 3D tools only switch their DOM state and don't render a new frame.
 const observer=new MutationObserver(refresh);
 for(const n of [pane,b('box3'),b('push3'),b('lpMenu13'),b('directTools')?.parentElement,$('bench'),...q('[data-mode]')]){
  if(n)observer.observe(n,{attributes:true,attributeFilter:['class','hidden']})
 }
 return {refresh,open,close,get editing(){return !!session}}
})();
