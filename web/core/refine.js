// Local follow-ups are parsed in full before a preview can change. No document or
// editor state is read here. Targets and translations are resolved by the caller.
const Refine=(()=>{
 'use strict';
 const fail=message=>{throw Error(message)};
 const labels={width:'宽度',depth:'进深',height:'高度',amplitude:'起伏',seed:'种子',step:'网格边长',count:'数量',
  rise:'每跳或每级升降',gap:'净距',thickness:'厚度',clearance:'水平预留',air:'上方净空',
  dx:'左右位移',dy:'前后位移',dz:'垂直位移',stagger:'排列',profile:'地貌',side:'方位',direction:'方向'};
 const bounds={width:[8,3072],depth:[4,2048],height:[8,2048],amplitude:[0,640],seed:[0,999999],step:[32,256],
  count:[1,40],rise:[-128,128],gap:[0,512],thickness:[4,512],clearance:[0,512],air:[72,512],
  dx:[-8190,8190],dy:[-8190,8190],dz:[-8190,8190]};
 const sides={'左侧':'left','左边':'left','右侧':'right','右边':'right','前方':'front','前面':'front','后方':'back','后面':'back',
  '两边':'both','两侧':'both','双侧':'both','自动选侧':'auto','自动':'auto'};
 const profiles={'山峰':'peak','山脊':'ridge','丘陵':'hills','台地':'mesa','平顶山':'mesa','山谷':'valley','峡谷':'valley',
  '层状岩壁':'layered','分层岩壁':'layered','碎裂岩壁':'broken','破碎岩壁':'broken'};
 const dirs={'左':'-X','右':'+X','前':'+Y','后':'-Y'};
 const subject=/^(?:它们|它|这些|这几[块个]|这组|这1组|这批|这个|当前|上次|刚才|刚刚|上1个|上1组|上组|原来|所选中|已选中|选中|选区|所选|预览中|已有|生成的|做的|的)*(?:层状岩壁|碎裂岩壁|破碎岩壁|分层岩壁|岩壁|岩墙|山壁|石壁|墙体|墙壁|墙|山体|地形|山峰|山脊|丘陵|平顶山|台地|峡谷|山谷|拱门|台阶|阶梯|楼梯|跳台|平台|跳板|板子|构件|普通固体|固体|物体|预览|方案)?(?:的)?/;
 const fields=[
  ['air',/^(?:上方净空|垂直净空|净空高度|净空|保护高度|上方预留)/],
  ['clearance',/^(?:水平预留|预留(?:距离|空间|间距)?|退让距离)/],
  ['gap',/^(?:净距|间距|间隔|跳距|距离)/],['count',/^(?:数量|个数|级数|阶数|跳数)/],
  ['rise',/^(?:每(?:1)?(?:个|块)?(?:跳台|台阶|跳|级|阶|步|台|块)(?:的)?(?:高差|落差|升降量?|高度?)?|高差|升降量|落差)/],
  ['step',/^(?:网格(?:尺寸|边长|大小)?|格距|细分间距)/],['amplitude',/^(?:起伏(?:幅度)?|振幅)/],
  ['seed',/^(?:随机种子|种子)/],['width',/^(?:外框宽|台宽|板宽|总宽|宽度?)/],
  ['depth',/^(?:进深|踏步深|深度?)/],['height',/^(?:外框高|总高|高度?)/],['thickness',/^(?:基厚|板厚|厚度?)/]
 ];
 // These operations have a single local interpretation, including when entered
 // in the main prompt with an online planning engine selected.
 function selectionRequest(text){
  const s=String(text??'').normalize('NFKC').replace(/\s+/g,'');
  return /复制|挖空|掏空|(?:顶面|顶部|上表面).*(?:对齐|齐平)|(?:对齐|齐平).*(?:顶面|顶部|上表面)/.test(s)||
   /(?:加厚|增厚|变厚|减薄|变薄)/.test(s)&&!/生成|新建|建造|创建|放置/.test(s)
 }
 function requested(text){
  const s=String(text??'').normalize('NFKC').replace(/\s+/g,'')
   .replace(/第[零〇一二两三四五六七八九十百千\d]+(?:跳|台|块)?(?:后|处)?(?:向)?[左右]转/g,'');
  if(!s)return false;
  if(selectionRequest(s))return true;
  if(/^(?:(?:只|仅)(?:改|选|要)?|先改)?(?:左侧|右侧|前方|后方|全部|两侧)(?:的?岩壁)?[。！!]*$/.test(s))return true;
  if(/修改|调到|调成|改[成到为回]|换[成为到]|变[成为]|移动(?!板|台)|平移|挪|移到|[上下左右前后]移|移除|删除|删掉|去掉|复制|缩放|旋转|翻转|拉伸|改一下|只改|压低|下压|调整为|放到|移至|保持(?:其[它他]|别的)|第[零〇一二两三四五六七八九十百千\d]+|换.{0,6}种子|再(?:往|向|加|减|多|少|升|降|抬|调|宽|窄|厚|薄|高|矮|低|深|浅|大|小)|加[高宽厚深](?!山)|增[加宽厚]|拉大|调低|提高|减[少小薄]|调[高低宽窄大小]|缩[短小窄]|扩大|变[宽窄高低厚薄深浅]|[高低矮宽窄厚薄深浅大少小]一?点/.test(s))return true;
  if(/^(?:请|帮我|给我|把|将|只把|只将|仅把|仅将|仅改|调整|全部|整体|全都|所有|上次|刚才|刚刚|这些|这组|这个|再|继续|换|改|加(?=(?:上)?[零〇一二两三四五六七八九十百千\d]+(?:个|级|阶|跳|台|块|步|$))|减少|减|往[上下]|向[上下]|抬高|抬升|升高|降低|下降|下调|上调|调低|调高|放低)/.test(s.replace(/^(?:请|帮我|给我)+/,'')))return true;
  if(/^(?:数量|个数|级数|阶数|跳数)(?:再)?(?:多|少|调|设|为|是|[+-]|[0-9])/.test(s))return true;
  // A fresh component or route may itself specify per-step rise, width or gap.
  if(/跳台|平台|台阶|阶梯|楼梯|岩壁|山壁|山峰|地形|山脊|山谷|拱门|山体|丘陵|台地|峡谷|岩墙|石壁|山坡|悬崖|跳板|板子|\d+(?:个|级|块|跳|阶)|攀爬|滑坡|连跳|综合|bhop|slide|climb|生成|建造|创建|放置|做|造|搭建|新建|添加/i.test(s))return false;
  return fields.some(([,re])=>re.test(s))||/^(?:交错|直排|直线|取消交错|不交错|等高|齐平|向[前后左右]|往[左右前后]|方向|排列)/.test(s)
 }
 function normalize(text){
  // Keep 两侧 and 一点 intact. Convert only number tokens, including both ends
  // of a range. Whitespace between two digits must never concatenate two values.
  return String(text).normalize('NFKC').trim().replace(/[−－]/g,'-')
   .replace(/(\d)\s+(?=\d)/g,'$1,').replace(/\s+/g,'')
   .replace(/一点(?:点|儿)?|一些/g,'点').replace(/两(?=[侧边])/g,'双')
   .replace(/[零〇一二两三四五六七八九十百千万]+/g,n=>Wish.normalize(n))
   .replace(/统1/g,'统一').replace(/双边/g,'双侧').replace(/负(?=\d)/g,'-').replace(/正(?=\d)/g,'+')
   .replace(/(?:吧|就好|即可)(?=[。!]*$)/,'')
   .replace(/(?:保持)?(?:其[他它]|别的|剩下的)(?:的)?(?:部分|参数|地方|位置|尺寸|内容|跳台|台阶|岩壁)?(?:保持)?(?:不变|不动|原样|照旧|别动|不用改)/g,',')
 }
 function read(text){
  if(!requested(text))return null;
  if(String(text).length>1600||/[@;；\n]/.test(text))fail('一次只修改一组预览，请将多行、分号和 @ 偏移拆开。');
  let s=normalize(text);
  if(/删除|删掉|移除|去掉|清空|销毁|撤销|挖孔|切割|旋转|翻转|缩放/.test(s))
   fail('追改不支持删除、切割或旋转。请使用对应的编辑工具。');
  const cmd={target:'all',explicitTarget:false,ops:[]};
  let relativeWord=false;
  const trim=()=>{s=s.replace(/^(?:[,、。!！:]|请|帮我|给我|给|让|稍微|更(?=[高矮宽窄厚薄深浅低])|只把|只将|只改|仅将|仅把|仅改|只选|仅选|先改|只要|仅要|只(?=第|左侧|右侧|前方|后方)|把|将|修改|调整(?!到|为)|继续|之后|后(?=向|往|再)|然后|同时|并且|并|再|都|1起|也|的|和|且|就|1下)+/,word=>{if(word.includes('再'))relativeWord=true;return ''})};
  trim();
  // Resolve a single explicit scope; a second scope is never silently ignored.
  const range=/^第(\d+)(?:个|块|号|级|阶|跳(?!台))?(?:到|至|~|-|—|–)第?(\d+)(?:个|块|号|级|阶|跳(?!台))?/;
  const index=/^第(\d+)(?:个|块|号|级|阶|跳(?!台))?/;
  const target=/^(左侧|左边|右侧|右边|前方|前面|后方|后面|双侧|全部|全体|整体|所有|全都|整组|两侧)/;
  const m=s.match(range)||s.match(index)||s.match(target);
  if(m){
   s=s.slice(m[0].length);cmd.explicitTarget=true;
   if(/^第/.test(m[0])){
    const first=+m[1],last=m[2]===undefined?first:+m[2];
    if(first<1||last>256||first>last)fail('编号应在 1 到 256 之间，起始编号不能大于结束编号。');
    cmd.target='indices';cmd.indices=Array.from({length:last-first+1},(_,i)=>first+i)
   }else cmd.target=sides[m[1]]&&sides[m[1]]!=='both'?sides[m[1]]:'all';
   trim()
  }
  s=s.replace(subject,'');trim();
  if(/^(?:整体|整组|全部|全都)/.test(s)){
   if(cmd.explicitTarget&&/^(?:全部|全都)/.test(s))fail('本句有多个修改范围，请只指定一个目标。');
   cmd.explicitTarget=true;s=s.slice(2);trim()
  }
  // Consume the complete instruction so an incomplete axis, conflicting spacing,
  // or a second operation can never silently turn into a destructive first one.
  const action=s.replace(/[,、。!]+$/,'');
  if(/复制/.test(action)){
   const copy=action.match(/^(?:沿着?|往|朝|向)?([+\-正负]?)([XYZ])轴?(正向|负向|正方向|负方向|方向)?[,、]?(?:等距)?复制(?:出)?(\d+)(?:个|份|组|次|块)?(?:副本)?[,、]?(间隔|间距|中心距|步距|净距|净间距)(?:为|=|:)?(\d+)(?:个?单位|u)?$/i);
   if(!copy)fail('请写明轴向、份数和距离，例如“沿 X 轴等距复制 8 个，间隔 128”。间隔指步距，留出空隙请写“净距”。');
   const [,prefix,axis,suffix,n,kind,d]=copy;
   if(prefix&&suffix&&suffix!=='方向')fail('请只指定一个复制方向，例如“沿 -Y 轴复制 2 份，净距 64”。');
   const gap=kind.startsWith('净');
   if(+n<1||+n>40)fail('每次可新增 1 到 40 份副本，原件保留。');
   if(+d<(gap?0:1)||+d>8190)fail(gap?'净距应为 0 到 8190 u。':'步距应为 1 到 8190 u。');
   return {...cmd,selectionOp:{kind:'copy',axis:'XYZ'.indexOf(axis.toUpperCase()),sign:/[-负]/.test(prefix+(suffix||''))?-1:1,count:+n,gap,value:+d}}
  }
  if(/挖空|掏空/.test(action)){
   const hole=action.match(/^(?:向内|往内|内部)?(?:挖空|掏空)[,、]?(?:保留)?(?:壁厚|墙厚|厚度|厚)?(?:为|=|:)?(\d+)(?:个?单位|u)?$/i);
   if(!hole||+hole[1]<1||+hole[1]>4095)fail('请指定向内挖空的正整数壁厚，例如“向内挖空，壁厚 16”。');
   return {...cmd,selectionOp:{kind:'hollow',value:+hole[1]}}
  }
  if(/对齐|齐平/.test(action)&&/顶面|顶部|上表面/.test(action)){
   const top=action.match(/^(?:(?:统一)?(?:顶面|顶部|上表面)(?:高度)?(?:统一|全部)?(?:对齐|齐平)|(?:统一)?(?:对齐|齐平)(?:顶面|顶部|上表面))(?:到|至|为)?(?:(?:以)?(最高|最低|第\d+)(?:的)?(?:块|个|号)?(?:的)?(?:顶面|顶部|上表面)?(?:为准)?|(?:Z(?:坐标)?[=:]?)?([+\-]?\d+)(?:个?单位|u)?)?$/i);
   if(!top||/(?:到|至|为)$/.test(action))fail('请写“顶面统一对齐”“顶面对齐到最高”或“顶面对齐到 Z=128”。默认按目标范围内的第一个对齐。');
   if(top[2]!=null&&Math.abs(+top[2])>4095)fail('顶面 Z 坐标应在 ±4095 u 以内。');
   const ref=top[1]?.startsWith('第')?+top[1].slice(1):top[1];
   return {...cmd,selectionOp:{kind:'align',ref:ref??'first',value:top[2]!=null?+top[2]:undefined}}
  }
  const holdTop=/(?:保持)?(?:顶部|顶面|上表面)(?:的)?(?:高度|位置|标高)?(?:保持)?(?:不变|不动|固定)/;
  if(holdTop.test(s)){
   s=s.replace(holdTop,',');trim();cmd.holdTop=true
  }
  function add(key,mode,value){
   if(typeof value==='number'&&!Number.isSafeInteger(value))fail(labels[key]+'请使用整数。');
   const previous=cmd.ops.find(x=>x.key===key);
   if(previous)fail(labels[key]+'出现多次，请只保留一个修改值。');
   cmd.ops.push({key,mode,value})
  }
  const eat=re=>{const a=s.match(re);if(a)s=s.slice(a[0].length);return a};
  function number(key,relative=false){
   if(relative&&eat(/^点/))return key==='count'||key==='seed'?1:16;
   const n=eat(/^[+-]?\d+(?:\.\d+)?/);
   if(!n)fail('请给出'+labels[key]+'的整数值，如“加高 16”或“高度改成 256”。');
   if(relative&&/^[+-]/.test(n[0]))fail('增减量请使用正整数，并用“增加”或“减少”表示方向。');
   if(key==='count')eat(/^(?:个|块|级|阶|跳(?!台))?(?:跳台|平台|台阶|楼梯|阶梯|跳板|板子)?/);
   else if(key!=='seed')eat(/^(?:个?单位|u)/i);
   return +n[0]
  }
  while(s){
   let a;
   if(eat(/^(?:更换|换|刷新|重置|来)(?:1个|个|1次|1下)?(?:新(?:的)?)?(?:随机)?种子/)){add('seed','add',1)}
   else if((a=eat(/^(?:(?:位置|方位|摆放位置)(?:再)?)?(?:改成|改到|改为|换到|换成|移动到|移到|移至|挪到|放到|调整到|设成|设为|变成|变为)(左侧|左边|右侧|右边|前方|前面|后方|后面|双侧|自动选侧|自动)/))){add('side','set',sides[a[1]])}
   else if((a=eat(/^(?:(?:地貌|造型|类型|形状|风格|样式)(?:再)?)?(?:换成|改为|改成|换为|变成|变为|设为)(山峰|山脊|丘陵|台地|平顶山|峡谷|山谷|层状岩壁|分层岩壁|碎裂岩壁|破碎岩壁)(?:地形)?/))){add('profile','set',profiles[a[1]])}
   else if((a=eat(/^(?:(?:排列方式|排列|排布)(?:再)?)?(?:改成|改为|换成|变成|开启|设为)?(取消交错|关闭交错|不交错|交错|锯齿|之字形|直排|直线)(?:排列|排布)?/))){add('stagger','set',/^(交错|锯齿|之字形)$/.test(a[1]))}
   else if((a=eat(/^(?:朝|向|往)?([左右前后])(?:方向|侧|边|方)?(?:平移|移动|挪动|移|挪|(?=\d|点))/))){
    const axis=/[左右]/.test(a[1])?'dx':'dy';
    add(axis,'add',(/[左后]/.test(a[1])?-1:1)*number(axis,true))
   }
   else if((a=eat(/^(?:(?:往|向)?([上下])(?:平移|移动|挪动|移|挪|抬高?|(?=\d|点))|抬高|抬升|上抬|上升|升高|挪高|挪低|降低|下降|放低|下沉|降下)/))){add('dz','add',(/[下低降]/.test(a[0])?-1:1)*number('dz',true))}
   else if((a=eat(/^(?:朝向|方向)?(?:改成|改为|换成|变成|设为|转为|转到)?(?:(?:朝|向|往)([左右前后])|([+-][XY]))/i))){add('direction','set',a[1]?dirs[a[1]]:a[2].toUpperCase())}
   else if(eat(/^(?:改成|改为|保持)?(?:等高|同高|齐平)/)){add('rise','set',0)}
   else if((a=eat(/^(加高|提高|增高|调高|变高|调低|压低|下压|上调|下调|变低|变矮|矮|低|加宽|变宽|拓宽|增宽|放宽|调宽|变窄|收窄|缩窄|窄|加厚|增厚|变厚|变薄|减薄|薄|加深|变深|变浅|浅)/))){
    const key=/宽|窄/.test(a[0])?'width':/厚|薄/.test(a[0])?'thickness':/深|浅/.test(a[0])?'depth':'height';
    if(eat(/^(?:到|至)/))add(key,'set',number(key));
    else add(key,'add',(/[低矮窄薄浅压下]/.test(a[0])?-1:1)*number(key,true))
   }else{
    const field=fields.find(([,re])=>re.test(s));
    const key=field?.[0]||'count';
    const label=field?eat(field[1])[0]:'';
    if(key==='rise')eat(/^(?:升高|上升|抬高)(?=改为|改成|调整为|调到|调成|设为)/);
    const modifier=eat(/^(?:再)?(改成|改为|改到|换成|变成|变为|调到|调成|调为|设为|设成|设置为|调整为|调整到|增加到|减少到|调高到|调低到|提高到|降低到|缩到|增至|减至|加到|降到|升到|等于|是|为|到|:|=|增加|增大|加大|扩大|拉大|提高|调大|调高|多加|加上|加|来|多|减少|减小|缩小|调小|调低|压低|减去|减|少|升高|升|下降|降低|降|上升|抬高|变小|小|大)/);
    if(!field&&!modifier)fail('未识别“'+s.slice(0,24)+'”。请写明尺寸、数量、方位或位移，例如“把第 3 个跳台抬高 16”。');
    const op=modifier?.[1]||'';
    const plus=/^(增加|增大|加大|扩大|拉大|提高|调大|调高|多加|加上|加|来|多|大)$/.test(op),minus=/^(减少|减小|缩小|调小|调低|压低|减去|减|少|变小|小)$/.test(op);
    const rise=/^(升高|上升|升|抬高|下降|降低|降)$/.test(op);
    if(rise&&!['rise','height','air'].includes(key))fail('升降量请写“每跳升高 8”。调整尺寸请写“高度增加 8”。');
    const shorthand=!op&&/^(高|宽|深|厚)$/.test(label)&&(relativeWord||/^点/.test(s));
    const relative=plus||minus||shorthand||rise&&key!=='rise';
    const signed=!op&&field&&key!=='rise'&&/^[+-]/.test(s);
    let value=number(key,relative);
    if(minus)value=-value;
    if(rise&&/降/.test(op))value=-Math.abs(value);
    add(key,relative||signed?'add':'set',value)
   }
   relativeWord=false;trim()
  }
  if(cmd.holdTop&&(cmd.ops.length!==1||cmd.ops[0].key!=='thickness'))fail('固定顶部时请单独指定厚度，例如“加厚 16，保持顶部高度不变”。');
  if(!cmd.ops.length&&m&&cmd.explicitTarget)return {...cmd,scopeOnly:true};
  if(!cmd.ops.length)fail('请说明需要修改的内容，例如“再高一点，其他不变”。');
  return cmd
 }
 function change(input,options,command){
  const spec={...input},opts={...options};
  if(input?.edits)spec.edits={...input.edits};
  const sequence=['stairs','platforms'].includes(spec.kind),rock=['wall','terrain'].includes(spec.kind);
  if(!sequence&&!rock&&spec.kind!=='arch')fail('这组构件暂不支持追改。');
  if(!Array.isArray(command?.ops)||!command.ops.length)fail('请提供有效的修改参数。');
  const seen=new Set();
  for(const {key:raw,mode,value} of command.ops){
   const key=raw==='thickness'&&['wall','arch'].includes(spec.kind)?'depth':raw;
   if(!Object.hasOwn(labels,key)||!['set','add'].includes(mode))fail('不支持这项修改。');
   if(seen.has(key))fail(labels[key]+'出现多次，请只保留一个修改值。');
   seen.add(key);
   if(['dx','dy','dz'].includes(key)){
    if(mode!=='add'||!Number.isSafeInteger(value)||Math.abs(value)>8190)fail(labels[key]+'请使用 ±8190 以内的整数。');
    continue
   }
   if(['rise','count','gap','stagger'].includes(key)&&!sequence)fail('只有跳台、台阶可以修改'+labels[key]+'。调整与选区的距离请用“预留”。');
   if(key==='height'&&sequence)fail('跳台、台阶请用“每跳升高 8”设置高差，或用“整体抬高 16”平移。');
   if(key==='thickness'&&spec.kind!=='platforms')fail('只有跳台可单独设置板厚。台阶或地形请用“进深”。');
   if(['seed','amplitude'].includes(key)&&!rock)fail('只有岩壁和地形支持'+labels[key]+'。');
   if(['step','profile'].includes(key)&&!spec.profile)fail('只有带地貌类型的地形或岩壁可以修改'+labels[key]+'，请先生成山峰或层状岩壁等地貌。');
   if(key==='side'&&sequence)fail('跳台、台阶请用“方向改为向左”或“向左移 32”。');
   if(!Object.hasOwn(bounds,key)){
    if(mode!=='set')fail(labels[key]+'需要直接指定目标。');
    if(key==='side'){
     if(typeof value!=='string'||!Object.hasOwn(Spatial.labels,value))fail('请选择有效方位。');
     opts.side=value
    }else{
     if(key==='profile'&&Landscape.defaults(value).kind!==spec.kind)fail('岩壁和水平地形不能直接互换，请重新生成。');
     if(key==='direction'&&!['+X','-X','+Y','-Y'].includes(value))fail('方向应为 +X、−X、+Y 或 −Y。');
     if(key==='stagger'&&typeof value!=='boolean')fail('请指定交错或直排。');
     spec[key]=value
    }
    continue
   }
   const target=key==='air'||key==='clearance'?opts:spec;
   const field=key==='air'?'height':key==='clearance'?'gap':key;
   let base=target[field]??(key==='thickness'?24:undefined);
   if(key==='height'&&spec.kind==='terrain'&&!spec.profile&&mode==='add'&&spec.targetHeight===undefined){
    // Legacy terrain stores a placeholder height. Read the real peak before adding.
    base=Math.round(Build.bounds(PlanGeometry.make(input,[],0,'KB_ROCK').items).hi[2])
   }
   if(!Number.isSafeInteger(value))fail(labels[key]+'请使用整数。');
   let next=mode==='add'?base+value:value;
   if(key==='seed'&&mode==='add'&&value===1&&base===999999)next=0;
   const [lo,hi]=bounds[key];
   if(!Number.isSafeInteger(next)||next<lo||next>hi)fail(labels[key]+'调整后应为 '+lo+' 到 '+hi+' 之间的整数。');
   target[field]=next;
   if(key==='height'&&spec.kind==='terrain'&&!spec.profile)spec.targetHeight=next
  }
  const spatial=opts.side&&opts.side!=='center';
  if((seen.has('air')||seen.has('clearance'))&&(!spatial||sequence))fail('预留和净空只适用于沿选区放置的构件。');
  if(spatial&&seen.has('direction'))fail('空间建造自动朝向选区，请用“移到右侧”改变方位。');
  if(spec.profile){
   if(spec.edits&&Object.keys(spec.edits).length){
    const a=Landscape.field(input),b=Landscape.field({...spec,edits:{}});
    if(a.nx!==b.nx||a.ny!==b.ny)fail('本次修改会改变网格行列，已有笔触或落脚平台无法对应。请保留原网格或在地形面板重新塑形。')
   }
   Landscape.field(spec)
  }
  return {spec,opts}
 }
 return {requested,selectionRequest,read,change}
})();
