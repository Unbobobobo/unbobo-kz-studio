// Offline texture preparation. No DOM or network dependencies. The input is
// the user's crop, already resampled to the requested GoldSrc dimensions.
const TexLab=(()=>{
 'use strict';
 const sizes=[64,128,256,512],matte=116;
 const codes={brick:'BRICK',stone:'STONE',wood:'WOOD',metal:'METAL',concrete:'CONC',tile:'TILE',ground:'GROUND',pad:'PAD',other:'TEX'};
 // Several VHLT tool materials are recognized by *prefix*, not exact name.
 const reserved=/^(?:SKY|ENV_S|CLIP|NULL|AAATRIGGER|HINT|SKIP|ORIGIN|BEVEL|BOUNDINGBOX|SOLIDHINT|SPLITFACE|CONTENT|TRANSLUCENT)/i;
 const fail=s=>{throw Error(s)};
 function validName(name){
  return typeof name==='string'&&/^[A-Za-z0-9_]{1,15}$/.test(name)&&!reserved.test(name)&&name.toUpperCase()!==Studio.MARK
 }
 function writeName(bytes,name){
  if(!validName(name))fail('纹理名须为 1–15 位字母、数字或下划线，不能使用工具纹理名或署名。');
  name=name.toUpperCase();bytes.fill(0,0,16);
  for(let i=0;i<name.length;i++)bytes[i]=name.charCodeAt(i);
  return name
 }
 function rename(texture,name){
  if(!texture||!(texture.bytes instanceof Uint8Array)||texture.bytes.length<40||texture.name===Studio.MARK)fail('无法重命名该纹理。');
  const bytes=new Uint8Array(texture.bytes);
  return {...texture,name:writeName(bytes,name),bytes}
 }
 function autoName(prefix,category,used=new Set()){
  const tag=Object.hasOwn(codes,category)?codes[category]:codes.other;
  let base=String(prefix||'').replace(/[^a-z0-9_]/gi,'').toUpperCase().replace(/^_+|_+$/g,'');
  if(!base||reserved.test(base+'_'+tag))base='UKS';
  const taken=new Set(Array.from(used,n=>String(n).toUpperCase()));
  for(let i=1;i<=taken.size+1;i++){
   const number=String(i).padStart(2,'0');
   const name=base.slice(0,14-tag.length-number.length)+'_'+tag+number;
   if(!taken.has(name)&&validName(name))return name
  }
  fail('没有可用的纹理名称，请更换前缀。')
 }
 function check(rgba,w,h){
  if(!Number.isSafeInteger(w)||!Number.isSafeInteger(h)||w<1||h<1||
   !(rgba instanceof Uint8ClampedArray||rgba instanceof Uint8Array)||rgba.length!==w*h*4)
   fail('图片像素与目标宽高不符，请重新裁切。')
 }
 // Flatten transparent pixels consistently with the original texture workshop.
 function component(a,p,k){
  const alpha=a[p+3];
  return alpha===255?a[p+k]:Math.round((alpha*a[p+k]+(255-alpha)*matte)/255)
 }
 // Mean absolute difference across matching pairs of opposite border pixels.
 // A value of zero means equal borders only. It does not judge pattern quality.
 function seamScore(rgba,w,h){
  check(rgba,w,h);
  let sum=0;
  function add(a,b){
   for(let k=0;k<3;k++)sum+=Math.abs(component(rgba,a,k)-component(rgba,b,k))
  }
  for(let y=0;y<h;y++)add(4*y*w,4*(y*w+w-1));
  for(let x=0;x<w;x++)add(4*x,4*((h-1)*w+x));
  return sum/(3*(w+h))
 }
 const patterns=[
  ['pad',/跳台|落脚点|跳板|跳块|(?:^|[_\s-])(?:bhop|(?:jump[_\s-]?)?pad)(?:[0-9_\s-]|$)/i],
  ['tile',/瓷砖|地砖|釉面|马赛克|磁砖|墙砖|陶砖|tile|ceramic|mosaic/i],
  ['brick',/砖|砌体|砖砌|brick|masonry/i],
  ['concrete',/混凝土|水泥|砂浆|灰泥|concrete|cement|plaster|stucco/i],
  ['metal',/金属|钢|铁|铜|铝|锈|钛|合金|metal|steel|iron|copper|alumin|rust|bronze|brass/i],
  ['wood',/木|竹板|树皮|wood|timber|plank|plywood|bark|bamboo|lumber/i],
  ['ground',/草地|草坪|泥|土壤|地表|沙地|砂地|雪地|砾石|碎石|沥青|沙砾|苔藓|dirt|grass|soil|gravel|asphalt|terrain|ground|sand(?!stone)|mud|moss|snow/i],
  ['stone',/岩|石|大理石|花岗|山崖|峭壁|rock|stone|granite|marble|cliff|slate|basalt/i]
 ];
 function category(filename,rgba,w,h){
  // A directory name or camera roll number should not override the artwork.
  const stem=String(filename||'').split(/[\\/]/).pop().replace(/\.[a-z0-9]+$/i,'');
  for(const [id,pattern] of patterns)if(pattern.test(stem))return id;
  if(!rgba)return 'other';
  check(rgba,w,h);
  const dx=Math.max(1,Math.floor(w/128)),dy=Math.max(1,Math.floor(h/128));
  const nx=Math.ceil(w/dx),ny=Math.ceil(h/dy);
  const rows=new Float64Array(ny),cols=new Float64Array(nx),last=new Float64Array(nx).fill(-1);
  let n=0,r=0,g=0,b=0,sum=0,sq=0,ex=0,ey=0;
  for(let j=0;j<ny;j++){
   let left=-1;
   for(let i=0;i<nx;i++){
    const p=(j*dy*w+i*dx)*4;
    if(rgba[p+3]<128){left=last[i]=-1;continue}
    n++;r+=rgba[p];g+=rgba[p+1];b+=rgba[p+2];
    const y=(54*rgba[p]+183*rgba[p+1]+19*rgba[p+2])/256;
    sum+=y;sq+=y*y;
    if(left>=0){const d=Math.abs(left-y);ex+=d;cols[i]+=d}
    if(last[i]>=0){const d=Math.abs(last[i]-y);ey+=d;rows[j]+=d}
    left=last[i]=y
   }
  }
  if(n<64||n<nx*ny*.3)return 'other';
  r/=n;g/=n;b/=n;
  const sd=Math.sqrt(Math.max(0,sq/n-(sum/n)**2)),rough=(ex+ey)/(2*n);
  if(sd<5)return 'other';
  const lines=(arr,total,len)=>arr.filter(value=>value>Math.max(14*len,total*2.4/arr.length)).length;
  const horizontal=lines(rows,ey,nx),vertical=lines(cols,ex,ny);
  if(r>g+6&&g>b+4&&r>b+20&&Math.max(ex,ey)>1.45*Math.min(ex,ey))return 'wood';
  if(r>g+24&&r>b+28&&horizontal>=2)return 'brick';
  if(b>r+26&&b>g+5&&horizontal>=2&&vertical>=2)return 'metal';
  if(horizontal>=2&&vertical>=2)return 'tile';
  if(g>r+6&&g>b+10&&rough>4)return 'ground';
  if(Math.max(r,g,b)-Math.min(r,g,b)<24){
   if(b>r+6&&sd>22&&Math.max(ex,ey)>1.6*Math.min(ex,ey))return 'metal';
   if(rough>12&&sd>24)return 'stone';
   if(rough>4&&sd<17)return 'concrete'
  }
  return 'other'
 }
 // Blend only the opposing border strips. A smooth falloff leaves the image
 // center intact. Horizontal then vertical passes also reconcile the corners.
 function blend(rgb,at,w,h,strength,outerOnly=false){
  function pairs(span,lines,stride,step){
   const band=outerOnly?1:Math.max(2,Math.floor(span/8));
   for(let d=0;d<band;d++){
    const t=d/band,amount=.5*strength*(1-t*t*(3-2*t));
    for(let i=0;i<lines;i++){
     const start=at+i*step,a=start+d*stride,b=start+(span-1-d)*stride;
     for(let k=0;k<3;k++){
      const u=rgb[a+k],v=rgb[b+k],delta=(v-u)*amount;
      rgb[a+k]=Math.round(u+delta);rgb[b+k]=Math.round(v-delta)
     }
    }
   }
  }
  pairs(w,h,3,w*3);pairs(h,w,w*3,3)
 }
 // Always filter true RGB before indexing. Successive levels share the
 // eventual palette but never inherit the preceding level's palette errors.
 function half(rgb,source,dest,w,h){
  for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2){
   const p=source+3*(y*w+x),q=p+w*3;
   for(let k=0;k<3;k++)rgb[dest++]=(rgb[p+k]+rgb[p+k+3]+rgb[q+k]+rgb[q+k+3]+2)>>2
  }
 }
 function pyramid(data,w,h,seam,strength){
  const count=w*h,rgb=new Uint8Array(count*85/64*3);
  for(let i=0;i<count;i++)for(let k=0;k<3;k++)rgb[3*i+k]=component(data,i*4,k);
  if(seam==='mirror'){
   const tmp=3*count;
   half(rgb,0,tmp,w,h);
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const a=tmp+3*(Math.min(y,h-1-y)*w/2+Math.min(x,w-1-x)),b=3*(y*w+x);
    for(let k=0;k<3;k++)rgb[b+k]=rgb[a+k]
   }
  }
  let at=0;
  for(let mip=0;mip<4;mip++){
   if(seam==='blend'&&strength>0)blend(rgb,at,w,h,strength,mip>0);
   if(mip===3)break;
   const next=at+w*h*3;
   half(rgb,at,next,w,h);at=next;w>>=1;h>>=1
  }
  return rgb
 }
 // Quantize all four levels together. Split the cluster with most remaining
 // weighted RGB variance along its strongest axis. The histogram finds a cut
 // minimizing squared error on that axis without throwing out low color bits.
 function quantize(rgb,indices,palette){
  const count=indices.length,order=new Uint32Array(count);
  for(let i=0;i<count;i++)order[i]=i*3;
  function stats(begin,end){
   let r=0,g=0,b=0,rr=0,gg=0,bb=0,r0=255,g0=255,b0=255,r1=0,g1=0,b1=0;
   for(let i=begin;i<end;i++){
    const p=order[i],x=rgb[p],y=rgb[p+1],z=rgb[p+2];
    r+=x;g+=y;b+=z;rr+=x*x;gg+=y*y;bb+=z*z;
    r0=Math.min(r0,x);g0=Math.min(g0,y);b0=Math.min(b0,z);
    r1=Math.max(r1,x);g1=Math.max(g1,y);b1=Math.max(b1,z)
   }
   const n=end-begin,err=[2*(rr-r*r/n),3*(gg-g*g/n),2*(bb-b*b/n)];
   const score=Math.max(...err);
   return {begin,end,n,score,axis:err.indexOf(score),sums:[r,g,b],low:[r0,g0,b0],high:[r1,g1,b1]}
  }
  const boxes=[stats(0,count)],hist=new Uint32Array(256);
  while(boxes.length<256){
   let best=0;
   for(let i=1;i<boxes.length;i++)if(boxes[i].score>boxes[best].score)best=i;
   const {score,axis,n,sums,begin,end,low,high}=boxes[best];
   if(!score)break;
   hist.fill(0);
   for(let i=begin;i<end;i++)hist[rgb[order[i]+axis]]++;
   let left=0,sum=0,cut=low[axis],max=-1;
   for(let v=low[axis];v<high[axis];v++){
    if(!hist[v])continue;
    left+=hist[v];sum+=v*hist[v];
    const gain=(sum*n-sums[axis]*left)**2/(left*(n-left));
    if(gain>max){max=gain;cut=v}
   }
   let mid=begin;
   for(let i=begin;i<end;i++)if(rgb[order[i]+axis]<=cut){
    const t=order[mid];order[mid++]=order[i];order[i]=t
   }
   boxes[best]=stats(begin,mid);boxes.push(stats(mid,end))
  }
  for(const [i,box] of boxes.entries()){
   for(let k=0;k<3;k++)palette[i*3+k]=Math.round(box.sums[k]/box.n)
  }
  // A nearest-color pass improves non-axis-aligned gradients. Cull palette
  // entries whose bisector cannot cross this box, then check the rest exactly.
  for(const [index,{begin,end,low,high}] of boxes.entries()){
   const nearby=[],base=index*3;
   for(let j=0;j<boxes.length;j++){
    if(index===j)continue;
    let diff=0;
    for(let k=0;k<3;k++){
     const a=palette[base+k],b=palette[j*3+k],extreme=a<b?high[k]:low[k];
     diff+=(k===1?3:2)*(a-b)*(2*extreme-a-b)
    }
    if(diff<0)nearby.push(j*3)
   }
   for(let i=begin;i<end;i++){
    const p=order[i],r=rgb[p],g=rgb[p+1],b=rgb[p+2];
    let chosen=base,d=2*(r-palette[base])**2+3*(g-palette[base+1])**2+2*(b-palette[base+2])**2;
    for(let j=0;j<nearby.length;j++){
     const k=nearby[j],loss=2*(r-palette[k])**2+3*(g-palette[k+1])**2+2*(b-palette[k+2])**2;
     if(loss<d){d=loss;chosen=k}
    }
    indices[p/3]=chosen/3
   }
  }
 }
 function make(rgba,{name='UKS_PREVIEW',width:w=256,height:h=256,seam='blend',strength=100}={}){
  if(!sizes.includes(w)||!sizes.includes(h))fail('宽和高可分别选择 64、128、256 或 512。');
  check(rgba,w,h);
  if(!['none','blend','mirror'].includes(seam))fail('请重新选择拼接方式。');
  if(!Number.isFinite(strength)||strength<0||strength>100)fail('融合强度应在 0–100 之间。');
  const total=w*h*85/64,bytes=new Uint8Array(40+total+772),view=new DataView(bytes.buffer);
  name=writeName(bytes,name);
  view.setUint32(16,w,true);view.setUint32(20,h,true);
  let at=40;
  for(let i=0;i<4;i++){view.setUint32(24+4*i,at,true);at+=(w>>i)*(h>>i)}
  view.setUint16(at,256,true);
  const rgb=pyramid(rgba,w,h,seam,strength/100);
  quantize(rgb,bytes.subarray(40,at),bytes.subarray(at+2,at+770));
  return {name,w,h,bytes}
 }
 return {make,seamScore,rename,category,autoName,validName}
})();
