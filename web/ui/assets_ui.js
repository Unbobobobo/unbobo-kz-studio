// Local preview library. Only an explicitly applied, normalized sky goes into the project.
const AssetView=(()=>{
 const files=new Map(),decoded=new Map(),ambiguous=new Set(),aliases=new Map(),mapped=new Map(),errors=new Map();
 const MAX_BYTES=256*1024*1024,MAX_RGBA=160*1024*1024,skySides=Sky16.sides;
 // The active preview library belongs to one project. Keep a bounded undo cache
 // of manually loaded files, never a stale copy of the linked folder.
 const shelf165=new Map();
 let owner165=projectKey14;
 const sound165=p=>/\.(wav|mp3)$/i.test(p);
 const canvases=new WeakMap(),masked=new WeakMap(),decalCanvases=new WeakMap();
 let sky=null,tick=0,motions=[],textures=new Set(),active=true,moving=true,seenCount=0,decals=0,drawn=0,cost=0;
 const clamp=(n,min,max,def)=>Number.isFinite(+n)?Math.min(max,Math.max(min,+n)):def;
 function canon(path){
  let p=Assets.normalPath(path);if(!p)return '';
  const m=p.match(/(?:^|\/)((?:models|sprites|sound|gfx\/env)\/.+)$/);
  if(m)return m[1];
  return (p.endsWith('.mdl')?'models/':p.endsWith('.spr')?'sprites/':p.endsWith('.tga')?'gfx/env/':sound165(p)?'sound/':'')+p
 }
 function rebuildIndex(){
  aliases.clear();ambiguous.clear();
  for(const k of files.keys()){
   const filename=k.split('/').pop();
   if(aliases.has(filename))ambiguous.add(filename);
   else aliases.set(filename,k)
  }
 }
 function match(path){
  const p=canon(path),base=p.split('/').pop();
  if(files.has(p))return p;
  return !ambiguous.has(base)?aliases.get(base):null
 }
 function lookup(path){
  const key=match(path);if(!key||sound165(key))return;
  if(decoded.has(key))return decoded.get(key);
  if(errors.has(key))return;
  try{
   const x=Assets.decode(key,files.get(key));
   if(cost+x.cost>MAX_RGBA)bad('解码预览已达到 160 MB，请清空资源后只载入需要的文件。');
   cost+=x.cost;decoded.set(key,x);return x
  }catch(e){errors.set(key,e.message)}
 }
 function clear(){
  linkedBytes16.clear();files.clear();mapped.clear();decoded.clear();errors.clear();aliases.clear();ambiguous.clear();cost=0
 }
 function project165(){
  if(owner165===projectKey14)return;
  const restore=shelf165.get(projectKey14);shelf165.delete(projectKey14);
  const keep=[];
  for(const [key,data] of files)if(linkedBytes16.get(key)!==data)keep.push([key,data,mapped.get(key)]);
  if(keep.length)shelf165.set(owner165,keep);
  while(shelf165.size>8)shelf165.delete(shelf165.keys().next().value);
  let total=0;
  for(const [key,rows] of [...shelf165].reverse()){
   total+=rows.reduce((n,r)=>n+r[1].byteLength,0);
   if(total>MAX_BYTES)shelf165.delete(key)
  }
  owner165=projectKey14;clear();
  if(restore)for(const [key,data,name] of restore){files.set(key,data);mapped.set(key,name)}
  rebuildIndex()
 }
 // Previews may fall back to a unique basename. Files sent to another machine
 // must have an exact project-relative path and must not come from a stale scan.
 function local165(path){
  if(owner165!==projectKey14||!Publish.valid(path))return;
  const key=path.toLowerCase(),data=files.get(key);
  if(!data||linkedBytes16.get(key)===data)return;
  const raw=Assets.normalPath(mapped.get(key));
  if(raw===key||raw==='cstrike/'+key||raw&&!raw.includes('/')&&canon(raw)===key)return data
 }
 async function load(list){
  const origin=projectKey14;
  let consumed=0,replaced=0,added=0,skipped=0,limit=false,problems=[];
  let length=[...files.values()].reduce((n,d)=>n+d.byteLength,0);
  function insert(name,bytes,inspect){
   let key=canon(name);
   if(!key||!/\.(mdl|spr|tga|wav|mp3)$/.test(key)){skipped++;return}
   if(bytes.length>64*1024*1024){problems.push(name+' 超过单项 64 MB，已跳过。');return}
   if(sound165(key))Publish.checkHeader(key,bytes);
   const prior=files.get(key);const next=length+(bytes.length-(prior?.length||0));
   if(next>MAX_BYTES||(!prior&&files.size>=8192)){limit=true;return}
   const old=decoded.get(key);if(old)cost-=old.cost;
   if(prior)replaced++;else added++;
   length=next;files.set(key,inspect?bytes:new Uint8Array(bytes));mapped.set(key,name);
   decoded.delete(key);errors.delete(key);
   if(inspect)lookup(key)
  }
  for(const file of list){
   const name=file.webkitRelativePath||file.name;
   if(!/\.(mdl|spr|tga|pak|wav|mp3)$/i.test(name)){skipped++;continue}
   try{
    const size=file.size??file.bytes?.length;
    if(!size||size>MAX_BYTES||consumed+size>MAX_BYTES)bad('本次选择的文件总量超出 256 MB 或文件为空。');
    consumed+=size;const data=file.bytes instanceof Uint8Array?file.bytes:new Uint8Array(await file.arrayBuffer());
    if(origin!==projectKey14)bad('工程已更换，已停止载入资源。');
    if(/\.pak$/i.test(name)){
     const pack=Assets.readPAK(data);skipped+=pack.total-pack.entries.length;
     for(const row of pack.entries)insert(row.name,row.bytes,false)
    }else insert(name,data,true)
   }catch(e){if(origin!==projectKey14)throw e;if(problems.length<8)problems.push(name+'　'+e.message)}
  }
  if(limit)problems.push('会话容量上限为 256 MB / 8192 个资源，超出部分已跳过。');
  rebuildIndex();world3();
  return ['新增 '+added+' 项，替换 '+replaced+' 项'+(skipped?'，略过 '+skipped+' 项':'')+'。',...problems].join('\n')
 }
 function image(frame){
  if(!canvases.has(frame)){
   const c=canvas(frame.w,frame.h);c.getContext('2d').putImageData(new ImageData(frame.rgba,frame.w,frame.h),0,0);canvases.set(frame,c)
  }
  return canvases.get(frame)
 }
 function indexedCanvas(t,decal=false){
  if(!decal&&!t.name.startsWith('{'))return thumb(t);
  const cache=decal?decalCanvases:masked;
  if(!cache.has(t)){
   const raw=t.bytes,d=new DataView(raw.buffer,raw.byteOffset,raw.byteLength),base=d.getUint32(24,true),pal=d.getUint32(36,true)+t.w*t.h/64+2;
   const rgba=S.textureRGBA(t),c=canvas(t.w,t.h),tint=raw.subarray(pal+3*255,pal+3*256);
   const gradient=decal&&t.name.startsWith('{')&&!(tint[0]===0&&tint[1]===0&&tint[2]===255);
   for(let n=0;n<t.w*t.h;n++){
    const idx=raw[base+n];
    if(gradient){rgba.set(tint,n*4);rgba[n*4+3]=idx}
    else if(idx===255&&t.name.startsWith('{'))rgba[n*4+3]=0
   }
   c.getContext('2d').putImageData(new ImageData(rgba,t.w,t.h),0,0);cache.set(t,c)
  }
  return cache.get(t)
 }
 function texture(c,repeat=false){
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=2;
  if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;
  textures.add(t);return t
 }
 function color(k){
  const c=String(k.rendercolor||'255 255 255').split(/\s+/).map(v=>clamp(v,0,255,255));if(c.length!==3||!c.some(Boolean))return 0xffffff;
  return (c[0]<<16)|(c[1]<<8)|c[2]
 }
 function effect(m,k,additive=false){
  let mode=+k.rendermode||0;
  if(mode===1){m.map=null;m.color.setHex(color(k))}
  if(mode===4)m.alphaTest=.5;
  if(mode&&mode!==4||additive){
   m.transparent=true;m.depthWrite=false;m.opacity=clamp(k.renderamt,0,255,255)/255;
   if(additive||mode===3||mode===5)m.blending=T.AdditiveBlending
  }
 }
 function key(i,name){
  if(!active||inspection||!i.ei)return name;
  const k=i.e.kv;return +k.rendermode||i.cls==='func_conveyor'?name+'\x00'+i.ei:name
 }
 function surface(mesh,i,name,t){
  if(!active||!t)return;
  const m=mesh.material,k=i.e?.kv||{},map=m.map;if(!map)return;
  if(name.startsWith('{')){map.image=indexedCanvas(t);map.needsUpdate=true;m.alphaTest=.5}
  if(i.ei)effect(m,k);if(!m.map){map.dispose();return}
  if(!moving)return;
  if(/^\+[0-9A-J]/.test(name)){
   const frames=[],set=name[1]>='A'?'ABCDEFGHIJ':'0123456789';
   for(const ch of set){let entry=material('+'+ch+name.slice(2));if(!entry||entry.w!==t.w||entry.h!==t.h)break;frames.push(entry)}
   if(frames.length>1){let last=-1;motions.push(s=>{const index=Math.floor(s*10)%frames.length;if(index!==last){map.image=indexedCanvas(frames[index]);map.needsUpdate=true;last=index}})}
  }
  if(i.cls==='func_conveyor'&&/^SCROLL/i.test(name)){
   const speed=clamp(k.speed,-8192,8192,100);if(speed)motions.push(s=>map.offset.x=-(speed*s/t.w)%1)
  }
 }
 function reset(){
  if(tick)clearTimeout(tick);tick=0;motions=[];
  for(const t of textures)t.dispose();textures.clear();
  sky=null;seenCount=0;drawn=0;decals=0;studioStatus=null
 }
 // All viewports share one studio-model path. Materials, GPU textures and
 // buffers belong to each individual scene. Only decoded source data is shared.
 function studioModels(list,{group,mode,live,cache=new Map(),materials,skipped=0}){
  const baked=mode==='baked',main=group===model;
  const helpers=main&&!Preview13?.playing;
  const targets=mode==='live'?ModelLight169.targets(list):null;
  const stats={total:skipped,shown:0,missing:0,untextured:0,noProbe:0,lit:0,full:0,limited:skipped,triangles:0,meshes:0,disabled:!active};
  const geometries=new Map();
  function studioMap(entry){
   if(!entry)return null;
   if(!cache.has(entry)){
    const tex=new T.CanvasTexture(image(entry));tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=2;
    tex.wrapS=tex.wrapT=T.RepeatWrapping;
    cache.set(entry,tex);if(main)textures.add(tex)
   }
   return cache.get(entry)
  }
  function geometry(source,entry){
   // Skin families may select different dimensions. Reuse UVs only when the
   // selected texture is the same. Never mutate the decoded studio arrays.
   let bySkin=geometries.get(source);if(!bySkin)geometries.set(source,bySkin=new Map());
   if(bySkin.has(entry))return bySkin.get(entry);
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.BufferAttribute(source.positions,3));
   geo.setAttribute('normal',new T.BufferAttribute(source.normals,3));
   if(entry){
    const uv=source.uv.slice();
    for(let k=0;k<uv.length;k+=2){uv[k]/=entry.w;uv[k+1]=1-uv[k+1]/entry.h}
    geo.setAttribute('uv',new T.BufferAttribute(uv,2))
   }
   bySkin.set(entry,geo);return geo
  }
  for(const it of list){
   if(!baked&&!it.point)continue;
   const kv=baked?it.kv:it.e.kv,path=String(kv.model||kv.sprite||'').trim();
   if(!/\.mdl$/i.test(path))continue;
   if(!helpers&&ModelLight169.helper(kv))continue;
   stats.total++;
   if(!active)continue;
   if(stats.meshes>=4096||stats.triangles>=350000){stats.limited++;continue}
   const asset=lookup(path);
   if(asset?.kind!=='mdl'){stats.missing++;continue}
   const lib=asset.textures.length?asset:lookup(path.replace(/\.mdl$/i,'t.mdl'));
   const body=Math.floor(clamp(kv.body,0,2147483647,0)),skin=Math.floor(clamp(kv.skin,0,1024,0));
   const meshes=[];let faces=0;
   for(const part of asset.parts){
    const variant=part.models[Math.floor(body/part.base)%part.models.length];
    if(!variant)continue;
    for(const source of variant.meshes){
     faces+=source.positions.length/9;meshes.push(source)
    }
   }
   // Never show half of a body group as though it were a complete preview.
   if(!meshes.length){stats.missing++;continue}
   if(stats.triangles+faces>350000||stats.meshes+meshes.length>4096){stats.limited++;continue}
   stats.triangles+=faces;stats.meshes+=meshes.length;
   const origin=baked?it.origin:it.g.center;
   const other=targets&&ModelLight169.lightOrigin(kv,origin,targets);
   const offset=other?other.map((v,i)=>v-origin[i]):null;
   const angles=String(kv.angles||('0 '+(kv.angle||0)+' 0')).trim().split(/\s+/).map(n=>clamp(n,-36000,36000,0)*Math.PI/180);
   let receives=false,untextured=false;
   for(const source of meshes){
    const entry=lib?.textures?.[lib.skins[skin]?.[source.skin]??lib.skins[0]?.[source.skin]??source.skin];
    const flags=entry?.flags||0,fullbright=!!(flags&4)||+kv.rendermode===3,flat=!!(flags&1);
    if(!entry)untextured=true;
    if(!fullbright)receives=true;
    const M=mode==='edit'&&!fullbright?T.MeshLambertMaterial:T.MeshBasicMaterial;
    const mat=new M({map:+kv.rendermode===1?null:studioMap(entry),color:entry?0xffffff:0x95abba,side:T.DoubleSide});
    if(flags&64)mat.alphaTest=.5;
    effect(mat,kv,!!(flags&32));
    if(mode==='live'&&live&&!fullbright)Light13.attach(mat,live,flat,offset);
    const mesh=new T.Mesh(geometry(source,entry),mat);
    mesh.position.set(...origin);mesh.rotation.set(angles[2]||0,angles[0]||0,angles[1]||0,'ZYX');
    mesh.scale.setScalar(+kv.scale>0?clamp(kv.scale,.001,256,1):1);
    mesh.userData.assetId=it.id;mesh.userData.studio=true;
    if(baked){
     const shaded=fullbright?mat:Light13.attachModel(mat.clone(),it.probe,flat);
     materials.add(mat);materials.add(shaded);
     mesh.userData.full=mat;mesh.userData.baked=shaded;mesh.material=shaded
    }
    group.add(mesh)
   }
   stats.shown++;
   if(untextured)stats.untextured++;
   if(!receives)stats.full++;
   else if(baked&&!it.probe)stats.noProbe++;
   else if(baked||mode==='live')stats.lit++
  }
  return stats
 }

 function addSPR(i,asset){
  const k=i.e.kv,scale=+k.scale>0?clamp(k.scale,.001,256,1):1;
  const frames=asset.frames,rate=clamp(k.framerate,0,100,10),frame=frames[0],map=texture(image(frame));
  const m=new T.SpriteMaterial({map,transparent:true,color:color(k),depthWrite:false,alphaTest:asset.format===3?.5:0});
  effect(m,k,asset.format===1);const spr=new T.Sprite(m);
  spr.userData.assetId=i.id;spr.position.set(...i.g.center);model.add(spr);
  let last=-1;
  function show(n){
   if(last===n)return;last=n;const f=frames[n];spr.scale.set(f.w*scale,f.h*scale,1);
   spr.center.set(-f.x/f.w,1-f.y/f.h);map.image=image(f);map.needsUpdate=true
  }
  show(0);if(frames.length>1&&moving&&rate>0){
   const times=[];let end=0;for(const f of frames){end+=Math.max(.001,f.delay);times.push(end)}
   motions.push(s=>{const pos=s*rate/10%end;show(Math.max(0,times.findIndex(v=>pos<v)))})
  }
  return 1
 }
 function skyCatalog(){
  const list=new Map();
  for(const path of files.keys()){
   const m=/^gfx\/env\/([\w-]{1,31})(rt|lf|bk|ft|up|dn)\.tga$/i.exec(path);if(!m)continue;
   const key=m[1].toLowerCase(),name=(mapped.get(path)||path).replace(/\\/g,'/').split('/').pop().slice(0,-6);
   if(!list.has(key))list.set(key,name)
  }
  return [...list.values()].sort((a,b)=>a.localeCompare(b)).map(name=>{
   const paths=skySides.map(k=>'gfx/env/'+name+k+'.tga'),missing=skySides.filter((_,i)=>!match(paths[i]));
   return {name,missing,read(){
    if(missing.length)bad('天空 '+name+' 缺少 '+missing.join('、')+'。');
    const faces=paths.map(p=>{const f=lookup(p);if(!f)bad(p+'　'+(errors.get(match(p))||'请重新载入资源。'));return f});
    return Sky16.validate(faces)
   }}
  })
 }
 function addSky(){
  const name=String(doc[0].kv.skyname||'').trim();if(!name)return;
  const panels=Sky16.panels(sceneMeta.sky16,name)||skySides.map(s=>lookup('gfx/env/'+name+s+'.tga'));
  if(!panels.every(a=>a?.kind==='tga'))return;
  sky=new T.Group();model.add(sky);sky.name='UKS_sky';
  const uv=[0,0,1,0,1,1,0,0,1,1,0,1];
  for(let j=0;j<6;j++){
   const vertices=[];
   for(let k=0;k<12;k+=2){const s=uv[k]*2-1,t=uv[k+1]*2-1;
    const p=Sky16.vector(j,s,t);
    vertices.push(...p.map(n=>n*16000))
   }
   const g=geom3(vertices);g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
   const m=new T.MeshBasicMaterial({map:texture(image(panels[j])),depthWrite:false,side:T.DoubleSide,fog:false});
   const panel=new T.Mesh(g,m);panel.renderOrder=-100;panel.frustumCulled=false;sky.add(panel)
  }
 }
 function align(){if(sky&&cam2)sky.position.copy(cam2.position)}
 // Clip the nearest visible polygon into the decal rectangle in local tangent space.
 function addDecal(i,faces){
  const t=material(String(i.e.kv.texture||'').toUpperCase());if(!t||!faces.length||decals>255)return 0;
  const origin=new T.Vector3(...i.g.center);let best=17,poly=null;
  for(const face of faces){
   const n=new T.Vector3(...face.n),dist=origin.dot(n)-face.d;if(dist< -1||Math.abs(dist)>=best)continue;
   const center=origin.clone().addScaledVector(n,-dist),right=new T.Vector3();
   if(Math.abs(n.z)>.999)right.set(1,0,0);else right.crossVectors(new T.Vector3(0,0,1),n).normalize();
   const up=n.clone().cross(right).normalize();
   const p=face.poly.map(v=>{const d=new T.Vector3(...v).sub(center);return [d.dot(right),d.dot(up)]});
   let lo=false,hi=false;
   for(let k=0;k<p.length;k++){const a=p[k],b=p[(k+1)%p.length],s=a[0]*b[1]-b[0]*a[1];if(s>.02)hi=true;if(s<-.02)lo=true}
   if(lo&&hi)continue;
   best=Math.abs(dist);poly={n,center,right,up,p}
  }
  if(!poly)return 0;
  let {n,center,right,up,p}=poly;
  for(const [j,sign,bound] of [[0,1,t.w/2],[0,-1,t.w/2],[1,1,t.h/2],[1,-1,t.h/2]]){
   const clipped=[];
   for(let k=0;k<p.length;k++){
    const a=p[k],b=p[(k+1)%p.length],da=a[j]*sign-bound,db=b[j]*sign-bound;
    if(da<=0)clipped.push(a);
    if((da<=0)!==(db<=0)){const r=da/(da-db);clipped.push([a[0]+(b[0]-a[0])*r,a[1]+(b[1]-a[1])*r])}
   }
   p=clipped
  }
  if(p.length<3)return 0;
  const vs=[],uv=[];
  for(let j=1;j<p.length-1;j++)for(const [x,y] of [p[0],p[j],p[j+1]]){
   vs.push(...center.clone().addScaledVector(right,x).addScaledVector(up,y).addScaledVector(n,.05).toArray());uv.push(.5+x/t.w,.5+y/t.h)
  }
  const g=geom3(vs);g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  const m=new T.MeshBasicMaterial({map:texture(indexedCanvas(t,true)),transparent:true,side:T.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const mesh=new T.Mesh(g,m);mesh.userData.assetId=i.id;model.add(mesh);decals++;return 1
 }
 let studioStatus=null;
 function populate(points){
  if(!ren)return;
  errors.delete('场景');
  studioStatus=studioModels(points,{group:model,mode:Preview13?.mode||'edit',live:Preview13?.liveState});
  seenCount+=studioStatus.shown;drawn+=studioStatus.triangles;
  if(studioStatus.limited)errors.set('场景','资源预览超过 35 万三角面或 4096 个网格，未显示其余对象。');
  Preview13?.updateModels(studioStatus);
  if(!active)return;
  let faces=null;addSky();
  for(let i of points){
   if(model.children.length>4096||drawn>350000)break;
   const k=i.e.kv;
   if(i.cls==='infodecal'){
    if(!faces){
     const visible=new Set();for(const mesh of model.children)if(mesh.userData.ids)for(const [id,j] of mesh.userData.ids)visible.add(items[id].g.fs[j]);
     faces=[...visible].slice(0,20000)
    }
    seenCount+=addDecal(i,faces);continue
   }
   const path=k.model||k.sprite||'';
   if(!/\.spr$/i.test(path))continue;
   const a=lookup(path);
   if(a?.kind==='spr')seenCount+=addSPR(i,a)
  }
  if(motions.length){
   const frame=()=>{
    if(!document.hidden&&v3.clientWidth&&!inspection&&moving){
     const secs=performance.now()/1000;for(const fn of motions)fn(secs);render()
    }
    tick=setTimeout(frame,document.hidden?500:50)
   };frame()
  }
 }
 function info(){return {studio:studioStatus&&{...studioStatus},count:files.size,decoded:decoded.size,cost,drawn,seenCount,decals,sky:!!sky,motions:motions.length,errors:[...errors]}}
 const linkedBytes16=new Map();
 function linked16(rows,redraw=true){
  let changed=false;
  for(const [key,bytes] of linkedBytes16){
   if(files.get(key)!==bytes)continue;
   const old=decoded.get(key);if(old)cost-=old.cost;
   files.delete(key);mapped.delete(key);decoded.delete(key);errors.delete(key);changed=true
  }
  linkedBytes16.clear();
  let length=[...files.values()].reduce((n,d)=>n+d.byteLength,0),skipped=0;
  for(const {path,bytes} of rows){
   const key=canon(path);
   if(!key||files.has(key))continue;
   if(files.size>=8192||length+bytes.byteLength>MAX_BYTES){skipped++;continue}
   length+=bytes.byteLength;files.set(key,bytes);mapped.set(key,path);linkedBytes16.set(key,bytes);changed=true
  }
  if(changed){rebuildIndex();if(redraw)world3()}
  return skipped
 }
 function label(path){
  let raw=mapped.get(path)||path;
  raw=raw.replace(/\\/g,'/');const hit=raw.match(/(?:^|\/)((?:models|sprites|sound|gfx\/env)\/.+)$/i);
  return hit?hit[1]:path.slice(0,path.length-raw.length)+raw
 }
 function pointResources(){
  return [...files.keys()].filter(key=>/\.(mdl|spr)$/i.test(key)).map(label)
 }
 async function loadPointResource(file){
  const key=canon(file.webkitRelativePath||file.name),previous=files.get(key);
  const result=await load([file]);
  if(!key||!files.has(key)||files.get(key)===previous)bad(result);
  if(!lookup(key))bad(errors.get(key)||result);
  return label(key)
 }
 function open(){
  const panel=el('div'),bar=el('div',null,'rowb'),picker=el('input'),add=el('button','载入资源','primary'),remove=el('button','清空预览库'),
   stats=el('div',null,'note'),issues=el('div',null,'banner'),report=el('div',null,'note'),select=el('select'),search=el('input'),meta=el('div',null,'note'),
   card=el('div',null,'rowb'),preview=canvas(144,90),control=el('div'),action=el('div',null,'rowb'),opt=el('div',null,'rowb');
  panel.style.cssText='display:grid;gap:10px;min-width:0';control.style.cssText='flex:1;min-width:0;display:grid;gap:8px';meta.style.overflowWrap='anywhere';
  picker.type='file';picker.id='bassetFiles';picker.multiple=true;picker.accept='.mdl,.spr,.pak,.tga,.wav,.mp3';add.onclick=()=>picker.click();
  const flag=(text,start,fn)=>{const lab=el('label',null,'inline'),input=el('input');input.type='checkbox';input.checked=start;input.onchange=()=>{fn(input.checked);world3();refresh()};lab.append(input,text);opt.append(lab)};
  flag('资源与材质效果',active,v=>active=v);flag('播放滚动和动画',moving,v=>moving=v);
  select.id='bassetSelect';select.style.width='100%';select.setAttribute('aria-label','资源路径');search.type='search';search.placeholder='按名称或相对路径筛选';search.style.width='100%';
  preview.style.cssText='width:132px;height:84px;border-radius:6px;background:#122431;border:1px solid var(--border);flex:none';card.append(preview,control);control.append(meta,action);
  bar.append(add,remove,picker,stats);panel.append(bar,opt,search,select,card,report,issues);
  issues.style.cssText='max-height:88px;overflow:auto';issues.id='bassetIssues';
  function statusText(){
   stats.textContent=files.size+' 项 · 视口匹配 '+seenCount+' 个实体'+(sky?' · 天空已加载':'');
   const missing=new Set();
   for(const it of items){if(!it.point)continue;const k=it.e.kv,src=k.model||k.sprite||'';
    if(/\.(mdl|spr)$/i.test(src)&&!match(src))missing.add(src);
    if(/\.mdl$/i.test(src)){
     const entry=decoded.get(match(src)),side=src.replace(/\.mdl$/i,'T.mdl');
     if(entry?.kind==='mdl'&&!entry.textures.length&&!match(side))missing.add(side)
    }
    if(it.cls==='infodecal'&&k.texture&&!material(k.texture.toUpperCase()))missing.add('WAD 贴花 '+k.texture)
   }
   const name=doc[0].kv.skyname;if(name&&!sky&&active)for(const side of skySides){
    const src='gfx/env/'+name+side+'.tga';if(!match(src))missing.add(src)
   }
   let warnings=[...errors].map(([k,m])=>k+'　'+m);
   if(missing.size)warnings.push('本图未匹配 '+missing.size+' 项　'+[...missing].slice(0,6).join('、')+(missing.size>6?'…':''));
   issues.textContent=warnings.slice(0,7).join('\n')
  }
  function inspectFile(){
   const path=select.value,entry=path&&lookup(path),ctx=preview.getContext('2d');ctx.clearRect(0,0,144,90);action.replaceChildren();statusText();
   if(sound165(path)){meta.textContent='声音 · '+(files.get(path).length/1024).toFixed(1)+' KiB · 可随工程打包，不在编辑器内播放。';return}
   if(!entry){meta.textContent=path?'无法预览，见下方提示。':'选择本地文件，可一次载入多个。';return}
   const kind=entry.kind;
   const img=kind==='tga'?entry:kind==='spr'?entry.frames[0]:entry.textures[0]||lookup(path.replace(/\.mdl$/,'t.mdl'))?.textures?.[0];
   if(img){const ratio=Math.min(144/img.w,90/img.h),w=img.w*ratio,h=img.h*ratio;ctx.drawImage(image(img),(144-w)/2,(90-h)/2,w,h)}
   meta.textContent=kind==='spr'?'SPR v2 · '+entry.frames.length+' 帧 · '+entry.w+' × '+entry.h:
    kind==='tga'?'TGA · '+entry.w+' × '+entry.h:
    kind==='mdlt'?'外部纹理库 · '+entry.textures.length+' 张':'MDL v10 · '+entry.triangles+' 面 · '+(img?'左侧为首张贴图':'未载入 T.mdl，显示灰模');
   const addAction=(title,fn)=>{const btn=el('button',title);btn.onclick=()=>guard(()=>{fn();b('modal').close()});action.append(btn)};
   if(kind==='tga'){
    const m=label(path).split('/').pop().match(/^([\w-]+)(rt|lf|bk|ft|up|dn)\.tga$/i);
    if(!m)return;
    const missing=skySides.filter(s=>!lookup('gfx/env/'+m[1]+s+'.tga'));
    if(missing.length){meta.textContent+='　还缺 '+missing.join('、');return}
    addAction('预览并设置天空',()=>SkyUI16.open({libraryName:m[1]}));return
   }
   if(kind!=='spr'&&kind!=='mdl')return;
   const a=selected(),isSprite=kind==='spr',src=label(path);
   if(a.length===1&&a[0].point&&(isSprite?/^(env_sprite|env_glow|cycler_sprite)$/i:/^(cycler|cycler_sprite|monster_generic|env_model|env_static)$/i).test(a[0].cls))
    addAction('关联选中实体',()=>edit(()=>{a[0].e.kv.model=src},'已设置相对路径 '+src));
   addAction(isSprite?'放置精灵':'放置模型',()=>{
    const bb=a.length?B.bounds(a):null,pt=bb?[bb.center[0],bb.center[1],bb.hi[2]+32]:pose.center.slice();
    const ent=B.point(isSprite?'env_sprite':'cycler_sprite',pt.map(Math.round),{model:src,angles:'0 0 0',...(isSprite?{scale:'1',framerate:'10',spawnflags:'1'}:{})});
    edit(()=>{doc.push(ent);selIds=pickFrom([ent]);fi=-1},'已在选区上方或视图中心放置 '+ent.kv.classname+'。请确认资源相对路径。');
    b('focus').click()
   })
  }
  function refresh(){
   const old=select.value,term=search.value.trim().toLowerCase(),list=[...files.keys()].filter(k=>k.includes(term)).sort();
   select.replaceChildren();for(const path of list.slice(0,500))select.add(UKSI18N.protect(new Option(label(path),path)));
   if(!select.options.length)select.add(new Option(files.size?'无匹配结果':'预览库为空',''));
   if(list.slice(0,500).includes(old))select.value=old;
   select.disabled=!list.length;remove.disabled=!files.size;inspectFile();
   if(list.length>500)report.textContent='显示前 500 项，请输入关键词缩小范围。'
  }
  select.onchange=inspectFile;search.oninput=refresh;
  remove.onclick=()=>{clear();world3();report.textContent='预览库已清空，地图中的资源引用仍保留。';refresh()};
  picker.onchange=async()=>{
   if(!picker.files.length)return;add.disabled=remove.disabled=true;report.textContent='正在检查本地资源…';
   try{report.textContent=await load([...picker.files]);picker.value='';search.value='';refresh();await Resource16.scan()}catch(e){issues.textContent=e.message}finally{add.disabled=false;remove.disabled=!files.size}
  };
  panel.prepend(Resource16.block(refresh));
  popup('场景资源与预览','可载入 MDL、SPR、TGA、PAK、WAV 或 MP3。资源随当前工程切换，声音仅核对文件。换电脑时请从“文件”导出可携工程 ZIP，嵌套路径建议关联 cstrike 目录。',[['完成']],[panel]);refresh()
 }
 return {open,load,pointResources,loadPointResource,clear,reset,populate,studioModels,surface,align,key,info,skyCatalog,linked16,local165,project165}
})();
