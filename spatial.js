// Compute offsets against a read-only snapshot. Only new, local geometry is moved.
const Spatial=(()=>{
 'use strict';
 const B=Build,J=JumpLab,X=SpatialIndex,fail=message=>{throw Error(message)};
 const labels={right:'右侧',left:'左侧',front:'前方',back:'后方',auto:'自动选侧',both:'路线两侧'};
 const kinds={wall:'岩壁',arch:'拱门',terrain:'地形'};
 const sides={right:[0,1,'-Y'],left:[0,-1,'+Y'],front:[1,1,'+X'],back:[1,-1,'-X']};
 const settings={side:'auto',gap:64,height:128};
 const bound=(n,lo,hi,label)=>{
  if(!Number.isInteger(n)||n<lo||n>hi)fail(label+'应为 '+lo+' 到 '+hi+' 之间的整数。');
  return n
 };
 const round=x=>+x.toFixed(4);
 function requested(text){
  return /岩壁|山壁|石壁|山体|峭壁|崖|岩墙|地形|山坡|拱门|拱形门|拱桥门|\b(?:rock|cliff|terrain|arch)\b/i.test(text)&&
   /避开|避让|绕开|别挡|不挡|不要挡|预留|留出|净空|(?:离|距)(?:跳台|平台|台面|选区|路线)|沿\s*(?:着|选区|选中|所选|路线|平台|跳台)|两侧|两边|两旁|左右各|右侧|右边|左侧|左边|前方|后方|前面|后面|自动选侧|自动找位|旁边|保护路线|保护落点|靠右|靠左/.test(text)
 }
 // Spatial qualifiers are consumed before the single-component parser sees the remaining words.
 function read(text,force=false){
  if(!force&&!requested(text))return null;
  let s=Wish.normalize(text)
   .replace(/(?:我)?所选(?:中的?)?|我选中的?/g,'选中')
   .replace(/自动(?=生成|放置|建造)|峡谷(?=岩壁|石壁|山壁)/g,'')
   .replace(/放(?=一面|一段|一座|一堵|一片|1座|1段|1个)/g,'放置')
   .replace(/给(?=选中|选区|跳台|路线|平台|台面|已有|当前)/g,'')
   .replace(/(?<!添)加(?!上|高|厚|宽|深|速)/g,'添加')
   .replace(/(?:预留|留出)(?:玩家的?)?(?:跳跃|落脚|站立)?空间(?!\s*(?:为|:|=)?\s*[+-]?\d)/g,'保护落脚点');
  if(!s||/[@;\n]/.test(s))fail('空间建造一次放置一种构件。请删去 @ 坐标或多行描述。');
  const options={},put=(k,v)=>{
   if(Object.hasOwn(options,k)&&options[k]!==v)fail('发现互相冲突的位置或净空要求，请保留一组参数。');
   options[k]=v
  };
  const along=/沿|两侧|两边|两旁|左右各/.test(s);
  if(/(?:生成|创建|建造|放置|添加|再做|再加|新建|连上|接上)\s*(?:\d+\s*个?)?(?:跳台|平台)|(?:岩壁|山壁|地形|拱门)\s*[,、和与]\s*(?:跳台|平台)(?!\s*(?:旁|边|左|右|上方|前|后))/.test(s))
   fail('空间建造只在已有选区旁放置一种构件。请先建好跳台，再选中它们布置场景。');
  if(/(?:不要|不需要|不用|取消|关闭)(?:自动)?(?:避开|避让|保护|预留|建造|生成)/.test(s))
   fail('空间建造会保护选区。请只写要建造的构件和位置。');
  s=s.replace(/(?:上方净空|垂直净空|净空高(?:度)?|净空|保护高度|上方预留)\s*(?:为|:|=)?\s*([+-]?\d+(?:\.\d+)?)\s*(?:个?单位|u\b)?/gi,(_,n)=>{put('height',+n);return ' '})
    .replace(/(?:水平预留|预留(?:距离|空间|间距)?|留出|(?:离|距)(?:选区|跳台|平台|台面|路线)|间距|净距|退让)\s*(?:至少|最少|为|:|=)?\s*([+-]?\d+(?:\.\d+)?)\s*(?:个?单位|u\b)?\s*(?:的)?(?:水平空间|空间|距离|间隙)?/gi,(_,n)=>{put('gap',+n);return ' '})
    .replace(/(?:左右|前后)?两(?:侧|边|旁)|左右各|右侧|右边|靠右|左侧|左边|靠左|前方|前面|后方|后面|自动选侧|自动找位|旁边/g,word=>{
     if(/前后两/.test(word))fail('“两侧”按选区长轴判断。指定单侧时请用前方、后方、左侧或右侧。');
     put('side',/两|左右各/.test(word)?'both':/右/.test(word)?'right':/左/.test(word)?'left':/前/.test(word)?'front':/后/.test(word)?'back':'auto');
     return ' '
    });
  s=s.replace(/(?:自动)?(?:避开|避让|绕开|别挡住?|不(?:要)?挡住?|保护|保留)\s*(?:所有|已有|现有|当前|原有|我)?(?:的)?(?:玩家(?:的)?(?:跳跃的?)?)?(?:跳跃区域|落脚点|落脚区|落点|跳台|路线|跳跃空间|选区|通道|平台|障碍物|墙壁|固体|机关|实体)?/g,' ')
    .replace(/(?:沿着|沿|在|以|从)?(?:这段|这条|这些|当前|已有|已)?(?:选中的?|选区的?)?(?:这段|这条|这些)?(?:KZ\s*)?(?:路线|跳台|平台|台面|固体|落脚点|落点|物体|方块)(?:的|旁)?/gi,' ')
    .replace(/(?:沿着|沿|在|以|从)?(?:当前|已)?(?:选中的?|选区的?)/g,' ')
    .replace(/(?:在|沿着|沿|各自|各|分别|安全|位置|侧边|摆放|一面|一段|一片|一座|一道|一组|一堵|两面|两组)/g,' ').trim();
  if(/(?:向|往)[前后左右]|[+-][xy]/i.test(s))fail('空间建造按所在侧自动朝向选区。请用“右侧”等位置词。');
  if(/(?:两个|2个|2面|2组)/.test(s)&&options.side==='both')s=s.replace(/(?:两个|2个|2面|2组)/g,' ');
  if(!s)fail('请描述要放置的岩壁、地形或拱门。');
  const spec=Wish.parse(s);
  if(!Object.hasOwn(kinds,spec.kind))fail('空间建造只放置岩壁、地形或拱门。跳台与台阶请在底栏按原始尺寸建造。');
  return {text:s.replace(/^[,\s]+|[,\s]+$/g,'').replace(/\s{2,}/g,' '),spec,options,fit:along&&spec.kind==='wall'&&!/宽|width/i.test(s)}
 }
 function box(lo,hi){
  return {lo,hi,center:lo.map((n,j)=>(n+hi[j])/2),size:lo.map((n,j)=>hi[j]-n)}
 }
 const shifted=(g,d)=>box(Studio.add(g.lo,d),Studio.add(g.hi,d));
 const expanded=(g,margin)=>box(g.lo.map(n=>n-margin),g.hi.map(n=>n+margin));
 const horizontal=it=>J.solid(it)&&it.g.fs.some(f=>f.n[2]>.999999&&f.poly.length>=3&&f.poly.every(q=>Math.abs(q[2]-it.g.hi[2])<.01));
 function candidate(it){
  const [x,y,z]=it.g.size;
  return horizontal(it)&&x>=12&&y>=12&&x<=512&&y<=512&&
   (/^func_(?:door|plat|train)$/.test(it.cls)||it.cls==='worldspawn'&&z<=96&&x<=320&&y<=320)
 }
 const protectedPoint=it=>it.point&&/^(?:info_player_start|info_player_deathmatch|info_teleport_destination)$/.test(it.cls);
 const parts=new WeakMap();
 function index(items){
  if(!parts.has(items))parts.set(items,X.create(items));
  return parts.get(items)
 }
 function context(items,selection,height=128,kzEnhanced=true){
  bound(height,72,512,'上方净空');
  const solids=selection.filter(J.solid),bounds=B.bounds(solids),primary=bounds.size[0]>=bounds.size[1]?0:1;
  const tree=index(items),region=expanded(bounds,1024),near=solids.length?tree.query(region):[];
  const ids=new Set(solids.map(it=>it.id)),pads=kzEnhanced?solids.filter(horizontal):[];
  const neighbors=kzEnhanced?near.filter(i=>!ids.has(i.id)&&candidate(i)):[];
  const zones=[],spawn=[];
  function protect(kind,lo,hi,items){
   zones.push({id:zones.length,g:box(lo,hi),kind,items})
  }
  function top(it,kind){
   const {lo,hi}=it.g;
   protect(kind,[lo[0]-16,lo[1]-16,hi[2]],[hi[0]+16,hi[1]+16,hi[2]+height],[it])
  }
  pads.forEach(i=>top(i,'pad'));
  neighbors.forEach(i=>top(i,'neighbor'));
  // The path follows explicit selection order. Use a conservative prism for each span.
  for(let k=1;k<pads.length;k++){
   const a=pads[k-1],b=pads[k],p=a.g.center,q=b.g.center;
   protect('link',[Math.min(p[0],q[0])-16,Math.min(p[1],q[1])-16,Math.min(a.g.hi[2],b.g.hi[2])],
    [Math.max(p[0],q[0])+16,Math.max(p[1],q[1])+16,Math.max(a.g.hi[2],b.g.hi[2])+height],[a,b])
  }
  for(const i of items)if(protectedPoint(i)){
   const [x,y,z]=i.g.center;
   protect('spawn',[x-16,y-16,z-36],[x+16,y+16,z+Math.max(36,height-36)],[i]);spawn.push(i)
  }
  const guards=X.create(zones,()=>true),nearIDs=new Set(near.map(it=>it.id));
  return {tree,bounds,solids,primary,kzEnhanced,ignored:selection.length-solids.length,pads,near,nearIDs,neighbors,zones,guards,spawn,height,items}
 }
 // Extra candidate tops outside the selection neighbourhood are queried near the *new*
 // geometry as well, so large terrain cannot silently cover a more distant platform.
 function inspect(ctx,proposed,offset=[0,0,0],limit=12,extra=true){
  const objects=ctx.tree.hits(proposed,offset,limit),zones=[],seen=new Set();
  if(objects.length&&limit===1)return {objects,zones,blocked:true};
  const nearIDs=ctx.nearIDs;
  for(const item of proposed){
   const region=shifted(item.g,offset);
   for(const zone of ctx.guards.query(region)){
    if(!seen.has(zone)&&X.overlap(item.g,zone.g,offset)){
     seen.add(zone);zones.push(zone);if(zones.length>=limit)break
    }
   }
   if(zones.length>=limit)break;
   if(extra&&ctx.kzEnhanced){
    const below=box([region.lo[0]-16,region.lo[1]-16,region.lo[2]-ctx.height],[region.hi[0]+16,region.hi[1]+16,region.hi[2]]);
    for(const it of ctx.tree.query(below))if(!nearIDs.has(it.id)&&!seen.has(it)&&candidate(it)){
     const z=it.g.hi[2],q=box([it.g.lo[0]-16,it.g.lo[1]-16,z],[it.g.hi[0]+16,it.g.hi[1]+16,z+ctx.height]);
     if(X.overlap(item.g,q,offset)){
      seen.add(it);zones.push({kind:'neighbor',g:q,items:[it]});if(zones.length>=limit)break
     }
    }
    if(zones.length>=limit)break
   }
  }
  return {objects,zones,blocked:!!(objects.length||zones.length)}
 }
 // Detect a solid partition between the anchor and an otherwise free position.
 function partition(ctx,newBox,u,sign){
  const v=1-u,from=ctx.bounds,edge=sign>0?from.hi[u]:from.lo[u],dest=sign>0?newBox.lo[u]:newBox.hi[u];
  const z=newBox.lo[2]+Math.min(32,newBox.size[2]/2);
  const p=[0,0,z],q=[0,0,z];p[u]=edge;q[u]=dest;p[v]=q[v]=Math.max(newBox.lo[v],Math.min(newBox.hi[v],from.center[v]));
  const bounds=box(p.map((n,j)=>Math.min(n,q[j])-.02),p.map((n,j)=>Math.max(n,q[j])+.02));
  let nearest=null;
  for(const it of ctx.tree.query(bounds)){
   let enter=0,exit=1;
   for(const face of it.g.fs){
    const t=face.d-SolidKit.dot(p,face.n),dv=(dest-edge)*face.n[u];
    if(Math.abs(dv)<1e-8){
     if(t<=1e-6){exit=-1;break}
     continue
    }
    if(dv>0)exit=Math.min(exit,t/dv);else enter=Math.max(enter,t/dv);
    if(enter>=exit-1e-6)break
   }
   if(enter>=exit-1e-6)continue;
   const distance=round(Math.abs(dest-edge)*enter);
   if(!nearest||distance<nearest.distance)nearest={id:it.id,distance}
  }
  return nearest
 }
 function place(ctx,request,mat,override={}){
  if(!ctx.solids.length)fail('请先选中一个或多个跳台或实心固体，再使用空间建造。');
  if(ctx.ignored)fail('选区包含点实体、触发区或非实心对象，请只选择作为参考的跳台或固体。');
  const {spec}=request,opts={...settings,...request.options,...override};
  const {side}=opts,gap=bound(opts.gap,0,512,'水平预留');
  if(ctx.height!==opts.height)fail('上方净空已更改，请重新读取选区。');
  if(!Object.hasOwn(labels,side)||!Object.hasOwn(kinds,spec.kind))fail('不支持的空间布置方式。');
  const lane=ctx.primary===0?['front','back']:['right','left'];
  const choices=side==='both'?lane:side==='auto'?[...lane,...Object.keys(sides).filter(k=>!lane.includes(k))]:[side];
  const failures=[],results=[],cache=new Map(),anchor=ctx.bounds;
  const addFail=(which,note)=>{if(!failures.some(x=>x.side===which))failures.push({side:which,note})};
  function attempt(which){
   const [u,sign,direction]=sides[which],v=1-u;
   // Cover fractional selection bounds even once the wall centre snaps to integer coordinates.
   const width=request.fit?Math.max(128,Math.ceil((anchor.size[v]+2*Math.abs(anchor.center[v]-Math.round(anchor.center[v]))-1e-6)/8)*8):spec.width;
   if(width>3072){addFail(which,'跨度超过 3072 u，请分段选择或明确指定宽度');return}
   const key=direction+width;
   if(!cache.has(key))cache.set(key,(spec.profile?Landscape:PlanGeometry).make({...spec,width,direction},[],0,mat));
   const original=cache.get(key),bounds=B.bounds(original.items);
   const start=sign>0?anchor.hi[u]-bounds.lo[u]:anchor.lo[u]-bounds.hi[u];
   const center=anchor.center[v]-bounds.center[v];
   const base=Math.round(Math.min(...ctx.solids.map(it=>it.g.hi[2])));
   const slack=Math.floor(Math.min(192,bounds.size[v]*.44)/16)*16;
   const lateral=[0];
   if(!request.fit)for(let n=16;n<=slack;n+=16)lateral.push(n,-n);
   // Try nearby grid offsets first. Never change size, shrink the gap, or switch an explicit side.
   const probes=[];
   for(let away=0;away<=384;away+=16)for(const cross of lateral)
    probes.push({away,cross,score:away+Math.abs(cross)});
   probes.sort((a,b)=>a.score-b.score);
   let tries=0;const blockedCross=new Set();
   for(const {away,cross,score} of probes){
    if(blockedCross.has(cross))continue;
    const delta=[0,0,base];delta[v]=Math.round(center+cross);
    delta[u]=sign*Math.ceil(sign*start+gap+away-1e-6);
    const rect=shifted(bounds,delta);
    if([...rect.lo,...rect.hi].some(x=>Math.abs(x)>4095+1e-6)){addFail(which,'超出 ±4095 u 编辑边界');continue}
    tries++;
    const barrier=partition(ctx,rect,u,sign);
    if(barrier){blockedCross.add(cross);addFail(which,'被固体 #'+(barrier.id+1)+' 隔开（距选区约 '+barrier.distance+' u）');continue}
    const hit=inspect(ctx,original.items,delta,1,false);
    if(hit.blocked){
     const cause=hit.objects[0]||hit.zones[0].items[0];
     addFail(which,(hit.objects.length?'碰到固体 #':'占用净空 #')+(cause.id+1));continue
    }
    if(inspect(ctx,original.items,delta,1,true).blocked){addFail(which,'侵入附近跳台净空');continue}
    return {side:which,offset:delta,sideGap:round(sign>0?rect.lo[u]-anchor.hi[u]:anchor.lo[u]-rect.hi[u]),cross,score,tries,original,width}
   }
  }
  for(const which of choices){
   const result=attempt(which);
   if(result)results.push(result);
   if(side==='auto'&&result?.score===0)break
  }
  if(!results.length||side==='both'&&results.length!==2){
   const why=failures.map(f=>labels[f.side]+f.note).join('，');
   fail('没有满足条件的'+(side==='both'?'双侧':'')+'位置。'+why+'。请缩小构件、减少预留或更换侧面。')
  }
  if(side==='auto'){results.sort((a,b)=>a.score-b.score);results.length=1}
  const placements=[],blocks=[];
  for(const {original,score,...info} of results){
   const solids=original.blocks.slice(),draft=[{kv:{classname:'worldspawn'},solids}];
   B.move(B.flatten(draft),info.offset);
   placements.push({...info,count:solids.length,...(spec.profile?{direction:sides[info.side][2]}:{})});blocks.push(...solids)
  }
  const preview=B.flatten([{kv:{classname:'worldspawn'},solids:blocks}]);
  if(inspect(ctx,preview,undefined,1).blocked)fail('最终几何与净空冲突，请更换位置或增大预留。');
  return {blocks,items:preview,desc:kinds[spec.kind]+' · '+blocks.length+' 个 Brush',
   spatial:{placements,options:opts,request,protected:ctx.pads.length,neighbors:ctx.neighbors.length,nearby:ctx.near.length,links:Math.max(0,ctx.pads.length-1)}}
 }
 return {requested,read,context,inspect,place,labels,kinds,settings}
})();
