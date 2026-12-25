// Local English grammar adapter. Only feed copies of text to local parsers.
// Keep the original document, API payloads, identifiers and user input intact.
const UKSCommands=(()=>{
 'use strict';
 const latin=/[a-z]/i;
 function words(source,rows){
  let s=source;
  for(const [word,aliases] of rows)
   s=s.replace(new RegExp('(?<![a-z0-9_])(?:'+aliases+')(?![a-z0-9_])','gi'),word);
  return s
 }
 const common=[
  ['宽','(?:platform )?width'],['高','height'],['深','depth'],['厚','thickness'],['起伏','roughness|amplitude'],
  ['种子','(?:random )?seed'],['网格','grid(?: size)?'],['数量','count'],['净距','gap'],['间距','spacing'],
  ['交错','staggered|zig[- ]?zag'],['直线','straight']
 ];
 const scenery=[
  ['拱门','(?:stone )?arch(?:es)?'],['岩壁','(?:rock )?cliffs?|rock walls?'],['山体','mountains?'],
  ['阶梯','stairs'],['转角台','corner platforms?'],['檐口','cornices?']
 ];
 function route(source){
  if(!latin.test(source))return source;
  const s=String(source).replace(/turn (right|left) at jump (\d+)/gi,
   (_,d,n)=>'第 '+n+' 跳'+(/right/i.test(d)?'右转':'左转'));
  return words(s,[
   ['每跳升','rise(?: per jump)?'],['每跳下降','drop(?: per jump)?'],['跳','jumps?'],['攀爬','climb'],
   ['综合','mixed'],['折返','switchback'],['不要','without|no'],['KZ 路线','kz route'],...common,...scenery])
 }
 function batch(source){
  // Never reinterpret words within a texture name.
  const parts=String(source).split(/((?:\btop(?: texture)?|顶面|台面)\s*[:=]?\s*[A-Za-z0-9_+-]+)/gi);
  return parts.map((s,i)=>i%2?s.replace(/^top(?: texture)?/i,'顶面'):
   words(s,[['块','blocks?'],['到','to'],['抬高','raise'],['降低','lower'],['右移','(?:move )?right'],
    ['左移','(?:move )?left'],['前移','(?:move )?forward'],['后移','(?:move )?back(?:ward)?'],['','by']])).join('')
 }
 const names=[
  ['层状岩壁','layered cliffs?'],['碎裂岩壁','(?:broken|fractured) cliffs?'],['山峰','peak'],['山脊','ridge'],
  ['峡谷','valley|canyon'],['台地','mesa'],['丘陵','hills?'],['地形','terrain'],['台阶','stairs?'],['平台','platforms?'],
  ['护栏','railing'],['立柱','pillars?'],['连续墙','continuous wall'],['连拱门','arcade'],...scenery
 ];
 const directions=[
  ['右侧','right side'],['左侧','left side'],['前方','in front'],['后方','behind'],
  ['自动选侧','auto side'],['路线两侧','both sides'],['向右','(?:to the )?right'],
  ['向左','(?:to the )?left'],['向前','forward'],['向后','back(?:ward)?']
 ];
 function build(source){
  if(!latin.test(source))return source;
  const input=String(source);
  if(/^all:\s*/i.test(input))return '全部'+build(input.replace(/^(?:all:\s*)+/i,'')).replace(/^全部/,'');
  if(/^(?:do not|don['’]t|never)\s+/i.test(input.trim()))return '不要生成 '+input;
  if(/\b(?:bhop|climb|slide|mixed|switchback|kz route)\b|\d\s*jumps?\b/i.test(input))return route(input);
  let s=input.replace(/[ \t]+/g,' ').trim().replace(/(?<=\d)\.$/,'');
  const edit=[
   [/^raise the left side,? soften the right and leave an exit in the middle$/i,'左侧再高一点，右侧平缓一些，中间留一个出口'],
   [/^arrange selected columns in a circle,? radius (\d+),? total (\d+)$/i,'将选中的柱子以圆形排列，半径 $1，一共 $2 根'],
   [/^raise (?:platform|item) (\d+) by (\d+)$/i,'把第 $1 个抬高 $2'],
   [/^bevel(?: the platform edges)?(?: by)? (\d+)(?: units)?$/i,'倒角 $1'],
   [/^split(?: into)? (\d+)(?: sections| parts)?(?: along ([XYZ]))?$/i,'切成 $1 段 $2'],
   [/^copy (\d+) along ([XYZ]),? (?:with )?(gap|spacing) (\d+)$/i,(_,n,axis,kind,d)=>'沿 '+axis.toUpperCase()+' 轴等距复制 '+n+' 个，'+(/gap/i.test(kind)?'净距':'间隔')+' '+d],
   [/^set roughness to (\d+)(?: and|,) change seed$/i,'起伏改成 $1，再换一个种子'],
   [/^raise all by (\d+)$/i,'全部抬高 $1'],[/^increase all heights by (\d+)$/i,'全部加高 $1'],
   [/^thicken all by (\d+)$/i,'全部加厚 $1'],[/^move all right by (\d+)$/i,'整体向右移 $1']
  ];
  for(const [pattern,replacement] of edit)if(pattern.test(s))return s.replace(pattern,replacement);
  s=s.replace(/\brise (-?\d+) per item/gi,'每件升降 $1')
     .replace(/\brise (-?\d+) per step/gi,'每级升高 $1')
     .replace(/(\d+) steps?\b(?=.*(?:right|left|forward|back|rise|stairs))/gi,'$1 级台阶')
     .replace(/(?:build|create)\s+(?:an? )?/gi,'生成')
     .replace(/on both sides of (?:the )?selected route/gi,'沿选中路线两侧');
  s=words(s,[
   ['沿这条路径两侧','on both sides of this path'],['沿这条路径','along this path'],
   ['沿选区','along the selection'],['净空','headroom'],['预留','clearance'],['每级升高','rise'],
   ['向外挤出','extrude(?: by)?'],['内缩','inset(?: by)?'],['岩石化','make rocks|rockify'],['顶面统一对齐','align tops'],
   ['再高一点','(?:a )?little taller'],['宽度增加','increase width by'],['再抬高','raise another'],
   ['抬高','raise(?: by)?'],['降低','lower(?: by)?'],['向右移','move right(?: by)?'],
   ['向左移','move left(?: by)?'],['再','then'],...directions,...names,...common
  ]);
  if(/沿这条路径|沿选中路线两侧|沿选区/.test(s))s=s.replace('净距','预留');
  return s
 }
 // Only for text synthesized from an existing validated local recipe.
 const descriptions=[
  ['向右','right'],['向左','left'],['向前','forward'],['向后','backward'],
  ['左侧','left side'],['右侧','right side'],['前方','in front'],['后方','behind'],
  ['自动选侧','auto side'],['路线两侧','both sides'],['沿选区','along the selection'],
  ['山峰','peak'],['山脊','ridge'],['峡谷','canyon'],['台地','mesa'],['丘陵','hills'],
  ['层状岩壁','layered cliff'],['碎裂岩壁','fractured cliff'],
  ['岩壁','cliff'],['地形','terrain'],['拱门','arch'],['宽','width'],['深','depth'],['高','height'],['厚','thickness'],
  ['起伏','roughness'],['网格','grid'],['种子','seed'],['预留','clearance'],['净空','headroom']
 ];
 function describe(text,locale){
  if(locale!=='en')return text;
  let s=text.replace(/生成/g,' ').replace(/，/g,', ');
  for(const [zh,en] of descriptions)s=s.replaceAll(zh,' '+en+' ');
  return s.replace(/ +/g,' ').replace(/ ,/g,',').trim()
 }
 function texture(source){
  return latin.test(source)?words(source,[['青灰','blue-gr[ae]y']]):source
 }
 return Object.freeze({build,route,batch,describe,texture})
})();

