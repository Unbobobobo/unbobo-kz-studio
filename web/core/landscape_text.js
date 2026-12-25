// Profile words extend the existing local grammar. Ordinary construction and KZ route
// commands keep their original semantics. Numeric and spatial checks are shared.
const LandscapeText=(()=>{
 'use strict';
 const L=Landscape,P=Spatial,fail=m=>{throw Error(m)};
 const profiles=[
  ['layered',/(?:层状|分层|层叠|层理|沉积)(?:的)?(?:岩壁|山壁|石壁|岩墙|崖壁|悬崖)/],
  ['broken',/(?:碎裂|破碎|断裂|碎石|裂纹)(?:的)?(?:岩壁|山壁|石壁|岩墙|崖壁|悬崖)/],
  ['ridge',/山脊|山岭|山梁|山峦|山脉/],['valley',/峡谷(?!岩壁|石壁|山壁)|山谷|河谷/],
  ['mesa',/平顶山(?:体)?|台地|高原/],['hills',/丘陵|起伏山丘|山丘/],
  ['peak',/山峰|山岳|尖峰|独峰|高山|(?<!平顶)山体/]
 ];
 const wallRE=/岩壁|山壁|石壁|岩墙|崖壁|悬崖/;
 function requested(text){
  // Existing full-route descriptions can contain a terrain noun as scenery.
  if(/(?:BHOP|SLIDE|CLIMB|连跳|攀爬|滑坡|综合)/i.test(text)&&/(?:[0-9零一二两三四五六七八九十]+)\s*(?:个?跳台|跳|连跳|个?平台)/.test(text)&&!/(?:选中|选区)/.test(text))return false;
  return profiles.some(([,r])=>r.test(text))||/网格|格距|细分间距|低精度|中精度|高精度/.test(text)&&(/地形|山坡/.test(text)||wallRE.test(text))
 }
 // A landing must include complete cells. Snap outwards and report the resulting
 // minimum rectangle, so an author never gets less usable width than requested.
 function landing(spec,width,depth,height){
  if(spec.kind!=='terrain')fail('落脚平台需要水平地形。岩壁请另建跳台。');
  const f=L.field(spec);
  if(![width,depth].every(n=>Number.isInteger(n)&&n>0)||width>spec.width||depth>spec.depth)
   fail('平台尺寸必须为正整数，并且不能大于地形范围。');
  if(!Number.isInteger(height)||height<f.min||height>f.max)fail('平台高度需在 '+f.min+' 和 '+f.max+' u 之间。');
  function span(axis,size){
   const mid=axis.at(-1)/2;
   return [axis.findLastIndex(x=>x<=mid-size/2),axis.findIndex(x=>x>=mid+size/2)]
  }
  const [left,right]=span(f.xs,width),[bottom,top]=span(f.ys,depth);
  for(let i=left;i<=right;i++)for(let j=bottom;j<=top;j++)f.edits[j*(f.nx+1)+i]=height;
  return {edits:f.edits,pad:{width:f.xs[right]-f.xs[left],depth:f.ys[top]-f.ys[bottom],height}}
 }
 function read(text){
  if(!requested(text))return null;
  let s=Wish.normalize(text).replace(/最高(?:点)?(?=\s*\d)/g,'高').replace(/(?<!\d)(?:1|一)(?:座|条|片|道|段|堵|面|组)(?=[\u4e00-\u9fff])/g,'')
   .replace(/(?:自然|不规则|陡峭|大型|小型)的/g,m=>m.slice(0,-1));
  if(!s||s.length>1600||/[@;\n]/.test(s))fail('每次制作一组地形。请移除 @ 偏移或多行指令。');
  if(/(?:不要|不用|取消|禁止|不做|删除|替换|挖孔|挖洞|切割|平移|修改|改成|改为)(?!挡)/.test(s))
   fail('这里只生成新地形。请只描述需要的造型和尺寸，已有地形请从对象属性点“重新塑形”。');
  let pad=null,padZ=null;
  const dimensions=/(?:在)?(?:山顶|顶部|中间|中央|中心|正中)?\s*(?:留出|保留|留|做出|做|建造|加一个|加|放置|设置)?\s*(?:1个|一个|一块|1块)?\s*(?:落脚平台|落脚区|平台|平地|平顶)?\s*(\d+)\s*[xX×*]\s*(\d+)\s*(?:u|单位)?\s*(?:的)?\s*(?:落脚平台|落脚区|平台|平地|平顶)?/g;
  s=s.replace(dimensions,(full,x,y)=>{
   if(!/(?:平台|落脚区|平地|平顶)/.test(full))return full;
   if(pad)fail('一次只设置一处中心平台。更多落脚点可用整平笔刷绘制。');
   pad=[+x,+y];return ' '
  });
  if(pad)s=s.replace(/(?:平台高度?|平台高程|台面高程|落脚高度?)\s*(?:为|是|:|=)?\s*([+-]?\d+(?:\.\d+)?)\s*(?:u\b|单位)?/gi,(_,z)=>{
   if(padZ!==null&&padZ!==+z)fail('平台高度有多个值，请保留一个。');
   padZ=+z;return ' '
  });
  const found=profiles.filter(([,re])=>re.test(s));
  if(found.length>1)fail('一次只生成一种地貌，请分开描述。');
  const key=found[0]?.[0]||(wallRE.test(s)?'broken':'peak'),spec=L.defaults(key);
  let step=null;
  const setStep=n=>{if(step!==null&&n!==step)fail('指定了不同的网格边长，请保留一个数值。');step=n;return ' '};
  s=s.replace(/(?:网格(?:尺寸|边长|大小)?|格距|细分间距)\s*(?:为|是|=|:)?\s*([+-]?\d+(?:\.\d+)?)\s*(?:个?单位|u\b)?/gi,(_,n)=>setStep(+n))
     .replace(/([低中高])精度/g,(_,c)=>setStep({低:160,中:96,高:48}[c]));
  if(found.length){
   const noun=found[0][1],type=spec.kind==='wall'?'岩壁':'地形';
   s=s.replace(noun,'☷').replace(/☷(?:型|风格)?(?:的)?(?:地形|山体)?/g,type);
   if(spec.kind==='wall')s=s.replace(/基厚/g,'厚')
  }else if(spec.kind==='wall')s=s.replace(wallRE,'岩壁');
  s=s.replace(/(?:创建|生成|添加|建造|做|造|放置)\s*(?:1个|一个)(?=地形|岩壁)/g,'生成')
     .replace(/(?:加上|加|放)(?=地形|岩壁)/g,'生成');
  const spatial=P.requested(s),request=spatial?P.read(s,true):null;
  const parsed=request?request.spec:Wish.parse(s),plain=request?.text||s;
  if(parsed.kind!==spec.kind)fail('地貌和构件类型不一致，请一次描述一种地形。');
  for(const [name,re] of [['width',/宽|width/i],['height',/高|height/i],['depth',/厚|深|depth|thickness/i],['amplitude',/起伏|振幅|amplitude/i],['seed',/种子|seed/i]])
   if(re.test(plain))spec[name]=parsed[name];
  if(step!==null)spec.step=step;
  spec.direction=parsed.direction;
  const opts={...P.settings,side:spatial?'auto':'center',...request?.options};
  L.field(spec);
  let flat=null;
  if(pad){
   const result=landing(spec,...pad,padZ??spec.height);
   spec.edits=result.edits;flat=result.pad
  }
  return {spec,opts,flat,explicit:request?.options||{},fit:!!request?.fit,needsSelection:spatial||/选区|选中|所选/.test(text)}
 }
 function describe(spec,opts){
  const label=L.profiles[spec.profile],wall=spec.kind==='wall',dir={'+X':'向右','-X':'向左','+Y':'向前','-Y':'向后'};
  const place=opts.side==='center'?dir[spec.direction]:P.labels[opts.side];
  return [place+'生成'+label,'宽 '+spec.width,(wall?'厚 ':'深 ')+spec.depth,'高 '+spec.height,
   '起伏 '+spec.amplitude,'网格 '+spec.step,'种子 '+spec.seed,...(opts.side==='center'?[]:['预留 '+opts.gap,'净空 '+opts.height])].join('，')
 }
 // Store only the minimum information needed for a later rebuild in a UKS document.
 // Geometry references are re-indexed after edits. Partially edited components are detached.
 function remap(records,oldItems,newItems){
  if(!records?.length)return [];
  const table=new Map(newItems.map(i=>[i.lines||i.e,i.id]));
  const id=k=>{const it=oldItems[k];return it?table.get(it.lines||it.e):undefined};
  return records.flatMap(row=>{
   const members=row.members.map(id),anchors=row.anchors.map(id);
   if([...members,...anchors].some(k=>k===undefined)||members.some(k=>newItems[k]?.ei!==0))return [];
   return [{...row,members,anchors}]
  })
 }
 function records(raw,size){
  if(!Array.isArray(raw)||raw.length>22500)return [];
  const used=new Set(),rows=[];
  let references=0;
  for(const r of raw){
   if(!r||!Array.isArray(r.members)||!Array.isArray(r.anchors)||!r.members.length||r.members.length>2048)continue;
   if((references+=r.members.length+r.anchors.length)>500000)break;
   const ids=r.members.concat(r.anchors);
   if(ids.some(k=>!Number.isInteger(k)||k<0||k>=size)||new Set(ids).size!==ids.length||r.members.some(k=>used.has(k)))continue;
   if(typeof r.spec?.profile!=='string'||!Object.hasOwn(L.profiles,r.spec.profile)||typeof r.texture!=='string'||!Number.isInteger(r.level)||Math.abs(r.level)>4095||
      !r.opts||typeof r.opts.side!=='string'||r.opts.side!=='center'&&!Object.hasOwn(P.labels,r.opts.side)||!Number.isInteger(r.opts.height)||r.opts.height<72||r.opts.height>512||
      !Number.isInteger(r.opts.gap)||r.opts.gap<0||r.opts.gap>512||typeof r.fingerprint!=='string')continue;
   r.members.forEach(k=>used.add(k));rows.push(r)
  }
  return rows
 }
 function fingerprint(blocks){
  // Detect externally modified MAP text, including face materials and UV changes.
  let a=0x811c9dc5,b=0xb5297a4d;
  for(const block of blocks)for(const line of block)for(let i=0;i<=line.length;i++){
   const x=i===line.length?10:line.charCodeAt(i);
   a=Math.imul(a^x,16777619);b=Math.imul(b+x,0x1b873593)^(b>>>15)
  }
  return blocks.length+'-'+(a>>>0).toString(16)+'-'+(b>>>0).toString(16)
 }
 return {requested,read,describe,landing,remap,records,fingerprint}
})();
