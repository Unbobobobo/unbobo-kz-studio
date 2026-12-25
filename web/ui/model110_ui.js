// A preview is a collection of immutable plane sets, shared by the UI and the commit.
const ModelUI=(()=>{
 'use strict';
 function commit(jobs,notice,opts={}){
  if(!jobs?.length||jobs.some(j=>items[j.it.id]!==j.it||j.it.e.solids[j.it.bi]!==j.it.lines||!j.pieces.length))bad('预览已失效，请重新选择几何。');
  const quantity=jobs.reduce((n,j)=>n+j.pieces.length,0);
  if(items.length+quantity-jobs.length>45000)bad('结果超过编辑上限，请分批处理。');
  const kept=jobs.flatMap(j=>j.pieces.filter(r=>r!==j.it.lines));
  if(!kept.length)bad('几何没有变化，请调整参数。');
  const original=sceneMeta.groups;
  const array=opts.kind==='array',copies=array?jobs[0].pieces.length-1:0;
  if(array&&jobs.some(j=>j.pieces.length!==copies+1||j.pieces[0]!==j.it.lines))bad('阵列的原件或副本数不一致。');
  edit(()=>{
   Advanced.applyCuts(jobs,array?undefined:inheritTags);
   selIds=pickFrom(kept);fi=-1
  },notice,false,()=>{
   if(!array||!original.length)return;
   const idByRow=new Map(items.map(i=>[i.lines,i.id])),groups=sceneMeta.groups.slice();
   let serial=1+groups.reduce((x,g)=>Math.max(x,g.id),0);
   for(let i=1;i<=copies;i++){
    const ids=new Map(jobs.map(j=>[j.it.id,idByRow.get(j.pieces[i])])),parents=new Map(),fresh=[];
    for(const [k,g]of original.entries()){
     const members=g.members.filter(id=>ids.has(id)).map(id=>ids.get(id));
     if(!members.length)continue;
     if(g.kind==='vis')groups[k]={...groups[k],members:groups[k].members.concat(members)};
     else{parents.set(g.id,serial);fresh.push({...g,id:serial++,name:(g.name+' 副本 '+i).slice(0,100),members})}
    }
    for(const g of fresh)g.parent=parents.get(g.parent)||0;
    groups.push(...fresh)
   }
   sceneMeta=SceneTools.read({...sceneMeta,groups},items.length);sceneIndex(items)
  });
  if(opts.kind)MacroUI14.model(jobs,opts)
 }
 function rock(opts={}){
  if(!selIds.length)bad('先在视图选中要改成岩石的固体。可按 Shift 多选。');
  invalidatePlan();setMode2('select');RockStudio.open(opts)
 }
 listen('rockify',()=>rock());
 const labels={split:'多段切割',bevel:'边缘倒角',extrude:'面挤出',inset:'面内缩',push:'面推拉',array:'阵列复制'};
 const hints={
  split:'按包围范围从小坐标向大坐标切开，每段都是独立固体。',
  bevel:'宽度沿两侧表面量取。顶边倒角会缩小落脚面。',
  extrude:'沿选定面的外法线新增一块固体，保留原件。',
  inset:'将整个固体沿选中面切成中心和边框。可再推拉中心制作凹槽。',
  push:'沿法线移动所选面，其他面的平面保持不动。向内推请填负数。',
  array:'按整组选区排列。总数包含原件，可继续修改每份副本。'
 };
 const faceLabel=(f,j)=>{
  const ax=f.n.findIndex(x=>Math.abs(x)>.99999);
  const k=ax===-1?'斜面':(f.n[ax]>0?['右侧 +X','前侧 +Y','顶面 +Z']:['左侧 −X','后侧 −Y','底面 −Z'])[ax];
  return '#'+(j+1)+'  '+k+'　·　'+f.tex
 };
 function open(request={kind:'split'}){
  const list=selected(),original=list.map(i=>i.g),one=list.length===1,rev=revision;
  if(!list.length||list.some(it=>it.point))bad('请先选中要编辑的固体，不要混选点实体。');
  if(list.length>Solid110.MAX_ITEMS)bad('请分批操作，每批最多 '+Solid110.MAX_ITEMS+' 块固体。');
  if(pending||!b('planinfo').hidden)invalidatePlan();
  setMode2('select');
  if(typeof request==='string')request={kind:request};
  const current=request.kind,box=B.bounds(list),span=Math.max(...box.size.slice(0,2));
  const single=one?original[0]:null;
  const panel=el('div'),left=el('div'),right=el('div'),bar=el('div'),stage=el('canvas'),holder=el('div'),badge=el('div'),zoom=el('span'),title=el('strong'),desc=el('div'),controls=el('div'),tip=el('div'),stats=el('div'),note=el('div');
  const [beforeLabel,before]=check10('原状'),[wireLabel,wire]=check10('结构线',true);
  panel.id='bmodelPanel';holder.className='modViewport';stage.id='bmodelPreview';stage.setAttribute('aria-label','建模结果，左拖旋转，右拖平移，滚轮缩放');
  title.id='bmodelState';badge.className='modBadge';badge.append(title,zoom);
  holder.append(stage,badge,el('small','左拖旋转　右拖平移　滚轮缩放','modGesture'));
  const tools=row10(...[['轴测',.64,.40],['俯视',0,Math.PI/2],['正视',0,0],['侧视',Math.PI/2,0]].map(([lab,y,p])=>wbtn(lab,()=>view.reset(y,p),'smallb')),el('span',null,'spc'),wireLabel,beforeLabel);
  left.className='modLeft';right.className='modRight';bar.className='modBar';
  controls.className='modOptions';tip.className='modTip';stats.id='bmodelStats';note.id='bmodelNote';note.setAttribute('role','status');
  const status=el('div',null,'modResult');status.append(stats,note);left.append(holder,tools,status);
  const menu=Object.entries(labels).map(([k,name])=>{const btn=wbtn(name,()=>switchTo(k));btn.dataset.modelTool=k;bar.append(btn);return btn});
  right.append(bar,desc,controls,tip);panel.append(left,right);
  const fs=single?.fs||[];
  const face=options10(fs.map((f,j)=>[j,faceLabel(f,j)]));
  const wanted=request.face??fi;
  face.value=String(fs[wanted]?wanted:Math.max(0,fs.findIndex(f=>f.n[2]>.99999)));
  const edge=el('select'),axis=options10([[0,'X 轴'],[1,'Y 轴'],[2,'Z 轴']],request.axis??box.size.indexOf(Math.max(...box.size)));
  const cut=options10([['even','按段数等分'],['spacing','固定切割间距']],request.spacing!=null?'spacing':'even');
  const bevel=options10([['top','顶部四周'],['vertical','竖直棱边'],['face','指定面四周'],['edge','指定单边']],current==='bevel'?request.mode:'top');
  const arr=options10([['linear','直线'],['circle','环形'],['stair','阶梯']],current==='array'?request.mode:'linear');
  const center=options10([['auto','从原件向 −X 偏移半径'],['custom','指定圆心坐标']]);
  function num(value,step='any'){const n=el('input');n.type='number';n.value=value;n.step=step;return n}
  const amount=num(request.amount??8),count=num(request.count??(current==='array'?6:4),1),spacing=num(request.spacing??32),radius=num(request.radius??Math.ceil(span*1.6)),step=num(request.step??Math.ceil(span+64)),rise=num(request.rise??16);
  const cx=num(round(box.center[0]-radius.valueAsNumber)),cy=num(round(box.center[1]));
  const [rotateLabel,rotate]=check10('随圆周旋转朝向',!!request.rotate);
  const [lockLabel,lock]=check10('贴图随表面移动',Advanced.uvLock);
  count.min=2;count.max=64;radius.min=1;spacing.min=1;
  let kind=current,view,plan=null,options,apply,timer=0,closed=false,results=[];
  const named={amount,face,axis,edge,count,spacing,radius,step,rise,bevel,arr,cut,center,cx,cy,rotate,lock,wire,before};
  for(const [name,node]of Object.entries(named))node.id='bmodel'+name[0].toUpperCase()+name.slice(1);
  function edges(){
   const f=fs[+face.value];edge.replaceChildren();
   if(f)f.poly.forEach((p,i)=>{
    const q=f.poly[(i+1)%f.poly.length],mid=p.map((x,k)=>round((x+q[k])/2));
    edge.add(new Option('边 '+(i+1)+'　·　中点 '+mid.join(' / '),i))
   })
  }
  const values={push:16,extrude:32,inset:8,bevel:8};
  if(request.amount!=null)values[current]=request.amount;
  function switchTo(k){
   if(kind!==k&&values[kind]!=null&&Number.isFinite(amount.valueAsNumber))values[kind]=amount.valueAsNumber;
   kind=k;amount.value=values[k]??8;
   if(kind==='array'&&axis.value==='2'&&request.axis==null)axis.value='0';
   menu.forEach(node=>{const on=node.dataset.modelTool===kind;node.classList.toggle('active',on);node.setAttribute('aria-pressed',String(on))});
   desc.textContent=hints[k];layout()
  }
  function layout(){
   controls.replaceChildren();tip.textContent='';
   const field=(s,n,wide=false)=>{const lab=lab10(s,n);if(wide)lab.className='wide';controls.append(lab)};
   if(kind==='array'){
    field('排列方式',arr);field('总份数 · 含原件',count);
    if(arr.value==='circle'){
     field('圆心位置 · XY 平面',center,true);
     if(center.value==='auto')field('半径 / u',radius,true);
     else{field('圆心 X',cx);field('圆心 Y',cy)}
     controls.append(rotateLabel);tip.textContent='选区中心是第一份的位置。指定圆心时，半径由原件位置决定。'
    }else{
     field('方向',axis);field('步距 / u',step);
     if(arr.value==='stair')field('每级升高 / u',rise,true);
     tip.textContent='步距按相邻两份的中心计算。负数可反向排列或逐级下降。'
    }
   }else if(kind==='split'){
    field('切割方向',axis);field('分段方式',cut);
    if(cut.value==='even')field('每块分成几段',count,true);
    else field('切割间距 / u',spacing,true);
    tip.textContent=cut.value==='even'?'每块沿指定轴独立等分，长度可以包含小数。':'从较小坐标起切，末段保留余量。'
   }else{
    if(kind==='bevel')field('倒角范围',bevel,true);
    if(kind!=='bevel'||['edge','face'].includes(bevel.value))field('操作面 · 可先在 3D 视图点选',face,true);
    if(kind==='bevel'&&bevel.value==='edge')field('指定边 · 中点坐标 X / Y / Z',edge,true);
    field(({push:'推拉距离',extrude:'向外挤出',bevel:'倒角宽度',inset:'边框宽度'})[kind]+' / u',amount,true);
    if(kind==='push'||kind==='extrude')controls.append(lockLabel);
    tip.textContent=kind==='push'?'在主视图按 '+toolLabel('t')+' 可直接拖动表面。':'新切面使用 '+mat+'，原有表面尽量保留纹理与 UV。'
   }
   renew()
  }
  function compare(){
   const old=before.checked||!plan;title.textContent=old?'选区原状':labels[kind]+'预览';
   view.update(old?original:results)
  }
  const rest=SpatialIndex.create(items.filter(it=>!list.includes(it)));
  function renew(){
   clearTimeout(timer);timer=0;if(closed)return;
   plan=null;before.checked=false;apply.disabled=before.disabled=true;status.classList.remove('modBad');
   b('error').textContent='';
   try{
    const o={kind,face:face.selectedIndex,mat,amount:amount.valueAsNumber,axis:+axis.value,count:count.valueAsNumber,lock:lock.checked};
    if(kind==='bevel'){o.mode=bevel.value;o.edge=edge.selectedIndex}
    if(kind==='split'&&cut.value==='spacing')o.spacing=spacing.valueAsNumber;
    if(kind==='array'){
     Object.assign(o,{mode:arr.value,radius:radius.valueAsNumber,step:step.valueAsNumber,rise:rise.valueAsNumber,rotate:rotate.checked});
     if(o.mode==='circle'&&center.value==='custom')o.center=[cx.valueAsNumber,cy.valueAsNumber,box.center[2]]
    }
    const result=Solid110.preview(list,o),solids=result.jobs.flatMap(j=>j.solids);
    const size=B.bounds(solids.map(g=>({g}))).size.map(round).join(' × ');
    let words='';
    if(kind==='array')words='共 '+result.count+' 份，含原件'+(result.mode==='circle'?'，半径 '+round(result.radius)+' u':'');
    else if(kind==='split'&&one)words='沿 '+names[+axis.value]+' 轴，步距 '+round(result.jobs[0].step)+' u';
    else if(kind==='bevel')words='共削切 '+result.jobs.reduce((n,j)=>n+j.edges,0)+' 条边';
    else if(kind==='inset')words='中心 1 块，边框 '+(result.parts-1)+' 块';
    else words='原表面'+(o.amount<0?'向内':'向外')+'移动 '+Math.abs(o.amount)+' u';
    if(['array','extrude','push'].includes(kind)){
     const additions=result.jobs.flatMap(j=>j.solids.slice(kind==='push'?0:1).map(g=>({g,cls:j.it.cls})));
     const hits=rest.hits(additions,[0,0,0],4);
     if(hits.length){words+=' · 与周围固体 '+hits.map(h=>'#'+(h.id+1)).join('、')+' 相交，请核对';status.classList.add('modBad')}
    }
    plan=result;results=solids;options=o;
    stats.textContent=list.length+' 块 → '+plan.parts+' 块　·　'+size+' u';note.textContent=words;
    apply.disabled=before.disabled=false
   }catch(e){status.classList.add('modBad');stats.textContent='暂时无法应用';note.textContent=e.message}
   compare()
  }
  for(const node of [cut,bevel,arr,center])node.onchange=layout;
  face.onchange=()=>{edges();renew()};
  for(const n of [axis,edge,rotate,lock])n.onchange=renew;
  for(const n of [amount,count,spacing,step,rise,radius,cx,cy]){
   n.oninput=()=>{clearTimeout(timer);apply.disabled=true;timer=setTimeout(renew,90)};
   n.onchange=renew
  }
  before.onchange=compare;wire.onchange=()=>view.wire(wire.checked);
  function confirm(){
   if(!plan||timer||revision!==rev||selIds.length!==list.length||list.some((it,i)=>it!==items[selIds[i]]))bad('请重新核对选区和参数。');
   commit(plan.jobs,'已完成'+labels[kind]+'，得到 '+plan.parts+' 块固体。Ctrl+Z 整批撤销。',options)
  }
  popup('快速建模','选中 '+list.length+' 块固体。预览时可切换工具，确认后写入地图。',[['取消'],['应用到地图',confirm]],[panel]);
  apply=b('actions').lastElementChild;apply.id='bmodelApply';
  view=RockStudio.viewer(stage,original,zoom,()=>{},true);
  function close(){
   if(b('modal').open&&panel.isConnected)return;
   b('modal').removeEventListener('close',close);closed=true;clearTimeout(timer);view.destroy();
   if(panel.isConnected)panel.remove()
  }
  b('modal').addEventListener('close',close);
  edges();switchTo(kind)
 }
 function fromPrompt(text){
  const opts=ModelText.parse(text);if(!opts)return false;
  if(opts.kind==='rock')rock(opts);else open(opts);
  return true
 }
 listen('model',()=>open({kind:fi>=0?'push':'split'}));
 return {commit,rock,open,fromPrompt}
})();
