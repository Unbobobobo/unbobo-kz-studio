// Text in, validated parameters out. Never change a document while understanding a request.
const Wish=(()=>{
 'use strict';
 const fail=m=>{throw Error(m)};
 const digits={'零':0,'〇':0,'一':1,'二':2,'两':2,'三':3,'四':4,'五':5,'六':6,'七':7,'八':8,'九':9};
 const powers={'十':10,'百':100,'千':1000,'万':10000};
 function chinese(s){
  if(!/[十百千万]/.test(s))return [...s].map(c=>digits[c]).join('');
  let n=0,d=null,unit=100000,tenThousands=0;
  for(const c of s){
   const k=powers[c];
   if(!k){if(d!==null&&d!==0)return s;d=digits[c];continue}
   if(k===10000){if(tenThousands||!(n||d))return s;tenThousands=(n+(d||0))*k;n=0;unit=10000}
   else{
    if(k>=unit||(!d&&k!==10))return s;
    n+=(d||1)*k;unit=k
   }
   d=null
  }
  return String(tenThousands+n+(d||0))
 }
 function normalize(value){
  return String(value).normalize('NFKC').trim().replace(/[−－]/g,'-')
   .replace(/([负正]?)([零〇一二两三四五六七八九十百千万]+)(?=\s*(?:个|级|阶|跳|块|座|台|连跳|步|段|宽|高|深|厚|每|间距|净距|[uU]\b|单位|[,;。、]|$|的|[bB][hH][oO][pP]))/g,
    (_,sign,n)=>(sign==='负'?'-':'')+chinese(n))
   .replace(/负\s*(?=\d)/g,'-')
   .replace(/(数量|级数|个数|阶数)\s*(?:为|是|:|=)?\s*(\d+)\s*(?:个|块|级|阶|跳|步)/g,'$1 $2 ')
   .replace(/每(?:一个|1个|个)(?:跳台|台阶)?(?=下降|降低|抬高|上升|升高|高|升|降)/g,'每级')
   .replace(/(?:保持)?(?:等高|同高|齐平|不升不降|不抬高)/g,'每跳升 0 ')
 }
 function routeText(text){
  return normalize(text)
   .replace(/(?:不交错|不锯齿)/g,'直线')
   .replace(/(台宽|板宽|边长|宽度?|尺寸|净距|净空|间距|间隔|跳距|距离|每跳升|升高|下降|降低|高差|上升|抬高|升)\s*(?:为|是|:|=)\s*/g,'$1 ')
   .replace(/(\d+)\s*(?:个|块)?\s*(BHOP|连跳|攀爬|CLIMB|SLIDE|滑坡|下沉|移动|综合)\s*(?:跳台|平台|板|台)/gi,'$1 跳 $2')
   .replace(/(\d+)\s*(?:个|块)\s*(?=BHOP|SLIDE|CLIMB|连跳|攀爬|滑坡|滑道|侧滑|下沉|综合)/gi,'$1 跳 ')
   .replace(/(BHOP|CLIMB|SLIDE|连跳|滑坡|攀爬)\s*(\d+)\s*个(?!台|跳台|平台|跳板)/gi,'$1 $2 跳 ')
   .replace(/(?:每(?:一)?(?:跳|级|台|块))?\s*(?:下降|降低|下移|下落|降)\s*[-+]?\s*(\d+)/g,'每跳升 -$1')
 }
 function routeIssue(source){
  const s=routeText(source);
  if(/(?:滑坡|侧滑|滑道|slide)/i.test(s)&&/(?:°|度角|\d\s*度|坡度|倾角)/.test(s))
   return '路线页的滑坡使用固定坡比，暂不支持指定角度。请去掉角度要求或手动调整顶点。';
  if(!routeRE.test(s))return '';
  const plain=s.replace(/第\s*\d+\s*(?:跳|台|块)?\s*(?:后|处)?\s*(?:向)?[左右]转/g,'');
  const kinds=[/bhop|连跳|下沉|移动板|移动台|踩上|踩到/i,/slide|侧滑|滑坡|滑道/i,/climb|攀爬/i];
  const counts=[...plain.matchAll(/([+-]?\d+(?:\.\d+)?)\s*(?:跳(?!距)|个?跳台|个?台(?!阶|宽)|个?平台|块|个?跳板|连跳)/g)];
  if(counts.length>1||kinds.filter(r=>r.test(s)).length>1||/(?:台阶|楼梯|阶梯).{0,10}(?:然后|再接|接着|再做|之后)/.test(s))
   return '当前一次只能生成一段路线。请分开描述不同玩法或不同构件，避免遗漏后半段。';
  if(/(?:不要|不用|去掉|取消|不做|禁止|别用|不要用|不加|不带)\s*(?:下沉|滑坡|连跳|BHOP|SLIDE|岩壁|交错|直线|折返)/i.test(s))
   return '这条路线含有否定要求。请只保留想要生成的玩法和场景。';
  for(const [name,re,lo,hi] of [
   ['台宽',/(?:台宽|板宽|边长|宽度?|尺寸)\s*([+-]?\d+(?:\.\d+)?)/g,32,256],
   ['净距',/(?:净距|净空|间距|间隔|跳距|距离)\s*([+-]?\d+(?:\.\d+)?)/g,16,256],
   ['每跳升降',/(?:每跳升|升高|抬高|抬升|高差|上升|每台升|升)\s*([+-]?\d+(?:\.\d+)?)/g,-48,48]
  ]){
   const values=[...s.matchAll(re)].map(m=>Number(m[1]));
   if(values.some(n=>!Number.isInteger(n)||n<lo||n>hi))return '路线'+name+'请填 '+lo+' 到 '+hi+' 的整数。';
   if(new Set(values).size>1)return '路线'+name+'有多个值，请分段制作。'
  }
  const number=counts[0]?.[1];
  if(number!==undefined&&(!Number.isInteger(+number)||+number<1||+number>40))return '路线的中间台数量应为 1 到 40 的整数。';
  return ''
 }
 const routeRE=/bhop|slide|climb|连跳|下沉|踩上|踩到|移动板|移动台|攀爬|滑坡|侧滑|滑道|综合|混合路线|折返|[左右]转|转角路线|KZ\s*路线|条路线/i;
 const editRE=/修改|改为|变成|改成|换成|移除|删除|平移|右移|左移|向上移|向下移|整体移|移到|挪|拉伸|缩放|旋转|翻转|复制|选中.{0,12}(?:移[动到]|调高|抬高|降低|加高|放大|缩小)|第\s*\d+\s*(?:到|至|~|-|个|块|级|阶|号|台|跳)(?!\s*(?:后|处)?\s*(?:向)?[左右]转)/;
 function intent(source,layout=false){
  const s=normalize(source);
  if(!s)fail('请先输入要建造的内容。');
  const route=routeRE.test(s);
  if(/(?:别|不要|不需要|禁止|不做|别做|不用|不要做)\s*(?:生成|创建|做|建造|加上|放置|下沉|滑坡|连跳|BHOP|SLIDE|岩壁|交错)/i.test(s))
   fail('指令含有否定要求，请只保留想要生成的构件和参数。');
  if(editRE.test(s.replace(/第\s*\d+\s*(?:跳|台|块)?\s*(?:后|处)?\s*(?:向)?[左右]转/g,'')))
   fail('这是修改已有物体的指令。请用右侧对象属性，或在 KZ 路线页按编号批量修改。未新建物体。');
  if(/挖|开孔|切割|切开|打孔|开[一个1出扇道 ]*(?:门|窗|洞)|门洞|窗洞|留.{0,12}(?:洞|门|窗)|掏空|贯穿|镂空|CSG/i.test(s))
   fail('这条指令需要切割或开洞。请选中固体后用“挖孔”或“CSG 相减”，避免生成封死的墙。');
  if(/避开|避让|绕开|别挡|不(?:要)?挡|留出|保护落|保持.{0,5}(?:净空|畅通)|沿着|两侧|两边|贴合|沿选中/.test(s))
   fail('要沿路线布置或避开落脚点，请选中跳台后用“空间建造”放置岩壁、地形或拱门。其他构件可在组合建造中用 @ X Y Z 指定位置。');
  const issue=routeIssue(source);if(issue)fail(issue);
  if(/接着|然后|再接|末端|最后一|延续|衔接|接上|从上一个/.test(s)&&!route)
   fail('各组都从同一参考点开始，暂不自动首尾相接。请用组合建造的 @ X Y Z 设置偏移。');
  if(route){
   if(layout)fail('这行描述的是 KZ 路线。请将它放到底栏单独预览，再带入 KZ 路线页。');
   return 'route'
  }
  return 'build'
 }
 const kinds=[
  ['wall',/岩壁|山壁|岩墙|峭壁|石壁|山体|悬崖|崖壁|崖|\brock\b|\bcliff\b/i],
  ['terrain',/地形|山坡|地面|\bterrain\b/i],
  ['arch',/石拱门|拱门|拱形门|拱桥门|拱|\barch\b/i],
  ['stairs',/台阶|阶梯|楼梯|\bstairs?\b/i],
  ['platforms',/跳台|平台|连台|跳板|板子|\bsteps?\b|\bplatforms?\b/i]
 ];
 const names={wall:'岩壁',terrain:'地形',arch:'拱门',stairs:'台阶',platforms:'跳台'};
 const valueNames={width:'宽度',depth:'进深',height:'高度',rise:'升降量',gap:'净距',seed:'种子',amplitude:'起伏',thickness:'板厚',count:'数量',direction:'方向',stagger:'交错'};
 const labels=[
  ['rise',/(?:每(?:1)?(?:个|块)?(?:级|阶|步|个跳台|个台阶|跳台|台阶|台|跳|块))?(?:下降|下落|降下|降低|下移|下沉|降|升高|抬高|上升|上移|升|高差|落差|增高)|每(?:级|阶|步|跳|台|块)高|rise/i],
  ['gap',/净距|间距|间隔|跳距|距离|gap/i],
  ['thickness',/板厚|厚度?|thickness/i],
  ['width',/外框宽|台宽|板宽|总宽|宽度?|width/i],
  ['depth',/每(?:级|阶|步)进深|进深|深度?|踏步深|depth/i],
  ['height',/外框高|总高|高度?|height/i],
  ['amplitude',/起伏|振幅|amplitude/i],
  ['seed',/随机种子|种子|seed/i],
  ['count',/数量|个数|级数|阶数|count/i]
 ];
 // Parse the longest complete parameter at its position, so 升高 4 never becomes 高 4.
 const wholeLabel=labels.map(([k,re])=>[k,new RegExp('^(?:'+re.source+')$','i')]);
 const token=new RegExp('('+labels.map(([,r])=>r.source).join('|')+')\\s*(?:为|是|=|:)?\\s*([+-]?\\d+(?:\\.\\d+)?)\\s*(?:个?单位|u\\b)?','gi');
 const dirPatterns=[['-X',/向左|往左|左侧|左边|左方|-X/i],['+X',/向右|往右|右侧|右边|右方|\+X/i],['+Y',/向前|往前|前方|前面|\+Y/i],['-Y',/向后|往后|后方|后面|-Y/i]];
 function parse(source){
  if(intent(source)==='route')fail('这是一条 KZ 路线，请从底栏带入 KZ 路线页。');
  let s=normalize(source);
  if(/[@;；\n]/.test(s))fail('多组构件和 @ 偏移请使用“组合建造”，每行一组。');
  if(/净宽|净高|内宽|内高/.test(s))fail('当前拱门尺寸按外框计算，暂不能直接设置净开口。请改用“外框宽、外框高”。');
  if(/贴图|贴上|材质|纹理|涂成|换色/.test(s))fail('请先在材质库选择纹理，再把贴图要求从指令中移除。');
  if(/不(?:需要|要|用)?(?:生成|创建|做|建造|加上|放置)|去掉|除了/.test(s))fail('请只描述要新建的构件，暂时不支持排除或删除已有内容。');
  // Reference nouns are not requests for a second object.
  s=s.replace(/(?:以|从|在)?(?:当前|已)?(?:选中|选区)(?:的)?(?:1个|一个|1块|一块)?(?:跳台|平台|台阶|固体|物体|地面|方块|地板)?(?:为起点|为基准|为参考|开始|上面|上方|上)?/g,' ')
     .replace(/(?<!\d)(?:1|一)(?:排|串|段|组|道|座|面|片|堵|列|条)/g,' ');
  const found=kinds.filter(([,re])=>re.test(s));
  if(found.length>1)fail('同时识别到'+found.map(([k])=>names[k]).join('、')+'。请在“组合建造”中每行写一种构件。');
  const kind=found[0]?.[0]||(/\d+\s*(?:级|阶)/.test(s)?'stairs':/\d+\s*跳/.test(s)?'platforms':null);
  if(!kind)fail('可以试试“向右 6 级台阶，每级升高 4”或“岩壁，宽 640，高 320，起伏 96”。');
  const sequence=kind==='platforms'||kind==='stairs',stairs=kind==='stairs';
  if(!sequence&&/(?:右侧|右边|左侧|左边|前方|后方|前面|后面)/.test(s))
   fail('“右侧、左侧”等是位置要求。请用“空间建造”选择方位，或在组合建造中用 @ X Y Z 指定偏移。构件朝向用“向右、向左”等表示。');
  const params={};
  function set(k,v){
   if(typeof v==='number'&&!Number.isSafeInteger(v))fail(valueNames[k]+'请用整数。');
   if(Object.hasOwn(params,k)&&params[k]!==v)fail(valueNames[k]+'有多个不同的值，请只保留一个。');
   params[k]=v
  }
  s=s.replace(token,(_,key,n)=>{
   let k=wholeLabel.find(([,re])=>re.test(key))[0],v=Number(n);
   if(k==='rise'&&/降|下落|下移/.test(key))v=-Math.abs(v);
   if(k==='thickness'&&['arch','wall'].includes(kind))k='depth';
   if(k==='thickness'&&kind!=='platforms')fail('只有跳台可以单独设置板厚。台阶请指定进深和每级升降。');
   if(sequence&&k==='height')fail('请写明“每级升高”或“每跳升高”，避免把总高当成每一级的高差。');
   if((!sequence&&['rise','gap'].includes(k))||(!['wall','terrain'].includes(kind)&&['seed','amplitude'].includes(k)))
    fail(names[kind]+'不支持“'+key+'”。请检查是否要分成多组建造。');
   set(k,v);return ' '
  });
  s=s.replace(/([+-]?\d+(?:\.\d+)?)\s*(个|级|阶(?!梯)|跳(?!台)|块|步|(?=跳台|平台|台阶|阶梯|楼梯|跳板|stairs?|platforms?))/gi,
   (_,n)=>{set('count',Number(n));return ' '});
  for(const [dir,r] of dirPatterns)if(r.test(s)){set('direction',dir);s=s.replace(r,' ')}
  if(/不交错|直线|不锯齿/.test(s)){set('stagger',false);s=s.replace(/不交错|直线|不锯齿/g,' ')}
  if(/交错|锯齿|之字形/.test(s)){set('stagger',true);s=s.replace(/交错|锯齿|之字形/g,' ')}
  if(!sequence&&(params.count!==undefined&&params.count!==1||params.stagger!==undefined))
   fail(names[kind]+'每行只能建一组。多组请用“组合建造”分行定位。');
  if(found.length)s=s.replace(found[0][1],' ');
  const unknown=s.replace(/帮我|我想要|我需要|我想|我要|给我|请|创建|新建|生成|放置|建造|做出|做|添加|搭建|建|造|画|设置|一个|一下|一块|一片|一条|一排|一组|排列|方向|的|自然|不规则|普通|静态|直排|[,。!、:\s]/gi,'');
  if(unknown)fail('未识别“'+unknown.slice(0,28)+'”。请改写或拆分，暂未生成任何固体。');
  const spec={kind,count:6,direction:'+X',stagger:false,width:kind==='arch'?384:sequence?96:640,
   depth:stairs?48:kind==='terrain'?448:kind==='arch'?80:96,height:kind==='arch'?368:kind==='wall'?320:128,
   rise:stairs?16:8,gap:stairs?0:88,amplitude:96,seed:47,...params};
  if(kind==='terrain'&&params.height!==undefined)spec.targetHeight=params.height;
  return spec
 }
 return {normalize,parse,intent,routeText,routeIssue,routeRequested:source=>routeRE.test(normalize(source))}
})();
