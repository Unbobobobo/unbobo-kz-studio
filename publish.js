// Local, uncompressed CS 1.6 or KZ community package. Only the caller's BSP and selected
// resources are included. BSP strings are hints, never paths to read from disk.
const Publish=(()=>{
 'use strict';
 const MAX=300000000,MAX_FILES=2048,encode=new TextEncoder(),decode=new TextDecoder();
 const fail=m=>{throw Error(m)},lower=s=>s.toLowerCase(),base=p=>p.split('/').pop();
 const unsafe=/^(?:con|aux|nul|prn|com\d|lpt\d)(?:\.|$)/i;
 const allowed=/^(?:models\/(?:[\w-]+\/)*[\w-]+\.mdl|sprites\/(?:[\w-]+\/)*[\w-]+\.spr|sound\/(?:[\w-]+\/)*[\w-]+\.(?:wav|mp3)|gfx\/env\/[\w-]+\.tga|[\w-]+\.wad)$/i;
 function valid(p){
  return typeof p==='string'&&p.length<=127&&allowed.test(p)&&!p.split('/').some(s=>unsafe.test(s))
 }
 function inspect(filename,bytes,kzEnhanced=true){
  if(!/^[\w-]{1,52}\.bsp$/i.test(filename)||unsafe.test(filename))fail('请使用字母、数字、短横线和下划线命名，再重新编译。');
  if(!(bytes instanceof Uint8Array)||bytes.length>MAX)fail('BSP 过大或没有读到有效数据。');
  const info=KZRead.bsp(bytes),name=filename.slice(0,-4),paths=new Map(),warnings=[];
  function add(p){
   if(!valid(p)){if(warnings.length<12)warnings.push('不支持的资源名，请在工程中修改后重新编译　'+p.slice(0,128));return}
   const key=lower(p);
   if(paths.size>=MAX_FILES&&!paths.has(key))fail('引用超过 '+MAX_FILES+' 个，请先精简地图。');
   if(paths.has(key)&&paths.get(key)!==p)fail('BSP 内同一资源使用了不同大小写，请统一后重新编译　'+p);
   paths.set(key,p)
  }
  for(const p of info.resources)add(p);
  if(info.sky)for(const side of ['bk','dn','ft','lf','rt','up'])add('gfx/env/'+info.sky+side+'.tga');
  const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),start=d.getUint32(4,true);
  const entities=decode.decode(bytes.subarray(start,start+d.getUint32(8,true)));
  // The reader validates the lump bounds. Only look for WAD in worldspawn.
  const world=entities.match(/^\s*\{((?:"[^"]*"|[^"}])*)\}/)?.[1]||'';
  const wad=(world.match(/"wad"\s*"([^"]*)"/i)?.[1]||'').split(';').map(p=>base(p.trim().replace(/\\/g,'/'))).filter(Boolean);
  if(info.external){
   for(const file of wad)add(file);
   warnings.push('发现 '+info.external+' 张外部纹理。WAD 文件名仅供核对，请确认所需纹理已提供。')
  }
  if(kzEnhanced){
   if(/^(?:untitled|route_draft|lidu_edit)$|_(?:beta\d*|alpha\d*|v\d+|rc\d*|export)(?:_|$)/i.test(name))warnings.push('当前名称可能是临时名或有版本后缀，请改名后重新编译。');
   if(/^kz_/i.test(name))warnings.push('kz_ 前缀须在社区批准后使用。');
   if([...paths.values()].some(p=>/^(?:models|sprites|sound)\/[^/]+$/i.test(p)))warnings.push('有资源直接放在公共目录。请在工程里改为专属子目录与文件名，再重新编译。');
   if(info.ct<16||info.starts!==1||info.ends!==1||!info.heal)warnings.push('识别到 '+info.ct+' 个 CT 出生点，起点 '+info.starts+' 个，终点 '+info.ends+' 个，回血装置 '+info.heal+' 个。请核对计时目标名、出生点和回血设置。');
  }else if(!info.ct||!info.classes.info_player_deathmatch){
   warnings.push('识别到 CT 出生点 '+info.ct+' 个、T 出生点 '+(info.classes.info_player_deathmatch||0)+' 个。请检查两队出生点。')
  }
  const names=new Map();
  for(const p of paths.values()){
   const key=lower(base(p));
   names.set(key,names.has(key)?null:p)
  }
  return {filename,name,bytes,info,paths,names,warnings,wad,kzEnhanced}
 }
 // Folder imports retain cstrike-relative paths. A loose file is mapped only
 // by an unambiguous reference, or when its root is fixed (TGA or WAD).
 function candidate(meta,file){
  const rel=file.webkitRelativePath||'',n=file.name;
  if(!file.size||file.size>MAX||!/^[-\w]+\.(?:mdl|spr|tga|wav|mp3|wad)$/i.test(n))return null;
  let path=rel;
  if(path){
   if(!/^(?:[^/\\:.\x00-\x1f][^/\\:\x00-\x1f]*\/)[\w/-]+\.\w+$/.test(path)||base(path)!==n)return null;
   if(!/^(?:models|sprites|gfx|sound)\//i.test(path))path=path.slice(path.indexOf('/')+1)
  }else{
   const key=lower(n);
   path=meta.names.has(key)?meta.names.get(key):/\.wad$/i.test(n)?n:/\.tga$/i.test(n)?'gfx/env/'+n:null
  }
  if(!valid(path))return null;
  const match=meta.paths.get(lower(path));
  return {path:match||path,file,selected:!!match,matched:!!match}
 }
 function checkHeader(path,b){
  const ext=lower(path.split('.').pop()),v=new DataView(b.buffer,b.byteOffset,b.byteLength);
  const tag=decode.decode(b.subarray(0,4)),u=i=>v.getUint32(i,true),w=i=>v.getUint16(i,true);
  let ok=false;
  if(b.length>=12)switch(ext){
   case 'mdl':ok=b.length>=76&&['IDST','IDSQ'].includes(tag)&&u(4)===10;break;
   case 'spr':ok=b.length>=42&&tag==='IDSP'&&u(4)===2;break;
   case 'wav':ok=tag==='RIFF'&&decode.decode(b.subarray(8,12))==='WAVE'&&u(4)+8<=b.length;break;
   case 'mp3':ok=tag.startsWith('ID3')||b[0]===255&&(b[1]&224)===224;break;
   case 'wad':ok=tag==='WAD3'&&u(4)>0&&u(8)>=12&&u(8)+32*u(4)<=b.length;break;
   case 'tga':ok=b.length>=18&&b[1]===0&&[2,10].includes(b[2])&&w(12)>0&&w(14)>0&&[24,32].includes(b[16])&&18+b[0]+(b[2]===2?w(12)*w(14)*b[16]/8:1)<=b.length;break
  }
  if(!ok)fail('文件头与预期格式不符，请替换或排除　'+path)
 }
 function plan(meta,rows,opt={},preview=false){
  const kz=meta.kzEnhanced!==false;
  const discord=kz?(opt.discord||'').trim().replace(/^@/,''):'',changes=kz?(opt.changes||'').trim().replace(/\r\n?|\n/g,'\r\n'):'';
  if(kz&&!preview){
   if(!/^[a-z0-9_.]{2,32}(?:#\d{4})?$/i.test(discord)||!/[a-z0-9]/i.test(discord)||discord.includes('..'))fail('请输入 Discord 用户名，例如 unbobo。请勿填写显示名、邮箱或邀请链接。');
   if(opt.resubmit&&(!changes||changes.length>8192||/[\0-\x08\x0b\x0c\x0e-\x1f]/.test(changes)))fail('重投时请填写简短的改动说明，最多 8192 个字符。');
   if(!opt.confirm)fail('请先核对资源、地图名和社区标志，并勾选确认。')
  }
  const included=rows.filter(r=>r.selected),seen=new Set(),root='maps/'+meta.name;
  if(included.length>MAX_FILES)fail('所选文件过多，请先精简资源。');
  for(const r of included){
   const c=candidate(meta,r.file);
   if(!c||c.path!==r.path)fail('资源路径无效，请重新选择。');
   const key=lower(r.path);
   if(seen.has(key))fail('路径重复，请只勾选一个文件　'+r.path);
   seen.add(key)
  }
  included.sort((a,b)=>a.path.localeCompare(b.path));
  const missing=[...meta.paths].filter(([key])=>!seen.has(key)).map(([,path])=>path);
  const content=Object.create(null);
  content[root+'.bsp']=meta.bytes;
  content[root+'.res']=encode.encode((included.map(r=>r.path).join('\r\n')||'// No additional resources')+'\r\n');
  if(kz){
   content['author.txt']=encode.encode('Discord: '+discord+'\r\n');
   if(opt.resubmit)content['changes.txt']=encode.encode('\ufeff'+changes+'\r\n')
  }
  // ZIP STORE has 76 bytes of metadata per entry and a 22 byte end record.
  let size=22;
  for(const [key,data] of Object.entries(content))size+=76+2*key.length+data.length;
  for(const r of included)size+=76+2*r.path.length+r.file.size;
  if(!preview&&size>MAX)fail(kz?'压缩包超过 300 MB。请精简资源，或在 Discord 联系社区管理员。':'压缩包超过 300 MB，请精简资源后再试。');
  return {size,content,included,missing}
 }
 async function build(meta,rows,opt){
  const {size,content,included}=plan(meta,rows,opt);
  for(const {path,file} of included){
   const bytes=new Uint8Array(await file.arrayBuffer());
   if(bytes.length!==file.size)fail('所选文件发生变化，请重新选择　'+path);
   checkHeader(path,bytes);content[path]=bytes
  }
  const blob=Studio.zip(content);
  if(blob.size!==size||blob.size>MAX)fail('打包后大小校验失败，已停止保存。');
  return blob
 }
 return {inspect,candidate,valid,checkHeader,plan,build,MAX,MAX_FILES}
})();
