// Drafts are separate from the document. A confirmed component keeps its
// original construction path, not references to disposable preview meshes.
function createPath114(D){
 'use strict';
 const inspector=b('inspector'),panel=el('section',null,'cardb'),head=el('div','折线建造','hd'),count=el('small');
 const tabs=el('div',null,'pathTabs'),sizes=el('div',null,'pathSizes'),knots=el('div',null,'pathKnots');
 const coords=el('div',null,'pathCoords'),hint=el('div',null,'pathHint'),pick=el('select');
 const C=Construction12,labels=C.labels,modes={},fields={},presets=structuredClone(C.defaults);
 const titles={platform:{count:'件数 · 0 自动'},pillar:{count:'件数 · 0 自动'},wall:{width:'墙厚'},cliff:{width:'基厚',height:'左侧高',spacing:'岩段长度',rightHeight:'右侧高',roughness:'左起伏',rightRoughness:'右起伏',gap:'中间开口',clearance:'预留净空',seed:'随机种子'},
  road:{width:'路宽',height:'路厚'},stairs:{width:'梯宽',depth:'踏步深度',rise:'每级升高',height:'台座厚度'},rail:{width:'柱宽',depth:'横杆厚度',height:'栏高',spacing:'柱距'},arcade:{width:'墩宽',depth:'拱墙厚度',height:'总高',spacing:'跨距'}};
 const notes={cliff:'从起点向前看分左右。节点增高只调墙顶，Z 调整整段基底。',stairs:'按各段均分踏步。节点须等高，负升高可下行。',rail:'沿坡布置立柱与双横杆，柱距按各段均分。',arcade:'每跨自动生成八段拱腹。节点须等高，跨距按各段均分。'};
 let heights=[],editing=null,replacing=null,oldPlaceholder='',oldPromptTitle='';
 let shaded=true;
 const viewToggle=wbtn('实材',()=>{shaded=!shaded;viewToggle.textContent=shaded?'实材':'线框';viewToggle.setAttribute('aria-pressed',String(shaded));D.repaint();focus()},'smallb');
 viewToggle.id='bpathShade';viewToggle.setAttribute('aria-pressed','true');viewToggle.title='切换实材预览与透视线框';
 const viewFit=wbtn('聚焦',()=>{if(!plan)return;fit3(B.bounds(plan.solids.map(g=>({g}))),true);focus()},'smallb');
 viewFit.id='bpathFit';viewFit.title='让 3D 视口完整显示生成物';
 const revisit=wbtn('编辑选中路径',()=>load(record()),'smallb');revisit.id='bpathReopen';
 const variant=el('div',null,'pathVariant12'),summary12=el('div',null,'pathSummary12');
 const style=options10([['layered','层状'],['broken','碎裂'],['sheer','峭壁']]);
 const side=options10([['both','双侧'],['left','仅左侧'],['right','仅右侧']]);
 const upper=el('div',null,'pathTop12'),nodeExtras=el('div',null,'pathExtras12');
 const info=el('span'),batch=el('span'),lineTitle=el('span','路径建造');
 const archTabs=el('div',null,'pathTabs architecture12');
 const nodeGuide=el('div',null,'pathNote12');
 const showLabel=(x,title,id)=>{x.id='bpath'+id;x.title=title;x.setAttribute('aria-label',title);return x};
 const seedNext=wbtn('换造型',()=>adjust(()=>{presets.cliff.seed=(Math.trunc(presets.cliff.seed||0)+1)%1000000;configure();validate();focus()}));
 showLabel(seedNext,'按下一个随机种子重新预览','Shuffle');
 variant.append(showLabel(side,'生成侧向','Side'),showLabel(style,'岩壁风格','Style'),seedNext);
 summary12.append(info,batch);summary12.setAttribute('role','status');
 nodeGuide.id='bpathGuide';nodeGuide.textContent='按 5 进入 · 点出路径，Enter 确认';
 let kind='platform',pts=[],current=-1,closed=false,stroke=null,hover=null,plan=null,problem='',pointerError='';
 let geometry=null,source=null,index=null,wasExpanded=false;
 const focus=()=>v3.focus({preventScroll:true}),wall=()=>kind==='wall'||kind==='road';
 const blankTop=()=>({edge:'off',width:8,height:256,mat:'SKY'});
 let linkedTop=blankTop();
 const linked=()=>wall()&&linkedTop.edge!=='off';
 // Keep draft undo separate from the map, including after undoing the first knot.
 const past=[],future=[];
 const snapshot=()=>structuredClone({pts,current,closed,kind,presets,heights,mat,linkedTop});
 function remember(prev){
  if(!prev||(!prev.pts.length&&!pts.length))return;
  const now=snapshot();now.current=prev.current;
  if(JSON.stringify(now)===JSON.stringify(prev))return;
  past.push(prev);if(past.length>100)past.shift();future.length=0;syncHistory()
 }
 function travelDraft(backward){
  if(stroke)return;
  const a=backward?past:future,b=backward?future:past;
  if(!a.length)return;
  b.push(snapshot());
  const state=a.pop();({pts,current,closed,kind,heights,mat,linkedTop}=state);inspect();Object.assign(presets,state.presets);
  configure();update();syncHistory();focus()
 }
 function adjust(fn){
  const prev=snapshot();fn();remember(prev)
 }
 function action(id,label,title,fn,cls){
  const n=wbtn(label,()=>{if(D.active()&&!stroke){if(fn===cancel||fn===commit)fn();else adjust(fn);focus()}},cls);
  n.id='bpath'+id;n.title=title;return n
 }
 const back=action('Back','退一点','移除最后一个节点 · Backspace',undoPoint);
 const clear=action('Clear','清空','清空这条路径，保留建造参数',cancel);
 const apply=action('Apply','建造 ↵','把预览写入地图 · Enter',commit,'primary');
 const bhop=()=>editing?.binding==='bhop';
 const keepCount=action('KeepCount','按原件数均分','保留每块跳台的所有实体参数，沿新路径均匀排列',()=>{
  if(!bhop()||editing.members.length<2)return;
  presets.platform.count=editing.members.length;configure();update()
 });
 keepCount.hidden=true;
 const reverse=action('Reverse','反向','从另一端开始布置',()=>{
  pts.reverse();heights.reverse();current=pts.length-1-current;update()
 });
 const close=action('Close','闭合','连接最后一个节点与首点，形成闭合路径',()=>{setClosed(!closed);update()});
 const remove=action('Remove','删点','移除当前节点',()=>drop(current));
 const insert=action('Insert','插点','在当前节点与下一点的中间插入节点',()=>{
  if(current<0||(!closed&&current===pts.length-1)||pts.length===64)return;
  const mid=vec.avg([pts[current],pts[(current+1)%pts.length]]);
  heights.splice(current+1,0,(heights[current]+heights[(current+1)%pts.length])/2);pts.splice(++current,0,mid);update()
 });
 panel.id='bpathPanel';panel.hidden=true;panel.setAttribute('aria-label','折线建造参数');
 head.replaceChildren(lineTitle,count,viewToggle,viewFit);upper.append(tabs,archTabs);
 panel.append(head,revisit,upper,variant,sizes,knots,coords,nodeExtras,summary12,keepCount,hint,nodeGuide);inspector.prepend(panel);
 for(const [id,label] of Object.entries(labels)){
  modes[id]=action(id[0].toUpperCase()+id.slice(1),label,'沿路径布置'+label,()=>{
   if(id===kind||editing)return;
   kind=id;if(!wall())setClosed(false);
   if(kind==='cliff'&&mat==='KB_TILE'&&material('UKS_SHALE')){mat='UKS_SHALE';inspect()}
   configure();update()
  });
  (['road','stairs','rail','arcade'].includes(id)?archTabs:tabs).append(modes[id])
 }
 function number(id,label,box,lo,hi,changed,title){
  const group=el('label'),text=el('span',label),input=el('input');
  input.id='bpath'+id;input.type='number';input.min=lo;input.max=hi;input.step='any';
  group.title=title+'（u）';group.append(text,input);box.append(group);
  let old,origin;
  input.onfocus=()=>{old=input.value;origin=snapshot();input.select()};
  input.onblur=()=>{if(D.active()&&origin&&pts.length)remember(origin);origin=null};
  input.oninput=()=>{if(!D.active()||stroke)return;changed(input.valueAsNumber);validate()};
  input.onkeydown=e=>{
   if(e.isComposing||!['Escape','Enter'].includes(e.key))return;
   e.preventDefault();e.stopPropagation();if(e.repeat)return;
   if(e.key==='Escape'){input.value=old;input.oninput();focus()}
   else{focus();if(pts.length>=2)guard(commit)}
  };
  return {group,text,input}
 }
 for(const [key,label,title] of [['width','宽度','垂直于路线的宽度'],['depth','深度','顺着路线的长度'],['height','高度','从底面向上延伸的高度'],['spacing','中心间距','沿水平折线测量的相邻物件中心距'],['rise','每件升降','在各点高度基础上逐件累加，可填负数']]){
  fields[key]=number(key[0].toUpperCase()+key.slice(1),label,sizes,key==='rise'?-8190:1,8190,n=>presets[kind][key]=n,title)
 }
 fields.count=number('Count','件数 · 0 自动',sizes,0,256,n=>{presets[kind].count=n;fields.spacing.input.disabled=!!n;if(!n)fields.spacing.input.value=presets[kind].spacing},'填 2–256 按件数均分，填 0 按间距布置');
 fields.count.input.step=1;
 const fieldNames=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.text.textContent]));
 for(const [k,lo,hi] of [['rightHeight',16,4096],['roughness',0,512],['rightRoughness',0,512],['clearance',0,2048],['gap',0,8190],['seed',0,999999]]){
  fields[k]=number(k[0].toUpperCase()+k.slice(1),titles.cliff[k],sizes,lo,hi,n=>presets.cliff[k]=n,titles.cliff[k])
 }
 fields.seed.input.step=1;
 const linkedPanel=el('div',null,'pathLinkedTop');
 const edgePick=showLabel(el('select'),'沿顶边加墙','TopEdge');
 const topRow=el('div',null,'pathLinkedFields');
 const topWidth=number('TopWidth','上层墙厚',topRow,1,8190,n=>linkedTop.width=n,'上层墙厚');
 const topHeight=number('TopHeight','上层墙高',topRow,1,8190,n=>linkedTop.height=n,'上层墙高');
 const topMaterial=showLabel(el('select'),'上层贴图','TopMaterial');
 const matLabel=el('label');
 matLabel.append(el('span','上层贴图'),topMaterial);topRow.append(matLabel);
 linkedPanel.append(lab10('沿顶边加墙',edgePick),topRow);
 sizes.after(linkedPanel);
 function configureEdges(){
  const sides=closed?[['outer','外沿'],['inner','内沿']]:[['left','左沿'],['right','右沿']];
  edgePick.replaceChildren(new Option('不加墙','off'),...sides.map(([id,label])=>new Option(label,id)));
  edgePick.value=linkedTop.edge
 }
 function configureTop(){
  linkedPanel.hidden=!wall();
  if(linkedPanel.hidden)return;
  configureEdges();
  topRow.hidden=!linked();
  if(topRow.hidden)return;
  topWidth.input.value=linkedTop.width;
  topHeight.input.value=linkedTop.height;
  const names=new Set(['SKY',...texNames().filter(Paint114.allowed),linkedTop.mat]);
  const choices=document.createDocumentFragment();
  for(const name of names)choices.append(UKSI18N.protect(new Option(name,name)));
  topMaterial.replaceChildren(choices);
  topMaterial.value=linkedTop.mat
 }
 function setClosed(value){
  if(closed===value)return;
  if(linkedTop.edge!=='off')linkedTop.edge=UKSTypedCore.linkedPath.changeClosure(pts,linkedTop.edge,value);
  closed=value;configureEdges()
 }
 edgePick.onchange=()=>adjust(()=>{
  if(!linked()&&edgePick.value!=='off')linkedTop.width=Math.min(linkedTop.width,presets[kind].width||8);
  linkedTop.edge=edgePick.value;configureTop();validate();focus()
 });
 topMaterial.onchange=()=>adjust(()=>{linkedTop.mat=topMaterial.value;validate();focus()});
 const nodeH=number('NodeHeight','节点增高',nodeExtras,-4096,4096,n=>{if(current>=0)heights[current]=n},'当前节点额外的墙顶高度，负数降低');
 const resetH=action('ResetHeight','归零','清除当前节点的增高值',()=>{if(current>=0)heights[current]=0;update()});
 nodeExtras.append(resetH);
 for(const [select,key] of [[side,'side'],[style,'style']])select.onchange=()=>adjust(()=>{presets.cliff[key]=select.value;configure();validate();focus()});
 const alignLabel=el('label',null,'pathOrient'),orient=el('input');orient.type='checkbox';orient.id='bpathOrient';
 alignLabel.append(orient,'随线转向');sizes.append(alignLabel);
 orient.onchange=()=>adjust(()=>{presets[kind].orient=orient.checked;validate()});
 pick.id='bpathPoint';pick.setAttribute('aria-label','当前路径点');
 pick.onchange=()=>{current=+pick.value;syncPoints();D.repaint();focus()};
 knots.append(pick,insert,remove,reverse,close);
 const axes3=['X','Y','Z'].map((a,j)=>number(a,a,coords,-4095,4095,n=>{
  if(current>=0&&Number.isFinite(n)&&Math.abs(n)<=4095)pts[current][j]=n
 },'当前节点的 '+a+' 坐标').input);
 function configure(){
  for(const [id,btn] of Object.entries(modes)){
   btn.disabled=!!editing&&kind!==id;
   btn.title=btn.disabled?'编辑已有路径时保留构件类型。请先更新或取消。':'沿路径布置'+labels[id];
   btn.setAttribute('aria-pressed',String(kind===id));btn.classList.toggle('active',kind===id)
  }
  for(const [key,f] of Object.entries(fields)){
   const hidden=kind==='cliff'&&((presets.cliff.side==='left'&&['rightHeight','rightRoughness'].includes(key))||(presets.cliff.side==='right'&&['height','roughness'].includes(key)));
   f.group.hidden=!(key in presets[kind])||hidden;
   f.text.textContent=titles[kind][key]||fieldNames[key]||titles.cliff[key];
   f.group.title=f.text.textContent+(key==='seed'?' · 整数，0–999999':'（u）');
   if(kind==='cliff'&&['width','height','spacing'].includes(key)){
    const bounds={width:[8,1024],height:[16,4096],spacing:[32,1024]}[key]; f.input.min=bounds[0];f.input.max=bounds[1]
   }else if(['width','height','spacing'].includes(key)){f.input.min=1;f.input.max=8190}
   f.input.value=Number.isFinite(presets[kind][key])?presets[kind][key]:''
  }
  fields.count.group.title='填 2–256 按件数均分，填 0 时按中心间距布置';
  fields.spacing.input.disabled=!!presets[kind].count;
  alignLabel.hidden=!Object.hasOwn(presets[kind],'orient');orient.checked=!!presets[kind].orient;
  variant.hidden=nodeExtras.hidden=kind!=='cliff';
  side.value=presets.cliff.side;style.value=presets.cliff.style;
  close.hidden=!wall();reverse.hidden=wall();
  configureTop();
  lineTitle.textContent=bhop()?'编辑 Bhop 路径':editing?'编辑路径 · '+labels[kind]:'路径建造';
  reverse.title=bhop()?'反向后，第一块实体随起点移至另一端。各块的参数仍按原序号保留。':'从另一端开始布置';
  apply.textContent=editing?'更新 ↵':'建造 ↵';clear.textContent=editing?'取消':'清空';
  hint.textContent=bhop()?'保持 '+editing.members.length+' 块，按路径顺序保留每块参数。反向时实体跟随起点换端。':wall()?'按箭头方向区分左右。闭合后可沿内外边加墙，拖动底层节点可一起调整。':notes[kind]||'拖动节点平移，Shift 拖动升降。间距沿水平折线计算。';
  nodeGuide.textContent=bhop()?'单独移动、切割或贴图会解除整排关联。Esc 放弃当前预览。':editing?'更新会替换原构件。按 Esc 放弃，保留原图。':kind==='cliff'?'底栏可输入“左边高 384，右边高 256”。':'可随时切换构件。保存 UKS 工程可继续编辑。';
  if(D.active())b('prompt').placeholder=bhop()?'试试“宽 112，每件升降 8”':kind==='cliff'?'试试“左侧再高一点，右侧平缓一些，中间留一个出口”':'试试“沿这条路径生成两侧岩壁，预留 96”'
 }
 function syncPoints(){
  const n=pts.length;
  if(n<3)setClosed(false);
  if(pick.options.length!==Math.max(1,n)||pick.disabled!==!n){
   const list=n?pts.map((_,i)=>new Option('节点 '+(i+1)+' / '+n,String(i))):[new Option('未放点','-1')];
   pick.replaceChildren(...list)
  }
  pick.disabled=!n;pick.value=String(current);
  for(const [i,input] of axes3.entries()){
   input.disabled=!n;input.value=n?pts[current][i]:''
  }
  nodeH.input.disabled=resetH.disabled=!n;nodeH.input.value=n?heights[current]:'';
  remove.disabled=!n;reverse.disabled=n<2;close.disabled=n<3;
  close.textContent=closed?'断开':'闭合';close.setAttribute('aria-pressed',String(closed));
  insert.disabled=n>=64||n<2||!closed&&current===n-1;
  back.disabled=!n;clear.disabled=!n&&!editing;count.textContent=n+' / 64 点　单位 u'
 }
 function display(){
  const reason=pointerError||problem;
  apply.disabled=!!reason||!plan||!!stroke;
  keepCount.hidden=!bhop()||editing.members.length<2||pts.length<2||plan?.blocks.length===editing.members.length;
  if(!keepCount.hidden)keepCount.textContent='保留原来的 '+editing.members.length+' 块，沿路径均分';
  const summary=plan?pts.length+' 点 · '+round(plan.length)+' u · '+plan.blocks.length+' 块':pts.length?'1 点 · 继续放点，拖动可修改':'点选首点 · Alt 使用水平起面';
  summary12.classList.toggle('bad',!!reason);
  info.textContent=reason||(plan?round(plan.length)+' u  ·  '+plan.blocks.length+' 块':pts.length?'再点一个位置':'在视口放置首点');
  batch.textContent=reason?'':linked()?mat+' + '+linkedTop.mat:mat;
  viewFit.disabled=!plan;revisit.hidden=!!pts.length||!!editing||!record();
  if(presets[kind].count)fields.spacing.input.value=plan?round(plan.length/(presets[kind].count-1)):'';
  D.status(reason||summary,!!reason);
  D.controls(back,clear,apply)
 }
 function check(){
  plan=geometry=null;problem='';
  try{
   if(pts.length&&axes3.some(x=>!Number.isFinite(x.valueAsNumber)||!x.validity.valid))bad('节点坐标须在 ±4095 u 以内。');
   if(!material(mat))bad('缺少 '+mat+'，请先选材或导入 WAD。');
   if(!Paint114.allowed(mat))bad('请选择普通建造纹理。');
   if(linked()&&!material(linkedTop.mat))bad('上层墙贴图缺失，请另选贴图或导入 WAD。');
   if(pts.length<2)return;
   if(editing)validateRecord(editing);
   plan=C.preview(config());
   if(bhop())try{C.checkBhop(editing,items,plan)}catch(err){problem=err.message}
   if(items.length-(editing?.members.length||0)+plan.blocks.length>45000)bad('超过 45000 个物体，请减少路径分段。');
   if(items!==source){index=SpatialIndex.create(replacing?items.filter(it=>!replacing.has(it.id)):items);source=items}
   const batches=new Map(),topLine=[];
   if(plan.topEdge)for(let i=1;i<plan.topEdge.length;i++)topLine.push(...plan.topEdge[i-1],...plan.topEdge[i]);
   for(const [i,g] of plan.solids.entries()){
    if(!problem){
     const obstacle=index.query(g).find(it=>SpatialIndex.overlap(g,it.g));
     if(obstacle)problem='第 '+(i+1)+' 块与对象 #'+(obstacle.id+1)+' 穿插，请改点位或尺寸。'
    }
    const name=g.fs[0].tex;
    if(!batches.has(name))batches.set(name,{name,lines:[],faces:[],uv:[],tex:material(name)});
    const {lines,faces,uv,tex}=batches.get(name);
    for(const {poly:p,axes:a} of g.fs){
     const u=a.slice(0,3),v=a.slice(4,7);
     for(let j=1;j<p.length-1;j++)for(const pt of [p[0],p[j],p[j+1]]){
      faces.push(...pt);uv.push((vec.dot(pt,u)/a[9]+a[3])/tex.w,1-(vec.dot(pt,v)/a[10]+a[7])/tex.h)
     }
     for(let j=0;j<p.length;j++){
      const a=p[j],b=p[(j+1)%p.length],k=a.findIndex((x,i)=>Math.abs(x-b[i])>1e-6);
      if(k>=0&&a[k]<b[k])lines.push(...a,...b)
     }
    }
   }
   geometry={batches:[...batches.values()],topLine}
  }catch(err){problem=err.message;plan=null}
 }
 function validate(){pointerError='';check();display();D.repaint()}
 function update(){hover=null;syncPoints();validate()}
 function enter(){
  if(panel.hidden){
   oldPlaceholder=UKSI18N.originalAttribute(b('prompt'),'placeholder')||'';oldPromptTitle=UKSI18N.originalAttribute(b('prompt'),'title')||'';
   wasExpanded=inspector.classList.contains('txExpanded');if(wasExpanded)b('txExpand').click();
   inspector.classList.add('pathEditing');panel.hidden=false;inspector.scrollTop=0;configure()
  }
  syncPoints();check();display()
 }
 function cancel(){
  const redrawing=!!editing;
  setClosed(false);
  editing=replacing=null;index=source=null;heights=[];pts=[];closed=false;current=-1;hover=stroke=null;pointerError='';past.length=future.length=0;syncHistory();
  if(D.active()){configure();update();if(redrawing)world3()}
 }
 function stop(){
  b('prompt').placeholder=oldPlaceholder;b('prompt').title=oldPromptTitle;
  panel.hidden=true;inspector.classList.remove('pathEditing');
  if(wasExpanded&&!inspector.classList.contains('txExpanded'))b('txExpand').click();
  source=index=null;linkedTop=blankTop()
 }
 function interrupt(){
  if(stroke){
   if(stroke.add){pts.pop();heights.pop()}else pts[current]=stroke.old;
   current=stroke.previous;stroke=null;update()
  }else leave()
 }
 function drop(i){
  if(i<0||i>=pts.length)return;
  heights.splice(i,1);pts.splice(i,1);current=Math.min(i,pts.length-1);update()
 }
 function undoPoint(){if(closed){setClosed(false);update()}else drop(pts.length-1)}
 function config(){return {pts,heights,closed,kind,params:presets[kind],mat,...(linked()?{linkedTop}:{})}}
 function record(ids=selIds){
  if(!ids.length)return null;
  const row=sceneMeta.constructions?.find(r=>r.members.includes(ids[0]));
  return row&&ids.every(i=>row.members.includes(i))?row:null
 }
 function validateRecord(row){
  if(!row||!sceneMeta.constructions?.includes(row)||row.members.some(i=>!C.ownerOK(items[i],row.binding))||
   C.fingerprint(row.members.map(i=>items[i].lines))!==row.fingerprint)bad('路径几何、材质或实体归属已改变，不能整体覆盖。请撤销修改或打开原工程。');
  if(row.members.some(i=>!visibleItem(items[i])))bad('请先显示完整构件，再编辑路径。');
  if(row.members.some(i=>Locked16.has(i)))bad('路径内有锁定对象，请先解锁再编辑整条路径。');
  // One brush per door. In-place replacement preserves partial group membership.
  if(row.binding==='bhop')return;
  const set=new Set(row.members);
  for(const g of sceneMeta.groups){
   const n=g.members.filter(id=>set.has(id)).length;
   if(n&&n!==set.size)bad('只有部分固体加入了分组。请先统一分组，再编辑路径。')
  }
 }
 function inspectLink(){
  const r=record();
  revisit.hidden=!!pts.length||!!editing||!r;
  const blocked=!r&&selIds.some(i=>unlinkedBhop165.has(items[i]?.lines));
  b('linkedPath').hidden=!r&&!blocked;b('pathEdit').parentElement.hidden=!!blocked;
  if(blocked)b('linkedPathName').textContent='Bhop 路径与当前几何或实体归属不一致。已保留各块，不能整排覆盖。请打开修改前的 UKS 工程。';
  if(r){
   b('linkedPathName').textContent=(r.binding==='bhop'?'Bhop 跳台':labels[r.kind])+' · '+r.pts.length+' 节点 · '+r.members.length+' 块';
   b('pathExtend').hidden=r.kind==='cliff'||r.closed
  }
 }
 function load(row,extend=false){
  if(stroke||D.active()&&(pts.length||editing))bad('请先确认或取消当前折线。');
  if(extend){if(!row||row.closed)bad('请先选择一条开放路径。')}
  else{
   validateRecord(row);
   // Verify the recipe only on demand, before the existing brushes are hidden.
   if(C.fingerprint(C.preview(row).blocks)!==row.fingerprint)
    bad('路径参数与现有固体不一致，已保留原件。可点“解除”后单独编辑。')
  }
  if(!D.active())directTool.open('path');
  const saved=C.normalize(row);
  if(!D.active())return;
  kind=extend?'cliff':saved.kind;pts=saved.pts;heights=saved.heights;current=0;closed=saved.closed;
  linkedTop=saved.linkedTop||blankTop();
  editing=extend?null:row;replacing=editing?new Set(row.members):null;
  source=index=null;past.length=future.length=0;
  if(extend){if(material('UKS_SHALE'))mat='UKS_SHALE'}
  else{presets[kind]=saved.params;mat=saved.mat}
  inspect();configure();update();world3();focus();inspector.scrollTop=0;
  msg(extend?'沿原路径加建岩壁，原构件保留。':'拖动节点或更改参数，确认后整体更新。Esc 放弃。')
 }
 function reopen(id){
  if(pts.length||stroke||editing)return false;
  const r=record([id]);if(!r)return false;
  load(r);return true
 }
 listen('pathEdit',()=>load(record()));
 listen('pathExtend',()=>load(record(),true));
 listen('pathDetach',()=>{
  const r=record();if(!r)bad('请先选择一个路径构件。');
  edit(()=>{
   const constructions=sceneMeta.constructions.filter(x=>x!==r);
   sceneMeta={...sceneMeta,constructions};if(!constructions.length)delete sceneMeta.constructions
  },'已解除路径关联，保留 '+r.members.length+' 块独立固体。Ctrl+Z 可恢复。')
 });
 function prompt(text){
  const explicit=C.requested(text);
  if(!explicit&&!(D.active()&&pts.length>=2))return false;
  if(stroke)bad('请先松开鼠标。');
  const saved=record(),draft=D.active()&&pts.length>=2;
  if(!draft&&D.active()&&(pts.length||editing))bad('请先补足两个路径点，或按 Esc 取消。');
  if(!draft&&!saved)bad('请按 5 在 3D 视口点出至少两个节点，或选中已有路径构件。');
  const baseKind=draft?kind:saved.kind;
  const next=C.text(text,baseKind,draft?presets:{...presets,[saved.kind]:saved.params});
  const extend=!draft&&next.kind==='cliff'&&baseKind!=='cliff';
  if((editing||!draft&&!extend)&&next.kind!==baseKind)
   bad(next.kind==='cliff'?'请先更新或取消这次编辑，退出折线工具后选中原件，点“沿线加岩壁”。':'编辑已有路径时需保留原构件类型。请先退出，再画一条新路径。');
  if(!draft)load(saved,extend);
  adjust(()=>{
   if(next.kind==='cliff'&&kind!=='cliff'&&mat==='KB_TILE'&&material('UKS_SHALE'))mat='UKS_SHALE';
   kind=next.kind;if(!wall())setClosed(false);
   presets[kind]=next.params;configure();update()
  });
  inspect();inspector.scrollTop=0;focus();
  msg(problem||'已在本地预览'+labels[kind]+'。可继续输入要求，Enter 确认建造。',!!problem);
  return true
 }
 function commit(){
  if(stroke||!D.active())return;
  validate();if(!plan||problem)return;
  const batch=plan.blocks,label=labels[kind],params=C.normalize(config()),r=editing;
  if(r&&kind!==r.kind)bad('构件类型已改变，请取消预览并重新选择原件。');
  if(r)validateRecord(r);
  edit(()=>{
   if(r?.binding==='bhop'){
    // The session-wide edit() cancels the draft before entering this callback.
    // Use the captured recipe and plan, not the now-cleared local draft state.
    r.members.forEach((id,i)=>B.change(items[id],batch[i]));
    selIds=r.members.slice();fi=-1
   }else if(r){
    const old=r.members.map(i=>items[i].lines),gone=new Set(old),w=doc[0],at=w.solids.findIndex(v=>gone.has(v));
    if(at<0)bad('构件发生变化，请重新选择。');
    w.solids=w.solids.filter(v=>!gone.has(v));w.solids.splice(at,0,...batch);
    for(const lines of batch)inheritTags(lines,old[0]);
    selIds=pickFrom(batch);fi=-1
   }else append(batch)
  },r?.binding==='bhop'?'已更新 '+batch.length+' 块 Bhop 跳台，逐块保留实体参数和分组。Ctrl+Z 可撤销整次更新。':
   (r?'已更新':'已沿折线建造 ')+batch.length+' 块'+label+'。按 Esc 退出工具，双击成品可重新编辑。',false,()=>{
    const row=C.record(r?.binding==='bhop'?{...params,binding:'bhop'}:params,selIds,batch);
    sceneMeta={...sceneMeta,constructions:[...(sceneMeta.constructions||[]),row]}
  });
  if(r)directTool.stop();
  inspect();focus()
 }
 const frame=z=>Surface112.frame(null,[0,0,z]);
 function place(e){
  const h=!pts.length&&!e.altKey&&D.hit(e);
  const z=pts.at(-1)?.[2]??(h?+h.point[2].toFixed(6):b('level').valueAsNumber);
  if(!Number.isFinite(z)||Math.abs(z)>4095)bad('请将起面设在 ±4095 u 以内。');
  const [x,y]=h?h.point:D.onPlane(e,frame(z));
  return bounded([snap(x),snap(y),z])
 }
 function bounded(p){
  if(!p.every(n=>Number.isFinite(n)&&Math.abs(n)<=4095))bad('超出 ±4095 u，请移回地图范围。');
  return p
 }
 function near(e){
  const p=loc(e,v3);let best=9,j=-1;
  for(const [i,q] of pts.entries()){
   if(new T.Vector3(...q).applyMatrix4(cam2.matrixWorldInverse).z>=-cam2.near)continue;
   const [x,y]=D.pixel(q),d=Math.hypot(p[0]-x,p[1]-y);
   if(d<best){best=d;j=i}
  }
  return j
 }
 function start(e){
  hover=null;pointerError='';
  const previous=current,i=near(e),prior=snapshot();
  try{
   if(i<0){
    if(closed)bad('先点「断开」，或选择节点后点「插点」。');
    if(pts.length>=64)bad('一条折线最多 64 点，请分段建造。');
   }
   const old=i<0?place(e):pts[i],f=frame(old[2]),zOnly=i>=0&&e.shiftKey;
   const base=zOnly?null:D.onPlane(e,f);
   const unit=-2*new T.Vector3(...old).applyMatrix4(cam2.matrixWorldInverse).z/(v3.clientHeight*cam2.projectionMatrix.elements[5]);
   if(i<0){pts.push(old);heights.push(0)}
   current=i<0?pts.length-1:i;
   stroke={old,previous,prior,add:i<0,start:loc(e,v3),f,base,zOnly,unit};
   update()
  }catch(err){pointerError=err.message;display();D.repaint()}
 }
 function dragPoint(e){
  const s=stroke,[x,y]=loc(e,v3),dy=y-s.start[1];let next=s.old.slice();
  try{
   if(Math.hypot(x-s.start[0],dy)>3){
    if(s.zOnly)next[2]+=snap(-dy*s.unit);
    else{
     const p=D.onPlane(e,s.f);
     for(let j=0;j<2;j++)next[j]+=snap(p[j]-s.base[j])
    }
   }
   bounded(next);
   if(!pointerError&&next.every((v,i)=>v===pts[current][i]))return;
   pts[current]=next;update()
  }catch(err){pointerError=err.message;display();D.repaint()}
 }
 function move(e){
  if(stroke){dragPoint(e);return}
  if(e.buttons)return;
  const i=near(e);
  try{
   const p=i>=0?pts[i]:closed?null:place(e);
   if(!pointerError&&hover?.i===i&&p&&hover.p?.every((x,j)=>x===p[j]))return;
   hover=p?{p,i}:null;pointerError=''
  }catch(err){hover=null;pointerError=err.message}
  display();D.repaint()
 }
 function leave(){
  if(!stroke&&(hover||pointerError)){hover=null;pointerError='';display();D.repaint()}
 }
 function finish(e){
  if(!stroke)return;
  dragPoint(e);
  if(pointerError){const note=pointerError;interrupt();msg(note,true);return}
  const prior=stroke.prior;stroke=null;remember(prior);display()
 }
 function key(e){
  const k=UKSPrefs.shortcut(e),mod=e.ctrlKey||e.metaKey;
  if(mod||e.altKey)return false;
  if(!['enter','backspace','delete'].includes(k))return false;
  e.preventDefault();if(!e.repeat){if(k==='enter')commit();else adjust(k==='backspace'?undoPoint:()=>drop(current))}
  return true
 }
 function segments(){
  const path=[];
  pts.forEach((p,i)=>{if(i)path.push(...pts[i-1],...p)});
  if(closed)path.push(...pts.at(-1),...pts[0]);
  else if(hover&&hover.i<0&&pts.length)path.push(...pts.at(-1),...hover.p);
  return path
 }
 function draw2(v,c){
  if(!pts.length)return;
  const [a,b]=v.ax,plot=ps=>{
   c.beginPath();
   for(let i=0;i<ps.length;i+=6){
    c.moveTo(...xy(v,[ps[i+a],ps[i+b]]));c.lineTo(...xy(v,[ps[i+3+a],ps[i+3+b]]))
   }
   c.stroke()
  };
  c.save();c.strokeStyle=problem?'#ec564d':uksLightCanvas()?'#0864bd':'#6bd6ff';
  if(geometry){
   c.save();c.globalAlpha=.55;for(const batch of geometry.batches)plot(batch.lines);
   c.globalAlpha=1;c.strokeStyle=problem?'#ec564d':'#d69322';c.lineWidth=2;plot(geometry.topLine);c.restore()
  }
  c.setLineDash([5,3]);c.lineWidth=1.6;plot(segments());c.setLineDash([]);
  pts.forEach((p,i)=>{
   const [x,y]=xy(v,[p[a],p[b]]);
   c.fillStyle=i===current?'#ffb84a':c.strokeStyle;c.fillRect(x-3,y-3,6,6)
  });
  c.restore()
 }
 function draw3(g){
  const p=hover?.p||pts[current],grid=p&&{f:frame(p[2]),a:p};
  const {lines,good}=surfaceTool.guides(g,grid),color=problem||pointerError?0xf35e54:good;
  for(const batch of geometry?.batches||[]){
   const geo=geom3(batch.faces);
   if(shaded&&!problem&&batch.name!=='SKY'){
    const map=new T.CanvasTexture(thumb(batch.tex));map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;
    geo.setAttribute('uv',new T.Float32BufferAttribute(batch.uv,2));geo.computeVertexNormals();
    g.add(new T.Mesh(geo,new T.MeshLambertMaterial({map,side:T.FrontSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1})))
   }else{
    const tint=batch.name==='SKY'&&!problem?0x6faeff:color;
    const m=new T.Mesh(geo,new T.MeshBasicMaterial({color:tint,transparent:true,opacity:.16,depthWrite:false,side:T.DoubleSide}));
    m.renderOrder=71;g.add(m);lines(batch.lines,tint,.85)
   }
  }
  if(geometry?.topLine.length)lines(geometry.topLine,problem?color:0xffb84a);
  function dots(ps,tint,size,order){
   if(!ps.length)return;
   const m=new T.Points(geom3(ps),new T.PointsMaterial({color:tint,size,sizeAttenuation:false,depthTest:false,depthWrite:false,transparent:true}));
   m.renderOrder=order;g.add(m)
  }
  lines(segments(),color);
  if(pts.length>1){
   const [a,h]=pts,dx=h[0]-a[0],dy=h[1]-a[1],length=Math.hypot(dx,dy);
   if(length>1){
    const s=Math.min(18,length/5)/length,p=a.map((v,j)=>v+(h[j]-v)*.42);
    const arrow=[-1,1].flatMap(sign=>[...p,p[0]-dx*s+sign*dy*s*.48,p[1]-dy*s-sign*dx*s*.48,p[2]-(h[2]-a[2])*s]);
    lines(arrow,0xffae38)
   }
  }
  dots(pts.flat(),color,9,76);
  if(current>=0)dots(pts[current],0xffb84a,11,77);
  if(hover)dots(hover.p,hover.i<0?color:0xffffff,7,78)
 }
 return {enter,cancel,stop,interrupt,start,move,finish,leave,key,draw3,draw2,
  materialChanged(previous){
   if(previous&&previous!==mat&&pts.length)remember({...snapshot(),mat:previous});
   validate()
  },travelDraft,inspect:inspectLink,prompt,reopen,get replacing(){return replacing},
  get historyState(){return editing||past.length||future.length?{undo:past.length,redo:future.length}:null},
  get pending(){return !!(editing||pts.length||future.length)}}
}
