const Studio=(()=>{
'use strict';
const K=SolidKit,sub=K.sub,dot=K.dot,cross=K.cross,add=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,v)=>a.map(x=>x*v),unit=a=>mul(a,1/(Math.hypot(...a)||1)),num=x=>+x.toFixed(5),clamp=K.clamp;
function base64ToBytes(s){
 if(typeof Uint8Array.fromBase64==='function')return Uint8Array.fromBase64(s);
 const raw=atob(s),bytes=new Uint8Array(raw.length);
 for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
 return bytes
}
function bytesTo64(b){
 if(typeof b.toBase64==='function')return b.toBase64();
 // Keep each nonfinal block divisible by three, so only the final block is padded.
 let s='';
 for(let i=0;i<b.length;i+=24576)s+=btoa(String.fromCharCode(...b.subarray(i,i+24576)));
 return s
}
function unpack(w){
 const d=new DataView(w.buffer,w.byteOffset,w.length),u=i=>d.getUint32(i,true),tex=[];
 for(let i=0;i<u(4);i++){
  let p=u(8)+i*32,off=u(p),len=u(p+4),name=String.fromCharCode(...w.subarray(p+16,p+32)).split('\0')[0].toUpperCase();
  tex.push({name,bytes:w.slice(off,off+len),w:u(off+16),h:u(off+20)})
 }return tex
}
function wad(entries){
 const table=entries.reduce((t,x)=>t+x.bytes.length,12),w=new Uint8Array(table+32*entries.length),v=new DataView(w.buffer),u=(i,n)=>v.setUint32(i,n,true);
 w.set([87,65,68,51]);u(4,entries.length);u(8,table);
 let p=12;entries.forEach(({bytes},i)=>{let x=table+i*32;w.set(bytes,p);u(x,p);u(x+4,bytes.length);u(x+8,bytes.length);w[x+12]=67;w.set(bytes.subarray(0,16),x+16);p+=bytes.length});return w
}
function textureRGBA(t){
 const {bytes:b,w,h}=t,v=new DataView(b.buffer,b.byteOffset,b.byteLength),base=v.getUint32(24,true),pal=v.getUint32(36,true)+w*h/64+2,a=new Uint8ClampedArray(w*h*4);
 for(let i=0;i<w*h;i++){const c=pal+3*b[base+i];a[i*4]=b[c];a[i*4+1]=b[c+1];a[i*4+2]=b[c+2];a[i*4+3]=255}return a
}
function tinted(t,rgb){
 const bytes=t.bytes.slice();let v=new DataView(bytes.buffer),pal=v.getUint32(36,true)+t.w*t.h/64+2;
 bytes.fill(0,0,16);bytes.set(new TextEncoder().encode('UB_TINT'));
 for(let i=0;i<256;i++)for(let k=0;k<3;k++)bytes[pal+3*i+k]=clamp(rgb[k]+(i-128)*.7,0,255);
 return {...t,name:'UB_TINT',bytes}
}
const entries=[...unpack(KZLab.wad()),...unpack(buildWad())];
// Public builds generate LIDU replacement frames from UKS-owned procedural textures.
entries.push(...LiduMaterials.create(entries));
// Keep only the indexed image data and palette in projects. All WAD headers are rebuilt locally.
const PHOTO_PIX=256*256*85/64,PHOTO_LEN=PHOTO_PIX+768;
function photoTexture(raw){
 const data=base64ToBytes(raw);
 if(data.length!==PHOTO_LEN)throw Error('自定义纹理数据长度不正确。');
 const bytes=new Uint8Array(40+PHOTO_PIX+772),v=new DataView(bytes.buffer);
 bytes.set(new TextEncoder().encode('UB_PHOTO'));
 v.setUint32(16,256,true);v.setUint32(20,256,true);
 let at=40;
 for(let l=0;l<4;l++){v.setUint32(24+l*4,at,true);at+=(256>>l)**2}
 bytes.set(data.subarray(0,PHOTO_PIX),40);v.setUint16(at,256,true);bytes.set(data.subarray(PHOTO_PIX),at+2);
 return {name:'UB_PHOTO',w:256,h:256,bytes}
}
function indexPhoto(rgba){
 if(rgba.length!==256*256*4)throw Error('图片转换失败。');
 const hist=new Map(),out=new Uint8Array(PHOTO_LEN),pixels=new Uint8Array(256*256*3);
 const bin=(r,g,b)=>((r>>3)<<10)|((g>>3)<<5)|(b>>3);
 for(let i=0;i<65536;i++){
  let p=i*4,q=i*3,a=rgba[p+3]/255;
  for(let k=0;k<3;k++)pixels[q+k]=Math.round(rgba[p+k]*a+116*(1-a));
  let r=pixels[q],g=pixels[q+1],b=pixels[q+2],key=bin(r,g,b),z=hist.get(key);
  if(!z)hist.set(key,z=[0,0,0,0]);z[0]+=r;z[1]+=g;z[2]+=b;z[3]++
 }
 const items=[...hist.values()];for(let a of items)for(let k=0;k<3;k++)a[k]/=a[3];
 function box(items){
  let hi=[0,0,0],lo=[256,256,256],n=0;
  for(let a of items){n+=a[3];for(let k=0;k<3;k++){hi[k]=Math.max(hi[k],a[k]);lo[k]=Math.min(lo[k],a[k])}}
  const range=hi.map((x,i)=>(x-lo[i])*[1,1.15,.87][i]),span=Math.max(...range);
  return {items,n,axis:range.indexOf(span),score:items.length>1?Math.sqrt(n)*span:0}
 }
 let groups=[box(items)];
 while(groups.length<256){
  let best=0;for(let i=1;i<groups.length;i++)if(groups[i].score>groups[best].score)best=i;
  const {items:a,n,axis,score}=groups[best];if(!score)break;
  a.sort((x,y)=>x[axis]-y[axis]);let j=0,w=0;while(j<a.length-1&&w*2<n)w+=a[j++][3];
  groups.splice(best,1,box(a.slice(0,j)),box(a.slice(j)))
 }
 const pal=groups.map(({items,n},i)=>{
  const p=[0,0,0];for(let a of items)for(let k=0;k<3;k++)p[k]+=a[k]*a[3];
  let c=p.map(x=>Math.round(x/n));out.set(c,PHOTO_PIX+3*i);return c
 });
 const cache=new Int16Array(32768).fill(-1);
 function nearest(r,g,b){
  const key=bin(r,g,b);if(cache[key]>=0)return cache[key];
  let idx=0,min=Infinity;
  for(let j=0;j<pal.length;j++){const c=pal[j],d=(r-c[0])**2+1.25*(g-c[1])**2+(b-c[2])**2;if(d<min){idx=j;min=d}}
  cache[key]=idx;return idx
 }
 let at=0;for(let step=1;step<=8;step*=2){
  const sq=step*step;
  for(let y=0;y<256;y+=step)for(let x=0;x<256;x+=step){
   let r=0,g=0,b=0;
   for(let j=0;j<step;j++)for(let i=0;i<step;i++){let p=((y+j)*256+x+i)*3;r+=pixels[p];g+=pixels[p+1];b+=pixels[p+2]}
   out[at++]=nearest(Math.round(r/sq),Math.round(g/sq),Math.round(b/sq))
  }
 }
 return bytesTo64(out)
}

function lib(rgb,tile){return [...entries,tinted(entries.find(x=>x.name==='KB_TILE'),rgb),...(tile?[photoTexture(tile)]:[])]}
function face(line){
 const a=line.match(/^\(\s*([^)]+)\)\s*\(\s*([^)]+)\)\s*\(\s*([^)]+)\)\s*(\S+)\s+(.+)$/);
 if(!a)throw Error('无法解析几何面');let points=a.slice(1,4).map(x=>x.trim().split(/\s+/).map(Number));
 let n=unit(cross(sub(points[0],points[1]),sub(points[2],points[1])));
 return {points,n,d:dot(points[0],n),tex:a[4].toUpperCase(),axes:a[5].replace(/[\[\]]/g,' ').trim().split(/\s+/).map(Number),line,poly:[]}
}
function brush(lines){
 const fs=lines.map(face),all=[];
 for(let i=0;i<fs.length-2;i++)for(let j=i+1;j<fs.length-1;j++)for(let k=j+1;k<fs.length;k++){
  let a=fs[i],b=fs[j],c=fs[k],bc=cross(b.n,c.n),den=dot(a.n,bc);if(Math.abs(den)<.0000001)continue;
  let pt=mul(add(mul(bc,a.d),add(mul(cross(c.n,a.n),b.d),mul(cross(a.n,b.n),c.d))),1/den);
  if(fs.some(f=>dot(pt,f.n)-f.d>.03))continue;
  all.push(pt);for(let f of [a,b,c])if(f.poly.every(v=>Math.hypot(...sub(pt,v))>.015))f.poly.push(pt)
 }
 if(all.length<4)throw Error('无效凸体');
 for(const f of fs){if(f.poly.length<3)continue;let mid=K.avg(f.poly),u=unit(sub(f.poly[0],mid)),v=cross(f.n,u),ang=p=>Math.atan2(dot(sub(p,mid),v),dot(sub(p,mid),u));f.poly.sort((a,b)=>ang(a)-ang(b))}
 let lo=[0,1,2].map(k=>Math.min(...all.map(p=>p[k]))),hi=[0,1,2].map(k=>Math.max(...all.map(p=>p[k])));
 return {fs,lo,hi,center:mul(add(lo,hi),.5),size:sub(hi,lo)}
}
function parse(text){
 let entities=[],brushes=[],e=null,lines=null,door=0,world=0,tp=0,button=0;
 for(let s of text.split(/\r?\n/)){
  s=s.trim();if(!s||s.startsWith('//'))continue;
  if(s==='{'){if(e===null){e={attrs:{},items:[]};entities.push(e)}else lines=[]}
  else if(s==='}'){
   if(lines){const x=brush(lines);x.id=brushes.length;x.cls=e.attrs.classname;x.ent=entities.length-1;
    x.label=x.cls==='func_door'?'移动块 '+String(++door).padStart(2,'0'):x.cls==='worldspawn'?'场景 '+String(++world).padStart(2,'0'):x.cls==='func_button'?(e.attrs.target==='counter_start'?'起点按钮':'终点按钮'):'回传区 '+(++tp);
    brushes.push(x);e.items.push(x.id);lines=null;
   }else e=null
  }else if(lines)lines.push(s);
  else{let a=s.match(/^"([^"]+)"\s+"([^"]*)"$/);if(a)e.attrs[a[1]]=a[2]}
 }return {entities,brushes}
}
const original=parse(DATA.map),textureNames=new Set(entries.map(e=>e.name).concat('UB_TINT','UB_PHOTO'));
function neutral(t,n,rgb=null){
 let bytes=t.bytes.slice();bytes.fill(0,0,16);bytes.set(new TextEncoder().encode(n));let dv=new DataView(bytes.buffer),col=dv.getUint32(36,true)+t.w*t.h/64+2;
 if(rgb)for(let i=0;i<256;i++)for(let k=0;k<3;k++)bytes[col+i*3+k]=clamp(rgb[k]+(i-128)*.5,0,255);
 const entry={...t,name:n,bytes};entries.push(entry);textureNames.add(n)
}
neutral(entries.find(t=>t.name==='KB_TILE'),'UKS_LIGHT',[255,224,158]);
neutral(entries.find(t=>t.name==='KB_TILE'),'UKS_SLIDE',[97,165,190]);
neutral(entries.find(t=>t.name==='KB_TRIM'),'UKS_HOP',[204,136,64]);

const texSafe=s=>{if(!textureNames.has(s)||['AAATRIGGER','NULL','SKY'].includes(s))throw Error('未知的表面纹理');return s};
function oldMap(state){
 const result=[];
 for(const [i,ent] of original.entities.entries()){
  const a={...ent.attrs};if(!i)a.wad='studio.wad;';
  let edit=state.edits[ent.items[0]];
  if(a.classname==='func_door'&&edit){for(let key of ['lip','speed','wait'])if(edit[key]!=null)a[key]=String(+edit[key])}
  if(a.classname==='light'&&a.model?.includes('dm_skygarden_light01.mdl'))delete a.model;
  const solids=ent.items.map(id=>{
   const x=original.brushes[id],ed=state.edits[id]||{},delta=ed.move||[0,0,0],sc=ed.factor||[1,1,1];
   const rows=x.fs.map((f,j)=>{
    const tex=ed.surfaces?.[j]?texSafe(ed.surfaces[j]):f.tex;
    if(!ed.move&&!ed.factor)return tex===f.tex?f.line:f.line.replace(/\S+(?=\s+\[)/,tex);
    const pts=f.points.map(p=>p.map((v,k)=>num((v-x.center[k])*sc[k]+x.center[k]+delta[k])));
    const uv=f.axes.slice();
    if(ed.move){for(let k of [0,4])uv[k+3]=num(uv[k+3]-dot(delta,uv.slice(k,k+3))/uv[k===0?9:10])}
    return pts.map(p=>'( '+p.join(' ')+' )').join(' ')+' '+tex+' [ '+uv.slice(0,4).join(' ')+' ] [ '+uv.slice(4,8).join(' ')+' ] '+uv.slice(8).join(' ')
   });return ['{',...rows,'}'].join('\n')
  });
  result.push(entity(a,solids))
 }
 return result.join('\n')+'\n'
}
function entity(a,solids=[]){return ['{',...Object.entries(a).map(([k,v])=>'"'+k+'" "'+v+'"'),...solids,'}'].join('\n')}
function solid(p,base,topTex,sideTex){
 const bottom=p.map((a,i)=>[a[0],a[1],Array.isArray(base)?base[i]:base]),mid=K.avg(p.concat(bottom)),lines=[];
 function face3(a,b,c,t,top=false){
  let n=cross(sub(a,b),sub(c,b));
  if(dot(n,sub(a,mid))<0)[a,c]=[c,a];
  let axis=top?'[ 1 0 0 0 ] [ 0 -1 0 0 ]':Math.abs(n[0])>Math.abs(n[1])?'[ 0 1 0 0 ] [ 0 0 -1 0 ]':'[ 1 0 0 0 ] [ 0 0 -1 0 ]';
  lines.push([a,b,c].map(v=>'( '+v.map(num).join(' ')+' )').join(' ')+' '+t+' '+axis+' 0 1 1')
 }
 face3(...p.slice(0,3),topTex,true);face3(...bottom.slice(0,3),sideTex,true);
 for(let i=0;i<p.length;i++){let j=(i+1)%p.length;face3(p[i],p[j],bottom[j],sideTex)}
 return ['{',...lines,'}'].join('\n')
}
function rect(x,y,z,X,Y,Z,t,top=t){return solid([[x,y,Z],[X,y,Z],[X,Y,Z],[x,Y,Z]],z,top,t)}
function makePoint(x,y,z,w,d,type,top){return {x,y,z,w,d,h:32,type,top,side:'KB_SIDE',speed:100,wait:1,lip:4}}
function ideas(str){
 str=Wish.routeText(str);
 const read=(re,f,a,b)=>{let m=str.match(re);return clamp(m?+m[1]:f,a,b)};
 let kind=/综合|混合/.test(str)?'mix':/滑坡|滑道|侧滑|slide/i.test(str)?'slide':/连跳|bhop|弹跳|下沉|移动板|移动台|踩上|踩到/i.test(str)?'bhop':'stand';
 const withoutTurn=str.replace(/第\s*\d+\s*(?:跳|块|台)?\s*(?:后|处)?\s*(?:向)?[左右]转/g,'');
 const n=clamp(+(withoutTurn.match(/(\d+)\s*(?:跳(?!距)|个?台|块|个?点|个?平台|个?跳台|连跳|个?跳板|个?板)/)?.[1]??10),1,40);
 const width=read(/(?:台宽|板宽|边长|宽度?|尺寸)\s*(\d+)/,kind==='bhop'?64:112,32,256);
 const gap=read(/(?:净距|净空|间距|间隔|跳距|距离)\s*(\d+)/,96,16,256);
 const dz=read(/(?:每跳升|升高|抬高|抬升|高差|上升|每台升|升)\s*([+-]?\d+)/,kind==='stand'?16:0,-48,48);
 let shape=/折返|回头|U形|U型|蛇形/i.test(str)?'折返':/右转|左转|拐弯|L形|L型/i.test(str)?'转角':/交错|锯齿|之字|Z字|左右/i.test(str)?'交错':'直线';
 let turn=read(/第?\s*(\d+)\s*(?:跳|块|台)?(?:后|处)?(?:向)?[左右]转/,Math.ceil(n/2),1,n);
 const rock=/山|石|崖|岩壁/.test(str);
 return {n,kind,width:2*Math.round(width/2),gap,dz,shape,turn,sign:/右转/.test(str)?-1:1,rock}
}
function generate(str,points){
 const o=ideas(str),{kind,width:w,gap,dz,shape,turn,sign,rock}=o,n=points?points.length-2:o.n;
 if(n<1||n>40)throw Error('中间台数量应为 1 至 40。');
 let route=[],x=0,y=0;
 for(let i=0;i<=n+1;i++){
  const end=i===0||i===n+1,t=i===0?'start':end?'end':kind==='mix'?(i%4===0?'stand':'bhop'):kind;
  const W=end?320:w,D=end?320:t==='slide'?Math.max(160,w):w;
  if(points){x=points[i][0];y=points[i][1]}
  else if(i){
   let a=route[i-1],dx=1,dy=0;
   if(shape==='转角'&&i>turn){dx=0;dy=sign}
   if(shape==='折返'){
    let run=clamp(Math.floor(5700/(w+gap))-1,2,Math.max(2,Math.ceil(n/2)));
    const row=Math.floor((i-1)/(run+1));if((i-1)%(run+1)===run){dx=0;dy=1}else dx=row%2?-1:1
   }
   x+=dx*(gap+(W+a.w)/2);y+=dy*(gap+(D+a.d)/2);
   if(shape==='交错')y=end?0:(i%2===0?-1:1)*Math.round(w*.48);
  }
  route.push(makePoint(Math.round(x),Math.round(y),i*dz,W,D,t,t==='start'?'SL_PAD':t==='end'?'SL_GOLD':t==='bhop'?'UKS_HOP':rock?'KB_ROCK':t==='slide'?'UKS_SLIDE':'KB_TILE'))
 }
 if(!points){
  for(const k of ['x','y']){const arr=route.map(a=>a[k]),mid=Math.round((Math.max(...arr)+Math.min(...arr))/2);for(let a of route)a[k]-=mid}
 }
 const draft={route,rock,wall:rock?'KB_ROCK':'SL_WALL',floor:'KB_SIDE',spec:o,parts:[]};
 const specs=[['拱门','arch'],['阶梯','stairs'],['檐口','cornice'],['转角台','ledge'],['山体','terrain']];
 const wanted=specs.filter(([word])=>str.includes(word));
 wanted.forEach(([,id],i)=>addPart(draft,id,Math.round((n+1)*(i+1)/(wanted.length+1))));
 return draft
}
const padVerts=a=>{
 const x=a.x-a.w/2,X=a.x+a.w/2,y=a.y-a.d/2,Y=a.y+a.d/2,h=a.type==='slide'?Math.round(a.d*.65):0;
 return [[x,y,a.z-h],[X,y,a.z-h],[X,Y,a.z+h],[x,Y,a.z+h]]
};
function partGeometry(part){
 const a=K.load(part),angle=a.rotation??0;
 if(![0,90,180,270].includes(angle))throw Error('构件角度无效。');
 texSafe(a.front);texSafe(a.side);
 const blocks=K.geometry(a);
 if(angle){
  const [lo,hi]=K.bounds(blocks),cx=Math.round((lo[0]+hi[0])*.5),cy=Math.round((lo[1]+hi[1])*.5);
  function spin(p,x,y){let [u,v,z]=p;for(let i=0;i<angle;i+=90)[u,v]=[x-(v-y),y+(u-x)];return [u,v,z]}
  for(let f of blocks.flat()){f.p=f.p.map(v=>spin(v,cx,cy));f.n=spin(f.n,0,0)}
 }
 return blocks
}
function addPart(draft,id,index){
 const list=draft.parts??=[];
 if(list.length>=12)throw Error('本版每个草稿最多放 12 组构件。');
 const r=draft.route;
 const a=typeof id==='string'?K.initial(['wall','terrain'].includes(id)?id:'arch'):K.load(JSON.parse(JSON.stringify(id)));
 if(typeof id==='string'&&a.kind==='arch'){
  a.profile=id;a.poly=K.profiles[id].map(p=>p.slice());if(id==='ledge'){a.axis='xy';a.depth=48}
 }
 a.rotation=0;a.origin=[0,0,0];
 if(!textureNames.has(a.front))a.front=a.kind==='arch'?'KB_TRIM':'KB_ROCK';if(!textureNames.has(a.side))a.side='KB_SIDE';
 const [lo,hi]=K.bounds(partGeometry(a));
 const floor=Math.min(...r.map(p=>padVerts(p)[0][2]-p.h))-152;
 const y=Math.max(...r.map(p=>p.y+p.d/2));
 const x=r[clamp(index,0,r.length-1)].x;
 let min=y+96;const left=x-(hi[0]-lo[0])*.5,right=x+(hi[0]-lo[0])*.5;
 for(const b of list){const [u,v]=K.bounds(partGeometry(b));if(left<v[0]+8&&right>u[0]-8)min=Math.max(min,v[1]+32)}
 a.origin=[Math.round(x-(lo[0]+hi[0])*.5),Math.round(min-lo[1]),Math.round(floor-lo[2])];
 list.push(a);return a
}

function newMap(state){
 const {route,rock}=state.draft,world=[],entities=[],sets=[],tags=[];
 const wall=texSafe(state.draft.wall),floor=texSafe(state.draft.floor);
 const xs=route.flatMap(a=>[a.x-a.w/2,a.x+a.w/2]),ys=route.flatMap(a=>[a.y-a.d/2,a.y+a.d/2]);
 const parts=state.draft.parts??[];if(!Array.isArray(parts)||parts.length>12)throw Error('构件组数超限。');
 let count=0;const ranges=[],added=parts.map(a=>{const blocks=partGeometry(a);count+=blocks.length;if(count>1100)throw Error('构件总数超过 1100 个 Brush。请降低山体网格密度。');
 const [lo,hi]=K.bounds(blocks);xs.push(lo[0],hi[0]);ys.push(lo[1],hi[1]);return {lo,hi,blocks,scale:a.scale}});
 const L=Math.floor(Math.min(...xs)-160),R=Math.ceil(Math.max(...xs)+160),B=Math.floor(Math.min(...ys)-184),T=Math.ceil(Math.max(...ys)+(rock?384:184));
 const lo=Math.min(...route.map(a=>padVerts(a)[0][2]-a.h)),hi=Math.max(...route.map(a=>padVerts(a)[2][2])),F=Math.min(lo-152,...added.map(a=>a.lo[2])),H=Math.max(hi+288,...added.map(a=>a.hi[2]+96));
 const first=route[0];
 if(Math.max(...[L,R,B,T,F,H].map(Math.abs))>4030)throw Error('超出本版试跳范围。请缩短路线或选择折返，并把路线移到原点附近。');
 for(let [i,a] of route.entries()){
  const p=padVerts(a),body=solid(p,p.map(q=>q[2]-a.h),texSafe(a.top),texSafe(a.side));
  if(a.type==='bhop'){
   sets.push([i,entity({classname:'func_door',angles:'90 0 0',speed:a.speed,wait:a.wait,lip:a.lip,dmg:0,spawnflags:0},[body])])
  }else{tags.push(world.length);world.push(body)}
 }
 let worldN=world.length;const lookup=[];let wc=0,dc=0;
 world.push(rect(L-32,B-32,F-32,R+32,T+32,F,floor),rect(L-32,B-32,H,R+32,T+32,H+32,'SL_GRID'),rect(L-32,B-32,F,L,T+32,H,wall),rect(R,B-32,F,R+32,T+32,H,wall),rect(L,B-32,F,R,B,H,wall),rect(L,T,F,R,T+32,H,wall));
 if(rock){
  const nx=clamp(Math.round((R-L)/180),3,22),ny=4;
  const x=i=>Math.round(L+(R-L)*i/nx),z=j=>Math.round(F+(H-F)*j/ny);
  const vertex=(i,j)=>{const r=state.ridges?.[j*23+Math.round(22*i/nx)]??(.5+.45*Math.sin(i*176.19+j*17.93));return [x(i),T-28-Math.round(clamp(r,0,1)*146),z(j)]};
  for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
   let a=vertex(i,j),b=vertex(i+1,j),c=vertex(i+1,j+1),d=vertex(i,j+1);
   for(let tri of [[a,b,c],[a,c,d]]){
    let q=tri.map(([x,y,z])=>[x,z,T-y]);
    const ss={origin:[0,T,0],axis:'xz',front:wall,side:'KB_SIDE'};
    const h=q.map(([u,v,z])=>[u,-z+T,v]),l=q.map(([u,v])=>[u,T,v]);
    const fs=[h,l,...h.map((pt,k)=>[pt,h[(k+1)%3],l[(k+1)%3],l[k]])],mid=K.avg([...h,...l]);
    const lines=fs.map((f,m)=>{let [a,b,c]=f,n=cross(sub(a,b),sub(c,b));if(dot(n,sub(a,mid))<0)[a,c]=[c,a];return [a,b,c].map(t=>'( '+t.join(' ')+' )').join(' ')+' '+(m?'KB_SIDE':wall)+(m>=2&&Math.abs(n[0])>Math.abs(n[2])?' [ 0 1 0 0 ] [ 0 0 -1 0 ]':m>=2?' [ 1 0 0 0 ] [ 0 -1 0 0 ]':' [ 1 0 0 0 ] [ 0 0 -1 0 ]')+' 0 1 1'});
    world.push(['{',...lines,'}'].join('\n'))
   }
  }
 }
 for(const {lo,hi,blocks,scale} of added){const start=world.length;ranges.push({lo,hi,start,end:start+blocks.length});for(const block of blocks)world.push(K.toText([block],scale).replace(/\r/g,''))}
 for(let ix=0;ix<Math.ceil((R-L)/464);ix++)for(let iy=0;iy<Math.ceil((T-B)/540);iy++){
  let x=Math.round(L+(ix+.5)*(R-L)/Math.ceil((R-L)/464)),y=Math.round(B+(iy+.5)*(T-B)/Math.ceil((T-B)/540));
  world.push(rect(x-48,y-8,H-10,x+48,y+8,H,'UKS_LIGHT'));
  entities.push(entity({classname:'light',origin:[x,y,H-36].join(' '),_light:'243 237 215 590'}))
 }
 route.forEach((a,i)=>lookup.push(a.type==='bhop'?world.length+dc++:wc++));
 for(const i of [0,route.length-1]){
  const a=route[i],x=a.x,y=a.y+136,z=a.z;
  const body=rect(x-26,y-12,z,x+26,y+12,z+64,'KB_SIDE');
  world.push(body);
  const brush=rect(x-24,y-18,z+28,x+24,y-12,z+60,i?'SL_STOP':'SL_START');
  const tag=i?'SL_STOP':'SL_START';
  const face=brush.split('\n').map(line=>line.includes(tag)&&line.includes('[ 0 0 -1 0 ]')&&line.includes('[ 1 0 0 0 ]')?line.slice(0,line.indexOf(tag))+tag+' [ 1 0 0 '+num(-(x-24)/.375)+' ] [ 0 0 -1 '+((z+60)*2)+' ] 0 0.375 0.5':line.replace(tag,'KB_SIDE')).join('\n');
  entities.push(entity({classname:'func_button',target:i?'counter_off':'counter_start',spawnflags:1,wait:1,sounds:14},[face]))
 }
 route.forEach((a,i)=>{if(a.type==='bhop')lookup[i]+=2});
 for(const p of route)if(p.type==='bhop'){
  const depth=clamp(Math.floor((p.h-p.lip)*.62),3,26);
  const cz=p.z-depth;entities.push(entity({classname:'trigger_teleport',target:'ub_reset'},[rect(p.x-p.w/2+1,p.y-p.d/2+1,cz-8,p.x+p.w/2-1,p.y+p.d/2-1,cz,'AAATRIGGER')]))
 }
 const yaw=Math.round(Math.atan2(route[1].y-first.y,route[1].x-first.x)*180/Math.PI);
 for(let dx of [-96,-32,32,96])for(let dy of [-96,-32,32,96])entities.push(entity({classname:'info_player_start',origin:[first.x+dx,first.y+dy,first.z+40].join(' '),angles:'0 '+yaw+' 0'}));
 entities.push(entity({classname:'info_teleport_destination',targetname:'ub_reset',origin:[first.x,first.y,first.z+6].join(' '),angles:'0 '+yaw+' 0'}));
 entities.push(entity({classname:'trigger_teleport',target:'ub_reset'},[rect(L+1,B+1,F+1,R-1,T-1,lo-64,'AAATRIGGER')]));
 return {text:[entity({classname:'worldspawn',mapversion:220,wad:'studio.wad;'},world),...sets.map(s=>s[1]),...entities,''].join('\n'),lookup,ranges,floorIndex:worldN}
}
// UKS • by Unbobo（波宝）. A sealed observer bay beyond the existing shell.
// The route and its original brush indexes remain independent of the inspection geometry.
const MARK='UKS_UNBOBO',credit='Unbobo KZ Studio (UKS) | by Unbobo';
const sealTexture=(()=>{const bytes=base64ToBytes(UKS_ART);if(bytes.length!==134092)throw Error('签名纹理数据不完整。');return {name:MARK,w:448,h:224,bytes}})();
function stampScene(result,scene,state){
 const originalMode=state.mode==='original';
 const floor=scene.brushes[originalMode?6:result.floorIndex];
 const spawn=originalMode?scene.entities.find(x=>x.attrs.classname==='info_player_start').attrs.origin.split(' ').map(Number):[state.draft.route[0].x,state.draft.route[0].y];
 // Never mirror the face onto the ceiling. Scale the bay for low-lying maps instead.
 const z=Math.round(floor.lo[2]),clearance=4095+z;
 const scale=[1,.5,.25,.125].find(n=>184*n+(n===1?20:8)<=clearance);
 if(!scale)throw Error('地板下净空不足，无法放置朝向 −Z 的签名。');
 const pad=scale===1?12:4,cap=scale===1?8:4;
 const cx=clamp(Math.round(spawn[0]),Math.ceil(floor.lo[0])+152,Math.floor(floor.hi[0])-152);
 const cy=clamp(Math.round(spawn[1]),Math.ceil(floor.lo[1])+96,Math.floor(floor.hi[1])-96);
 const plane=z-cap,far=plane-184*scale;
 const L=cx-112*scale,R=cx+112*scale,B=cy-56*scale,T=cy+56*scale;
 const blocks=[];
 function box(x,y,a,X,Y,b){return rect(x,y,Math.min(a,b),X,Y,Math.max(a,b),'KB_SIDE')}
 // The undersurface is always local face 2. Looking up with yaw 90°, +X is right and +Y is down.
 const tile=box(L-pad,B-pad,z,R+pad,T+pad,plane).split('\n');
 const parts=tile[2].split(' KB_SIDE ');
 if(parts.length!==2)throw Error('签名地砖构造失败。');
 const u=-2*L/scale,v=-2*B/scale,texScale=.5*scale;
 tile[2]=parts[0]+' '+MARK+' [ 1 0 0 '+u+' ] [ 0 1 0 '+v+' ] 0 '+texScale+' '+texScale;
 blocks.push(tile.join('\n'),box(L-pad,B-pad,far,R+pad,T+pad,far-pad),
  box(L-pad,B-pad,plane,L,T+pad,far),box(R,B-pad,plane,R+pad,T+pad,far),
  box(L,B-pad,plane,R,B,far),box(L,T,plane,R,T+pad,far));
 const center=[cx,cy,plane],eye=[cx,cy,plane-Math.round(140*scale)],lightPos=[cx,cy,plane-Math.round(104*scale)];
 const light=entity({classname:'light',origin:lightPos.join(' '),_light:'248 249 244 '+Math.round(265*scale)});
 let depth=0,idx=-1;const rows=result.text.split('\n');
 for(let i=0;i<rows.length;i++){if(rows[i]==='{')depth++;if(rows[i]==='}'&&--depth===0){idx=i;break}}
 const world=rows.indexOf('"classname" "worldspawn"');if(idx<0||world<0)throw Error('无法写入 UKS 隐藏签名。');
 rows.splice(idx,0,...blocks);rows.splice(world+1,0,'"_uks_credit" "'+credit+'"','"_uks_view" "'+eye.join(' ')+'"');
 result.text=rows.join('\n').trimEnd()+'\n'+light+'\n';
 const shapes=blocks.map((chunk,i)=>({...brush(chunk.split('\n').slice(1,-1)),id:-100-i,cls:'worldspawn',ri:-1,signature:true}));
 const f=shapes[0].fs.find(t=>t.tex===MARK);
 if(!f||Math.abs(f.n[0])>1e-6||Math.abs(f.n[1])>1e-6||f.n[2]>-.999999||eye[2]>=plane)throw Error('UKS 签名面朝向错误。');
 return {below:true,normal:[0,0,-1],scale,center,eye,shapes,texture:sealTexture,name:MARK}
}
function mapWad(state,scene){
 if(!scene?.plate||scene.text.split(' '+MARK+' [').length!==2)throw Error('UKS 签名缺失，请重新载入工程。');
 return wad([...lib(state.rgb,state.tile),sealTexture])
}

function rebuild(state){
 let result=state.mode==='original'?{text:oldMap(state),lookup:original.brushes.filter(b=>b.cls==='func_door').map(b=>b.id)}:newMap(state);
 if(!state.tile&&result.text.includes(" UB_PHOTO ["))throw Error("该工程缺少 UB_PHOTO 自定义纹理。");
 const scene=parse(result.text),plate=stampScene(result,scene,state);return {...result,...scene,plate}
}
function initial(){let prompt='10 跳，BHOP，台宽 72，净距 96，交错，岩壁';return {version:1,mode:'original',edits:{},prompt,draft:generate(prompt),rgb:[121,153,162],ridges:null}}
function zip(files){
 const bits=[],toc=[],enc=new TextEncoder();let offset=0;
 const table=Uint32Array.from({length:256},(_,n)=>{for(let j=0;j<8;j++)n=(n>>>1)^((n&1)?0xedb88320:0);return n>>>0});
 const u=(d,i,n,size=4)=>size===2?d.setUint16(i,n,true):d.setUint32(i,n,true);
 for(let [name,raw]of Object.entries(files)){
  const n=enc.encode(name),b=typeof raw==='string'?enc.encode(raw):raw;let crc=-1;for(let i=0;i<b.length;i++)crc=(crc>>>8)^table[(crc^b[i])&255];crc=(crc^-1)>>>0;
  let loc=new Uint8Array(30+n.length),a=new DataView(loc.buffer);u(a,0,0x04034b50);u(a,4,20,2);u(a,6,0x800,2);u(a,12,33,2);u(a,14,crc);u(a,18,b.length);u(a,22,b.length);u(a,26,n.length,2);loc.set(n,30);
  let ctr=new Uint8Array(46+n.length),c=new DataView(ctr.buffer);u(c,0,0x02014b50);u(c,4,20,2);ctr.set(loc.subarray(4,30),6);u(c,42,offset);ctr.set(n,46);bits.push(loc,b);toc.push(ctr);offset+=loc.length+b.length
 }
 const a=new Uint8Array(22),v=new DataView(a.buffer);u(v,0,0x06054b50);u(v,8,toc.length,2);u(v,10,toc.length,2);u(v,12,toc.reduce((n,a)=>n+a.length,0));u(v,16,offset);return new Blob([...bits,...toc,a],{type:'application/zip'})
}
return {initial,original,parse,brush,entity,rect,face,sealTexture,stampScene,rebuild,mapWad,credit,MARK,addPart,partGeometry,photoTexture,indexPhoto,lib,wad,textureRGBA,ideas,generate,zip,bytesTo64,base64ToBytes,clamp,sub,add,padVerts,textureNames}
})();
