// Path recipes live in the UKS project, never in GoldSrc keyvalues.
// An ordered recipe owns immutable world brushes or a complete run of
// single-brush descending doors. Entity properties stay solely on each door.
const Construction12=(()=>{
 'use strict';
 const labels={platform:'平台',pillar:'立柱',wall:'连续墙',cliff:'岩壁',road:'道路',stairs:'台阶',rail:'护栏',arcade:'连拱门'};
 const defaults={
  platform:{width:96,depth:96,height:24,spacing:192,rise:0,count:0,orient:true},
  pillar:{width:32,depth:32,height:144,spacing:128,rise:0,count:0,orient:true},
  wall:{width:16,height:128},
  road:{width:128,height:16},
  cliff:{side:'both',style:'layered',width:64,height:256,rightHeight:256,roughness:24,rightRoughness:24,clearance:80,spacing:128,seed:7,gap:0},
  stairs:{width:96,depth:32,rise:12,height:16},
  rail:{width:8,height:56,spacing:128,depth:6},
  arcade:{width:24,height:192,spacing:192,depth:32}
 };
 const fail=s=>{throw Error(s)},fingerprint=blocks=>LandscapeText.fingerprint(blocks);
 const validPoint=p=>Array.isArray(p)&&p.length===3&&[0,1,2].every(i=>Number.isFinite(p[i])&&Math.abs(p[i])<=4095);
 function normalize(x){
  if(!x||typeof x.kind!=='string'||!Object.hasOwn(defaults,x.kind)||typeof x.mat!=='string'||!Paint114.allowed(x.mat)||
     !Array.isArray(x.pts)||x.pts.length<2||x.pts.length>64||!Array.from(x.pts).every(validPoint))fail('路径点或材质无效，请检查参数。');
  const {kind,pts,mat}=x,closed=!!x.closed;
  const strip=kind==='wall'||kind==='road';
  if(closed&&(!strip||pts.length<3))fail('连续墙或道路至少需要三个节点才能闭合。');
  const heights=x.heights??pts.map(()=>0);
  if(!Array.isArray(heights)||heights.length!==pts.length||Array.from(heights).some(n=>!Number.isFinite(n)||Math.abs(n)>4096))fail('节点增高值无效。');
  const params={};
  for(const [key,def] of Object.entries(defaults[kind])){
   const v=x.params&&Object.hasOwn(x.params,key)?x.params[key]:def;
   if(typeof v!==typeof def||typeof v==='number'&&(!Number.isFinite(v)||Math.abs(v)>(key==='seed'?999999:8190))||
      key==='side'&&!['left','right','both'].includes(v)||key==='style'&&!['layered','broken','sheer'].includes(v))fail('建造参数无效，请检查数值和样式。');
   params[key]=v
  }
  if(x.binding!==undefined&&(x.binding!=='bhop'||kind!=='platform'))fail('只有整排平台可关联 Bhop 跳台。');
  const config={kind,closed,mat,pts:pts.map(p=>p.slice()),params,heights:heights.slice(),...(x.binding==='bhop'?{binding:'bhop'}:{})};
  if(x.linkedTop!==undefined){
   if(!strip)fail('只有连续墙和道路可以加建上层墙。');
   config.linkedTop=UKSTypedCore.linkedPath.normalize(x.linkedTop,closed,params.width,Paint114.allowed)
  }
  return config
 }
 function preview(x){
  const {kind,closed,mat,pts,params,heights,linkedTop}=normalize(x);
  const api=kind==='cliff'?Cliff12:['arcade','stairs','rail'].includes(kind)?Architecture12:Path114;
  if(Object.hasOwn(params,'count')){
   const n=params.count;
   if(!Number.isInteger(n)||n<0||n===1||n>256)fail('件数请填 2–256，填 0 则按中心间距布置。');
   if(n)params.spacing=pts.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p[0]-pts[i][0],p[1]-pts[i][1]),0)/(n-1)
  }
  const shape=kind==='road'?'wall':kind;
  const result=api.preview(closed?[...pts,pts[0]]:pts,{kind:shape,mat,...params,heights,linkedTop});
  if(!result.blocks.length||result.blocks.length>256)fail('一次建造需生成 1–256 块固体，请调整路径。');
  return result
 }
 function record(config,members,blocks){
  if(!Array.isArray(members)||!members.length||members.length>256||Array.from(members).some(n=>!Number.isInteger(n)||n<0)||members.length!==blocks.length||new Set(members).size!==members.length)fail('构件成员不完整。');
  return {...normalize(config),members:members.slice(),fingerprint:fingerprint(blocks)}
 }
 // Names, targets, sounds and custom keys do not disqualify an existing
 // single-brush door. Rebuilding never writes any of these properties.
 function isDoor(it){
  return !!(it?.ei>0&&!it.point&&it.cls==='func_door'&&it.e?.kv?.classname==='func_door'&&
   it.e.solids?.length===1&&it.lines&&it.e.solids[0]===it.lines&&KZ115.down(it.e.kv))
 }
 function ownerOK(it,binding){
  return binding==='bhop'?isDoor(it):!!(it&&it.ei===0&&it.lines)
 }
 // Keep an exact one-to-one mapping. No new door inherits a target, and
 // reducing the count cannot silently delete a configured entity.
 function checkBhop(row,items,plan){
  if(row?.kind!=='platform'||row.binding!=='bhop'||!row.members?.every(id=>isDoor(items[id]))||
    new Set(row.members.map(id=>items[id].e)).size!==row.members.length)
   fail('Bhop 需要每块对应一个独立下沉的 func_door。原实体已保留。');
  const n=row.members.length;
  if(plan.blocks.length!==n)fail('原有 '+n+' 块跳台，现在为 '+plan.blocks.length+' 块。请保持件数，避免丢失各块实体设置。');
  for(const [i,id] of row.members.entries()){
   const g=plan.solids[i],lip=Number(items[id].e.kv.lip),num='第 '+(i+1)+' 块跳台';
   if(!Number.isFinite(lip)||lip<=0)fail(num+'的 lip 无效。请先在实体属性里设置正值。');
   if(g.size[2]-lip<1-1e-6)fail(num+'的 lip 为 '+lip+' u。请加厚平台，至少留 1 u 下沉行程。');
   if(g.lo[2]-g.size[2]+lip< -4095-.001)fail(num+'下沉后会超出范围。请提高节点或减小平台高度。')
  }
 }
 function read(raw,items,reserved=[]){
  if(!Array.isArray(raw)||raw.length>22500)return [];
  const used=new Set(reserved),out=[];let refs=0;
  for(const r of raw){
   if(!Array.isArray(r?.members)||!r.members.length||r.members.length>256)continue;
   const ids=r.members;
   if((refs+=ids.length)>90000)break;
   if(ids.some(id=>!Number.isInteger(id)||id<0||!ownerOK(items[id],r.binding)||used.has(id))||new Set(ids).size!==ids.length)continue;
   try{
    const value=normalize(r),fp=fingerprint(ids.map(i=>items[i].lines));
    if(r.fingerprint!==fp)continue;
    out.push({...value,members:ids.slice(),fingerprint:fp});ids.forEach(id=>used.add(id))
   }catch{ /* Ignore invalid optional recipes; the MAP remains usable. */ }
  }
  return out
 }
 function remap(rows,previous,items){
  const owners=new Map(items.filter(it=>it.lines).map(it=>[it.lines,it]));
  return rows.flatMap(r=>{
   const next=r.members.map(id=>owners.get(previous[id]?.lines));
   if(next.some(it=>!it))return [];
   // Conversion may be made in reverse selection order. Follow the original
   // brush references in recipe order, never the entity array or selection.
   const bhop=r.kind==='platform'&&next.every(isDoor);
   if(!bhop&&(r.binding==='bhop'||next.some(it=>it.ei!==0)))return [];
   const {members,fingerprint,...settings}=r;
   return [{...settings,...(bhop?{binding:'bhop'}:{}),members:next.map(it=>it.id),fingerprint}]
  })
 }
 // Parse a bounded local language. Do not forward a path draft to an API.
 const requested=t=>/(?:这条|当前|沿着?|按|选中)(?:当前|选中|这条|的)*(?:折线|路径)|路径岩壁|折线建造/.test(t);
 function text(raw,initial='cliff',presets=defaults){
  if(typeof raw!=='string'||raw.length>1600)fail('路径指令过长。');
  let s=raw.normalize('NFKC').replace(/[\s，。,.、；;！!]/g,m=>m==='.'?m:'').replace(/([0-9])u/ig,'$1');
  const nouns=[['cliff',/岩壁|岩墙|崖壁|山壁/],['arcade',/连拱门|拱廊|连续拱门/],['stairs',/楼梯|台阶|阶梯/],['rail',/护栏|栏杆/],['wall',/连续墙|围墙/],['road',/道路|路面|公路/],['pillar',/立柱/],['platform',/平台|跳台/]];
  const matches=nouns.filter(([,re])=>re.test(s));
  if(matches.length>1)fail('一次只能调整一种路径构件。');
  const kind=matches[0]?.[0]||initial;
  if(!Object.hasOwn(defaults,kind))fail('请先选择路径构件。');
  if(matches.length)s=s.replace(matches[0][1],'');
  const params={...defaults[kind],...presets[kind]};
  let changed=matches.length>0;
  s=s.replace(/沿着?|按照?|这条|当前|选中的?|折线建造|路径|折线|生成|建造|添加|做出?|整体|偏向?|请|一条|一道|一个|只把|两边都|改为|改成|调整为|设置为|设为|变成|的/g,'');
  const cliff=kind==='cliff';
  const set=(k,v)=>{if(!Object.hasOwn(params,k))fail('当前类型无法调整此项，请检查指令。');params[k]=v;changed=true};
  if(cliff){
   s=s.replace(/两侧|双侧|两边|左右两侧/g,()=>{set('side','both');return ''});
   s=s.replace(/碎裂|破碎|层状|分层|峭壁|陡峭/g,m=>{set('style',/碎裂|破碎/.test(m)?'broken':/峭壁|陡峭/.test(m)?'sheer':'layered');return ''});
   s=s.replace(/(?:取消|去掉|关闭)(?:中间)?(?:开口|出口|通道|缺口)/g,()=>{set('gap',0);return ''});
   s=s.replace(/(?:在)?中间(?:留出?|开)?(?:一个)?(?:出口|通道|缺口|开口)(?:宽)?(\d+)?/g,(_,v)=>{set('gap',Number(v||128));return ''});
   s=s.replace(/(?:在)?中间(?:留出?|开)(\d+)(?:的)?(?:出口|通道|缺口|开口)/g,(_,v)=>{set('gap',+v);return ''});
   s=s.replace(/([左右])(?:侧|边)?(?:再)?(加高|降低|高|矮|低|平缓|起伏|粗糙)(?:度)?(一点|一些|\d+(?:\.\d+)?)?/g,(_,side,verb,v)=>{
    const key=/平缓|起伏|粗糙/.test(verb)?(side==='左'?'roughness':'rightRoughness'):(side==='左'?'height':'rightHeight');
    const relative=!v||/一/.test(v)||/加高|降低|矮|低|平缓/.test(verb);
    const n=v&&!/一/.test(v)?Number(v):key.toLowerCase().includes('rough')?8:32;
    set(key,relative?Math.max(0,params[key]+(/矮|降低|低|平缓/.test(verb)?-n:n)):n);return ''
   });
   s=s.replace(/(?:只在|只留|仅|只)?([左右])(?:侧|边)/g,(_,v)=>{set('side',v==='左'?'left':'right');return ''});
   s=s.replace(/(?:距离|离)?(?:路线|中心线)/g,'');
   s=s.replace(/换个?造型|换一批|换个?种子|再来一次/g,()=>{set('seed',(params.seed+1)%1000000);return ''});
  }
  const mapping={件数:'count',数量:'count',梯宽:'width',台座厚度:'height',柱宽:'width',栏高:'height',横杆厚度:'depth',墩宽:'width',拱墙厚度:'depth',跨度:'spacing',踏步深度:'depth',厚度:'width',高度:'height',高:'height',宽度:'width',宽:'width',厚:'width',基厚:'width',墙厚:'width',深:'depth',深度:'depth',步深:'depth',墙深:'depth',杆厚:'depth',每级升高:'rise',每件升降:'rise',升高:'rise',级高:'rise',间距:'spacing',柱距:'spacing',跨距:'spacing',岩段长度:'spacing',段长:'spacing',起伏:'roughness',粗糙度:'roughness',预留:'clearance',净空:'clearance',种子:'seed',开口:'gap',开口宽:'gap'};
  if(kind==='road')Object.assign(mapping,{路宽:'width',路厚:'height',厚度:'height',厚:'height'});
  const pat=new RegExp('('+Object.keys(mapping).sort((a,b)=>b.length-a.length).join('|')+')(-?[0-9]+(?:[.][0-9]+)?)','g');
  s=s.replace(pat,(_,label,value)=>{
   const k=mapping[label];set(k,+value);if(k==='spacing'&&Object.hasOwn(params,'count'))set('count',0);
   if(cliff&&k==='height')set('rightHeight',+value);
   if(cliff&&k==='roughness')set('rightRoughness',+value);
   return ''
  });
  if(!changed||s.replace(/[。.]$/,'').length)fail('未识别“'+(s.slice(0,20)||'路径参数')+'”。试试“沿这条路径两侧生成碎裂岩壁，高 256，预留 80”。');
  return {kind,params}
 }
 return {labels,defaults,preview,normalize,read,record,remap,ownerOK,checkBhop,text,requested,fingerprint}
})();
