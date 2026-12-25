// GoldSrc local preview decoders. References:
// https://github.com/ValveSoftware/halflife/blob/master/engine/studio.h
// https://github.com/ValveSoftware/halflife/blob/master/devtools/image_to_spr.py
// No native execution or file extraction. File offsets always refer to the sliced input.
const Assets=(()=>{
 'use strict';
 const fail=m=>{throw new Error(m)}, MiB=1024*1024;
 function reader(data){
  if(!(data instanceof Uint8Array)||data.byteLength>256*MiB)fail('资源文件无效或超过 256 MB。');
  const d=new DataView(data.buffer,data.byteOffset,data.byteLength);
  let length=data.length;
  function check(o,n){if(!Number.isSafeInteger(o)||!Number.isSafeInteger(n)||o<0||n<0||o+n>length)fail('资源数据不完整，偏移或长度越界。');return o}
  const i=o=>d.getInt32(check(o,4),true),s=o=>d.getInt16(check(o,2),true),u=o=>d.getUint16(check(o,2),true),
   f=o=>{const n=d.getFloat32(check(o,4),true);if(!Number.isFinite(n)||Math.abs(n)>1e8)fail('资源坐标或数值异常。');return n},
   name=(o,n)=>{check(o,n);let end=o;while(end<o+n&&data[end])end++;return new TextDecoder().decode(data.subarray(o,end))};
  return {i,s,u,f,check,name,limit:n=>{check(0,n);length=n}}
 }
 function count(n,max=4096,min=0){if(!Number.isSafeInteger(n)||n<min||n>max)fail('资源记录数量超出可预览范围。');return n}
 function pixels(w,h){count(w,4096,1);count(h,4096,1);return w*h}
 function normalPath(s){
  const p=String(s||'').replace(/\\/g,'/').replace(/^(\.\/)+/,'');
  if(!p||p.startsWith('/')||/[":\x00-\x1f]/.test(p)||p.split('/').some(t=>!t||t==='..'||t==='.'))return '';
  return p.toLowerCase()
 }
 function readPAK(data){
  const {i,name,check}=reader(data);if(name(0,4)!=='PACK')fail('仅支持 Quake / GoldSrc PACK 格式。');
  const base=i(4),length=i(8);if(base<12||length%64)fail('PAK 目录无效。');check(base,length);
  const total=count(length/64,65536),entries=[],seen=new Set();let bytes=0;
  for(let j=0;j<total;j++){
   const o=base+j*64,raw=name(o,56),path=normalPath(raw),start=i(o+56),size=i(o+60);check(start,size);
   if(!path||!/\.(?:mdl|spr|tga)$/i.test(path)||seen.has(path)||!size)continue;
   if(start<12||(start<base+length&&start+size>base))fail('PAK 资源与目录重叠。');
   bytes+=size;if(bytes>256*MiB||entries.length>=8192)fail('PAK 中可预览资源过多，请拆分后导入。');
   entries.push({name:raw.replace(/\\/g,'/'),path,bytes:data.subarray(start,start+size)});seen.add(path)
  }
  return {entries,total}
 }
 function readTGA(data){
  const {u,check}=reader(data);check(0,18);
  const type=data[2],w=u(12),h=u(14),b=data[16]/8,desc=data[17],size=pixels(w,h);
  if(data[1]!==0||![2,10].includes(type)||![3,4].includes(b)||desc&192)fail('TGA 需为 24 / 32 位真彩色，可用 RLE 压缩。');
  let p=18+data[0],cursor=0;check(p,0);
  if(type===2)check(p,size*b);
  const rgba=new Uint8ClampedArray(size*4);
  while(cursor<size){
   let packet=type===10?data[check(p++,1)]:0,n=1+(packet&127),run=!!(packet&128);
   if(cursor+n>size)fail('TGA 压缩数据超过图像尺寸。');check(p,(run?1:n)*b);
   for(let k=0;k<n;k++,cursor++){
    const u=cursor%w,v=Math.floor(cursor/w),x=desc&16?w-1-u:u,y=desc&32?v:h-1-v,t=(y*w+x)*4;
    rgba[t]=data[p+2];rgba[t+1]=data[p+1];rgba[t+2]=data[p];rgba[t+3]=b===4&&desc&15?data[p+3]:255;
    if(!run)p+=b
   }
   if(run)p+=b
  }
  return {kind:'tga',w,h,rgba,cost:rgba.byteLength}
 }
 function indexed(data,base,pal,n,total,mode){
  const rgba=new Uint8ClampedArray(n*4);
  for(let i=0;i<n;i++){
   const c=data[base+i],a=i*4,k=pal+(mode===2?total-1:c)*3;
   if(c>=total&&mode!==2)fail('调色板索引越界。');
   rgba[a]=data[k];rgba[a+1]=data[k+1];rgba[a+2]=data[k+2];
   rgba[a+3]=mode===3&&c===255?0:mode===2?c:255
  }
  return rgba
 }
 function readSPR(data){
  const {i,u,name,check,f}=reader(data);
  if(name(0,4)!=='IDSP'||i(4)!==2)fail('需要 GoldSrc SPR v2 精灵文件。');
  const orientation=count(i(8),4),format=count(i(12),3),w=i(20),h=i(24),groups=count(i(28),1024,1),
   cols=count(u(40),256,1),pal=42;
  pixels(w,h);check(pal,cols*3);
  let cursor=42+cols*3,cost=0;
  const frames=[];
  function frame(delay){
   const x=i(cursor),y=i(cursor+4),w=i(cursor+8),h=i(cursor+12),n=pixels(w,h);cursor+=16;
   if(Math.abs(x)>65536||Math.abs(y)>65536)fail('精灵原点超出范围。');
   check(cursor,n);cost+=n*4;
   if(cost>64*MiB||frames.length>=2048)fail('精灵帧数或像素总量过大。');
   frames.push({w,h,x,y,delay,rgba:indexed(data,cursor,pal,n,cols,format)});cursor+=n
  }
  for(let g=0;g<groups;g++){
   const group=count(i(cursor),1);cursor+=4;
   if(!group){frame(.1);continue}
   const n=count(i(cursor),1024,1);cursor+=4;check(cursor,n*4);
   const delays=[];let prev=0;
   for(let j=0;j<n;j++){let end=f(cursor);cursor+=4;if(end<=0||end>86400)fail('精灵分组间隔无效。');delays.push(end>prev?end-prev:end);prev=end}
   for(let delay of delays)frame(delay)
  }
  return {kind:'spr',w,h,orientation,format,frames,cost}
 }
 // A rigid bone's default rotation is Z * Y * X, with translation in the parent's coordinates.
 function matrix([x,y,z],[a,b,c]){
  const sa=Math.sin(a),sb=Math.sin(b),sc=Math.sin(c),ca=Math.cos(a),cb=Math.cos(b),cc=Math.cos(c);
  return [cc*cb,cc*sb*sa-sc*ca,cc*sb*ca+sc*sa,x,sc*cb,sc*sb*sa+cc*ca,sc*sb*ca-cc*sa,y,-sb,cb*sa,cb*ca,z]
 }
 function compose(a,b){
  const c=[];
  for(let i=0;i<12;i+=4)for(let j=0;j<4;j++)c.push(a[i]*b[j]+a[i+1]*b[j+4]+a[i+2]*b[j+8]+(j===3?a[i+3]:0));
  return c
 }
 function transform(m,p){return [0,4,8].map(i=>p[0]*m[i]+p[1]*m[i+1]+p[2]*m[i+2]+m[i+3])}
 // A split IDST body references its companion by basename. Detect this
 // without decoding textures or geometry during the resource inventory.
 function companion(path,bytes){
  if(!(bytes instanceof Uint8Array)||bytes.byteLength<244||!normalPath(path).endsWith('.mdl'))return '';
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),i=o=>view.getInt32(o,true);
  if(i(0)!==0x54534449||i(4)!==10||i(72)<244||i(72)>bytes.length||i(180)!==0||i(204)<1||i(204)>128)return '';
  return String(path).replace(/\.mdl$/i,'T.mdl')
 }
 function readMDL(data){
  const {i,s,f,check,name,limit}=reader(data);
  if(name(0,4)!=='IDST'||i(4)!==10)fail('仅支持 GoldSrc IDST v10 主模型与配套纹理。');
  limit(i(72));check(0,244);
  const vec=p=>[f(p),f(p+4),f(p+8)];
  function table(n,base,step,max){
   count(n,max);if(n){if(base<244)fail('模型表指向文件头。');check(base,n*step)}
   return Array.from({length:n},(_,j)=>base+j*step)
  }
  const textures=[],skins=[],parts=[],bones=[];let cost=0,triangles=0,meshCount=0,vertCount=0,normalCount=0;
  for(const p of table(i(180),i(184),80,1024)){
   const flags=i(p+64),w=i(p+68),h=i(p+72),n=pixels(w,h),start=i(p+76);
   check(start,n+768);cost+=n*4;if(cost>64*MiB)fail('模型贴图总量过大。');
   textures.push({name:name(p,64),w,h,flags,rgba:indexed(data,start,start+n,n,256,flags&64?3:0)})
  }
  const refs=count(i(192),1024),families=count(i(196),1024);
  if(refs*families>131072)fail('皮肤引用过多。');
  if(refs&&families)for(const p of table(families,i(200),refs*2,1024)){
   const row=[];for(let n=0;n<refs;n++)row.push(count(s(p+n*2),Math.max(0,textures.length-1)));skins.push(row)
  }
  for(const p of table(i(140),i(144),112,512)){
   const parent=i(p+32);if(parent< -1||parent>=bones.length)fail('骨骼层级无效。');
   const local=matrix(vec(p+64),vec(p+76));bones.push(parent<0?local:compose(bones[parent],local))
  }
  for(const o of table(i(204),i(208),76,128)){
   const models=[],base=count(i(o+68),0x7fffffff,1);parts.push({name:name(o,64),base,models});
   for(const p of table(i(o+64),i(o+72),112,128)){
    const n=count(i(p+80),65536),bv=i(p+84),xyz=i(p+88),norm=count(i(p+92),65536);
    if((vertCount+=n)>350000)fail('模型顶点过多。');
    if((normalCount+=norm)>700000)fail('模型法线数量过多。');
    const bn=i(p+96),nv=i(p+100);
    check(bv,n);check(xyz,n*12);check(bn,norm);check(nv,norm*12);
    // Studio vertices and normal indices are independent, including the bone
    // that each uses. Apply the bone rotation only, never its translation.
    const dirs=new Float32Array(norm*3),points=[];
    for(let k=0;k<norm;k++){
     const bone=bones[data[bn+k]];if(!bone)fail('法线引用了不存在的骨骼。');
     const [x,y,z]=vec(nv+k*12);
     const nx=bone[0]*x+bone[1]*y+bone[2]*z,ny=bone[4]*x+bone[5]*y+bone[6]*z,nz=bone[8]*x+bone[9]*y+bone[10]*z;
     const len=Math.hypot(nx,ny,nz);
     if(len>1e-8&&Number.isFinite(len)){dirs[k*3]=nx/len;dirs[k*3+1]=ny/len;dirs[k*3+2]=nz/len}
    }
    for(let k=0;k<n;k++){
     const bone=bones[data[bv+k]];if(!bone)fail('顶点引用了不存在的骨骼。');
     const v=transform(bone,vec(xyz+12*k));if(v.some(q=>!Number.isFinite(q)||Math.abs(q)>1e7))fail('模型坐标超出范围。');
     points.push(v)
    }
    const meshes=[];models.push({name:name(p,64),meshes});
    for(const m of table(i(p+72),i(p+76),20,2048)){
     if(++meshCount>4096)fail('模型子网格过多。');
     const expected=count(i(m),200000),skin=count(i(m+8),Math.max(0,refs-1)||(!refs?1023:0));
     let cur=i(m+4);if(cur<244)fail('模型网格偏移无效。');
     const positions=[],normals=[],uv=[];
     while(true){
      const cmd=s(cur);cur+=2;if(cmd===0)break;
      const len=count(Math.abs(cmd),32768,3);check(cur,8*len);
      if((triangles+=len-2)>200000)fail('三角面数量超过预览限制。');
      const seq=[];for(let j=0;j<len;j++,cur+=8){
       const vi=s(cur),ni=s(cur+2);if(!points[vi]||ni<0||ni>=norm)fail('模型三角面索引无效。');
       seq.push([vi,ni*3,s(cur+4),s(cur+6)]);
       if(j<2)continue;
       const order=cmd<0?[0,j-1,j]:j%2?[j-1,j-2,j]:[j-2,j-1,j];
       let fallback=null;
       for(const q of order){
        const [idx,off,u,v]=seq[q];positions.push(...points[idx]);uv.push(u,v);
        if(dirs[off]||dirs[off+1]||dirs[off+2])normals.push(dirs[off],dirs[off+1],dirs[off+2]);
        else{
         // Some legacy exporters wrote all-zero normals. Keep the triangle
         // visible and avoid normalizing a zero vector in a fragment shader.
         if(!fallback){
          const [a,b,c]=order.map(k=>points[seq[k][0]]);
          const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
          const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx,len=Math.hypot(x,y,z);
          fallback=len>1e-10?[x/len,y/len,z/len]:[0,0,1]
         }
         normals.push(...fallback)
        }
       }
      }
     }
     if(positions.length!==expected*9)fail('模型声明的面数与网格不符。');
     if(positions.length){cost+=(positions.length+normals.length+uv.length)*4;meshes.push({skin,positions:new Float32Array(positions),normals:new Float32Array(normals),uv:new Float32Array(uv)})}
    }
   }
  }
  if(!triangles&&!textures.length)fail('模型中没有可预览的面或配套纹理。');
  return {kind:triangles?'mdl':'mdlt',textures,skins,parts,triangles,cost}
 }
 function decode(path,b){
  const ext=normalPath(path).split('.').pop();if(ext==='mdl')return readMDL(b);
  if(ext==='spr')return readSPR(b);if(ext==='tga')return readTGA(b);if(ext==='pak')return readPAK(b);
  fail('请选择 MDL、SPR、TGA 或 PAK。')
 }
 return {readPAK,readMDL,readTGA,readSPR,normalPath,companion,decode}
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Assets;
