// GoldSrc editor interchange, little endian. Layouts cross-checked against the
// Sledge.Formats.Map format readers and their real J.A.C.K./Worldcraft fixtures.
// Imported path strings are data only. UKS never opens files referenced here.
const NativeIO=(()=>{
'use strict';
const I=IO,S=Studio,K=SolidKit,fail=m=>{throw Error(m)};
const encoder=new TextEncoder(),zero=[0,0,0],white='#ffffff',cyan='#62bdcd';
// A retained source face stream is usable only on its original, unchanged brush.
// No opaque data from user-supplied JSON is ever executed or copied as a record.
const originalFaces=new WeakMap(),details=new WeakMap();
const hex=n=>n.toString(16).padStart(2,'0');
const color=(r,alpha=true)=>{const c='#'+hex(r.byte())+hex(r.byte())+hex(r.byte());if(alpha)r.skip(1);return c};
const list=(arr,max=100000)=>{if(!Array.isArray(arr)||arr.length>max)fail('工程元数据列表无效或过长。');return arr};
function read(format,bytes){
 const r=I.bin(bytes),{str,int,num,js,cs,count,skip,many,props,v,byte,dbl}=r;
 const all=[],meta={groups:[],cameras:[],paths:[]},warnings=[];
 const isJ=format==='jmf',visMap=new Map(),groupMap=new Map(),used=new Set();
 let ver,seq=1,faces=0,objects=0;
 const guard=()=>{if(++objects>60000)fail('文件超过 6 万个编辑对象。')};
 function group(id,kind,name,c,visible,parent=0,flags=0){
   const base=id,lookup=kind==='vis'?visMap:groupMap;
   if(!id||id<0||used.has(id)){while(used.has(seq))seq++;id=seq++}
   const g={id,kind,name:name||(kind==='vis'?'可见组 ':'对象组 ')+id,color:c,visible,parent,members:[],flags};
   used.add(id);lookup.set(base,g);meta.groups.push(g);return g
 }
 function polygons(){
   const off=r.offset();
   const polys=many(()=>{
     if(++faces>180000)fail('本版最多读取 18 万个面。');
     if(isJ){
       skip(4);const n=count(4096),a=Array.from({length:8},num),sx=num(),sy=num(),rot=num();
       skip(20);const t=str(64);skip(20);
       const pts=[];for(let k=0;k<n;k++){pts.push(v());skip(12)}
       return {v:pts,a:a.concat([rot,sx,sy]),t}
     }
     const t=str(ver===16?40:260);let a,legacy;
     if(ver===22)a=Array.from({length:11},num);else legacy=Array.from({length:5},num);
     skip(ver===16?4:16);const pts=many(v,4096),p=[v(),v(),v()];return {t,a,legacy,v:pts,p}
   },128);
   const b=I.fromPolys(polys);
   if((isJ||ver===22)&&polys.every((f,i)=>f.t&&f.t.toUpperCase()===I.geo(b).fs[i].tex&&f.v.length>=3&&f.a[9]&&f.a[10]))
     originalFaces.set(b,{format,lines:b.slice(),bytes:new Uint8Array(bytes.subarray(off,r.offset()))});
   return b
 }
 if(isJ){
   if(str(4)!=='JHMF')fail('无效的 JMF 文件头。');
   ver=int();if(![121,122].includes(ver))fail('JMF '+ver+' 暂不支持。');
   meta.exports=many(js,8192);
   if(ver===122)meta.backgrounds=Array.from({length:3},()=>({path:js(),scale:dbl(),brightness:int(),filter:int(),invert:int(),x:int(),y:int(),padding:int()}));
   many(()=>{let id=int(),parent=int(),flags=int();skip(4);group(id,'group','',color(r),!(flags&8),parent,flags)},16384);
   for(const g of meta.groups)g.parent=g.parent===g.id?0:groupMap.get(g.parent)?.id||0;
   many(()=>{const name=js();group(int(),'vis',name,color(r),!!byte())},16384);
   meta.cordon=[v(),v()];
   meta.cameras=many((_,i)=>{const eye=v(),target=v(),flags=int();return {name:'相机 '+(i+1),eye,target,active:!!(flags&2),flags,color:color(r)}},8192);
   meta.paths=many(()=>({type:js(),name:js(),direction:int(),flags:int(),color:color(r),nodes:many((_,i)=>{
     const node={id:i+1,name:js(),fire:js(),position:v(),angles:v(),flags:int(),color:color(r),kv:{}};
     props(node.kv,js);return node
   },65535)}),8192);
   function attrs(){
     const flags=int(),gid=int();skip(4);return {flags,group:groupMap.get(gid)?.id||0,color:color(r)}
   }
   while(r.left()){
     guard();const e=I.ent(js()),origin=v(),info=attrs();
     info.origin=origin;info.slots=Array.from({length:13},js);
     const flags=int(),angles=v();skip(64);
     props(e.kv,js);if(flags&&!e.kv.spawnflags)e.kv.spawnflags=String(flags);
     info.vis=many(int,16384);details.set(e,info);
     e.solids=many(()=>{
       guard();if(count())fail('此 JMF 含曲面 Patch。为避免丢失几何，已停止导入。');
       const info=attrs();info.vis=many(int,16384);
       const b=polygons();details.set(b,info);return b
     },45000);
     if(!e.solids.length&&e.kv.classname!=='worldspawn')e.kv.origin=I.V(origin);
     if(angles.some(x=>x)&&!('angles'in e.kv)&&!('angle'in e.kv)&&e.kv.classname!=='worldspawn')e.kv.angles=I.V(angles);
     all.push(e)
   }
 }else if(format==='rmf'){
   ver=Math.round(num()*10);
   if(str(3)!=='RMF'||![16,18,22].includes(ver))fail('支持 RMF 1.6、1.8 和 2.2，请检查文件头。');
   many(()=>{const n=str(128),c=color(r);group(int(),'vis',n,c,!!byte());skip(3)},16384);
   function object(owner,depth=0,parent=0,inherited=[]){
     guard();if(depth>96)fail('分组嵌套过深。');
     const type=cs(),world=type==='CMapWorld',entity=type==='CMapEntity',solid=type==='CMapSolid';
     if((!depth)!==world||!['CMapWorld','CMapGroup','CMapEntity','CMapSolid'].includes(type))fail('无效 RMF 对象 '+type);
     const e=world||entity?I.ent(''):owner;if(!e)fail('RMF 缺少根节点。');if(world||entity)all.push(e);
     const vid=int(),c=color(r,false),vis=vid>0?[vid]:inherited;
     let gid=parent;
     if(type==='CMapGroup'){
       const g=group(-seq,'group','',c,true,parent);gid=g.id;
       if(vid)g.visId=visMap.get(vid)?.id||0
     }
     const children=count(60000);if(solid&&children)fail('RMF 固体包含无效子对象。');
     for(let i=0;i<children;i++)object(e,depth+1,gid,vis);
     const info={group:gid,vis,color:c};
     if(solid){
       const b=polygons();details.set(b,info);e.solids.push(b)
     }else if(world||entity){
       e.kv.classname=cs();skip(4);const flags=int();props(e.kv,cs);
       if(flags&&!e.kv.spawnflags)e.kv.spawnflags=String(flags);skip(12);
       if(entity){skip(2);const origin=v();skip(4);info.origin=origin;if(!e.solids.length)e.kv.origin=I.V(origin)}
       details.set(e,info)
     }
   }
   object(null);
   meta.paths=many(()=>({name:str(128),type:str(128),direction:int(),nodes:many(()=>{
     const node={position:v(),id:int(),name:str(128),kv:{}};props(node.kv,cs);return node
   },65535)}),8192);
   if(r.left()){
     if(str(8)!=='DOCINFO')fail('RMF 相机区文件头无效。');
     num();const active=int();meta.cameras=many((_,i)=>({name:'相机 '+(i+1),eye:v(),target:v(),active:i===active}),8192);
     if(r.left())warnings.push('RMF 附带未识别的尾部数据，重新导出时会略过。')
   }
 }else fail('需要 JMF 或 RMF 格式。');
 const label=isJ?'JMF '+ver:'RMF '+(ver/10).toFixed(1),result=I.normalize(all,label,warnings);
 const groups=new Map(meta.groups.map(g=>[g.id,g]));
 let id=0,total=0;
 const push=(g,id)=>{if(++total>1500000)fail('分组数据过于复杂。');g.members.push(id)};
 for(const [ei,e] of all.entries()){
   const ent=details.get(e);
   for(const item of e.solids.length?e.solids:ei?[e]:[]){
     const info=details.get(item),gid=info.group||ent.group;
     let g=groups.get(gid),level=0;
     while(g){
       if(++level>96)fail('对象组层级过深或互相引用。');
       push(g,id);g=groups.get(g.parent)
     }
     for(const key of new Set([...info.vis,...(ei?ent.vis:[])])){
       const vis=visMap.get(key);if(vis)push(vis,id)
     }
     id++
   }
 }
 if(meta.groups.length||meta.cameras.length)warnings.push('已读入 '+meta.groups.length+' 个组和 '+meta.cameras.length+' 个相机。');
 if(meta.paths.length)warnings.push('保留 '+meta.paths.length+' 条编辑器路径。导出 MAP 或编译 BSP 前，请另行转为游戏实体。');
 if(meta.backgrounds?.some(bg=>bg.path)||meta.exports?.length)warnings.push('JMF 引用的底图与导出路径仅作本机编辑器元数据保留，分享前请检查路径。');
 result.meta=meta;return result
}

function writer(){
 let data=new Uint8Array(16384),view=new DataView(data.buffer),n=0;
 function reserve(k){
   const pos=n;n+=k;
   if(n>134217728)fail('导出文件超过 128 MB，请拆分地图。');
   if(n>data.length){
     const a=new Uint8Array(Math.max(n,data.length*2));
     a.set(data);data=a;view=new DataView(data.buffer)
   }
   return pos
 }
 function int(x=0){const p=reserve(4);view.setInt32(p,x,true)}
 function byte(x=0){const p=reserve(1);view.setUint8(p,x)}
 function short(x=0){const p=reserve(2);view.setInt16(p,x,true)}
 function num(x=0){
   if(!Number.isFinite(Math.fround(x)))fail('数值超出可保存范围。');
   const p=reserve(4);view.setFloat32(p,x,true)
 }
 function dbl(x){if(!Number.isFinite(x))fail('底图比例无效。');const p=reserve(8);view.setFloat64(p,x,true)}
 function raw(buf,size=buf.length){const p=reserve(size);data.set(buf,p)}
 function encode(s){
   s=String(s??'');if(s.includes('\0'))fail('字符串不能包含空字符。');
   return encoder.encode(s)
 }
 function fixed(s,n){
   const b=encode(s);if(b.length>n)fail('名称过长，请缩短至 '+n+' 字节内。');
   raw(b,n)
 }
 const js=s=>{const b=encode(s);int(b.length);raw(b)};
 const cs=s=>{
   const b=encode(s);if(b.length>126)fail('RMF 键值超过 Hammer 兼容上限 126 字节，请缩短或改用 JMF。');
   byte(b.length+1);raw(b);byte()
 };
 function v(a=zero){
   if(!Array.isArray(a)||a.length!==3||!a.every(Number.isFinite))fail('路径、实体或相机坐标无效。');
   for(const k of a)num(k)
 }
 function rgb(c=white,alpha=true){
   if(!/^#[0-9a-f]{6}$/i.test(c))c=white;
   for(let i=1;i<7;i+=2)byte(parseInt(c.slice(i,i+2),16));if(alpha)byte(255)
 }
 function many(a,fn){list(a);int(a.length);a.forEach(fn)}
 function pairs(kv,txt){many(Object.entries(kv||{}),([k,val])=>{txt(k);txt(val)})}
 return {int,byte,short,num,dbl,raw,skip:reserve,fixed,js,cs,v,rgb,many,pairs,done:()=>data.slice(0,n)}
}
function triplet(val,otherwise=zero){
 if(val==null||val==='')return otherwise;
 const a=String(val).trim().split(/\s+/).map(Number);return a.length===3&&a.every(Number.isFinite)?a:otherwise
}
function hierarchy(doc,meta){
 const groups=[],vis=[],all=new Map(),members=new Map(),nodes=new Map();
 const root={children:[],id:0,depth:0,root:0};
 for(const g of list(meta.groups||[],32768)){
   const id=Number(g.id);
   if(!Number.isInteger(id)||id<1||id>2147483647||all.has(id))fail('组编号无效或重复，请重新创建该组。');
   const x={...g,id,children:[],parent:Number(g.parent)||0};
   all.set(id,x);(g.kind==='group'?groups:vis).push(x)
 }
 function attach(g,level=0){
   if(g.depth)return;if(level>96)fail('分组存在循环或嵌套过深。');
   const p=all.get(g.parent),parent=p?.kind==='group'?p:root;
   if(parent!==root)attach(parent,level+1);
   g.depth=parent.depth+1;if(g.depth>96)fail('分组嵌套过深。');
   g.parent=parent.id;g.root=parent.root||g.id;parent.children.push(g)
 }
 for(const g of groups)attach(g);
 // Select the deepest physical group. JMF supports many independent VisGroups.
 for(const g of [...groups,...vis])for(const m of list(g.members||[],60000)){
   if(!Number.isSafeInteger(m)||m<0)continue;
   let o=members.get(m);if(!o)members.set(m,o={group:root,vis:[]});
   if(g.kind==='group'){if(g.depth>o.group.depth)o.group=g}
   else o.vis.push(g.id)
 }
 function get(t){return nodes.get(t)||{group:root,vis:[],color:cyan}}
 const ents=[];
 let id=0;
 for(const [ei,e] of doc.entries()){
   const current=[];
   for(const item of e.solids.length?e.solids:ei?[e]:[]){
     const d=members.get(id++),group=d?.group||root;
     const n={item,group,vis:d?.vis||[],color:details.get(item)?.color||group.color||cyan,children:[]};
     nodes.set(item,n);current.push(n);
     if(!ei)group.children.push(n)
   }
   if(!ei){nodes.set(e,{group:root,vis:[],color:details.get(e)?.color||white});continue}
   if(e.solids.length){
     let g=current[0].group;
     if(!current.every(n=>n.group===g))g=root;
     const shared=current[0].vis.filter(v=>current.every(n=>n.vis.includes(v)));
     const entry={item:e,group:g,vis:shared,color:details.get(e)?.color||g.color||cyan,children:current};
     nodes.set(e,entry);
   }
   const entry=get(e);entry.group.children.push(entry);ents.push(entry)
 }
 return {groups,vis,root,get}
}
function stamp(doc){
 const data=I.signed(doc),plate=data.plate;
 if(doc.some(e=>e.solids.some(b=>I.geo(b).fs.some(f=>f.tex===S.MARK))))fail('署名纹理为保留名称，请先更换。');
 const w={kv:{...doc[0].kv,classname:'worldspawn',mapversion:'220',wad:'studio.wad;',_uks_credit:S.credit,_uks_view:plate.eye.join(' ')},
   solids:[...doc[0].solids,...plate.shapes.map(g=>g.fs.map(f=>f.line))]};
 const tail=data.text.slice(data.text.lastIndexOf('\n{\n'));
 const light=S.parse(tail).entities[0]?.attrs;
 if(!light||light.classname!=='light'||!light._light||!light.origin)fail('无法生成签名区灯光。');
 return [w,...doc.slice(1),{kv:light,solids:[]}]
}
function write(format,doc,meta={},material=null){
 format=String(format).toLowerCase().replace(/^\./,'');const isJ=format==='jmf';
 if(!isJ&&format!=='rmf')fail('请选择 JMF 或 RMF。');
 if(!doc?.length||doc[0]?.kv?.classname!=='worldspawn')fail('缺少 worldspawn。');
 const tree=hierarchy(doc,meta||{}),all=stamp(doc),w=writer();
 const {many,int,num,js,cs,rgb,v,byte,short,fixed,pairs}=w;
 const cams=list(meta.cameras||[],8192),paths=list(meta.paths||[],8192);
 function path(p){
   if(isJ){js(p.type);js(p.name);int(p.direction);int(p.flags);rgb(p.color)}
   else{fixed(p.name,128);fixed(p.type,128);int(p.direction)}
   many(list(p.nodes||[],65535),(node,i)=>{
     const kv={...node.kv};
     if(isJ){
       js(node.name);js(node.fire||kv.message);v(node.position);v(node.angles||triplet(kv.angles));int(node.flags??kv.spawnflags);
       rgb(node.color);pairs(kv,js)
     }else{
       v(node.position);int(node.id??i+1);fixed(node.name,128);
       if(node.fire&&!kv.message)kv.message=node.fire;
       if(node.angles?.some(x=>x)&&!kv.angles)kv.angles=I.V(node.angles);
       if(node.flags&&!kv.spawnflags)kv.spawnflags=String(node.flags);
       pairs(kv,cs)
     }
   })
 }
 function faces(b){
   const src=originalFaces.get(b);
   if(src?.format===format&&src.lines.length===b.length&&src.lines.every((l,j)=>l===b[j])){
     w.raw(src.bytes);return
   }
   const geo=I.geo(b);
   many(geo.fs,f=>{
     if(f.poly.length<3)fail('固体含无效或冗余面，请先运行地图检查。');
     const a=f.axes;
     if(isJ){
       int();int(f.poly.length);a.slice(0,8).forEach(num);num(a[9]);num(a[10]);num(a[8]);
       int(1);w.skip(16);fixed(f.tex,64);v(f.n);num(f.d);int();
       const t=f.tex===S.MARK?S.sealTexture:material?.(f.tex);
       for(const p of f.poly){
         v(p);
         if(t?.w&&t?.h){
           num((K.dot(a.slice(0,3),p)/a[9]+a[3])/t.w);
           num((K.dot(a.slice(4,7),p)/a[10]+a[7])/t.h);num(0)
         }else v()
       }
     }else{
       fixed(f.tex,260);a.forEach(num);w.skip(16);
       many([...f.poly].reverse(),v);f.points.forEach(v)
     }
   })
 }
 function entityProps(e){
   const p={...e.kv};delete p.classname;delete p.spawnflags;
   if(!e.solids.length)delete p.origin;
   return p
 }
 if(isJ){
   fixed('JHMF',4);int(122);many(list(meta.exports||[],8192),js);
   for(let i=0;i<3;i++){
     const bg=meta.backgrounds?.[i]||{};js(bg.path);w.dbl(bg.scale??1);
     int(bg.brightness??255);int(bg.filter??1);int(bg.invert);int(bg.x);int(bg.y);int(bg.padding)
   }
   function descendants(g){return g.children.reduce((n,c)=>n+1+descendants(c),0)}
   many(tree.groups,g=>{int(g.id);int(g.parent);int(((g.flags||0)&~8)|(g.visible===false?8:0));int(descendants(g));rgb(g.color)});
   many(tree.vis,g=>{js(g.name);int(g.id);rgb(g.color);byte(g.visible===false?0:1)});
   v(meta.cordon?.[0]);v(meta.cordon?.[1]);
   many(cams,cam=>{v(cam.eye);v(cam.target);int(((cam.flags||0)&~2)|(cam.active?2:0));rgb(cam.color)});
   many(paths,path);
   const slots=['spawnflags','origin','angles','scale','targetname','target','skyname','model','texture','model','script','',''];
   for(const [ei,e] of all.entries()){
     const data=tree.get(ei?e:doc[0]),orig=details.get(ei?e:doc[0]),kv=e.kv,cls=kv.classname;
     const mode=Number(kv.rendermode)||0;
     js(cls);v(triplet(kv.origin,orig?.origin||zero));
     const flags=((orig?.flags||0)&~(1|16|32|64|128))|
        (!ei?32:(e.solids.length?0:1))|(mode?16:0)|(/^path_/.test(cls)?128:0)|(/^(weapon|item)_/.test(cls)?64:0);
     int(flags);int(data.group.id);int(data.group.root);rgb(data.color);
     (orig?.slots||slots).forEach(js);int(kv.spawnflags);
     v(triplet(kv.angles));int([256,0x40065,0x40065,37,0x400165,37][mode]||256);
     for(const c of triplet(kv.rendercolor,[255,255,255]))byte(c);
     byte(255);int(mode);int(kv.renderfx);short(kv.body);short(kv.skin);int(kv.sequence);
     num(Number(kv.framerate??10));num(Number(kv.scale??1));num(Number(kv.radius??0));w.skip(28);
     pairs(entityProps(e),js);many(data.vis,int);
     many(e.solids,b=>{
       const info=tree.get(b);
       int();int(details.get(b)?.flags);int(ei?0:info.group.id);int(ei?0:info.group.root);rgb(info.color);
       many(info.vis,int);faces(b)
     })
   }
 }else{
   num(2.2);fixed('RMF',3);
   many(tree.vis,g=>{fixed(g.name,128);rgb(g.color);int(g.id);byte(g.visible===false?0:1);w.skip(3)});
   function object(n){
     const o=n.item,world=n===tree.root;
     const type=world?'CMapWorld':!o?'CMapGroup':Array.isArray(o)?'CMapSolid':'CMapEntity';
     cs(type);int(n.vis?.[0]||n.visId||0);rgb(n.color||white,false);many(n.children||[],object);
     if(type==='CMapGroup')return;
     if(type==='CMapSolid'){faces(o);return}
     const kv=o.kv;
     cs(kv.classname);int();int(kv.spawnflags);pairs(entityProps(o),cs);w.skip(12);
     if(!world){w.skip(2);v(triplet(kv.origin,details.get(o)?.origin||zero));int()}
   }
   const root=tree.root;
   root.item=all[0];root.color=tree.get(doc[0]).color;
   for(const b of all[0].solids.slice(doc[0].solids.length))root.children.push({item:b,color:cyan});
   root.children.push({item:all.at(-1),color:cyan});
   object(root);many(paths,path);
   fixed('DOCINFO',8);num(.2);int(cams.findIndex(c=>c.active));
   many(cams,cam=>{v(cam.eye);v(cam.target)})
 }
 const data=w.done();
 // File export is closed-loop. Do not hand out a binary which fails to re-open.
 const check=read(format,data);
 if(check.count!==doc.reduce((n,e)=>n+e.solids.length,0)||check.all.length!==doc.length)fail('导出回读时对象数量改变，请保留原工程。');
 return data
}
return {read,write}
})();
