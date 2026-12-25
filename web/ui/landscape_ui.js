// The workshop owns its draft and stroke history. Only a confirmed plan reaches the document.
const LandUI=(()=>{
 'use strict';
 const L=Landscape,LT=LandscapeText,P=Spatial;
 const types=Object.entries(L.profiles),modes=[['orbit','旋转查看'],['raise','抬高'],['lower','压低'],['flatten','整平'],['smooth','平滑'],['restore','还原']];
 const sides=[['center','居中'],['auto','自动选侧'],['both','路线两侧'],['left','左侧 −X'],['right','右侧 +X'],['front','前方 +Y'],['back','后方 −Y']];
 const directions=[['+X','沿 +X'],['-X','沿 −X'],['+Y','沿 +Y'],['-Y','沿 −Y']];
 const safe=t=>typeof t==='string'&&!!material(t)&&t!==S.MARK&&!/^(?:!|SKY$|CLIP$|ORIGIN$|HINT$|SKIP$|NULL$|AAATRIGGER$)/i.test(t);
 const texture=()=>safe(mat)&&mat!=='KB_TILE'?mat:'UKS_SHALE';
 const clone=s=>({...s,edits:{...s.edits}});
 let retry=null;
 function clear(){retry=null;b('prompt').removeAttribute('title');b('landAdjust').hidden=true}
 function record(){
  if(!selIds.length||!sceneMeta.landscapes?.length)return;
  const row=sceneMeta.landscapes.find(r=>r.members.includes(selIds[0]));
  if(row){const ids=new Set(row.members);if(selIds.every(i=>ids.has(i)))return row}
 }
 function inspect(){
  const r=record();b('landEdit').hidden=!r;
  if(r)b('landEdit').textContent='重新塑形　·　'+L.profiles[r.spec.profile]+'　'+r.members.length+' 块'
 }
 function validate(row){
  if(!sceneMeta.landscapes?.includes(row)||row.members.some(i=>!items[i]||items[i].ei||!visibleItem(items[i]))||
    LT.fingerprint(row.members.map(i=>items[i].lines))!==row.fingerprint)bad('请显示完整地形并重新选择。已单独修改的固体不能被整组覆盖。');
  const ids=new Set(row.members);
  for(const g of sceneMeta.groups){
   const size=g.members.filter(i=>ids.has(i)).length;
   if(size&&size<row.members.length)bad('这组地形只有部分固体加入了分组。请先统一组成员，避免重新塑形打散分组。')
  }
 }
 // Draw the actual outer surface. Internal triangular prism edges would obscure the relief.
 function ghost(group,plan){
  const fill=[],line=[],skirt=[],accent=[];
  for(const [index,it] of plan.items.entries()){
   const surface=RefineUI.targeted(plan,index)?accent:fill;
   const poly=it.g.fs[0].poly;
   for(let i=1;i<poly.length-1;i++)surface.push(...poly[0],...poly[i],...poly[i+1]);
   for(let i=0;i<poly.length;i++)line.push(...poly[i],...poly[(i+1)%poly.length]);
   for(const f of it.g.fs.slice(1)){
    const p=f.poly;for(let i=1;i<p.length-1;i++)skirt.push(...p[0],...p[i],...p[i+1])
   }
  }
  for(const [vs,color,opacity] of [[skirt,0x8064ad,.9],[fill,0xbb98fa,1],[accent,0xe1c5ff,1]]){
   if(!vs.length)continue;
   const geo=geom3(vs);geo.computeVertexNormals();
   group.add(new T.Mesh(geo,new T.MeshLambertMaterial({color,opacity,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1})))
  }
  group.add(new T.LineSegments(geom3(line),new T.LineBasicMaterial({color:0xe7d6ff,transparent:true,opacity:.54})))
 }
 function runText(text,fromDialog=false){
  const req=LT.read(text),spec=clone(req.spec);
  const draft={spec,opts:req.opts,fit:req.fit,flat:req.flat,level:Number(b('level').value),texture:texture(),anchors:selIds.slice()};
  if(!fromDialog)retry=draft;
  if(req.needsSelection&&!draft.anchors.length)bad('请先在三视图选中作为参考的固体，或去掉选区和方位要求。');
  previewDraft(draft)
 }
 function previewDraft(draft){
  const {opts,texture:top,level,replace}=draft,spec=clone(draft.spec),anchors=draft.anchors.map(id=>items[id]);
  if(replace)validate(replace);
  if(!safe(top)||spec.sideMat&&!safe(spec.sideMat))bad('请选择材质库中的常规纹理。工具纹理不能作为地形表面。');
  if(anchors.some(i=>!i||!JumpLab.solid(i)))bad('请只选实心跳台或固体作为参考，或者取消选择后从起面建造。');
  const replacing=replace?new Set(replace.members):null,list=replace?items.filter(i=>!replacing.has(i.id)):items;
  const ctx=P.context(list,anchors,opts.height,kzMode()),spatial=opts.side!=='center';
  let plan;
  if(spatial){
   const req={spec,options:opts,fit:!!draft.fit};
   plan=draft.variants?RefinePlan.pair(ctx,draft.variants,top):P.place(ctx,req,top,opts);
   spec.width=plan.spatial.placements[0].width
  }else plan=L.make(spec,anchors,level,top);
  const f=plan.field||L.field(spec);
  if(plan.items.length+list.length>45000)bad('加入地形后物体超过 45000 个，请增大网格边长。');
  const locations=plan.spatial?.placements.map(p=>P.labels[p.side]+' '+p.sideGap+' u').join(' / ');
  const title=(replace?'替换整组 · ':'')+L.profiles[spec.profile]+'　·　'+plan.blocks.length+' 个 Brush　·　'+(locations||B.bounds(plan.items).size.map(round).join(' × ')+' u');
  const pad=draft.flat,detail=(pad?'中心平台 '+pad.width+' × '+pad.depth+' u，高 '+pad.height+' u　·　':'')+'网格 '+f.nx+' × '+f.ny+'　·　种子 '+spec.seed+'　·　手绘 '+Object.keys(spec.edits).length+' 点　·　'+top+(spatial?'　·　已通过空间检查':'');
  const landscape={...draft,spec,opts:{...opts},anchors:[...draft.anchors],fit:false};
  stagePlan({...plan,landscape,replacing},title,detail,B.bounds([...plan.items,...anchors]),ctx);
  retry=landscape;b('landAdjust').hidden=false;
  if(replace&&!pending.blocked)b('accept').textContent='替换整组地形'
 }
 function apply(plan){
  const d=plan.landscape,r=d.replace;
  if(r)validate(r);
  const anchors=d.anchors.map(k=>items[k].lines);
  const message=(r?'已替换整组地形':'已加入'+L.profiles[d.spec.profile])+' · '+plan.blocks.length+' 个 Brush。选中一块可重新塑形，Ctrl+Z 整批撤销。';
  edit(()=>{
   if(r){
    const refs=r.members.map(i=>items[i].lines),gone=new Set(refs),world=doc[0];
    const at=world.solids.findIndex(v=>gone.has(v));
    world.solids=world.solids.filter(v=>!gone.has(v));world.solids.splice(at,0,...plan.blocks);
    for(const v of plan.blocks)inheritTags(v,refs[0]);
    selIds=pickFrom(plan.blocks);fi=-1
   }else append(plan.blocks)
  },message,false,()=>{
   const index=new Map(items.map(it=>[it.lines,it.id]));
   const row={spec:clone(d.spec),texture:d.texture,opts:{...d.opts},level:d.level,
    ...(d.variants?{variants:d.variants}:{}),anchors:anchors.map(line=>index.get(line)),members:plan.blocks.map(x=>index.get(x)),fingerprint:LT.fingerprint(plan.blocks)};
   sceneMeta={...sceneMeta,landscapes:[...(sceneMeta.landscapes||[]),row]}
  })
 }
 function open(source=null,which=null){
  const fresh=!source,hasSelection=selIds.length>0;
  const anchorBox=B.bounds((source?.anchors||selIds).map(n=>items[n]));
  const longSide=Math.max(anchorBox.size[0],anchorBox.size[1]);
  const autoWidth=Math.min(3072,Math.max(128,Math.ceil(longSide/8)*8));
  const base=fresh?{spec:hasSelection?{...L.defaults('layered'),width:selIds.length>1?autoWidth:192,height:selIds.length>1?256:160,depth:24,amplitude:32,step:64}:L.defaults(),
   opts:{...P.settings,side:hasSelection?(selIds.length>1?'both':'auto'):'center'},level:Number(b('level').value),texture:texture(),anchors:selIds.slice()}:source;
  const replace=base.replace;
  if(replace)validate(replace);
  const keys=base.variants?Object.keys(base.variants):[],split=keys.length>0;
  if(split&&(keys.length!==2||keys.some(k=>!['left','right','front','back'].includes(k)||!base.variants[k]?.spec||base.variants[k].opts?.side!==k)))bad('两侧地形记录不完整，请重新生成。');
  const active=which||keys[0],initial=split?base.variants[active]:base;
  const s=clone(initial.spec),ctrl={},id=(name,node)=>{node.id='bland'+name;ctrl[name]=node;return node};
  const select=(key,rows,val)=>id(key,options10(rows,val));
  const number=(key,val,min,max)=>{const n=id(key,el('input'));n.type='number';n.min=min;n.max=max;n.step=1;n.value=val;return n};
  const button=(name,label,fn,cls='')=>id(name,wbtn(label,fn,cls));
  const group=(cls,...nodes)=>{const div=el('div',null,cls);div.append(...nodes);return div};
  const label=(name,n)=>lab10(name,n);
  const profile=select('Profile',types,s.profile),width=number('Width',s.width,64,3072),depth=number('Depth',s.depth,8,2048),height=number('Height',s.height,16,2048);
  const step=number('Step',s.step,32,256),amp=number('Amplitude',s.amplitude,0,640),seed=number('Seed',s.seed,0,999999);
  const side=select('Side',sides,initial.opts.side),gap=number('Gap',initial.opts.gap,0,512),air=number('Air',base.opts.height,72,512),dir=select('Direction',directions,s.direction);
  const depthBox=label('进深',depth),brush=select('Brush',modes,'orbit'),radius=number('Radius',1,0,4),power=number('Strength',24,1,2048),target=number('Target',Math.min(112,s.height),8,2048);
  const map=group('landMap',id('Canvas',el('canvas'))),canvas=ctrl.Canvas;canvas.setAttribute('aria-label','地形形状预览和笔刷编辑区');
  const count=el('strong'),hint=el('small'),tip=el('span'),point=el('span'),zone=el('small'),warn=el('div',null,'landWarning');
  const mats=texNames().filter(safe).map(t=>[t,t]),top=select('Top',mats,base.texture),beneath=select('Back',[['','与表面相同'],...mats],s.sideMat||'');
  const swatches=[];
  function materialSlot(name,n){
   const icon=el('canvas');icon.width=icon.height=36;
   swatches.push(()=>{const t=material(n.value||top.value);if(t)icon.getContext('2d').drawImage(thumb(t),0,0,36,36)});
   return group('landMaterial',icon,label(name,n))
  }
  const surface=materialSlot('表面贴图',top),back=materialSlot('侧面及背面',beneath);
  let field=L.field(s),undo=[],redo=[],before=null,view,valid=true,activeSpec=s;
  const undoButton=button('Undo','撤销笔触',()=>travel(true)),redoButton=button('Redo','重做',()=>travel(false));
  const reset=button('Reset','清空笔触',()=>{if(!Object.keys(field.edits).length)return;before={...field.edits};field=L.field({...activeSpec,edits:{}});finish();update()});
  const random=button('Random','换种子',()=>{seed.value=(+seed.value+1+Math.floor(Math.random()*999998))%1000000;update()});
  const painter=group('landTools',label('查看与塑形',brush),label('半径 / 格',radius),label('力度 / u',power),label('整平值 / u',target));
  const info=group('landInfo',count,point);
  const left=group('landLeft',info,map,group('landRow landStatus',tip,undoButton,redoButton,reset),painter,hint);
  const right=group('landRight',group('landHead',el('strong','地貌参数'),el('small','尺寸单位 u')),
   group('landMain',label('地貌',profile),label('种子',seed),random),
   group('landTrip',label('宽度',width),depthBox,label('高度',height)),
   group('landTrip',label('网格边长',step),label('起伏',amp),label('宽度方向',dir)),
   group('landPair',surface,back),
   group('landHead',el('strong','放置位置'),zone),
   group('landPlace',label('参考方位',side),label('水平预留',gap),label('上方净空',air)));
  const panel=group('landPanel',left,right);
  if(split){
   side.disabled=true;
   const other=keys.find(k=>k!==active);
   const swap=button('Switch','切到'+P.labels[other],()=>{
    b('modal').addEventListener('close',()=>guard(()=>open(base,other)),{once:true});b('modal').close()
   });
   swap.title='切换侧面会放弃面板中尚未预览的更改。';
   right.prepend(group('landHead',el('strong','正在修改'+P.labels[active]),el('small','切换前请先预览更改'),swap));
  }
  function controls(){
   const mode=brush.value,painting=mode!=='orbit',spatial=side.value!=='center',wall=field.kind==='wall';
   radius.disabled=!painting;power.disabled=!['raise','lower'].includes(mode);target.disabled=mode!=='flatten';target.max=field.max;
   gap.disabled=air.disabled=!spatial;dir.disabled=spatial;
   depth.min=wall?8:64;depth.max=wall?1024:2048;
   depthBox.firstChild.textContent=wall?'基厚':'进深';
   zone.textContent=base.anchors.length?'参考 '+base.anchors.length+' 个固体':'起面 Z = '+base.level;
   hint.textContent=painting?(wall?'正面绘制厚度':'俯视绘制高程')+'，橙点为手绘点。切回“旋转查看”检查形状。':'左键拖动旋转。选“整平”可刷出落脚台面。示意色表示高低。';
   tip.textContent=painting?(wall?'正面绘制':'俯视绘制'):'三维示意';
   const has=Object.keys(field.edits).length>0;
   undoButton.disabled=!undo.length;redoButton.disabled=!redo.length;reset.disabled=!has;
   count.textContent=field.nx+' × '+field.ny+' 格 · '+L.cells(field).length+' 个 Brush';
   point.textContent='手绘 '+Object.keys(field.edits).length+' 点';
   swatches.forEach(fn=>fn())
  }
  function redraw(){controls();view.draw(field,brush.value,+radius.value)}
  function finish(){
   if(before&&JSON.stringify(before)!==JSON.stringify(field.edits)){
    undo.push(before);if(undo.length>64)undo.shift();redo=[]
   }
   before=null;redraw()
  }
  function travel(back){
   const from=back?undo:redo,to=back?redo:undo;if(!from.length)return;
   const next=L.field({...activeSpec,edits:from[from.length-1]});
   to.push({...field.edits});from.pop();field=next;update()
  }
  function values(){
   return {...L.defaults(profile.value),width:width.valueAsNumber,depth:depth.valueAsNumber,
    height:height.valueAsNumber,step:step.valueAsNumber,amplitude:amp.valueAsNumber,seed:seed.valueAsNumber,
    direction:dir.value,...(beneath.value?{sideMat:beneath.value}:{})}
  }
  function update(){
   valid=false;warn.textContent='';b('error').textContent='';
   try{
    const spec=values(),next=L.field(spec);
    const changed=next.nx!==field.nx||next.ny!==field.ny||next.kind!==field.kind;
    if(changed&&Object.keys(field.edits).length)bad('网格行列或地形类别已变化。请先清空笔触，或恢复之前的尺寸。');
    const data=L.field({...spec,edits:field.edits});
    if(!Number.isInteger(base.level)||Math.abs(base.level)>4095)bad('起面已超出编辑范围，请填入 −4095 到 4095 之间的整数。');
    if(changed||field.max!==data.max){undo=[];redo=[]}
    activeSpec=spec;field=data;
    if(side.value!=='center'&&!base.anchors.length)bad('请先选中实心固体作为参考，或改用“居中”。');
    if(side.value!=='center'&&(!Number.isInteger(gap.valueAsNumber)||+gap.value<0||+gap.value>512||!Number.isInteger(air.valueAsNumber)||+air.value<72||+air.value>512))
     bad('水平预留为 0–512 u，上方净空为 72–512 u。');
    if(!safe(top.value))bad('请选择有效的地形表面贴图。');
    valid=true
   }catch(e){warn.textContent=e.message}
   b('landRun').disabled=!valid;redraw()
  }
  function run(){
   update();if(!valid)bad(warn.textContent);
   const d={...base,flat:null,spec:{...activeSpec,edits:{...field.edits}},fit:false,texture:top.value,
    opts:{side:side.value,gap:side.value==='center'?64:+gap.value,height:side.value==='center'?128:+air.value}};
   if(split){
    const variants={};
    for(const k of keys){
     const part=k===active?d:base.variants[k];
     variants[k]={spec:clone(part.spec),opts:{...part.opts,side:k,height:d.opts.height}}
    }
    d.variants=variants;d.spec=variants[keys[0]].spec;d.opts={...variants[keys[0]].opts,side:'both'}
   }
   previewDraft(d);
   UKSI18N.example(b('prompt'),LT.describe(d.spec,d.opts),UKSCommands.describe);b('prompt').setSelectionRange(0,0);b('prompt').scrollLeft=0;
   pending.workshopText=b('prompt').value;
   if(d.spec.edits&&Object.keys(d.spec.edits).length||d.replace||d.spec.sideMat||d.texture!==texture())
    b('prompt').title='底栏文字只描述基础造型。要保留手绘点、贴图与替换目标，请使用“调整地形”。'
  }
  popup(replace?'重新塑形　·　整组替换':'地形工坊',replace?'将更新原地形的 '+replace.members.length+' 个固体。应用前仍可放弃，原工程保持不变。':'用种子生成地貌，再用笔刷修改局部。预览通过后可加入地图。',[['取消'],[replace?'预览替换':'预览到地图',run]],[panel,warn]);
  if(split)b('desc').textContent='两侧独立塑形。表面贴图和净空对两侧生效。切换前请先预览要保留的更改。';
  const modal=b('modal');modal.classList.add('landDialog');b('actions').lastElementChild.id='blandRun';
  view=LandView.create(canvas,{
   begin(){before={...field.edits};b('error').textContent=''},
   dab(i,j){
    if(!valid)return;
    try{if(L.paint(field,brush.value,i,j,radius.valueAsNumber,power.valueAsNumber,target.valueAsNumber))view.draw(field,brush.value,+radius.value)}
    catch(e){b('error').textContent=e.message}
   },
   end:finish,
   hover(i,j){point.textContent=i==null?'手绘 '+Object.keys(field.edits).length+' 点':'网格 '+i+', '+j+' · '+(field.kind==='wall'?'厚度 ':'高度 ')+field.h[j*(field.nx+1)+i]+' u'}
  });
  profile.onchange=()=>{
   const def=L.defaults(profile.value);
   if(def.kind!==activeSpec.kind){depth.value=def.depth;height.value=def.height;amp.value=def.amplitude}
   update()
  };
  for(const n of [width,depth,height,step,amp,seed,air,gap])n.oninput=update;
  for(const n of [top,beneath,dir,side])n.onchange=update;
  brush.onchange=redraw;radius.oninput=redraw;
  const key=e=>{if((e.ctrlKey||e.metaKey)&&['z','y'].includes(UKSPrefs.shortcut(e))&&e.target.tagName!=='INPUT'){
   e.preventDefault();e.stopPropagation();guard(()=>travel(UKSPrefs.shortcut(e)==='z'&&!e.shiftKey))
  }};
  modal.addEventListener('keydown',key);
  modal.addEventListener('close',()=>{modal.removeEventListener('keydown',key);modal.classList.remove('landDialog');view.dispose()},{once:true});
  update()
 }
 listen('landscape',()=>open());
 listen('landAdjust',()=>open(retry));
 listen('landEdit',()=>{const row=record();if(!row)bad('请先选中地形中的一个固体。');open({...row,replace:row})});
 return {inspect,clear,runText,apply,ghost,record,previewDraft,bind(d){retry=d;b('landAdjust').hidden=false},canRetry:()=>!!retry}
})();
