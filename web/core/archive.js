// Read-only inspection of local GoldSrc maps and standard ZIPs.
// No filesystem paths are opened and archive entries never become scripts.
const KZRead=(()=>{
'use strict';
const MiB=1048576,ZIP_LIMIT=300000000,ENTRY_LIMIT=128*MiB,SELECT_LIMIT=192*MiB;
const fail=m=>{throw Error(m)};
const checkSignal=s=>{if(s?.aborted)throw new DOMException('操作已取消。','AbortError')};
const td=new TextDecoder('utf-8'),strict=new TextDecoder('utf-8',{fatal:true});
const base=p=>p.split('/').pop(),norm=p=>p.replace(/\\/g,'/').replace(/^\.\//,'').replace(/\/{2,}/g,'/'),low=p=>norm(p).toLowerCase(),num=v=>parseFloat(v)||0;
const count=(a,fn)=>a.reduce((n,x)=>n+Number(!!fn(x)),0),uniq=a=>[...new Set(a)],freq=a=>{let m=new Map();for(let v of a)m.set(v,(m.get(v)||0)+1);return [...m].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))};
const lut=Uint32Array.from({length:256},(_,n)=>{let c=n;for(let j=0;j<8;j++)c=(c&1)?0xedb88320^(c>>>1):c>>>1;return c>>>0});
function pathOf(bytes,flag){
 let name;try{name=strict.decode(bytes)}catch{
   if(flag&2048)fail('ZIP 的 UTF-8 路径编码无效。');
   try{name=new TextDecoder('gb18030',{fatal:true}).decode(bytes)}catch{fail('无法识别 ZIP 中的文件名编码，请重新压缩为 UTF-8。')}
 }
 const p=norm(name).normalize('NFC');
 if(!p||p.length>1024||/^(?:\/|[a-z]:)|[:\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]|(?:^|\/)\.{1,2}(?:\/|$)|[. ](?:\/|$)/i.test(p))fail('ZIP 中含绝对路径、上级目录或无效文件名。');
 return p
}
function openZip(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length<22)fail('文件过短，无法读取 ZIP。');
 if(bytes.length>ZIP_LIMIT)fail('ZIP 超过 300 MB，请精简地图包。');
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),uint=i=>v.getUint32(i,true),short=i=>v.getUint16(i,true);
 let end=bytes.length-22,min=Math.max(0,bytes.length-65557);
 while(end>=min&&(uint(end)!==0x06054b50||end+22+short(end+20)!==bytes.length))end--;
 if(end<min)fail('未找到完整 ZIP 目录，请检查压缩包是否损坏。');
 let n=short(end+10),ptr=uint(end+16),cdSize=uint(end+12);
 if(n===65535||ptr===0xffffffff||cdSize===0xffffffff||short(end+4)||short(end+6)||short(end+8)!==n||n>15000)fail('不支持 ZIP64、分卷或超过 15000 个条目的压缩包。');
 if(ptr+cdSize!==end)fail('ZIP 中央目录的边界无效。');
 const files=[],entries=new Set(),used=new Set(),spans=[],cd=ptr;
 let total=0;
 for(let i=0;i<n;i++){
   if(ptr+46>end||uint(ptr)!==0x02014b50)fail('ZIP 中央目录结构损坏。');
   const len=short(ptr+28),next=ptr+46+len+short(ptr+30)+short(ptr+32),flags=short(ptr+8);
   if(!len||len>4096||next>end||short(ptr+34))fail('ZIP 条目信息无效或文件名过长。');
   if(flags&0x2041)fail('压缩包包含加密条目，请先取消密码保护。');
   if(((uint(ptr+38)>>>16)&0xf000)===0xa000)fail('不读取带符号链接的 ZIP。');
   const p=pathOf(bytes.subarray(ptr+46,ptr+46+len),flags),id=low(p);
   if(used.has(id)&&!p.endsWith('/'))fail('ZIP 中存在重名文件，请先整理重复路径。');
   used.add(id);
   const f={p,flag:flags,method:short(ptr+10),size:uint(ptr+24),compressed:uint(ptr+20),offset:uint(ptr+42),crc:uint(ptr+16)};
   const h=f.offset;
   if(h+30>cd||uint(h)!==0x04034b50||short(h+6)!==flags||short(h+8)!==f.method||short(h+26)!==len)fail('ZIP 中央目录与本地文件头不匹配。');
   f.start=h+30+len+short(h+28);
   if(f.start+f.compressed>cd||f.size===0xffffffff)fail('ZIP 文件长度异常或不支持 ZIP64。');
   if(!(flags&8)&&(uint(h+14)!==f.crc||uint(h+18)!==f.compressed||uint(h+22)!==f.size))fail('ZIP 文件头与目录中的长度或校验值不一致。');
   for(let j=0;j<len;j++)if(bytes[h+30+j]!==bytes[ptr+46+j])fail('ZIP 中出现不一致的文件路径。');
   if(f.method===0&&f.size!==f.compressed)fail('ZIP 未压缩条目的长度不一致。');
   total+=f.size;if(total>1024*MiB)fail('ZIP 声明的解压总量超过 1 GiB，请精简后重试。');
   spans.push([h,f.start+f.compressed]);
   if(!p.endsWith('/')&&!/(^|\/)(__MACOSX|\.DS_Store|\._[^/]*)($|\/)/i.test(p)){
    entries.add(f);files.push(Object.freeze(f))
   }
   ptr=next
 }
 if(ptr!==end)fail('ZIP 条目数与目录记录不符。');
 spans.sort((a,b)=>a[0]-b[0]);for(let i=1;i<spans.length;i++)if(spans[i][0]<spans[i-1][1])fail('ZIP 中存在相互重叠的数据。');
 async function read(f,limit=ENTRY_LIMIT,signal){
   checkSignal(signal);
   if(!entries.has(f))fail('无法识别所选 ZIP 条目。');
   if(f.size>Math.min(limit,ENTRY_LIMIT))fail(base(f.p)+' 超过读取上限，请缩小文件。');
   const raw=bytes.subarray(f.start,f.start+f.compressed);
   let data=raw;
   if(f.method===8){
     if(typeof DecompressionStream==='undefined')fail('当前环境不支持 ZIP 解压。请先解压，再单独打开文件。');
     let reader;
     try{reader=new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()}
     catch{fail('当前环境不支持此压缩格式。请先解压，再单独打开文件。')}
     data=new Uint8Array(f.size);let pos=0;
     const stop=()=>reader.cancel().catch(()=>{});
     signal?.addEventListener('abort',stop,{once:true});
     try{
       while(true){
         const {value,done}=await reader.read();checkSignal(signal);if(done)break;
         if(pos+value.length>data.length){stop();fail('解压数据超出条目声明长度。')}
         data.set(value,pos);pos+=value.length
       }
     }catch(e){checkSignal(signal);fail('解压失败，请检查 '+base(f.p)+' 是否损坏。')}
     finally{signal?.removeEventListener('abort',stop);reader.releaseLock()}
     if(pos!==f.size)fail('解压数据长度不一致。')
   }else if(f.method!==0)fail('所选条目的压缩方式不受支持，仅支持 Store 和 Deflate。');
   let crc=0xffffffff;
   for(let pos=0;pos<data.length;){
     const next=Math.min(data.length,pos+4*MiB);
     for(;pos<next;pos++)crc=lut[(crc^data[pos])&255]^(crc>>>8);
     if(pos<data.length){await new Promise(resolve=>setTimeout(resolve,0));checkSignal(signal)}
   }
   checkSignal(signal);
   if(((crc^0xffffffff)>>>0)!==f.crc)fail('CRC 校验失败，请重新下载或压缩 '+base(f.p)+'。');
   return data
 }
 return {files:Object.freeze(files),read,size:bytes.length}
}
function bsp(bytes){
 if(bytes.length>ENTRY_LIMIT)fail("单张 BSP 上限为 128 MiB。");
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),i32=i=>d.getInt32(i,true),f32=i=>d.getFloat32(i,true);
 if(bytes.length<124||i32(0)!==30)throw Error('需要 GoldSrc BSP v30 文件。');
 const L=Array.from({length:15},(_,i)=>{const start=i32(4+i*8),size=i32(8+i*8);if(start<0||(size&&start<124)||size<0||start+size>bytes.length)throw Error('BSP 数据段越界。');return {start,size}});
 if(L[0].size>16000000||L[14].size%64||L[9].size%8||L[7].size%20)throw Error('当前 BSP 结构不符合支持范围。');
 const str=td.decode(bytes.subarray(L[0].start,L[0].start+L[0].size)).split('\0')[0];
 const es=[];let cur=null,key=null,tokens=0;
 for(const m of str.matchAll(/"([^"]*)"|[{}]/g)){
  if(++tokens>500000||es.length>60000||m[0].length>131072)fail('BSP 实体数据量超出支持范围。');
  if(m[0]==='{'){cur=Object.create(null);key=null}
  else if(m[0]==='}'){if(cur&&cur.classname)es.push(cur);cur=null;key=null}
  else if(cur){if(key===null)key=m[1];else{cur[key]=m[1];key=null}}
 }
 if(es[0]?.classname!=='worldspawn')throw Error('未找到 worldspawn。');
 const modelBB=k=>{
  if(!Number.isInteger(k)||k<0||k>=L[14].size/64)return null;
  return Array.from({length:6},(_,i)=>Math.round(f32(L[14].start+k*64+i*4)*100)/100);
 };
 const texCount=L[2].size>=4?i32(L[2].start):0;
 if(texCount<0||texCount>65536||4+texCount*4>L[2].size&&texCount)throw Error('纹理表大小异常。');
 let external=0;
 for(let i=0;i<texCount;i++){const o=i32(L[2].start+4+i*4);if(o===-1)continue;if(o<0||o+40>L[2].size)throw Error('纹理表偏移无效。');if(i32(L[2].start+o+24)===0)external++}
 const filter=c=>es.filter(e=>e.classname===c);
 const models=filter('cycler_sprite').filter(e=>/\.mdl$/i.test(e.model));
 const buttons=es.filter(e=>['func_button','func_rot_button'].includes(e.classname)),doors=filter('func_door');
 const center=e=>{const b=modelBB(Number(e.model?.slice(1)));return b?[0,1,2].map(k=>Math.round((b[k]+b[k+3])*.5*10)/10):null};
 const angleDown=e=>Number(e.angle)===-2||Number((e.angles||'').trim().split(/\s+/)[0])===90;
 const zeroLip=doors.filter(e=>e.lip!==undefined&&Number(e.lip)===0&&angleDown(e)&&num(e.dmg)>=0);
 const heal=es.filter(e=>['func_door','trigger_hurt','game_player_hurt'].includes(e.classname)&&num(e.dmg)<0||['func_healthcharger','item_healthkit'].includes(e.classname));
 const ref=uniq(es.flatMap(e=>Object.values(e)).map(norm).filter(v=>/^(?:models|sprites)\/[^"\n]+\.(mdl|spr)$/i.test(v)||/^[^"\n]+\.(wav|mp3)$/i.test(v)).map(v=>/\.(wav|mp3)$/i.test(v)&&!/^sound\//i.test(v)?'sound/'+v:v));
 const t=es[0].skyname;
 const wadCandidates=external?uniq((es[0].wad||'').split(';').map(p=>base(norm(p.trim()))).filter(p=>/\.wad$/i.test(p))):[];
 const counts=Object.fromEntries(freq(es.map(e=>e.classname)));
 return {entities:es.length,ct:filter('info_player_start').length,starts:count(buttons,e=>e.target==='counter_start'),ends:count(buttons,e=>e.target==='counter_off'),
   buttons:buttons.map(e=>[e.model||'',e.target||'—',center(e)]),heal:heal.length,tele:filter('trigger_teleport').length,breaks:filter('func_breakable').length,
   zero:zeroLip.map(e=>[e.model,center(e)]),door:doors.length,mdl:models.length,modelList:freq(models.map(e=>e.model)),classes:counts,resources:ref,sky:t||'',compiler:es[0].compiler||'未记录',box:modelBB(0),faces:L[7].size/20,clip:L[9].size/8,tex:texCount,external,hasLight:!!L[8].size,hasVis:!!L[4].size,
   light:filter('light').length,spot:filter('light_spot').length,ambient:filter('ambient_generic').length,ill:filter('func_illusionary').length,wadCandidates}
}
function isUKS(p){
 return !!(p&&typeof p==='object'&&(
  ((p.version===2||p.schemaVersion===2)&&p.editor==='UKS'&&typeof p.source==='string')||
  (p.version===1&&['draft','original'].includes(p.mode)&&p.edits&&Array.isArray(p.draft?.route)&&typeof p.prompt==='string')
 ))
}
async function catalog(z,signal){
 const all=z.files,bsps=all.filter(f=>/\.bsp$/i.test(f.p)),wads=all.filter(f=>/\.wad$/i.test(f.p)),assets=all.filter(f=>/\.(?:mdl|spr|tga|pak)$/i.test(f.p));
 const source=all.filter(f=>/\.(?:map|jmf|rmf|uks\.json)$/i.test(f.p));
 let budget=16*MiB;
 for(const f of all.filter(f=>/\.json$/i.test(f.p)&&!/\.uks\.json$/i.test(f.p)).slice(0,32)){
   if(f.size>budget||f.size>8*MiB)continue;budget-=f.size;
   try{const p=JSON.parse(td.decode(await z.read(f,8*MiB,signal)));if(isUKS(p))source.push(f)}catch{checkSignal(signal)}
 }
 const priority=f=>/\.uks\.json$/i.test(f.p)?0:/\.json$/i.test(f.p)?1:/\.jmf$/i.test(f.p)?2:/\.rmf$/i.test(f.p)?3:4;
 source.sort((a,b)=>priority(a)-priority(b)||a.p.localeCompare(b.p));
 if(source.length+bsps.length>1024)fail('地图包中可选地图过多，请分成小包。');
 return {source,bsps,wads,assets}
}
async function bundle(z,src,wads=[],assets=[],signal){
 if(!src||!/\.(?:json|map|jmf|rmf)$/i.test(src.p))fail('请选择一份地图源文件。');
 if(wads.length>64||assets.length>1024||wads.some(f=>!/\.wad$/i.test(f.p))||assets.some(f=>!/\.(?:mdl|spr|tga|pak)$/i.test(f.p)))fail('每次最多导入 64 个 WAD 和 1024 个预览资源。');
 const payload=[src,...wads,...assets];
 if(payload.reduce((n,f)=>n+f.size,0)>SELECT_LIMIT)fail('选中内容解压后超过 192 MiB，请减少 WAD 或预览资源。');
 const files=[],preview=[];
 for(const f of payload){
   checkSignal(signal);const bytes=await z.read(f,ENTRY_LIMIT,signal);
   if(f===src&&/\.json$/i.test(f.p)){
     let p;try{p=JSON.parse(td.decode(bytes))}catch{fail('该 JSON 文件损坏，请选择其他源文件。')}
     if(!isUKS(p))fail('该 JSON 不是 UKS 工程或支持的路线工程，请选择其他源文件。')
   }
   const asset=assets.includes(f);
   (asset?preview:files).push({name:asset?f.p:base(f.p),bytes:asset?bytes.slice():bytes})
 }
 checkSignal(signal);return {files,preview}
}
// A loose file picker gives basenames only. Never infer a verified directory from one.
const RES_LIMIT=2*MiB,assetExt=/\.(?:mdl|spr|wav|mp3|tga|bmp|wad|bik|txt)$/i;
const skyResources=sky=>sky?['bk','dn','ft','lf','rt','up'].map(t=>'gfx/env/'+sky+t+'.tga'):[];
function checkRes(name,bytes,opt={}){
 if(!(bytes instanceof Uint8Array)||bytes.length>RES_LIMIT)fail('RES 文件上限为 2 MiB。');
 const issues=[],refs=[],seen=new Map(),folders={mdl:'models/',spr:'sprites/',wav:'sound/',mp3:'sound/',tga:'gfx/',bik:'media/'};
 let problems=0,duplicate=0,encoding='UTF-8 / ASCII',text='';
 const warn=(i,msg)=>{problems++;if(issues.length<128)issues.push((i?'第 '+i+' 行　':'')+msg)};
 try{
  if(bytes[0]===255&&bytes[1]===254||bytes[0]===254&&bytes[1]===255){
   encoding=bytes[0]===255?'UTF-16 LE':'UTF-16 BE';
   text=new TextDecoder(encoding==='UTF-16 LE'?'utf-16le':'utf-16be',{fatal:true}).decode(bytes);
   warn(0,'检测到 UTF-16，请另存为 UTF-8 无 BOM，并尽量使用英文资源路径。')
  }else{
   text=strict.decode(bytes);
   if(bytes[0]===239&&bytes[1]===187&&bytes[2]===191)warn(0,'检测到 UTF-8 BOM，建议移除，以免首个路径多出不可见字符。')
  }
 }catch{
  try{text=new TextDecoder('gb18030',{fatal:true}).decode(bytes);encoding='可能为 GB18030';warn(0,'并非有效 UTF-8，已按 GB18030 尝试解码。请核对文件名并转换到 UTF-8 无 BOM。')}
  catch{encoding='无法识别';warn(0,'无法识别文本编码，请把 RES 转为 UTF-8 无 BOM 后重试。')}
 }
 if(text.includes('\0')){warn(0,'发现空字节，文件可能是二进制或没有标记的 UTF-16，请检查编码。');text=''}
 const rows=text.split(/\r\n?|\n/,32770);
 if(rows.length>32769||rows.length===32769&&rows.at(-1)!=='')fail('RES 最多检查 32768 行。');
 for(const [j,row] of rows.entries()){
  const i=j+1;let v=row.trim();if(!v||v.startsWith('//')||v.startsWith(';'))continue;
  if(v.length>1024){warn(i,'单行过长，请一行填写一个资源路径。');continue}
  if(v.startsWith('"')){
   const hit=/^"([^"]+)"(?:\s*(?:\/\/|;).*)?$/.exec(v);
   if(!hit){warn(i,'引号或行尾内容有误，请一行填写一项。');continue}v=hit[1]
  }else v=v.replace(/\s+(?:\/\/|;).*$/,'').trim();
  if(v.includes('\\'))warn(i,'请使用正斜杠 / 分隔目录。');
  const path=v.replace(/\\/g,'/'),key=path.toLowerCase(),parts=path.split('/'),ext=key.split('.').pop();
  if(!path||/[:*?<>|"#\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069\ufeff]/.test(path)||parts.some(t=>!t||/^(?:\.{1,2}|(?:con|prn|aux|nul|com\d|lpt\d)(?:\..*)?)$/i.test(t)||/[. ]$/.test(t))){
   warn(i,'路径无效。请去掉盘符、绝对路径、空目录、上级目录或非法字符。');continue
  }
  if(!assetExt.test(path)){warn(i,'无法识别此类资源，请检查扩展名和路径　'+path.slice(0,120));continue}
  if(key.startsWith('cstrike/')||key.startsWith('valve/'))warn(i,'路径应从游戏目录内开始，请去掉 '+parts[0]+'/ 前缀。');
  else if(Object.hasOwn(folders,ext)&&!key.startsWith(folders[ext])||ext==='wad'&&parts.length!==1||ext==='txt'&&!/^(maps|overviews|sprites)\//.test(key)||ext==='bmp'&&!/^(gfx|overviews)\//.test(key))warn(i,'资源所在目录需要核对　'+path.slice(0,120)+(Object.hasOwn(folders,ext)?'　建议使用 '+folders[ext]:''));
  else if(opt.kzEnhanced!==false&&/^(models|sprites|sound)\/[^/]+$/i.test(path))warn(i,'请给投稿资源使用专属子目录　'+path.slice(0,120));
  if(path.length>127||/[^\x21-\x7e]/.test(path))warn(i,'路径较长、含空格或非 ASCII 字符，请验证下载和加载兼容性。');
  if(seen.has(key)){const old=seen.get(key);duplicate++;warn(i,'与第 '+old.i+' 行重复'+(old.path===path?'':'，路径大小写不一致')+'　'+path.slice(0,100));continue}
  seen.set(key,{path,i});refs.push(path)
 }
 const id=base(name).replace(/\.res$/i,''),bspName=opt.bspName&&base(opt.bspName).replace(/\.bsp$/i,'');
 if(bspName&&id!==bspName)warn(0,(low(id)===low(bspName)?'RES 与 BSP 名称大小写不一致。':'RES 与 BSP 不同名。')+'应为 '+bspName.slice(0,128)+'.res。');
 if(opt.zip&&name!=='maps/'+(bspName||id)+'.res')warn(0,'RES 应放到 ZIP 根目录下的 maps/ 中，文件名与 BSP 一致。');
 const data=opt.bsp||null,hasPaths=Array.isArray(opt.paths),paths=opt.paths||[],names=opt.names||[];
 if(paths.length+names.length>15000)fail('最多可核对 15000 个文件。');
 const map=new Map(),loose=new Map(),unlisted=[],caseMismatch=[],casePairs=[],resMissing=[],ambiguous=[],matchedLoose=[],refCase=[],bspNotListed=[],skyNotListed=[],wadNotListed=[];
 const mismatch=(path,found)=>{caseMismatch.push(path);casePairs.push(path+' ↔ '+found)};
 for(const p of paths){
  const key=low(p);if(map.has(key)){warn(0,'所选目录中有重复或大小写冲突的文件　'+p.slice(0,120));continue}
  map.set(key,p);
  if(assetExt.test(p)&&(/^(?:gfx|models|sprites|sound|maps|media|overviews)\//i.test(p)||/^[^/]+\.wad$/i.test(p))&&!seen.has(key))unlisted.push(p)
 }
 for(const n of names){const k=low(base(n));loose.set(k,loose.has(k)?null:base(n))}
 const refNames=new Map();
 for(const path of refs){const k=low(base(path));refNames.set(k,(refNames.get(k)||0)+1)}
 for(const path of refs){
  const k=low(path),filename=low(base(path));
  if(map.has(k)){if(path!==map.get(k))mismatch(path,map.get(k));continue}
  if(loose.has(filename)){
   const n=loose.get(filename);
   if(!n||refNames.get(filename)>1){ambiguous.push(path);continue}
   if(base(path)!==n)mismatch(path,n);
   matchedLoose.push(path);continue
  }
  if(hasPaths||names.length)resMissing.push(path)
 }
 if(data)for(const [items,missing] of [[data.resources,bspNotListed],[skyResources(data.sky),skyNotListed],[data.wadCandidates||[],wadNotListed]]){
  for(const path of items){
   const ref=seen.get(low(path));
   if(!ref)missing.push(path);
   else if(ref.path!==path)refCase.push(path+' ↔ '+ref.path)
  }
 }
 return {resOnly:true,name:id,file:name,bytes:bytes.length,encoding,issues,problems,duplicate,refs,refCount:refs.length,compared:hasPaths||!!names.length,hasPaths,bspName,
  caseMismatch,casePairs,resMissing,unlisted,ambiguous,matchedLoose,bspNotListed,skyNotListed,wadNotListed,refCase,hasBsp:!!data,zip:!!opt.zip}
}
function resLines(r,full=false){
 const lines=[],add=(tag,t)=>lines.push([tag,t]);
 const list=(label,items)=>{
  if(!items.length)return;
  if(full){add('核对',label+'（'+items.length+'）');for(const x of items)add('路径',x)}
  else add('核对',label+'（'+items.length+'）　'+items.slice(0,6).map(x=>x.slice(0,180)).join('、')+(items.length>6?' …':''))
 };
 if(!r.refCount)add('复查','RES 清单为空或没有可识别的条目。若纹理已内嵌且无其他依赖，可以保留空清单。');
 if(!r.problems&&r.refCount)add('已查','已检查 '+r.refCount+' 条路径的写法、目录和重复项。');
 if(r.problems){
  add('复查','共 '+r.problems+' 项提醒，其中重复 '+r.duplicate+' 项。'+(r.problems>r.issues.length?'仅列前 '+r.issues.length+' 项。':''));
  for(const issue of r.issues.slice(0,full?128:15))add('复查',issue);
  if(!full&&r.issues.length>15)add('提示','可保存检查记录，查看其余提示及待核对路径。')
 }
 if(!r.compared)add('跳过','没有提供资源目录或地图 ZIP，无法核验文件是否存在。');
 if(r.hasBsp)add('已查','已比对 '+(r.bspName?r.bspName+'.bsp':'BSP')+' 中可识别的模型、精灵、音频、天空与外部纹理库线索。');
 else add('跳过','未提供 BSP，无法检查实体引用。');
 if(r.compared&&r.refCount&&!r.resMissing.length&&!r.caseMismatch.length&&!r.ambiguous.length&&!r.matchedLoose.length)add('已查','清单路径均能在'+(r.zip?'包内':'所选目录中')+'找到，大小写一致。');
 list(r.zip?'RES 中列出，包内未见':'RES 中列出，所选文件中未见',r.resMissing);
 list(r.zip?'包内资源未列入 RES':'目录中未列入 RES 的资源',r.unlisted);
 list('文件路径大小写与 RES 不同',r.casePairs);
 list('BSP 引用未列入 RES，请区分游戏自带资源',r.bspNotListed);
 list('天空贴图未列入 RES，请确认是否使用自带天空',r.skyNotListed);
 list('BSP 的候选 WAD 未列入 RES，请确认实际使用了哪些外部纹理库',r.wadNotListed);
 list('BSP 与 RES 引用大小写不同',r.refCase);
 list('同名文件有多处，无法确定目录',r.ambiguous);
 if(r.matchedLoose.length)add('提示','有 '+r.matchedLoose.length+' 项只匹配到散文件名，目录未验证。可选择资源目录或用 ZIP 复查。');
 if(!r.zip)add('提示','检查在本机完成，仅比较路径与已选数据。请另查模型附带文件和游戏自带资源。');
 return lines
}
async function inspect(z,file,signal,kzEnhanced=true){
 if(!file||!/\.bsp$/i.test(file.p))fail('请选择一张 BSP。');
 const paths=z.files.map(o=>o.p),id=base(file.p).slice(0,-4),a=bsp(await z.read(file,ENTRY_LIMIT,signal));
 const r=z.files.find(x=>low(x.p)===low('maps/'+id+'.res'));
 const candidates=z.files.filter(f=>/\.res$/i.test(f.p));
 const candidate=r||candidates.find(f=>low(base(f.p))===low(id+'.res'))||(candidates.length===1?candidates[0]:null);
 const resCheck=candidate?checkRes(candidate.p,await z.read(candidate,RES_LIMIT,signal),{bspName:file.p,bsp:a,paths,zip:true,kzEnhanced}):null;
 const docs=kzEnhanced?z.files.filter(f=>/\.txt$/i.test(f.p)&&f.size<=512*1024):[];
 let discord=false;
 for(const f of docs.slice(0,20)){
   try{const t=td.decode(await z.read(f,512*1024,signal));if(/discord\s*[:：=@-]?\s*[a-z0-9_.]{2,}/i.test(t)){discord=true;break}}catch{checkSignal(signal)}
 }
 const assets=paths.filter(p=>/^(?:gfx|models|sprites|sound|maps)\/.*\.(?:tga|bmp|mdl|wav|mp3|spr|wad|bik|txt)$/i.test(p)||/^[^/]+\.wad$/i.test(p));
 const pp=new Set(paths.map(low));
 const bare=assets.filter(p=>/^(?:models|sprites|sound)\/[^/]+$/i.test(p));
 const missing=uniq(a.resources.filter(p=>!pp.has(low(p))));
 const skyPaths=skyResources(a.sky);
 return {name:id,file:file.p,bytes:z.size,...a,kzEnhanced,root:file.p==='maps/'+id+'.bsp',res:!!r,resCheck,refCount:resCheck?.refCount||0,discord,txt:docs.map(f=>f.p),bare,missing,
  caseMismatch:resCheck?.caseMismatch||[],missingSky:skyPaths.filter(p=>!pp.has(low(p))),
  resMissing:resCheck?.resMissing||[],unlisted:resCheck?.unlisted||[],
  invalidName:/_(?:beta\d*|v\d+(?:\.\d+)*|alpha\d*|rc\d*)(?:_|$)/i.test(id),tag:/^kz_/i.test(id)}
}
async function analyze(name,bytes,signal,kzEnhanced=true){
 checkSignal(signal);
 if(/\.res$/i.test(name))return checkRes(name,bytes,{kzEnhanced});
 if(/\.bsp$/i.test(name))return {name:base(name).slice(0,-4),file:name,bytes:bytes.length,...bsp(bytes),single:true,kzEnhanced};
 const z=openZip(bytes),bs=z.files.filter(x=>/\.bsp$/i.test(x.p));
 if(bs.length!==1)fail('压缩包有 '+bs.length+' 张 BSP，请从地图包列表中选择。');
 return inspect(z,bs[0],signal,kzEnhanced)
}
function report(a,full=false){
 if(a.resOnly)return resLines(a,full);
 const kz=a.kzEnhanced!==false;
 const lines=[],add=(tag,s)=>lines.push([tag,s]);
 const check=(ok,s)=>add(ok?'已查':'复查',s);
 const paths=(names,s)=>{if(names.length)add('核对',s+'（'+names.length+'）　'+names.slice(0,6).map(n=>n.slice(0,180)).join('、')+(names.length>6?' …':''))};
 if(kz){
  check(a.ct>=16,'CT 出生点 '+a.ct+' 个'+(a.ct<16?'，还需补 '+(16-a.ct)+' 个。':'，仍需检查空间。'));
  check(a.starts===1&&a.ends===1,'常用计时按钮　counter_start × '+a.starts+'，counter_off × '+a.ends+'。其他命名或转发需人工确认。');
  add(a.heal?'候选':'复查','可能的补血设施 '+a.heal+' 个。确认可用或准备无补血通关录像。');
  if(a.zero.length)add('复查','下沉门中有 '+a.zero.length+' 个显式设置 lip 0，请检查贴图冲突。');
  if(a.breaks)add('复查','可破坏实体 '+a.breaks+' 个。请检查插件删除后会不会出现捷径。');
 }else{
  const t=a.classes.info_player_deathmatch||0;
  check(a.ct>0&&t>0,'CT 出生点 '+a.ct+' 个，T 出生点 '+t+' 个。请检查两队的出生空间。')
 }
 check(a.hasVis&&a.hasLight,'可见性数据'+(a.hasVis?'已找到':'为空')+'，光照数据'+(a.hasLight?'已找到。':'为空。'));
 if(a.external)add('复查','有 '+a.external+' 张外部纹理，请确认 WAD 依赖。');
 if(a.single)add('跳过',kz?'本次只检查 BSP。请用发布 ZIP 检查 maps/ 路径、RES 和联系方式。':'本次只检查 BSP。打开地图 ZIP 可核对 maps/ 路径、RES 和配套资源。');
 else{
  check(a.root,'BSP 路径　'+a.file+'　要求放在 ZIP 根目录下的 maps/ 内。');
  check(a.bytes<=ZIP_LIMIT,'ZIP 大小 '+(a.bytes/1000000).toFixed(2)+(kz?' MB，社区上限为 300 MB。':' MB。'));
  if(kz&&(a.invalidName||a.tag))add('复查',(a.invalidName?'去掉版本、测试后缀。':'')+(a.tag?'请确认已获准使用 kz_ 前缀。':''));
  check(a.res,a.res?'同名 RES 列出 '+a.refCount+' 项。':'未找到 maps/'+a.name+'.res。');
  if(kz)add(a.discord?'候选':'复查',a.discord?'TXT 中发现 Discord 联系字段，请核对账号。':'未识别到 Discord 联系字段，请检查投稿 TXT。');
  if(a.resCheck){
   if(!a.res)add('复查','以下按候选清单 '+a.resCheck.file.slice(0,180)+' 核对，请更正路径或文件名。');
   for(const pair of resLines(a.resCheck,full))lines.push(pair)
  }
  if(kz)paths(a.bare,'资源缺少专属子目录');
  paths(a.missing,'BSP 引用，包内未见，请区分游戏自带资源');
  if(a.missingSky.length)add('核对','天空 '+a.sky.slice(0,90)+' 缺少 '+a.missingSky.length+' 面，请确认是否使用自带天空。')
 }
 if(kz){
  add('实测','检查 mpbhops 关闭时的完整路线、回程、陷阱、捷径、标距及稳定 100 FPS。常规图以 60 秒为目标，特殊短图至少 20 秒，Slide 至少 30 秒。');
  add('人工','核对重名、社区标志和授权标签。重新投稿需附改动清单。检查结果不能替代社区审核。');
 }else add('实测','请在 CS 1.6 中检查出生位置、实体触发和资源加载。');
 return lines
}
return {openZip,bsp,analyze,inspect,catalog,bundle,report,checkRes,RES_LIMIT,ZIP_LIMIT,ENTRY_LIMIT,SELECT_LIMIT}
})();
