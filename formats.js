// UKS editable GoldSrc interchange. Version-specific fields are decoded from bounded byte buffers.
const IO=(()=>{
'use strict';
const S=Studio,K=SolidKit,fail=m=>{throw Error(m)},rnd=n=>+n.toFixed(6);
const V=v=>v.map(rnd).join(' '),zero=[0,0,0],dv=(a,b)=>K.sub(a,b),add=S.add,dist=a=>Math.hypot(...a);
const norm=p=>K.cross(dv(p[0],p[1]),dv(p[2],p[1]));
function text(b){try{return new TextDecoder('utf-8',{fatal:true}).decode(b)}catch{try{return new TextDecoder('gb18030',{fatal:true}).decode(b)}catch{return new TextDecoder('windows-1252').decode(b)}}}
function clean(t){return String(t??'').replace(/\0.*$/s,'').trim()}
function material(n){n=clean(n).toUpperCase();if(!n||/[\s"\\\x00-\x1f]/.test(n)||n.length>80)fail('无效纹理名 '+n.slice(0,60));return n}
function axes(p,rot=0,dx=0,dy=0,sx=1,sy=1){
 const [x,y,z]=norm(p).map(Math.abs),u=x>y&&x>z?[0,1,0]:[1,0,0],v=z>=x&&z>=y?[0,-1,0]:[0,0,-1],a=rot*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
 return [...u.map((k,i)=>k*c-v[i]*s),dx,...v.map((k,i)=>k*c+u[i]*s),dy,rot,sx||1,sy||1]
}
function line(p,t,uv=axes(p)){
 if(p.length!==3||uv.length!==11||![...p.flat(),...uv].every(x=>Number.isFinite(x)&&Math.abs(x)<1e9)||dist(norm(p))<1e-6)fail('几何面退化或数值异常。');
 const u=uv.slice();if(!u[9])u[9]=1;if(!u[10])u[10]=1;
 return p.map(v=>'( '+V(v)+' )').join(' ')+' '+material(t)+' [ '+V(u.slice(0,4))+' ] [ '+V(u.slice(4,8))+' ] '+V(u.slice(8))
}
const ent=(name='worldspawn')=>({kv:{classname:name},solids:[]});
function prop(kv,k,v){if(!k||['constructor','__proto__','prototype'].includes(k))return;if(kv.classname==='multi_manager'&&k in kv&&k!=='classname'){let i=1;while(k+'#'+i in kv)i++;k+='#'+i}kv[k]=String(v)}
const brushCache=new WeakMap();
function geo(b){if(!brushCache.has(b)){if(b.length<4||b.length>128)fail('单个 Brush 需 4–128 个面。');let g=S.brush(b);if(g.size.some(x=>x<.001||!Number.isFinite(x)))fail('无效 Brush 尺寸。');brushCache.set(b,g)}return brushCache.get(b)}
function readMAP(src){
 src=src.replace(/^\ufeff/,'').replace(/\r\n?/g,'\n');
 let i=0,lineNo=1,all=[],budget=0;
 const err=m=>fail('MAP 第 '+lineNo+' 行 · '+m);
 function ws(){while(i<src.length){if(src[i]==='/'&&src[i+1]==='/'){let k=src.indexOf('\n',i);i=k<0?src.length:k}else if(/\s/.test(src[i])){if(src[i++]==='\n')lineNo++}else break}}
 const next=()=>{ws();return src[i]};
 function take(c){if(next()!==c)err('应为 '+c+'，请检查文件结构');i++}
 function quoted(){take('"');let r='';while(i<src.length){let c=src[i++];if(c==='"')return r;if(c==='\n')err('字符串没有闭合');if(c==='\\'&&src[i]==='"'&&!/[\r\n\s]/.test(src[i+1]||' '))c=src[i++];r+=c}err('字符串截断')}
 function tok(){ws();let a=i;while(i<src.length&&!/[\s()[\]]/.test(src[i]))i++;if(a===i)err('缺少字段');return src.slice(a,i)}
 function number(){let n=Number(tok());if(!Number.isFinite(n))err('数值无效');return n}
 function vec(n){return Array.from({length:n},number)}
 function face(){const p=[];for(let j=0;j<3;j++){take('(');p.push(vec(3));take(')')}
 const t=next()==='"'?quoted():tok();let uv;
 if(next()==='['){take('[');const a=vec(4);take(']');take('[');const b=vec(4);take(']');uv=a.concat(b,vec(3))}
 else{const [dx,dy,r,x,y]=vec(5);uv=axes(p,r,dx,dy,x,y)}
 if(/[-+.\d]/.test(next()||'')){for(let j=0;j<3;j++)number()}
 return line(p,t,uv)}
 while(next()){
  take('{');const e=ent('');while(next()!=='}'){
   if(next()==='"'){const k=quoted(),v=quoted();prop(e.kv,k,v)}
   else if(next()==='{'){take('{');let b=[];while(next()==='('){b.push(face());if(++budget>180000)err('本版最多读取 18 万个面。')}take('}');e.solids.push(b)}
   else err('仅支持 GoldSrc / Quake 平面 Brush，不能读曲面或 VMF。')
  }take('}');all.push(e)
 }
 return normalize(all,'MAP')
}
function normalize(all,format,warnings=[]){
 const wi=all.findIndex(e=>e.kv.classname==='worldspawn');if(wi<0)fail('缺少 worldspawn，未载入。');
 const w=all.splice(wi,1)[0];all.unshift(w);
 if(all.some((e,i)=>!e.kv.classname||(i&&e.kv.classname==='worldspawn')))fail('实体类别缺失或 worldspawn 重复。');
 if(w.kv._uks_credit&&w.kv._uks_view){
  let k=w.solids.findIndex(b=>b.some(l=>l.includes(' UKS_UNBOBO [')));
  if(k>=0){const u=w.kv._uks_view.split(/\s+/).map(Number),a=w.solids.slice(k,k+6);if(a.length!==6||!a.every(b=>b.length===6&&b.every(l=>/ (UKS_UNBOBO|KB_SIDE) \[/.test(l))))fail('原有 UKS 签名区结构已变动，避免误删，请使用原工程。');
  const g=geo(a[0]),idx=all.findIndex(e=>{let p=(e.kv.origin||'').split(/\s+/).map(Number);return e.kv.classname==='light'&&/^248 249 244 /.test(e.kv._light||'')&&p[0]===u[0]&&p[1]===u[1]&&p[2]<g.lo[2]&&p[2]>u[2]});if(idx<1)fail('已有签名区的灯光被改变，请从 UKS 工程打开。');all.splice(idx,1);w.solids.splice(k,6)}
  delete w.kv._uks_credit;delete w.kv._uks_view
 }
 let count=0;
 for(let e of all)for(let b of e.solids){
  count++;try{geo(b)}catch(err){fail('第 '+count+' 个 Brush 无法重建，已中止导入。'+err.message)}
 }
 let wad=w.kv.wad||'';delete w.kv.wad;w.kv.mapversion='220';
 return {all,format,warnings,count,wad}
}
function bin(b){
 const d=new DataView(b.buffer,b.byteOffset,b.byteLength);let i=0;
 function get(n){if(n<0||i+n>d.byteLength)fail('文件不完整，读取至字节 '+i);let a=i;i+=n;return a}
 const int=()=>d.getInt32(get(4),true),num=()=>{let f=d.getFloat32(get(4),true);if(!Number.isFinite(f))fail('无效浮点值，字节 '+i);return f},count=(max=100000)=>{let n=int();if(n<0||n>max)fail('异常记录数 '+n+'，字节 '+i);return n};
 const str=n=>{const bytes=b.subarray(get(n),i),end=bytes.indexOf(0);return text(end<0?bytes:bytes.subarray(0,end))},js=()=>{let n=int();return n===-1?'':str(n)},cs=()=>str(d.getUint8(get(1))),v=()=>[num(),num(),num()],skip=n=>{get(n)};
 const many=(fn,max)=>Array.from({length:count(max)},fn),props=(kv,read)=>many(()=>{let k=read(),v=read();prop(kv,k,v)},32768);
 return {int,num,count,str,js,cs,v,skip,many,props,left:()=>b.length-i}
}
function fromPolys(fs){
 let verts=fs.flatMap(f=>f.v);if(!verts.length)verts=fs.flatMap(f=>f.p||[]);if(!verts.length)fail('空多面体。');
 const mid=K.avg(verts);
 const rows=fs.map(f=>{
  let p=f.p;
  if(!p||dist(norm(p))<1e-5){if(f.v.length<3)fail('二进制面少于三个顶点。');p=f.v.slice(0,3);for(let j=3;j<f.v.length;j++){let q=[p[0],p[1],f.v[j]];if(dist(norm(q))>dist(norm(p)))p=q}}
  if(K.dot(norm(p),K.sub(p[0],mid))<0)p=[p[2],p[1],p[0]];
  return line(p,(f.t||'UKS_MISSING').split(/[\\/]/).pop(),f.a||axes(p,...f.legacy))
 });geo(rows);return rows
}
function readJMF(bytes){
 const r=bin(bytes),{int,num,count,str,js,v,skip,many,props}=r;
 if(str(4)!=='JHMF')fail('无效的 JMF 文件头。');let version=int();if(![121,122].includes(version))fail('JMF '+version+' 暂不支持。');
 many(js);if(version===122)for(let i=0;i<3;i++){js();skip(32)}
 skip(count()*20);many(()=>{js();skip(9)});skip(24);skip(count()*32);
 const paths=count();for(let i=0;i<paths;i++){js();js();skip(12);many(()=>{js();js();skip(32);props({},js)})}
 const all=[];
 while(r.left()){
  let e=ent(js()),origin=v();skip(16);for(let i=0;i<13;i++)js();let flags=int(),angles=v();skip(64);
  props(e.kv,js);if(flags&&!e.kv.spawnflags)e.kv.spawnflags=String(flags);
  skip(count()*4);
  e.solids=many(()=>{
   const patches=count();skip(16);skip(count()*4);
   if(patches)fail('此 JMF 含曲面 Patch，已停止以避免丢失几何。');
   return fromPolys(many(()=>{
    skip(4);let n=count(4096),a=Array.from({length:8},num),sx=num(),sy=num(),rot=num();skip(20);
    const t=str(64);skip(20);const pts=[];for(let j=0;j<n;j++){pts.push(v());skip(12)}return {v:pts,a:a.concat([rot,sx,sy]),t}
   },128))
  },24000);
  if(!e.solids.length&&e.kv.classname!=='worldspawn')e.kv.origin=V(origin);
  if(angles.some(x=>x)&&!('angles'in e.kv)&&!('angle'in e.kv)&&e.kv.classname!=='worldspawn')e.kv.angles=V(angles);
  all.push(e)
 }
 return normalize(all,'JMF '+version,['已展开分组，载入隐藏物体。相机、可见组与编辑器视图不回写。',...(paths?['有 '+paths+' 条路径，仅保留普通实体。']:[])])
}
function readRMF(bytes){
 const {int,num,count,str,cs,v,skip,many,props}=bin(bytes),ver=Math.round(num()*10);
 if(str(3)!=='RMF'||![16,18,22].includes(ver))fail('支持 RMF 1.6、1.8 和 2.2，请检查文件头。');
 skip(count()*140);const all=[];
 function object(parent,depth=0){
  if(depth>96)fail('分组嵌套过深。');const type=cs();if(!['CMapWorld','CMapGroup','CMapEntity','CMapSolid'].includes(type))fail('未知 RMF 对象 '+type);
  const isEnt=type==='CMapEntity'||type==='CMapWorld';const e=isEnt?ent(''):parent;if(!e)fail('RMF 缺少根节点。');if(isEnt)all.push(e);
  skip(7);many(()=>object(e,depth+1),40000);
  if(type==='CMapSolid'){
   e.solids.push(fromPolys(many(()=>{
    const t=str(ver===16?40:260);let a,legacy;
    if(ver===22)a=Array.from({length:11},num);else legacy=Array.from({length:5},num);
    skip(ver===16?4:16);const pts=many(v,4096),p=[v(),v(),v()];return {t,a,legacy,v:pts,p}
   },128)))
  }else if(isEnt){
   e.kv.classname=cs();skip(4);const flags=int();props(e.kv,cs);if(flags&&!e.kv.spawnflags)e.kv.spawnflags=String(flags);skip(12);
   if(type==='CMapEntity'){skip(2);const origin=v();skip(4);if(!e.solids.length)e.kv.origin=V(origin)}
  }
 }
 object(null);const paths=count();return normalize(all,'RMF '+(ver/10).toFixed(1),['已展开分组，载入隐藏物体。相机和可见组不回写。',...(paths?['有 '+paths+' 条路径，不会转为普通实体。']:[])])
}
function readWAD(b){
 if(b.length<12||text(b.subarray(0,4))!=='WAD3')fail('仅支持 GoldSrc WAD3 纹理包。');
 const d=new DataView(b.buffer,b.byteOffset,b.byteLength),u=i=>d.getUint32(i,true),count=u(4),base=u(8);
 if(count>32000||base+32*count>b.length)fail('WAD 索引越界。');
 let out=[],skipped=0,seen=new Set();
 for(let i=0;i<count;i++){
  const a=base+32*i,o=u(a),length=u(a+4);
  if(b[a+12]!==67||b[a+13]!==0){skipped++;continue}
  if(o+length>b.length||length<812)fail('纹理块长度无效。');
  const w=u(o+16),h=u(o+20),t=clean(text(b.subarray(o,o+16))).toUpperCase();
  const offs=[24,28,32,36].map(k=>u(o+k));
  if(!t||t.length>15||/[\s"\\\x00-\x1f]/.test(t)||w<8||h<8||w%8||h%8||w>4096||h>4096||offs.some((v,j)=>v<40||v+w*h/(4**j)>length)||offs[3]+w*h/64+770>length||d.getUint16(o+offs[3]+w*h/64,true)!==256){skipped++;continue}
  if(t===S.MARK||seen.has(t)){skipped++;continue}seen.add(t);
  const bytes=b.slice(o,o+length);bytes.fill(0,0,16);bytes.set(new TextEncoder().encode(t).subarray(0,15),0);out.push({name:t,w,h,bytes})
 }
 if(!out.length)fail('没有可用的 WAD3 MIPTEX 纹理。');return {items:out,skipped}
}
function rawMap(all){
 return all.map(({kv,solids},idx)=>{
  const a=idx?{...kv}:{...kv,classname:'worldspawn',mapversion:'220',wad:'studio.wad;'};
  for(let [k,v]of Object.entries(a))if(/["\r\n\0]/.test(k+v))fail('实体键值含不支持的引号或换行，请先调整。');
  return S.entity(a,solids.map(b=>'{\n'+b.join('\n')+'\n}'))
 }).join('\n')+'\n'
}
function signed(all){
 const result={text:rawMap(all),floorIndex:0};
 let min=[Infinity,Infinity,Infinity],max=min.map(()=>-Infinity);
 for(const e of all)for(const b of e.solids){let g=geo(b);for(let i=0;i<3;i++){min[i]=Math.min(min[i],g.lo[i]);max[i]=Math.max(max[i],g.hi[i])}}
 if(!Number.isFinite(min[0]))fail('地图为空，请先绘制 Brush。');
 const spawn=all.find(e=>e.kv.classname==='info_player_start')?.kv.origin?.split(/\s+/).map(Number);
 const floor={lo:[Math.max(-4095,min[0]-152),Math.max(-4095,min[1]-96),Math.floor(min[2])],hi:[Math.min(4095,max[0]+152),Math.min(4095,max[1]+96),max[2]]};
 let pos=(spawn?.length===3&&spawn.every(Number.isFinite)?spawn:min.map((x,i)=>(x+max[i])/2));
 const plate=S.stampScene(result,{brushes:[floor]},{mode:'draft',draft:{route:[{x:pos[0],y:pos[1]}]}});
 return {...result,plate}
}
function parseFile(name,bytes){const e=name.split('.').pop().toLowerCase();if(e==='map')return readMAP(text(bytes));if(e==='jmf')return readJMF(bytes);if(e==='rmf')return readRMF(bytes);if(e==='wad')return readWAD(bytes);fail('请选择 .map、.jmf、.rmf 或 .wad 文件。')}
return {parseFile,geo,readMAP,readRMF,readJMF,readWAD,rawMap,signed,line,axes,ent,material,text,normalize,V}
})();
