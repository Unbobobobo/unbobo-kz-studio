// A material family shares an art direction, not the same sampled picture.
// No document state or network access. Coordinates wrap every 256 texels.
const TexSet=(()=>{
 'use strict';
 const roles=Object.freeze([
  ['wall','墙面','brick'],['floor','地板','tile'],['rock','岩石','stone'],
  ['metal','金属','metal'],['wood','木板','wood'],['pad','跳台','pad']
 ].map(([id,label,category])=>Object.freeze({id,label,category})));
 const structure={
  wall:'错缝砌筑的长方砖墙，灰缝窄，砖面略有深浅变化',
  floor:'磨平的方形铺地石板，倒角细，拼缝规整，避免喧宾夺主的强对比',
  rock:'自然岩壁，大小不一的岩块和不规则裂隙，局部矿物细纹',
  metal:'拼装的拉丝钢板，分区凹槽，四角有紧固件，接缝略有磨损',
  wood:'长条木板铺面，天然木纹、木节和错开的木板接头',
  pad:'可落脚的 KZ 跳台顶面，中心防滑，四角用醒目的辅色标出落脚边缘，避免方向箭头和文字'
 };
 function role(id){
  const r=roles.find(r=>r.id===id);
  if(!r)throw Error('请选择有效的材质用途。');
  return r
 }
 const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
 const mix=(a,b,t)=>a.map((c,i)=>Math.round(c+(b[i]-c)*t));
 const diff=(a,b)=>Math.sqrt(a.reduce((s,x,i)=>s+(x-b[i])**2,0));
 const lum=a=>.2126*a[0]+.7152*a[1]+.0722*a[2];
 const hex=rgb=>'#'+rgb.map(c=>c.toString(16).padStart(2,'0')).join('').toUpperCase();
 const parseHex=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16));
 const tones=[
  [/青灰|蓝灰|灰蓝|slate/i,[90,116,126]],[/灰绿|sage/i,[114,134,115]],
  [/黄铜|brass/i,[207,156,72]],[/铜绿|verdigris/i,[78,149,133]],
  [/青绿|青色|薄荷|teal|mint/i,[69,156,148]],[/土黄|赭|ochre/i,[175,128,67]],
  [/米白|象牙|ivory/i,[215,207,183]],[/米色|沙色|beige/i,[199,170,124]],
  [/棕|褐|brown/i,[143,100,69]],[/紫|purple|violet/i,[133,100,161]],
  [/铁锈|锈红|赤|红|\bred\b/i,[164,75,54]],[/橙|orange/i,[203,112,53]],
  [/黄(?!昏)|金色|yellow|gold/i,[216,177,75]],[/蓝|blue/i,[69,114,158]],
  [/绿|green/i,[83,129,88]],[/灰|银色|gr[ae]y|silver/i,[134,137,138]],
  [/黑|black/i,[59,64,68]],[/白|white/i,[206,212,210]]
 ];
 const worlds=[
  [/雪|冰|极地|snow|ice\b|arctic/i,[157,183,196],[66,197,233]],
  [/沙漠|砂岩|沙岩|荒漠|古埃及|desert|sandstone/i,[177,142,99],[87,192,170]],
  [/森林|丛林|苔|雨林|forest|jungle|moss/i,[100,123,93],[225,181,89]],
  [/霓虹|赛博|科幻|neon|cyber|sci-fi/i,[62,71,104],[87,247,211]],
  [/熔岩|火山|地狱|lava|volcan/i,[94,73,65],[252,129,53]],
  [/海底|海港|海洋|ocean|port\b|marine/i,[76,116,128],[233,177,83]],
  [/古堡|遗迹|寺庙|神殿|古城|ruin|castle|temple/i,[137,129,114],[189,147,68]],
  [/工业|矿|工厂|蒸汽|industrial|mine\b|factory/i,[91,108,116],[222,157,68]]
 ];
 // Alpha-weighted 4-bit histogram. Entirely transparent reference pixels
 // contribute neither darkness nor false accent colors at crop boundaries.
 function sample(ref){
  if(ref==null)return null;
  if(!(ref instanceof Uint8ClampedArray||ref instanceof Uint8Array)||ref.length!==256*256*4)
   throw Error('成套纹理的参考图应为 256 × 256 RGBA 图像。');
  const bins=new Map(),sum=[0,0,0];let total=0;
  for(let i=0;i<ref.length;i+=4){
   const a=ref[i+3];if(!a)continue;
   const key=((ref[i]>>4)<<8)|((ref[i+1]>>4)<<4)|(ref[i+2]>>4);
   let bin=bins.get(key);
   if(!bin){bin=[0,0,0,0];bins.set(key,bin)}
   for(let c=0;c<3;c++){bin[c]+=ref[i+c]*a;sum[c]+=ref[i+c]*a}
   total+=a;bin[3]+=a
  }
  if(!total)return null;
  const colors=[...bins.values()].sort((a,b)=>b[3]-a[3]);
  const rgb=b=>b.slice(0,3).map(c=>Math.round(c/b[3]));
  const base=mix(sum.map(c=>c/total),rgb(colors[0]),clamp(colors[0][3]/total*1.7));
  let accent=null,best=0;
  for(const b of colors){
   if(b[3]<total*.002)break;
   const color=rgb(b),contrast=diff(base,color);
   const score=contrast*Math.sqrt(b[3]/total);
   if(contrast>82&&score>best){accent=color;best=score}
  }
  return {base,accent}
 }
 function palette(prompt='',ref=null){
  const p=String(prompt),world=worlds.find(([re])=>re.test(p)),photo=sample(ref);
  const codes=p.match(/#[\da-f]{6}(?![\da-f])/gi)||[];
  const parts=p.split(/[,，。、;；\n]+|搭配|配以|辅以|加上|配上|配合|配有|\bwith\b/i).filter(Boolean),highlight=s=>/点缀|辅色|饰边|描边|收边|accent|trim color/i.test(s);
  const findColor=s=>tones.find(([re])=>re.test(s))?.[1];
  const custom=findColor(parts.filter(s=>!highlight(s)).join(' '));
  const trim=findColor(parts.filter(highlight).join(' '));
  // Explicit hex codes are exact. With descriptive colors, keep enough of
  // the sampled palette that the same default brief can guide different sets.
  let base=codes[0]?parseHex(codes[0]):custom||photo?.base||world?.[1]||[115,128,131];
  if(!codes.length){
   if(custom&&photo)base=mix(custom,photo.base,.60);
   if(/暗色|深色|昏暗|深[红蓝灰绿棕紫]|dark/i.test(p))base=mix(base,[12,16,21],.28);
   if(/明亮|浅色|浅[蓝灰绿棕紫]|bright|light tone/i.test(p))base=mix(base,[236,235,226],.32);
   if(/暖调|暖色|warm tone/i.test(p))base=mix(base,[193,139,83],.22);
   if(/冷调|冷色|cool tone/i.test(p))base=mix(base,[76,121,149],.22)
  }
  let accent=codes[1]?parseHex(codes[1]):trim||photo?.accent||world?.[2]||[226,174,79];
  if(!codes[1]&&trim&&photo?.accent)accent=mix(trim,photo.accent,.5);
  return {base:base.slice(),accent:accent.slice()}
 }
 function prompt(id,description='',ref=null){
  const r=role(id),p=String(description).trim(),{base,accent}=palette(p,ref);
  return (p||'写实的旧工业建筑')+'。同一套 GoldSrc 地图材质，统一主色 '+hex(base)+'、辅色 '+hex(accent)+
   '，保持相同年代、材质尺度和磨损程度。'+(ref?'参考图仅提供配色和表面质感。':'')+
   '本次只输出一张'+r.label+'的可平铺表面纹理。'+structure[id]+'。使用正视平面视角，光照均匀，四边连续，不要拼图、场景图、文字或水印。'
 }
 const mod=(v,n)=>v-n*Math.floor(v/n);
 const smooth=x=>x*x*(3-2*x);
 function generator(seed){
  function hash(x,y,salt=0){
   let a=Math.imul(x+111,0x27d4eb2d)^Math.imul(y+817,0x165667b1)^Math.imul(seed+salt,0x9e3779b1);
   a=Math.imul(a^(a>>>16),0x7feb352d);a=Math.imul(a^(a>>>15),0x846ca68b);
   return ((a^(a>>>16))>>>0)/4294967296-.5
  }
  function grid(nx,ny,salt){
   const data=new Float32Array(nx*ny);
   for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)data[j*nx+i]=hash(i,j,salt);
   return (x,y)=>{
    const u=x*nx/256,v=y*ny/256,i=Math.floor(u),j=Math.floor(v);
    const a=smooth(u-i),b=smooth(v-j),l=i&(nx-1),r=(i+1)&(nx-1),t=(j&(ny-1))*nx,d=((j+1)&(ny-1))*nx;
    return (1-b)*((1-a)*data[t+l]+a*data[t+r])+b*((1-a)*data[d+l]+a*data[d+r])
   }
  }
  return {hash,grid}
 }
 // Toroidal Voronoi field. Neighbour cell positions continue outside the
 // canvas while their random offsets are indexed by the wrapped grid.
 function strata(hash,scale){
  const nx=4*scale,ny=5*scale,sites=[];
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)
   sites.push([.5+hash(i,j,51)*.9,.5+hash(i,j,52)*.9,hash(i,j,53)]);
  return (x,y)=>{
   const u=x*nx/256,v=y*ny/256,i=Math.floor(u),j=Math.floor(v);
   let first=Infinity,second=Infinity,facet=0;
   for(let b=j-1;b<=j+1;b++)for(let a=i-1;a<=i+1;a++){
    const s=sites[mod(b,ny)*nx+mod(a,nx)],dx=u-a-s[0],dy=v-b-s[1],d=dx*dx+dy*dy;
    if(d<first){second=first;first=d;facet=s[2]+.28*dx+.14*dy}
    else if(d<second)second=d
   }
   const ridge=(Math.sqrt(second)-Math.sqrt(first))*26/scale;
   return facet*36-58*clamp(1-ridge/1.7)+17*clamp(1-Math.abs(ridge-2.1)/1.4)
  }
 }
 function local(id,description='',seed=31,ref=null){
  role(id);
  if(!Number.isInteger(seed)||Math.abs(seed)>0x7fffffff)throw Error('纹理随机种子应为有效整数。');
  const p=String(description),colors=palette(p,ref);
  const worn=/旧|磨损|磨蚀|风化|斑驳|粗糙|废弃|锈|aged|old\b|rust|worn|rough|weathered/i.test(p);
  const clean=/崭新|洁净|光滑|干净|smooth|clean|pristine/i.test(p);
  const rust=/锈|rust/i.test(p),moss=/苔|蕨|moss/i.test(p);
  const fine=/细密|小砖|小块|窄板|密铺|fine grain|small brick/i.test(p)?2:1;
  const vertical=/竖|纵向|vertical/i.test(p);
  const rough=clean ? .57 : worn ? 1.36 : 1;
  const {hash,grid}=generator((seed+roles.findIndex(r=>r.id===id)*1009)|0);
  const cloud=grid(4,4,1),medium=grid(16,16,2),chip=grid(64,64,3),grain=grid(4,128,4),stain=grid(8,8,5);
  const rock=id==='rock'?strata(hash,fine):null;
  const base=colors.base,accent=colors.accent;
  const panel=id==='metal',wood=id==='wood',pad=id==='pad',wall=id==='wall';
  const dye=wood?mix(base,[148,94,51],.42):panel?mix(base,[92,112,127],.22):
   wall?mix(base,[143,101,82],.12):pad?mix(base,accent,.17):base;
  const hue=lum(dye),amount=Math.max(.5,Math.min(1.2,hue/100));
  const result=new Uint8ClampedArray(256*256*4),patina=moss?[76,106,52]:[148,81,40];
  // Only the grain direction changes. Lighting and colour remain common.
  for(let j=0;j<255;j++)for(let i=0;i<255;i++){
   const xx=vertical&&(wood||panel)?j:i,yy=vertical&&(wood||panel)?i:j;
   const x=xx*256/255+.5,y=yy*256/255+.5;
   const a=cloud(x,y),b=medium(x,y),c=chip(x,y),speck=hash(xx,yy,7),patch=stain(x,y);
   const weather=a*.65+b*.45+c*.36+speck*.22;
   let shade=(a*27+b*19+c*22+speck*22)*rough,heat=patch*12+b*5,trim=0,wear=0;
   if(wall||id==='floor'){
    const h=(wall?32:64)/fine,w=64/fine;
    const jitter=(wall?1.8:.34)*rough;
    const v=y+h*.4+jitter*(b+.52*c),row=Math.floor(v/h);
    const u=x+w*.21+(wall&&row%2?w*.5:0)+jitter*(patch+.6*c);
    const px=mod(u,w),py=mod(v,h),edge=Math.min(px,w-px,py,h-py);
    const noise=hash(mod(Math.floor(u/w),256/w),mod(row,256/h),11);
    const cut=(wall?1.45:.88)/Math.sqrt(fine)+Math.max(0,weather-.13)*rough*3;
    if(edge<cut){
     shade=-Math.min(51,hue*.53)+a*12+b*18+speck*20;heat=-3;wear=.42
    }else{
     shade+=noise*(wall?38:22)+(wall?-8:12);
     heat+=noise*(wall?16:6);
     if(edge<cut+1.45)shade+=(edge===px||edge===py?23:-19)*(1-(edge-cut)*.32);
     if(!wall){
      const vein=Math.abs(patch+.17*b+.08*c);
      shade+=clamp(1-vein/.025)*9-4*clamp(1-Math.abs(vein-.04)/.018)
     }
    }
   }else if(rock){
    const warp=rough*(.72*chip(x+17,y+27)+1.5*b+4*patch);
    shade+=rock(x+warp*4+a*15,y+warp*2.5+stain(x+71,y)*12);
    shade+=(a*24+b*25+c*12)*rough+7*Math.sin((y*6+x*2)*Math.PI/128+warp*1.4);
    wear=.19;heat+=patch*14
   }else if(wood){
    const h=64/fine,v=y+17,row=Math.floor(v/h),r=mod(row,256/h),py=mod(v,h);
    const u=x+57+hash(r,3,13)*114,px=mod(u,128),board=mod(Math.floor(u/128),2);
    const tint=hash(r,board,14);
    const dx=px-64-hash(r,board,15)*54,dy=py-h/2-tint*h*.5,d=Math.sqrt(dx*dx*.36+dy*dy);
    const knot=clamp(1-d/(h*.37));
    const flow=y*8*Math.PI/32+patch*5+a*3+grain(x,y)*.9+dy*knot*knot*1.6;
    shade=shade*.6+tint*40+grain(x,y)*35+13*Math.sin(flow)+4*Math.sin(flow*2.6);
    if(knot>0)shade+=knot*(17*Math.sin(d*1.9)-32*knot);
    heat+=tint*15+grain(x,y)*8;
    const d1=Math.min(px,128-px),d2=Math.min(py,h-py),edge=Math.min(d1,d2);
    if(edge<1.1)shade=-64+speck*17;
    else if(edge<2.2)shade+=(edge===px||edge===py?26:-25);
    else if((px<11||px>117)&&Math.hypot(d1-6,d2-h*.20)<1.75)shade=-51+speck*16;
    wear=clamp(1-edge/7)
   }else if(panel){
    const w=128/fine,h=128,px=mod(x+26,w),py=mod(y+29,h);
    const dx=Math.min(px,w-px),dy=Math.min(py,h-py),edge=Math.min(dx,dy);
    const rivet=Math.hypot(dx-9,dy-9);
    shade=shade*.55+grain(x,y)*23+13*Math.cos(y*Math.PI/64)+10*patch;
    shade+=hash(mod(Math.floor((x+26)/w),256/w),mod(Math.floor((y+29)/h),2),23)*23-7;
    if(edge<1.4)shade=-61+speck*13;
    else if(edge<3)shade+=(edge===px||edge===py?24:-21);
    else if(rivet<4.1)shade+=rivet>3?-47:17+(9-dy)*9;
    else if(Math.abs(edge-15)<1.5)shade+=edge<15?-17:12;
    wear=clamp(1-edge/16)
   }else if(pad){
    const dx=Math.min(x,256-x),dy=Math.min(y,256-y),edge=Math.min(dx,dy),far=Math.max(dx,dy);
    const rivet=Math.hypot(dx-11,dy-11);
    shade=shade*.62+16;
    if(edge<3)shade-=55;
    else if(rivet<4.5)shade+=rivet>3.1?-60:15+(11-dy)*8;
    else if(edge<20)shade-=17;
    else if(edge<23)shade-=51;
    else if(edge<32)trim=far<73?1:.44;
    else if(edge<35)shade-=35;
    else if(edge<39&&far<66)trim=.85;
    else{
     const cross=Math.min(Math.abs(mod(x+y,16)-8),Math.abs(mod(x-y,16)-8));
     shade+=(cross<1?-12:cross<2?6:0)*rough;
     if(far<76&&far>71)trim=.33
    }
    wear=.18
   }
   const corrosion=(rust||moss||worn)?clamp((weather+wear*.25-(rust||moss ? .12 : .32))*2.2)*.68:0;
   const index=(j*256+i)*4;
   for(let k=0;k<3;k++){
    let tone=dye[k]+shade*amount+heat*(1-k);
    tone+=(patina[k]-tone)*corrosion*(rust||moss?1:.54);
    result[index+k]=tone*(1-trim)+(accent[k]+shade*.54)*trim
   }
   result[index+3]=255
  }
  // Duplicate the first row/column at the far edge. This also keeps adjacent
  // repeating samples equal after palette indexing and nearest filtering.
  for(let j=0;j<255;j++)result.copyWithin((j*256+255)*4,j*256*4,j*256*4+4);
  result.copyWithin(255*256*4,0,256*4);
  return result
 }
 return {roles,local,palette,prompt}
})();
