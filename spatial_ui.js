// A spatial request is a local preview. Keep the scene snapshot out of project saves and API requests.
const SpaceUI=(()=>{
 const P=Spatial;
 const sideNames=[['auto','自动选侧'],['both','路线两侧'],['right','右侧  +X'],['left','左侧  −X'],['front','前方  +Y'],['back','后方  −Y']];
 const samples={wall:'岩壁，宽 128，高 128，厚 16，起伏 8',terrain:'地形，宽 256，深 192，高 128，起伏 48',arch:'拱门，宽 256，高 224，厚 48'};
 const zoneNames={pad:'所选台面',link:'跳台间通道',neighbor:'附近候选台面',spawn:'出生点或传送落点'};
 let retry=null;
 function check(plan,ctx){
  const hits=P.inspect(ctx,plan.items);
  const zones=hits.zones.filter(zone=>{
   if(zone.kind!=='pad'||!['stairs','platforms'].includes(plan.spec?.kind))return true;
   // Stairs may start flush with the selected edge. Still protect its full horizontal footprint.
   const g=zone.items[0].g,area={lo:[g.lo[0],g.lo[1],g.hi[2]],hi:[g.hi[0],g.hi[1],zone.g.hi[2]]};
   return plan.items.some(it=>SpatialIndex.overlap(it.g,area))
  });
  const badBoxes=hits.objects.map(i=>i.g).concat(zones.map(z=>z.g));
  const goodBoxes=plan.spatial?ctx.zones.filter(z=>z.kind==='pad'||z.kind==='link').slice(0,128).map(z=>z.g):[];
  const warnings=[];
  if(hits.objects.length)warnings.push('与固体 '+hits.objects.slice(0,4).map(i=>'#'+(i.id+1)).join('、')+(hits.objects.length>4?' 等':'')+' 相交');
  for(const [kind,name] of Object.entries(zoneNames)){
   const first=zones.find(z=>z.kind===kind);
   if(first)warnings.push('侵入'+name+' '+first.items.map(i=>'#'+(i.id+1)).join(' → ')+' 的净空')
  }
  return {blocked:!!warnings.length,warning:warnings.join('，'),goodBoxes,badBoxes}
 }
 function draw(v,g,plan){
  const [u,y]=v.ax,light=uksLightCanvas();
  g.save();g.setLineDash([5,4]);g.lineWidth=1.4;
  for(const [boxes,color] of [[plan.goodBoxes,light?'#007b94':'#4edcee'],[plan.badBoxes,light?'#b44913':'#ffab54']]){
   g.strokeStyle=color;g.fillStyle=color+'0c';
   for(const {lo,hi} of boxes){
    const [x,z]=xy(v,[lo[u],hi[y]]),w=(hi[u]-lo[u])*v.z,h=(hi[y]-lo[y])*v.z;
    g.fillRect(x,z,w,h);g.strokeRect(x,z,w,h)
   }
  }
  g.restore()
 }
 function lines(group,plan){
  for(const [boxes,color] of [[plan.goodBoxes,0x46d8ed],[plan.badBoxes,0xffa44e]]){
   if(!boxes.length)continue;
   const vs=[];
   for(const {lo,hi} of boxes){
    const corners=Array.from({length:8},(_,k)=>lo.map((n,i)=>k&(1<<i)?hi[i]:n));
    for(let k=0;k<8;k++)for(let mask of [1,2,4])if(!(k&mask))vs.push(...corners[k],...corners[k|mask])
   }
   group.add(new T.LineSegments(geom3(vs),new T.LineBasicMaterial({color,transparent:true,opacity:.68,depthTest:false,depthWrite:false})))
  }
 }
 function asText(req){return (req.fit?'沿选区 ':'')+req.text.replaceAll(',','，')}
 function build(req,opts){
  const ctx=P.context(items,selected(),opts.height,kzMode()),plan=P.place(ctx,req,mat,opts);
  const pl=plan.spatial.placements;
  const loc=pl.map(p=>P.labels[p.side]+' '+p.sideGap+' u'+(p.cross?'（侧移 '+(p.cross>0?'+':'')+p.cross+'）':'')).join(' / ');
  const title=plan.desc+'　·　'+loc;
  const detail=!kzMode()?'已检查周围固体、出生点与传送落点。':'已避开固体与保护区　·　所选台面 '+ctx.pads.length+' 个，附近候选 '+ctx.neighbors.length+' 个　·　上方净空 '+opts.height+' u';
  stagePlan(plan,title,detail,B.bounds([...selected(),...plan.items]),ctx);
  retry={text:asText(req),opts};
  b('spaceAdjust').hidden=false
 }
 function runText(text){
  const req=P.read(text,true),opts={...P.settings,...req.options};
  retry={text:asText(req),opts};
  build(req,opts)
 }
 function adjust(plan){
  if(!plan.spec||!Object.hasOwn(P.kinds,plan.spec.kind)||!selected().some(JumpLab.solid))return;
  const p=plan.spec;
  let text=P.kinds[p.kind]+'，宽 '+p.width+'，深 '+p.depth;
  if(p.kind!=='terrain'||p.targetHeight!=null)text+='，高 '+(p.targetHeight??p.height);
  if(p.kind!=='arch')text+='，起伏 '+p.amplitude+'，种子 '+p.seed;
  retry={text,opts:{...P.settings}};
  b('spaceAdjust').hidden=false
 }
 function bind(plan){
  const sp=plan.spatial;if(!sp||sp.variants)return;
  adjust({spec:{...sp.request.spec,width:sp.placements[0].width}});
  if(retry)retry.opts={...sp.options}
 }
 function sketch(canvas,ctx,side){
  const g=canvas.getContext('2d'),light=uksLightCanvas(),ink=light?'#40556b':'#abc0d4',accent=light?'#007c7a':'#6eebcc';
  g.setTransform(2,0,0,2,0,0);g.clearRect(0,0,224,106);
  const {bounds:a}=ctx,z=Math.min(130/Math.max(1,a.size[0]),56/Math.max(1,a.size[1]));
  const pt=p=>[112+(p[0]-a.center[0])*z,53-(p[1]-a.center[1])*z];
  g.lineWidth=1;g.strokeStyle=ink+'55';g.setLineDash([3,3]);g.strokeRect(42,20,140,66);g.setLineDash([]);
  for(const it of ctx.solids.slice(0,256)){
   const [x,y]=pt(it.g.center),w=Math.max(2,it.g.size[0]*z),h=Math.max(2,it.g.size[1]*z);
   g.fillStyle=accent+'38';g.fillRect(x-w/2,y-h/2,w,h);g.strokeStyle=accent;g.strokeRect(x-w/2,y-h/2,w,h)
  }
  const both=ctx.primary?['left','right']:['front','back'];
  g.textAlign='center';g.textBaseline='middle';g.font='12px sans-serif';
  for(const [k,t,x,y] of [['front','前 +Y',112,9],['back','后 −Y',112,97],['right','右 +X',204,53],['left','左 −X',20,53]]){
   const chosen=side==='both'?both.includes(k):side===k;
   g.fillStyle=chosen?accent:ink;g.fillText(UKSI18N.translate(t),x,y,y===53?36:136);
   if(chosen)g.fillRect(...(y===53?[x>112?183:38,30,3,46]:[69,y>53?85:18,86,3]))
  }
 }
 function open(useRetry=false){
  const ctx=P.context(items,selected(),128,kzMode()),initial=useRetry&&retry?retry:null;
  const opts=initial?.opts||P.settings;
  const control=(n,k)=>{n.id='bspace'+k;return n};
  const distance=(k,min,val)=>{
   const n=control(el('input'),k);n.type='number';n.min=min;n.max=512;n.step=1;n.value=val;return n
  };
  const text=control(el('input'),'Text'),side=control(options10(sideNames,opts.side),'Side'),
   gap=distance('Gap',0,opts.gap),height=distance('Height',72,opts.height);
  text.maxLength=1600;
  if(initial?.text)UKSI18N.example(text,initial.text,UKSCommands.describe);
  else UKSI18N.example(text,ctx.pads.length>1?'沿选区生成岩壁，高 256，起伏 64':samples.wall);
  const card=el('div',null,'spaceCard'),summary=el('div',null,'spaceSummary'),map=el('canvas');
  map.width=448;map.height=212;map.setAttribute('aria-label','选区俯视图，世界坐标方向');map.setAttribute('role','img');
  const dims=ctx.bounds.size.map(round).join(' × ');
  summary.append(el('strong',ctx.solids.length?'选中 '+ctx.solids.length+' 个固体　·　'+dims+' u':'还没有选中固体'),
   el('span',!kzMode()?'已选实心物体 '+ctx.solids.length+' 块':'水平顶面 '+ctx.pads.length+' 个　·　附近候选台面 '+ctx.neighbors.length+' 个'),
   el('small',ctx.ignored?'请取消选择点实体、触发区和非实心对象。':ctx.solids.length?'两侧按选区长轴 '+names[ctx.primary]+' 布置在'+(ctx.primary?'左、右':'前、后')+'。方向与相机无关。':'返回三视图，按住 Shift 依次多选固体。'));
  card.append(summary,map);side.onchange=()=>sketch(map,ctx,side.value);side.onchange();
  const presets=row10(el('small','填入示例'),...Object.entries(samples).map(([k,t])=>wbtn(P.kinds[k],()=>{UKSI18N.example(text,t);text.focus()})),
   wbtn('双侧岩壁',()=>{UKSI18N.example(text,'沿选区生成岩壁，高 256，起伏 64');side.value='both';side.onchange();text.focus()}));
  const panel=wrap10(card,presets,lab10('构件描述',text),row10(lab10('放置方位',side),lab10('水平预留（u）',gap),lab10('上方净空（u）',height)),
   el('small','描述里的方位和预留值优先。仅移动新构件，找不到位置会保留原图。静态检查后仍需进游戏测试。'));
  panel.classList.add('spacePanel');
  panel.oninput=()=>{b('error').textContent=''};
  function run(){
   const local=UKSCommands.build(UKSI18N.exampleSource(text));
   if(LandscapeText.requested(local)){
    const parsed=LandscapeText.read(local);
    const current={side:side.value,gap:gap.valueAsNumber,height:height.valueAsNumber,...parsed.explicit};
    if(/(?:向|往)[左右前后]|[+-][XY]/i.test(local))bad('空间建造会按方位朝向选区。请去掉文字里的朝向要求。');
    const parts=[local.trim()];
    if(!parsed.explicit.side)parts.push(P.labels[current.side]);
    if(parsed.explicit.gap==null)parts.push('预留 '+current.gap);
    if(parsed.explicit.height==null)parts.push('净空 '+current.height);
    const line=parts.join('，');
    LandUI.runText(line,true);
    UKSI18N.example(b('prompt'),line,UKSCommands.describe);b('prompt').setSelectionRange(0,0);b('prompt').scrollLeft=0;
    return
   }
   const req=P.read(local,true),current={side:side.value,gap:gap.valueAsNumber,height:height.valueAsNumber,...req.options};
   UKSI18N.example(text,asText(req),UKSCommands.describe);side.value=current.side;side.onchange();gap.value=current.gap;height.value=current.height;
   // Preserve an explicit width. The two-sided preset without one spans the selection.
   if(current.side==='both'&&req.spec.kind==='wall'&&!/宽|width/i.test(req.text))req.fit=true;
   build(req,current);
   b('error').textContent='';
   UKSI18N.example(b('prompt'),asText(req)+'，'+P.labels[current.side]+'，预留 '+current.gap+'，净空 '+current.height,UKSCommands.describe);
   b('prompt').setSelectionRange(0,0);b('prompt').scrollLeft=0
  }
  popup('空间建造',kzMode()?'在本机检查周围固体和落脚净空，预览后再决定是否加入地图。':'在本机检查周围固体、出生点和传送落点，预览后再决定是否加入地图。',[['取消'],['预览位置',run]],[panel]);wide10();
  b('actions').lastElementChild.id='bspaceRun';
  text.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229){e.preventDefault();b('spaceRun').click()}}
 }
 listen('spatial',()=>open());
 listen('spaceAdjust',()=>open(true));
 return {draw,lines,check,runText,adjust,bind,canRetry:()=>!!retry,clear:()=>{retry=null}}
})();
