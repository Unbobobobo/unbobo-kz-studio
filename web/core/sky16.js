// Original, offline environment painter and equirectangular projection.
// Face axes follow GoldSrc gfx/env. Raster memory starts at top left.
// https://www.the303.org/tutorials/gold_texture_p8.htm
// https://shag.dev/guides/skybox-system.html
const Sky16=(()=>{
 'use strict';
 const sides=Object.freeze(['rt','lf','bk','ft','up','dn']),size=256,PI=Math.PI,TAU=2*PI;
 const fail=m=>{throw Error(m)},clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),lerp=(a,b,t)=>a+(b-a)*t;
 const palettes={
  dawn:  ['雾山晨曦',[36,99,161],[255,199,146],[255,244,197],[225,212,195],[118,132,144],[32,60,77],.22],
  clear: ['晴空远岭',[20,91,176],[186,229,245],[255,250,218],[248,252,255],[80,136,151],[23,69,75],.60],
  dusk:  ['落日海湾',[55,53,117],[255,147,95],[255,234,156],[243,165,145],[116,77,109],[31,33,65],.095],
  night: ['星夜雪峰',[5,11,37],[66,96,142],[218,239,255],[127,157,195],[41,63,98],[9,19,40],.42]
 };
 const presets=Object.freeze(Object.entries(palettes).map(([key,p])=>Object.freeze({key,title:p[0]})));
 function nameOf(raw){
  const name=String(raw??'').trim();
  if(!/^[\w-]{1,31}$/.test(name))fail('天空名限 1–31 个英文字母、数字、下划线或短横线，不含方向后缀和扩展名。');
  return name
 }
 function selection(files){
  const found=new Map();let name='';
  for(const file of files){
   const m=/^([\w-]+)(rt|lf|bk|ft|up|dn)\.(tga|png|jpe?g|webp)$/i.exec(file.name);
   if(!m)fail('六面图请按同一前缀命名，例如 dawnrt.tga、dawnlf.tga。');
   name=name||nameOf(m[1]);if(name.toLowerCase()!==m[1].toLowerCase())fail('六面图前缀不同，请一次选择一套天空。');
   const side=m[2].toLowerCase();if(found.has(side))fail('方向 '+side+' 重复，请只选一张。');
   found.set(side,file)
  }
  const missing=sides.filter(k=>!found.has(k));
  if(missing.length)fail('六面图缺少 '+missing.join('、')+'，请一次选齐六张。');
  return {name,files:sides.map(k=>found.get(k))}
 }
 function pixels(a){
  return a&&Number.isInteger(a.w)&&Number.isInteger(a.h)&&a.h>0&&a.w>0&&a.w<=8192&&a.h<=4096&&
   (a.rgba instanceof Uint8ClampedArray||a.rgba instanceof Uint8Array)&&a.rgba.length===a.w*a.h*4
 }
 function validate(faces){
  if(!Array.isArray(faces)||faces.length!==6||!sides.every((_,i)=>pixels(faces[i])&&faces[i].w===faces[i].h&&faces[i].w===faces[0].w))
   fail('请提供尺寸相同的六张正方形图片。');
  return faces
 }
 // s increases left to right, t bottom to top. Z is up.
 function vector(side,s,t){
  switch(typeof side==='string'?sides.indexOf(side):side){
   case 0:return [1,-s,t];case 1:return [-1,s,t];case 2:return [s,1,t];
   case 3:return [-s,-1,t];case 4:return [-t,-s,1];case 5:return [t,-s,-1];
   default:fail('未知天空方向。')
  }
 }
 // Read RGB in straight byte space. Panoramas wrap horizontally but never across the poles.
 function sample(frame,u,v,wrap,out){
  const {w,h,rgba:r}=frame,fx=u*w-.5,fy=v*h-.5,x=Math.floor(fx),y=Math.floor(fy);
  const xl=wrap?(x+w)%w:clamp(x,0,w-1),xr=wrap?(xl+1)%w:clamp(x+1,0,w-1);
  const top=clamp(y,0,h-1)*w,btm=clamp(y+1,0,h-1)*w;
  const a=(top+xl)*4,b=(top+xr)*4,c=(btm+xl)*4,d=(btm+xr)*4;
  for(let j=0;j<3;j++)out[j]=lerp(lerp(r[a+j],r[b+j],fx-x),lerp(r[c+j],r[d+j],fx-x),fy-y)
 }
 function cube(faces,x,y,z,out){
  const ax=Math.abs(x),ay=Math.abs(y),az=Math.abs(z);
  let i,s,t;
  if(ax>=ay&&ax>=az){i=x>0?0:1;s=-y/x;t=z/ax}
  else if(ay>=az){i=y>0?2:3;s=x/y;t=z/ay}
  else{i=z>0?4:5;s=-y/az;t=-x/z}
  sample(faces[i],(s+1)*.5,(1-t)*.5,false,out)
 }
 // A fixed noise tile sampled in continuous world space, not independently per face.
 function noiseField(seed){
  let state=(seed^0xbebc215)|0;
  const tile=Float32Array.from({length:65536},()=>{
   state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296
  });
  return (x,y)=>{
   const i=Math.floor(x),j=Math.floor(y),a=i&255,b=(i+1)&255,c=(j&255)<<8,d=((j+1)&255)<<8;
   let s=x-i,t=y-j;s=s*s*(3-2*s);t=t*t*(3-2*t);
   return lerp(lerp(tile[c+a],tile[c+b],s),lerp(tile[d+a],tile[d+b],s),t)
  }
 }
 function painter(key,seed,clouds){
  const palette=palettes[key];
  if(!Array.isArray(palette))fail('未知天空预设。');
  const [,zenith,horizon,sun,cloud,mist,rock,alt]=palette,night=key==='night',sea=key==='dusk';
  const noise=noiseField(seed+{dawn:0,clear:14231,night:727,dusk:8219}[key]),sunX=Math.sqrt(1-alt*alt)*.95533649,sunY=-Math.sqrt(1-alt*alt)*.29552021;
  const count=4096,ridges=[];
  for(let k=0;k<3;k++){
   const heights=new Float32Array(count+1);
   for(let i=0;i<count;i++){
    const a=TAU*i/count,x=Math.cos(a)*(4+k*1.7),y=Math.sin(a)*(4+k*1.7);
    let w=1,val=0;
    for(let j=0;j<8;j++){
     val+=w*(1-Math.abs(noise(x*(1<<j)+27*k,y*(1<<j)+37*j)*2-1));w*=.49
    }
    heights[i]=(.03+val*.124-.089*k)*(sea?.40:night?1.23:key==='clear'?.73:.95)*(.6+.4*Math.min(1,Math.abs(Math.sin(a+.3))*2))
   }
   heights[count]=heights[0];ridges.push(heights)
  }
  return (x,y,z,out)=>{
   const sunDot=clamp(x*sunX+y*sunY+z*alt,-1,1),angle=Math.atan2(y,x);
   const idx=((angle<0?angle+TAU:angle)/TAU*count)%count,i=idx|0;
   let top=0,layer=-1;
   for(let k=2;k>=0;k--){const line=ridges[k];top=lerp(line[i],line[i+1],idx-i);if(z<=top){layer=k;break}}
   if(layer>=0||z<-.15){
    const k=Math.max(0,layer),line=ridges[k];
    const slope=clamp((line[(i+9)%count]-line[(i+count-9)%count])*12,-.55,.55);
    // Irregular lighting follows the silhouette and diffuses down the slope.
    const depth=Math.max(0,top-z),rockNoise=noise(34*x+depth*18,34*y-z*15)-.5;
    const shade=clamp([.8,.47,.12][k]+slope*.21*Math.exp(-depth*15)+rockNoise*.08+depth*.33);
    const ice=clamp((z-.128)*18)*clamp(.7+slope*1.8)*clamp(1-(top-z)*23);
    const water=sea&&z<.0,glint=water?Math.pow(Math.max(0,x*.95533649-y*.29552021),55)*(.6+.4*Math.sin(370*z)):0;
    for(let j=0;j<3;j++){
     const mountain=lerp(lerp(rock[j],mist[j],shade),horizon[j],ice*.63);
     out[j]=water?lerp(rock[j],horizon[j],.35*Math.exp(z*6)+.48*glint):lerp(mountain,rock[j]*.6,clamp(-z*3))
    }
    return
   }
   const sky=Math.pow(clamp(z),.52),shine=clamp((sunDot-.99960)*9000),glow=Math.exp((sunDot-1)*24);
   // Intersect a high cloud layer. Bound the projection near the horizon.
   let cover=0,light=0;
   if(clouds>0&&z>0){
    const f=3.3/(z+.065),a=x*f,b=y*f*1.7;
    const n=noise(a,b),v=.5*n+.25*noise(a*2,b*2)+.14*noise(a*4,b*4)+.075*noise(a*8,b*8)+.035*noise(a*16,b*16);
    cover=clamp((v-.72+clouds*.53)*5.7)*clamp(z*9)*(night?.40:.77);
    light=.82+.24*n+.10*glow
   }
   let stars=0;
   if(night&&z>.06){
    // Stereographic star field has no cut at the panorama seam.
    const a=x/(1+z)*95,b=y/(1+z)*95,u=Math.floor(a),v=Math.floor(b),p=noise(u,v);
    if(p>.968)stars=clamp(1-((a-u-.5)**2+(b-v-.5)**2)*17)*clamp((z-.06)*8)*(p-.96)*23
   }
   for(let j=0;j<3;j++){
    const base=lerp(horizon[j],zenith[j],sky),halo=lerp(base,sun[j],(night?.21:.66)*glow);
    out[j]=lerp(lerp(halo,255,stars)+shine*(night?170:190),cloud[j]*light,cover)
   }
  }
 }
 function generator(source,options={}){
  const {kind,image,faces,preset}=source||{};
  const {yaw=0,brightness=100,clouds=48,seed=23}=options;
  if(![yaw,brightness,clouds,seed].every(Number.isFinite))fail('天空参数无效。');
  const rotate=yaw*PI/180,c=Math.cos(rotate),s=Math.sin(rotate),gain=clamp(brightness,20,200)/100;
  let paint;
  if(kind==='faces'){validate(faces);paint=(x,y,z,out)=>cube(faces,x,y,z,out)}
  else if(kind==='pano'){
   if(!pixels(image)||image.w!==2*image.h)fail('请选择宽高比恰好为 2:1 的全景图，例如 4096 × 2048。');
   paint=(x,y,z,out)=>sample(image,.5-Math.atan2(y,x)/TAU,.5-Math.asin(clamp(z,-1,1))/PI,true,out)
  }else if(kind==='preset')paint=painter(preset,seed|0,clamp(clouds/100));
  else fail('请选择天空来源。');
  return (side,n=size)=>{
   if(!Number.isInteger(n)||n<1||n>512)fail('天空分辨率无效。');
   const rgba=new Uint8ClampedArray(n*n*4),out=[0,0,0];
   for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k+=4){
    const [x,y,z]=vector(side,(2*i+1)/n-1,1-(2*j+1)/n),f=1/Math.sqrt(x*x+y*y+z*z);
    paint((c*x+s*y)*f,(-s*x+c*y)*f,z*f,out);
    rgba[k]=out[0]*gain;rgba[k+1]=out[1]*gain;rgba[k+2]=out[2]*gain;rgba[k+3]=255
   }
   return {kind:'tga',w:n,h:n,rgba,cost:rgba.byteLength}
  }
 }
 function view(faces,yaw,pitch,w=512,h=240){
  validate(faces);
  if(![yaw,pitch].every(Number.isFinite)||![w,h].every(v=>Number.isInteger(v)&&v>=1&&v<=2048))fail('预览参数无效。');
  const u=yaw*PI/180,v=pitch*PI/180,c=Math.cos(u),s=Math.sin(u),a=Math.cos(v),b=Math.sin(v);
  const rgba=new Uint8ClampedArray(w*h*4),out=[0,0,0];
  for(let j=0,k=0;j<h;j++){
   const t=(h-2*j-1)/w,dx=(a-b*t)*c,dy=(a-b*t)*s,dz=b+a*t;
   for(let i=0;i<w;i++,k+=4){
    const l=(2*i+1)/w-1;
    cube(faces,dx+s*l,dy-c*l,dz,out);
    rgba[k]=out[0];rgba[k+1]=out[1];rgba[k+2]=out[2];rgba[k+3]=255
   }
  }
  return rgba
 }
 function tga(frame){
  if(!pixels(frame)||frame.w!==size||frame.h!==size)fail('天空输出须为 256 × 256 像素。');
  const raw=new Uint8Array(18+size*size*3),d=new DataView(raw.buffer),src=frame.rgba;
  raw[2]=2;d.setUint16(12,size,true);d.setUint16(14,size,true);raw[16]=24;
  for(let y=size-1,k=18;y>=0;y--)for(let x=0;x<size;x++){
   const p=4*(y*size+x);raw[k++]=src[p+2];raw[k++]=src[p+1];raw[k++]=src[p]
  }
  return raw
 }
 // Save the procedural controls in addition to final pixels. Client images are
 // never embedded as originals, and older/unknown recipes fall back to pixels.
 function readRecipe(recipe){
  if(!recipe||recipe.version!==1||!presets.some(p=>p.key===recipe.preset))return null;
  const {preset,seed,yaw,brightness,clouds}=recipe;
  if(![seed,yaw,brightness,clouds].every(Number.isInteger)||Math.abs(seed)>2147483647||
     Math.abs(yaw)>180||brightness<40||brightness>160||clouds<0||clouds>100)return null;
  return {version:1,preset,seed,yaw,brightness,clouds}
 }
 function record(raw,faces,recipe){
  const name=nameOf(raw);validate(faces);
  const rec={name,version:1,images:sides.map((_,i)=>Studio.bytesTo64(tga(faces[i])))};
  const controls=readRecipe(recipe);if(controls)rec.recipe=controls;return rec
 }
 // Only the last decoded set is retained. History contains immutable encoded records.
 let last=null;
 function decode(rec,name){
  if(!rec||typeof rec.name!=='string'||typeof name!=='string'||rec.name.toLowerCase()!==name.trim().toLowerCase()||
     !/^[\w-]{1,31}$/.test(rec.name)||rec.version!==1||!Array.isArray(rec.images)||rec.images.length!==6)return null;
  if(last&&last.record===rec&&last.images.every((s,i)=>s===rec.images[i]))return last;
  try{
   const len=18+size*size*3,bytes=sides.map((_,i)=>{
    const text=rec.images[i];if(typeof text!=='string'||text.length!==4*Math.ceil(len/3))fail('天空数据不完整。');
    const str=atob(text);if(str.length!==len)fail('天空数据不完整。');
    const raw=new Uint8Array(len);for(let n=0;n<len;n++)raw[n]=str.charCodeAt(n);
    if(raw[0]||raw[1]||raw[2]!==2||raw[12]||raw[13]!==1||raw[14]||raw[15]!==1||raw[16]!==24||raw[17])fail('天空图格式不正确。');
    return raw
   });
   last={record:rec,images:rec.images.slice(),bytes,panels:bytes.map(t=>Assets.readTGA(t))};return last
  }catch{return null}
 }
 const panels=(rec,name=rec?.name)=>decode(rec,name)?.panels||null;
 function entries(rec,name=rec?.name){
  const out={},data=decode(rec,name);if(!data)return out;
  sides.forEach((s,i)=>{out['gfx/env/'+name.trim()+s+'.tga']=data.bytes[i].slice()});return out
 }
 return {sides,size,presets,nameOf,selection,validate,vector,generator,view,tga,record,readRecipe,panels,entries}
})();
