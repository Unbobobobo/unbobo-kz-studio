// Local grammar adapter for the examples shown by UKS. Do not normalize a
// document, an API payload, a keyvalue, an identifier or a user input in place.
const UKSCommands=(()=>{
 'use strict';
 const western=/[a-zа-яё]/i;
 const whole=(source,pattern,replacement)=>source.replace(
  new RegExp('(?<![a-zа-яё0-9_])(?:'+pattern+')(?![a-zа-яё0-9_])','gi'),replacement);
 function words(source,rows){
  let s=source;
  for(const [word,aliases] of rows)s=whole(s,aliases,word);
  return s
 }
 const common=[
  ['宽','(?:platform )?width|ширина(?: площадки)?'],['高','height|высота'],
  ['深','depth|глубина'],['厚','thickness|толщина'],['起伏','roughness|amplitude|неровность|амплитуда'],
  ['种子','(?:random )?seed|зерно|сид'],['网格','grid(?: size)?|сетка'],
  ['数量','count|количество'],['净距','gap|зазор'],['间距','spacing|интервал'],
  ['交错','staggered|zig[- ]?zag|вразбежку|зигзаг(?:ом)?'],['直线','straight|прямо|по прямой']
 ];
 const scenery=[
  ['拱门','(?:stone )?arch(?:es)?|(?:каменн[а-я]+ )?арк[ауи]'],
  ['岩壁','(?:rock )?cliffs?|rock walls?|скал[аыу]|скальная стена'],
  ['山体','mountains?|горы|гора'],['阶梯','stairs|лестниц[ауы]'],
  ['转角台','corner platforms?|угловые площадки|угловая площадка'],['檐口','cornices?|карниз[ы]?']
 ];
 function route(source){
  if(!western.test(source))return source;
  let s=String(source).replace(/turn (right|left) at jump (\d+)|поворот (направо|налево) на прыжке (\d+)/gi,
   (_,d,n,r,i)=>'第 '+(n||i)+' 跳'+(/right|направо/i.test(d||r)?'右转':'左转'));
  s=words(s,[
   ['每跳升','rise(?: per jump)?|подъ[её]м за прыжок'],['每跳下降','drop(?: per jump)?|спуск за прыжок'],
   ['跳','jumps?|прыж(?:ок|ка|ков)'],['攀爬','climb|подъ[её]м'],['综合','mixed|смешанн(?:ый|ая)|микс'],
   ['连跳','бхоп'],['滑坡','слайд'],['折返','switchback|разворот'],['不要','without|no|без'],
   ['KZ 路线','kz route|маршрут kz'],...common,...scenery]);
  return s
 }
 function batch(source){
  // Do not interpret words within the texture name following "top".
  const parts=String(source).split(/((?:\btop(?: texture)?|верх(?:няя текстура)?|顶面|台面)\s*[:=]?\s*[A-Za-z0-9_+-]+)/gi);
  return parts.map((s,i)=>i%2?s.replace(/^(?:top(?: texture)?|верх(?:няя текстура)?)/i,'顶面'):
   words(s,[['块','blocks?|блок(?:и|ов)?'],['到','to|до'],['抬高','raise|поднять'],['降低','lower|опустить'],
    ['右移','(?:move )?right|(?:сдвинуть )?вправо'],['左移','(?:move )?left|(?:сдвинуть )?влево'],
    ['前移','(?:move )?forward|(?:сдвинуть )?впер[её]д'],['后移','(?:move )?back(?:ward)?|(?:сдвинуть )?назад'],
    ['','by|на']])).join('')
 }
 const names=[
  ['层状岩壁','layered cliffs?|слоист(?:ая скала|ые скалы)'],['碎裂岩壁','(?:broken|fractured) cliffs?|расколот(?:ая скала|ые скалы)'],
  ['山峰','peak|вершина'],['山脊','ridge|хребет'],['峡谷','valley|canyon|каньон|долина'],
  ['台地','mesa|плато'],['丘陵','hills?|холмы'],['地形','terrain|рельеф'],
  ['台阶','stairs?|ступен(?:ь|и|ей)|лестница'],['平台','platforms?|площадк[аиу]|платформ[аиу]'],
  ['护栏','railing|перила'],['立柱','pillars?|колонн[аыу]'],['连续墙','continuous wall|сплошная стена'],
  ['连拱门','arcade|аркада'],...scenery
 ];
 const directions=[
  ['右侧','right side|справа'],['左侧','left side|слева'],['前方','in front|спереди'],['后方','behind|сзади'],
  ['自动选侧','auto side|автовыбор стороны'],['路线两侧','both sides|по обе стороны'],
  ['向右','(?:to the )?right|вправо'],['向左','(?:to the )?left|влево'],
  ['向前','forward|впер[её]д'],['向后','back(?:ward)?|назад']
 ];
 function build(source){
  if(!western.test(source))return source;
  const input=String(source);
  if(/^(?:all|все):\s*/i.test(input)){
   const rest=input.replace(/^(?:(?:all|все):\s*)+/i,'');
   return '全部'+build(rest).replace(/^全部/,'');
  }
  // Reject negated recognized requests rather than building the opposite.
  if(/^(?:do not|don['’]t|never|не)\s+/i.test(input.trim()))return '不要生成 '+input;
  if(/(?:\b(?:bhop|climb|slide|mixed|switchback|kz route)\b|прыж(?:ков|ка|ок)|бхоп|слайд|разворот|смешанный|маршрут kz|\d\s*jumps?\b)/i.test(input))return route(input);
  let s=input.replace(/[ \t]+/g,' ').trim().replace(/(?<=\d)\.$/,'');
  const edit=[
   [/^(?:raise the left side,? soften the right and leave an exit in the middle|поднять левую сторону,? сгладить правую и оставить выход в середине)$/i,'左侧再高一点，右侧平缓一些，中间留一个出口'],
   [/^(?:arrange selected columns in a circle,? radius|расставить выбранные колонны по кругу,? радиус) (\d+),? (?:total|всего) (\d+)$/i,'将选中的柱子以圆形排列，半径 $1，一共 $2 根'],
   [/^(?:raise|поднять) (?:platform|item|площадку|платформу|элемент) (\d+) (?:by|на) (\d+)$/i,'把第 $1 个抬高 $2'],
   [/^(?:bevel(?: the platform edges)?(?: by)?|снять фаску|фаска) (\d+)(?: units| по краям платформы)?$/i,'倒角 $1'],
   [/^(?:split(?: into)?|разделить на) (\d+)(?: sections| parts| частей| части)?(?: (?:along|по) ([XYZ]))?$/i,'切成 $1 段 $2'],
   [/^(?:copy|копировать) (\d+) (?:along|по) ([XYZ])(?:,? (?:with |с )?)(gap|зазором|зазор|spacing|шаг) (\d+)$/i,(_,n,axis,kind,d)=>'沿 '+axis.toUpperCase()+' 轴等距复制 '+n+' 个，'+(/gap|зазор/i.test(kind)?'净距':'间隔')+' '+d],
   [/^(?:set roughness to|неровность) (\d+)(?: and|,) (?:change seed|сменить зерно)$/i,'起伏改成 $1，再换一个种子'],
   [/^(?:raise all by|поднять вс[её] на) (\d+)$/i,'全部抬高 $1'],
   [/^(?:increase all heights by|увеличить высоту всех на) (\d+)$/i,'全部加高 $1'],
   [/^(?:thicken all by|утолщить вс[её] на) (\d+)$/i,'全部加厚 $1'],
   [/^(?:move all right by|сдвинуть вс[её] вправо на) (\d+)$/i,'整体向右移 $1']
  ];
  for(const [pattern,replacement] of edit)if(pattern.test(s))return s.replace(pattern,replacement);
  s=s.replace(/(?:\brise|подъ[её]м) (-?\d+) (?:per item|на элемент)/gi,'每件升降 $1')
     .replace(/(?:\brise|подъ[её]м) (-?\d+) (?:per step|на ступень)/gi,'每级升高 $1')
     .replace(/(\d+) steps?\b(?=.*(?:right|left|forward|back|rise|stairs))/gi,'$1 级台阶')
     .replace(/(\d+) (?:ступеней|ступени|ступень)(?![а-яё])/gi,'$1 级台阶')
     .replace(/(?:build|create|создай|создать|построить)\s+(?:an? )?/gi,'生成');
  if(/(?:on both sides of (?:the )?selected route|с обеих сторон выбранного маршрута)/i.test(s))
   s=s.replace(/(?:on both sides of (?:the )?selected route|с обеих сторон выбранного маршрута)/gi,'沿选中路线两侧');
  s=words(s,[
   ['沿这条路径两侧','on both sides of this path|с обеих сторон пути'],['沿这条路径','along this path|вдоль пути'],
   ['沿选区','along the selection|вдоль выделения'],['净空','headroom|вертикальный просвет'],
   ['预留','clearance|отступ(?= [0-9])'],['每级升高','rise|подъ[её]м'],
   ['向外挤出','extrude(?: by)?|выдавить(?: на)?'],['内缩','inset(?: by)?|отступ'],
   ['岩石化','make rocks|rockify|сделать камни'],['顶面统一对齐','align tops|выровнять верх'],
   ['再高一点','(?:a )?little taller|чуть выше'],['宽度增加','increase width by|увеличить ширину на'],
   ['再抬高','raise another|поднять ещ[её] на'],['抬高','raise(?: by)?|поднять(?: на)?'],
   ['降低','lower(?: by)?|опустить(?: на)?'],['向右移','move right(?: by)?|сдвинуть вправо(?: на)?'],
   ['向左移','move left(?: by)?|сдвинуть влево(?: на)?'],['再','then|затем'],
   ...directions,...names,...common
  ]);
  if(/沿这条路径|沿选中路线两侧|沿选区/.test(s))s=s.replace('净距','预留');
  if(/^预留 ?[0-9]+$/.test(s)&&/^отступ/i.test(input))s=s.replace('预留','内缩');
  return s
 }
 // Only for text synthesized from an existing validated local recipe.
 const descriptions=[
  ['向右','right','вправо'],['向左','left','влево'],['向前','forward','вперёд'],['向后','backward','назад'],
  ['左侧','left side','слева'],['右侧','right side','справа'],['前方','in front','спереди'],['后方','behind','сзади'],
  ['自动选侧','auto side','автовыбор стороны'],['路线两侧','both sides','по обе стороны'],['沿选区','along the selection','вдоль выделения'],
  ['山峰','peak','вершина'],['山脊','ridge','хребет'],['峡谷','canyon','каньон'],['台地','mesa','плато'],['丘陵','hills','холмы'],
  ['层状岩壁','layered cliff','слоистая скала'],['碎裂岩壁','fractured cliff','расколотая скала'],
  ['岩壁','cliff','скала'],['地形','terrain','рельеф'],['拱门','arch','арка'],
  ['宽','width','ширина'],['深','depth','глубина'],['高','height','высота'],['厚','thickness','толщина'],
  ['起伏','roughness','неровность'],['网格','grid','сетка'],['种子','seed','зерно'],['预留','clearance','отступ'],['净空','headroom','вертикальный просвет']
 ];
 function describe(text,locale){
  let s=text;if(locale==='zh-CN')return s;
  s=s.replace(/生成/g,' ').replace(/，/g,', ');
  for(const row of descriptions)s=s.replaceAll(row[0],' '+row[locale==='ru'?2:1]+' ');
  return s.replace(/ +/g,' ').replace(/ ,/g,',').trim()
 }
 function texture(source){
  if(!western.test(source))return source;
  return words(source,[
   ['青灰','blue-gr[ae]y|серо-голуб[а-яё]*'],['黄铜','латун[а-яё]*'],['矿井','шахт[а-яё]+'],
   ['砖','кирпич[а-яё]*'],['木','дерев[а-яё]+'],['地砖','плитк[а-яё]*'],['金属','металл[а-яё]*'],
   ['岩石','скал[а-яё]*|камен[а-яё]*'],['混凝土','бетон[а-яё]*'],['铁锈','ржав[а-яё]*'],
   ['白','бел[а-яё]+'],['黑','ч[её]рн[а-яё]+'],['红','красн[а-яё]+'],['蓝','син[а-яё]+'],
   ['绿','зел[её]н[а-яё]+'],['灰','сер[а-яё]+'],['黄','ж[её]лт[а-яё]+'],['紫','фиолетов[а-яё]+'],
   ['冷','холодн[а-яё]+'],['暖','т[её]пл[а-яё]+'],['旧','пот[её]рт[а-яё]*|стар[а-яё]*']
  ])
 }
 return Object.freeze({build,route,batch,describe,texture})
})();
