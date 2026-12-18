const Build=(()=>{
 const K=SolidKit,S=Studio,I=IO,add=S.add,sub=K.sub,abs=Math.abs,round=n=>+n.toFixed(5),fail=m=>{throw Error(m)};
 const block=(lo,hi,t,top=t)=>S.rect(...lo,...hi,t,top).split('\n').slice(1,-1);
 const point=(cls,xyz,kv={})=>({kv:{classname:cls,...kv,origin:I.V(xyz)},solids:[]});
 const copy=x=>JSON.parse(JSON.stringify(x));
 function flatten(doc){
  const list=[];for(let [ei,e] of doc.entries()){
   for(let [bi,lines]of e.solids.entries()){const g=I.geo(lines);list.push({ei,bi,e,lines,g,cls:e.kv.classname,id:list.length})}
   if(ei&&e.solids.length===0){
    const xyz=(e.kv.origin||'0 0 0').trim().split(/\s+/).map(Number);
    const p=xyz.length===3&&xyz.every(Number.isFinite)?xyz:[0,0,0];
    list.push({ei,bi:-1,e,point:true,id:list.length,cls:e.kv.classname,g:{lo:p,hi:p,size:[0,0,0],center:p,fs:[]}})
   }
  }return list
 }
 function bounds(list){let lo=[Infinity,Infinity,Infinity],hi=lo.map(k=>-k);
  for(const {g}of list)for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],g.lo[j]);hi[j]=Math.max(hi[j],g.hi[j])}
  if(!list.length){lo=[-256,-256,-128];hi=[256,256,128]}
  return {lo,hi,center:add(lo,hi).map(v=>v*.5),size:sub(hi,lo)}
 }
 function change(item,rows){I.geo(rows);if(typeof Build.onChange==='function')Build.onChange(rows,item.lines);item.e.solids[item.bi]=rows}
 function transform(items,fn,spin=null){
  for(const it of items){if(it.point){it.e.kv.origin=I.V(fn(it.g.center));continue}
   const moved=it.g.fs.map(f=>{
    let p=f.points.map(fn),a=f.axes.slice();
    for(let k of [0,4]){
     const old=a.slice(k,k+3),dir=spin?spin(old):old;
     a[k+3]+=(K.dot(old,f.points[0])-K.dot(dir,p[0]))/a[k===0?9:10];
     a.splice(k,3,...dir)
    }return I.line(p,f.tex,a)
   });change(it,moved)
  }
 }
 function move(items,delta){if(typeof Advanced!=='undefined'&&!Advanced.uvLock)return Advanced.affine(items,[[1,0,0],[0,1,0],[0,0,1]],[0,0,0],false,delta);transform(items,p=>add(p,delta))}
 function resize(items,axis,n){
  const box=bounds(items);if(!box.size[axis]||n<1||n>8190)fail('该轴尺寸无法调整。');
  if(typeof Advanced!=='undefined')return Advanced.affine(items,[[1,0,0],[0,1,0],[0,0,1]].map((r,i)=>i===axis?r.map(x=>x*n/box.size[axis]):r),box.lo);
  transform(items,p=>p.map((v,i)=>i===axis?box.lo[i]+(v-box.lo[i])*n/box.size[i]:v))
 }
 function stretch(items,lo,hi){
  const old=bounds(items);if(hi.some((v,i)=>v-lo[i]<1||!old.size[i]))fail('该方向无法再缩小。');
  if(typeof Advanced!=='undefined')return Advanced.affine(items,[[1,0,0],[0,1,0],[0,0,1]].map((r,i)=>r.map(x=>x*(hi[i]-lo[i])/old.size[i])),old.lo,Advanced.uvLock,sub(lo,old.lo));
  transform(items,p=>p.map((v,i)=>lo[i]+(v-old.lo[i])*(hi[i]-lo[i])/old.size[i]))
 }
 function rotate(items,[u,v]){
  let c=bounds(items).center;
  function rot(p){let q=p.slice();q[u]=-p[v];q[v]=p[u];return q}
  if(typeof Advanced!=='undefined'&&!Advanced.uvLock)return Advanced.affine(items,Advanced.matrix('rotate',3-u-v,u===0&&v===2?-90:90),c,false);
  transform(items,p=>add(c,rot(sub(p,c))),rot)
 }
 function split(it,axis,a,b,tex){
  if(it.point)fail('请选择 Brush 来切割。');
  const [u,v,w]=axis,at=(p,z)=>{let q=[0,0,0];q[u]=p[0];q[v]=p[1];q[w]=z;return q};
  const p=at(a,0),q=at(b,0),r=at(a,128);
  const signed=it.g.fs.flatMap(f=>f.poly).map(t=>(t[u]-a[0])*(b[1]-a[1])-(t[v]-a[1])*(b[0]-a[0]));
  if(Math.min(...signed)>=-.001||Math.max(...signed)<=.001)fail('切割线需要穿过所选 Brush。');
  const halves=[[p,q,r],[q,p,r]].map(pts=>{
   const rows=it.lines.concat(I.line(pts,tex));
   const g=S.brush(rows),valid=g.fs.filter(f=>f.poly.length>=3).map(f=>f.line);I.geo(valid);return valid
  });
  it.e.solids.splice(it.bi,1,...halves)
 }
 function shape(poly,axis,depth,thick,t){
  const s=K.initial('arch');s.poly=poly;s.depth=thick;s.axis=axis[2]===2?'xy':axis[2]===1?'xz':'yz';s.origin[axis[2]]=axis[2]===1?depth+thick:depth;s.front=s.side=t;
  return K.geometry(s).map(block=>block.map(f=>I.line(f.p.slice(0,3),t)))
 }
 function room(doc,kzEnhanced=true){
  const list=flatten(doc),bb=bounds(list);
  let [l,b,z]=bb.lo.map((x,i)=>Math.floor((x-(i===2?96:160))/16)*16),[r,t,h]=bb.hi.map((x,i)=>Math.ceil((x+(i===2?208:160))/16)*16);
  if(!list.length){l=-640;r=640;b=-448;t=448;z=-128;h=320}
  if([l,b,z,r,t,h].some(x=>abs(x)>4048))fail('外壳超出 UKS 编辑范围，请先缩小范围。');
  const shell=[[l-16,b-16,z-16,r+16,t+16,z],[l-16,b-16,h,r+16,t+16,h+16],[l-16,b-16,z,l,t+16,h],[r,b-16,z,r+16,t+16,h],[l,b-16,z,r,b,h],[l,t,z,r,t+16,h]];
  shell.forEach((v,i)=>doc[0].solids.push(block(v.slice(0,3),v.slice(3),i<2?'KB_SIDE':'KB_TILE')));
  if(!kzEnhanced){
   // Keep authored spawns. New ones sit inside the padding around the geometry.
   for(const [cls,x,yaw] of [['info_player_start',l+96,0],['info_player_deathmatch',r-96,180]]){
    if(!doc.some(e=>e.kv.classname===cls))doc.push(point(cls,[x,b+96,z+40],{angles:'0 '+yaw+' 0'}))
   }
  }else if(!doc.some(e=>e.kv.classname==='info_player_start')){let x=l+96,y=b+96;for(const dx of [0,48,96,144])for(const dy of [0,48,96,144])doc.push(point('info_player_start',[x+dx,y+dy,z+40],{angles:'0 0 0'}))}
  if(!doc.some(e=>e.kv.classname==='light')){
   for(let x=l+192;x<r;x+=448)for(let y=b+156;y<t;y+=384){
    if(x+48>r||y+12>t)continue;doc.push(point('light',[x,y,h-40],{_light:'250 241 220 540'}));doc[0].solids.push(block([x-48,y-8,h-8],[x+48,y+8,h],'UKS_LIGHT'))
   }
  }
 }
 function generated(prompt){let s=S.initial();s.mode='draft';s.draft=S.generate(prompt);return I.readMAP(S.rebuild(s).text).all}
 function fill(doc,desc,tex='KB_TILE'){
  let [x,y,z,w,d,h]=desc;if(!desc.every(Number.isFinite)||[w,d,h].some(v=>v<1))fail('尺寸必须大于零。');
  let b=block([x,y,z],[x+w,y+d,z+h],tex);I.geo(b);doc[0].solids.push(b);return b
 }
 function paint(items,tex,fi=-1){for(let it of items)if(!it.point)change(it,it.g.fs.map((f,j)=>fi<0||fi===j?I.line(f.points,tex,f.axes):f.line))}
 function toTexture(data,name){
  const t=S.photoTexture(S.indexPhoto(data));t.bytes.fill(0,0,16);t.bytes.set(new TextEncoder().encode(name));t.name=name;return t
 }
 function procedural(prompt,seed=21,source=null,weight=.65){
  const n=256,out=new Uint8ClampedArray(n*n*4),p=prompt.toLowerCase(),kind=/木|wood/.test(p)?1:/地砖|瓷|tile|板岩/.test(p)?4:/砖|brick/.test(p)?2:/金属|钢|铁|metal/.test(p)?3:/岩|石|rock|stone/.test(p)?5:0;
  const c=[[142,142,132],[152,107,69],[154,84,59],[86,107,118],[152,171,172],[115,119,111]][kind].slice();
  for(const [pat,color]of [[/红|赤|red/,[161,77,61]],[/橙|orange/,[185,113,56]],[/蓝|blue/,[74,116,164]],[/青|teal/,[69,144,139]],[/绿|苔|green/,[93,126,83]],[/灰|gray/,[132,134,136]],[/沙|米色|sand/,[190,161,117]],[/白|white/,[207,209,202]]])if(pat.test(p))c.splice(0,3,...color);
  const hex=p.match(/#([a-f0-9]{6})/);if(hex)for(let j=0;j<3;j++)c[j]=parseInt(hex[1].slice(j*2,j*2+2),16);
  const dark=/深|暗|黑|dark/.test(p)?-.27:/亮|浅|light/.test(p)?.18:0,rough=/粗|旧|磨|锈|rough/.test(p)?1.5:/光滑|smooth/.test(p)?.6:1;
  function hash(x,y){let a=Math.imul(x+15,9185227)^Math.imul(y+139,1620377)^Math.imul(seed,378551);a=Math.imul(a^(a>>>15),0x7feb352d);a=Math.imul(a^(a>>>13),0x846ca68b);return ((a^(a>>>16))>>>0)/4294967296-.5}
  function noise(x,y,dx,dy=dx){
   let u=x/dx,v=y/dy,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;a=a*a*(3-2*a);b=b*b*(3-2*b);
   const f=(k,l)=>hash((i+k+256)%(256/dx),(j+l+256)%(256/dy));
   return (1-b)*((1-a)*f(0,0)+a*f(1,0))+b*((1-a)*f(0,1)+a*f(1,1))
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const a=noise(x,y,64),b=noise(x,y,16),g=noise(x,y,4),j=hash(x,y),f=a+.47*b+.22*g,base=rough*(f*43+g*24+j*26);
   let shade=base,bias=0;
   if(kind===5){let seam=Math.abs(f+.04*j);shade+=a*52+b*31+g*21+(seam<.014?-46:seam<.03?18:0)}
   if(kind===1){let v=y%64;shade+=noise(x,y,64,2)*43+Math.sin(y*Math.PI/4+noise(x,y,64,16)*6)*12+(v<2?-42:v===2?18:0)+hash(12,y>>6)*30}
   if(kind===2||kind===4){let yy=kind===2?32:64,xx=64,row=Math.floor(y/yy),tx=(x+((row%2&&kind===2)?32:0))%256,dx=tx%xx,dy=y%yy;shade+=hash(Math.floor(tx/xx),row)*42;if(dx<2||dy<2){shade=base*.65-51;bias=.32}else if(dx===2||dy===2)shade+=22;else if(dx===63||dy===yy-1)shade-=20}
   if(kind===3){let xx=x%128,yy=y%128,u=Math.min(xx,128-xx),v=Math.min(yy,128-yy),dd=Math.hypot(u-9,v-9);shade+=noise(x,y,64,1)*18+(Math.min(u,v)<2?-50:Math.min(u,v)===2?22:0)+(dd<3?30:dd<4?-52:0)}
   const idx=4*(y*n+x);for(let k=0;k<3;k++){
    let col=c[k]*(1+dark)*(1-bias)+128*bias+shade;
    if(source)col=source[idx+k]*(1-weight)+col*weight;
    out[idx+k]=col
   }out[idx+3]=255
  }
  return out
 }
 return {block,point,copy,flatten,bounds,change,move,resize,stretch,rotate,split,shape,room,generated,fill,paint,toTexture,procedural}
})();
