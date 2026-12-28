'use strict';
const assert=require('node:assert/strict');
const {Construction12:C,IO,Build:B,SceneTools:Scene,Diagnostics,SpatialIndex:X,K:S}=require('../boot');
const plain=x=>JSON.parse(JSON.stringify(x));
const origin=[0,0,0],start=[[0,0,0],[768,0,0]],mat='KB_SIDE';
const kinds=['platform','pillar','wall','cliff','stairs','rail','arcade','road'];
const frozen=plain(C.defaults);
assert.deepEqual(Object.keys(C.defaults).sort(),kinds.slice().sort());
assert.deepEqual(Object.keys(C.labels).sort(),kinds.slice().sort());
const first='沿这条路径生成两侧岩壁，左边高512，右边高384，整体偏碎裂，距离路线预留128';
const again='左侧再高一点，右侧平缓一些，中间留一个出口';
assert.ok(C.requested(first));
for(const text of ['沿折线建造台阶','选中路径生成岩壁','沿着这条路径建造护栏','路径岩壁','当前折线生成平台'])assert.ok(C.requested(text),text);
for(const text of ['生成一座山峰','沿选中路线两侧生成岩壁','添加三盏灯','清空'])assert.ok(!C.requested(text),text);
const one=C.text(first,'platform'),two=C.text(again,one.kind,{cliff:one.params});
assert.deepEqual(one,{kind:'cliff',params:{...C.defaults.cliff,height:512,rightHeight:384,style:'broken',clearance:128,side:'both'}});
assert.deepEqual(two,{kind:'cliff',params:{...one.params,height:544,rightRoughness:16,gap:128}});
for(const command of ['取消出口','去掉中间通道','取消中间开口','关闭中间出口'])
 assert.equal(C.text(command,two.kind,{cliff:two.params}).params.gap,0);
assert.equal(C.text('中间留96的出口',two.kind,{cliff:two.params}).params.gap,96);
assert.equal(C.text('换个种子','cliff',{cliff:{...two.params,seed:999999}}).params.seed,0);
assert.equal(C.text('沿着选中的路径生成右侧岩壁').params.side,'right');
assert.equal(C.text('沿路径生成左侧岩壁').params.side,'left');
assert.equal(C.text('沿折线生成两侧岩壁，高２８８ｕ，起伏３６').params.rightHeight,288);
assert.equal(C.text('沿折线生成两侧岩壁，高２８８ｕ，起伏３６').params.rightRoughness,36);
assert.deepEqual(C.defaults,frozen);
const cfg={...two,pts:start,mat,heights:[0,64]};
const sides=C.preview(cfg),wallTop=sign=>Math.max(...sides.solids.filter(g=>g.center[1]*sign>0).map(g=>g.hi[2]));
assert.ok(Math.abs(wallTop(1)-608)<.01&&Math.abs(wallTop(-1)-448)<.01);
assert.ok(!sides.solids.some(g=>X.overlap(g,{lo:[320.001,-1024,-64],hi:[447.999,1024,1024]})),'中央开口被占用');
assert.ok(!sides.solids.some(g=>X.overlap(g,{lo:[-10,-127.99,-64],hi:[778,127.99,1024]})),'路径未保留起跳净空');
for(const kind of ['platform','pillar']){
 const cfgCount={kind,pts:start,mat,params:{spacing:128,count:5}};
 const counted=C.preview(cfgCount);
 assert.equal(counted.blocks.length,5);
 assert.deepEqual(counted.centers.map(p=>p[0]),[0,192,384,576,768]);
 assert.equal(cfgCount.params.spacing,128);
 assert.equal(C.preview({...cfgCount,params:{...cfgCount.params,count:0}}).blocks.length,7);
 for(const count of [-1,1,2.5,257])assert.throws(()=>C.preview({...cfgCount,params:{count}}),/件数/);
}
const variants=[
 ['platform','沿路径生成平台，宽80，深度48，间距176，每件升降-8',{width:80,depth:48,spacing:176,rise:-8}],
 ['pillar','沿路径生成立柱，宽32，高128，间距192',{width:32,height:128,spacing:192}],
 ['wall','沿路径生成连续墙，墙厚24，高256',{width:24,height:256}],
 ['cliff',first,one.params],
 ['stairs','沿路径生成台阶，梯宽64，踏步深度24，每级升高8，台座厚度16',{width:64,depth:24,rise:8,height:16}],
 ['rail','沿路径生成护栏，柱宽8，柱距112，横杆厚度6，栏高64',{width:8,spacing:112,depth:6,height:64}],
 ['arcade','沿这条路径生成连拱门，拱墙厚度48，墩宽24，跨度192',{depth:48,width:24,spacing:192}]
];
const records=[],doc=[IO.ent()];
const extra=B.block([-512,-256,-32],[-448,-192,0],'KB_TILE');
doc[0].solids.push(extra);
for(const [j,[kind,words,expected]] of variants.entries()){
 const result=C.text(words);
 assert.deepEqual(result,{kind,params:{...C.defaults[kind],...expected}});
 const y=(j-3)*640,pts=[[0,y,0],[768,y,0]];
 if(kind==='wall')pts.push([768,y+256,0],[0,y+256,0]);
 if(kind==='rail')pts[1][2]=96;
 const params=plain(kind==='cliff'?two.params:result.params);
 const config={kind,pts,params,closed:kind==='wall',mat,heights:kind==='cliff'?[0,64]:pts.map(()=>0)};
 const before=plain(config),plan=C.preview(config);
 const ids=plan.blocks.map((_,i)=>doc[0].solids.length+i);
 const row=C.record(config,ids,plan.blocks);
 assert.deepEqual(config,before);
 assert.equal(row.fingerprint,C.fingerprint(plan.blocks));
 assert.deepEqual(row.members,ids);
 assert.ok(plan.blocks.length>1);
 doc[0].solids.push(...plan.blocks);
 records.push(row);
 // A later gesture must not mutate a previous undo snapshot.
 config.pts[0][0]=9;config.heights[0]=72;ids[0]=99;config.params.width=77;
 assert.deepEqual(C.normalize(row),before);
 assert.notEqual(row.members[0],99);
 assert.deepEqual(C.preview(row).blocks,plan.blocks);
}
const source=IO.rawMap(doc),before=JSON.stringify(records),items=B.flatten(doc);
assert.doesNotMatch(source,/constructions|fingerprint|rightRoughness|UKS_PATH/i);
assert.deepEqual(Diagnostics.geometry(items),[]);
const project=plain({editor:'UKS',schemaVersion:2,name:'construction',meta:{constructions:records,groups:[{id:1,name:'建筑',members:[1,2]}]},source,library:''});
const restored=B.flatten(IO.readMAP(project.source).all),meta=Scene.read(project.meta,restored.length);
const reopened=C.read(meta.constructions,restored);
assert.deepEqual(reopened,records);
assert.deepEqual(meta.groups[0].members,[1,2]);
assert.deepEqual(restored.map(i=>i.lines),items.map(i=>i.lines));
for(const [j,row] of reopened.entries()){
 const current=row.members.map(id=>restored[id].lines);
 assert.deepEqual(C.preview(row).blocks,current);
 assert.equal(C.fingerprint(current),records[j].fingerprint);
 const newPoints=plain(row.pts);for(const p of newPoints)p[0]+=32;
 assert.notEqual(C.fingerprint(C.preview({...row,pts:newPoints}).blocks),row.fingerprint);
 assert.notEqual(C.fingerprint(C.preview({...row,mat:'KB_TILE'}).blocks),row.fingerprint);
 assert.notEqual(C.fingerprint(C.preview({...row,params:{...row.params,width:row.params.width+2}}).blocks),row.fingerprint)
}
// Removing the parametric record keeps every original MAP brush, including other recipes.
const detached=records.filter(r=>r.kind!=='rail');
assert.deepEqual(C.read(plain(detached),restored),detached);
assert.deepEqual(C.read([],restored),[]);
assert.equal(IO.rawMap(doc),source);
assert.deepEqual(C.read(records,items,records[0].members),records.slice(1));
assert.deepEqual(C.read([...records,...records],items),records);
assert.deepEqual(C.remap(records,items,items),records);
const rearrange=solids=>B.flatten([{kv:doc[0].kv,solids}]);
const reversed=rearrange(doc[0].solids.slice().reverse());
const placed=C.remap(records,items,reversed);
assert.deepEqual(placed.map(r=>r.members),records.map(r=>r.members.map(id=>items.length-1-id)));
assert.deepEqual(C.read(placed,reversed),placed);
assert.deepEqual(C.read(records,reversed),[]);
const shifted=rearrange(doc[0].solids.slice(1));
assert.deepEqual(C.remap(records,items,shifted).map(r=>r.members),records.map(r=>r.members.map(i=>i-1)));
const missing=records[3].members[1],edited=doc[0].solids.slice();
edited[missing]=edited[missing].map(s=>s.replace(mat,'KB_TILE'));
const changed=rearrange(edited),other=records.filter(r=>r.kind!=='cliff');
assert.deepEqual(C.remap(records,items,changed),other);
assert.deepEqual(C.read(records,changed),other);
const uvChange=doc[0].solids.slice();
uvChange[missing]=uvChange[missing].map((line,i)=>i?line:line.replace(/ 0 1 1$/,' 0 2 2'));
assert.deepEqual(C.read(records,rearrange(uvChange)),other);
const remaining=doc[0].solids.filter((_,i)=>i!==missing),reduced=rearrange(remaining);
const afterDeletion=C.remap(records,items,reduced);
assert.deepEqual(afterDeletion.map(r=>r.kind),other.map(r=>r.kind));
assert.deepEqual(C.read(afterDeletion,reduced),afterDeletion);
const entity=IO.ent('func_door');
entity.solids.push(doc[0].solids[missing]);
const bound=B.flatten([{kv:doc[0].kv,solids:remaining},entity]);
assert.deepEqual(C.remap(records,items,bound),afterDeletion);
// Even a matching fingerprint must not bind an entity-owned brush.
const isolated=[{id:0,ei:1,lines:items[1].lines}];
assert.deepEqual(C.read([{...records[0],members:[0],fingerprint:C.fingerprint([items[1].lines])}],isolated),[]);
assert.equal(before,JSON.stringify(records));
assert.equal(source,IO.rawMap(doc));
assert.deepEqual(C.read(undefined,items),[]);
assert.deepEqual(C.read({},items),[]);
assert.deepEqual(C.read(Array(22501).fill(records[0]),items),[]);
for(const bad of [null,{},[],{members:[]},{members:Array(257).fill(1)},...[
 {kind:'constructor'},{kind:'__proto__'},{pts:[origin]},{pts:[origin,[4096,0,0]]},{pts:[origin,[NaN,0,0]]},
 {members:[-1]},{members:[1,1]},{members:[2.5]},{members:['1']},{members:[items.length]},{members:records[0].members.slice().reverse()},
 {fingerprint:'bad'},{mat:'AAATRIGGER'},{mat:S.MARK},{heights:[1,2,3]},{params:{orient:0}},{params:{width:Infinity}}
].map(change=>({...records[0],...change}))]){
 assert.deepEqual(C.read([bad,records[0]],items),[records[0]]);
 assert.deepEqual(C.read([bad],items),[])
}
for(const change of [{closed:true},{params:{seed:1e6}},{params:{style:'ice'}},{params:{side:'unknown'}},
 {params:{height:'64'}},{pts:[[0,0,0],null]},{pts:Array(65).fill(origin)},{heights:[null,0]},{heights:[0,4097]},{heights:'x'}])
 assert.throws(()=>C.normalize({...cfg,...change}));
for(const change of [{params:{width:-1}},{params:{height:0}},{params:{gap:999}},{params:{seed:1.2}}])
 assert.throws(()=>C.preview({...cfg,...change}));
assert.throws(()=>C.record(cfg,[],[]));
for(const ids of [[-1],[0.5],['1'],Array(1),null])assert.throws(()=>C.record(cfg,ids,[sides.blocks[0]]));
assert.throws(()=>C.normalize({...cfg,pts:Array(2)}));
assert.throws(()=>C.normalize({...cfg,heights:Array(2)}));
assert.throws(()=>C.record(cfg,[0,0],sides.blocks.slice(0,2)));
assert.throws(()=>C.record(cfg,[1],sides.blocks));
for(const text of [null,'','沿路径','沿路径台阶和岩壁','沿路径生成不存在的立方体','沿路径生成平台，开口宽128','删除所有跳台','高'.repeat(1601)])
 assert.throws(()=>C.text(text));
assert.deepEqual(C.defaults,frozen);
// A complete conversion uses the source path's order, even when the author
// selected platforms in another order and unrelated entities precede the run.
{
 const {KZ115}=require('../boot');
 const recipe={kind:'platform',mat:'KB_TILE',pts:[[0,0,48],[576,0,48]]};
 const p=C.preview(recipe),project=[IO.ent(),B.point('light',[0,96,128])];
 project[0].solids.push(extra,...p.blocks);
 const old=B.flatten(project),row=C.record(recipe,[1,2,3,4],p.blocks);
 const binding=KZ115.plan(project,[4,2,1,3].map(id=>old[id]),{kind:'bhop',speed:200,wait:.5,lip:8});
 const partial=B.flatten([{kv:project[0].kv,solids:[extra,...p.blocks.slice(0,-1)]},project[1],binding.entities[0]]);
 assert.deepEqual(C.remap([row],old,partial),[]);
 const converted=[{kv:project[0].kv,solids:[extra]},project[1],...binding.entities];
 const list=B.flatten(converted),[doors]=C.remap([row],old,list);
 assert.equal(doors.binding,'bhop');assert.deepEqual(doors.members,[4,3,5,2]);
 assert.deepEqual(C.normalize(doors).binding,'bhop');
 assert.deepEqual(C.read([row],list),[]);
 assert.deepEqual(C.read([{...doors,binding:undefined}],list),[]);
 assert.deepEqual(C.read([{...doors,kind:'rail'}],list),[]);
 assert.deepEqual(C.read([{...doors,binding:'script'}],list),[]);
 assert.deepEqual(C.read([doors],list),[doors]);
 assert.deepEqual(C.read([doors],list,[3]),[]);
 assert.deepEqual(C.remap([doors],list,old),[]);
 for(const [i,id] of doors.members.entries()){
  Object.assign(list[id].e.kv,{speed:String(100+i),lip:String(5+i),wait:(i*.25).toFixed(2),targetname:'jump_'+i,
   target:'lamp_'+i,renderamt:'193',movesnd:'2',stopsnd:'1',custom_key:'kept_'+i})
 }
 const untouched=plain(converted.map(e=>e.kv));
 const changed={...doors,params:{...doors.params,width:144,rise:12},pts:[[0,0,48],[0,576,48]]},draft=C.preview(changed);
 C.checkBhop(doors,list,draft);
 assert.throws(()=>C.checkBhop(doors,list,C.preview({...changed,params:{count:3}})),/件数/);
 assert.throws(()=>C.checkBhop(doors,list,C.preview({...changed,params:{height:8}})),/第 4 块.*lip/);
 assert.throws(()=>C.checkBhop(doors,list,C.preview({...changed,pts:[[0,0,-4090],[0,576,-4090]]})),/下沉后/);
 for(const [i,id] of doors.members.entries())B.change(list[id],draft.blocks[i]);
 const replacement=C.record(changed,doors.members,draft.blocks),next=B.flatten(converted);
 assert.deepEqual(C.remap([doors],list,next),[]);
 assert.deepEqual(converted.map(e=>e.kv),untouched);
 const raw=IO.rawMap(converted);
 assert.doesNotMatch(raw,/fingerprint|constructions|binding/);
 const loaded=B.flatten(IO.readMAP(raw).all);
 assert.deepEqual(C.read([plain(replacement)],loaded),[replacement]);
 assert.deepEqual(doors.members.map(id=>loaded[id].e.kv),doors.members.map(id=>untouched[next[id].ei]));
 assert.deepEqual(C.remap([replacement],next,next),[replacement]);
 const first=loaded[doors.members[0]];
 first.e.kv.angles='0 90 0';assert.deepEqual(C.read([replacement],loaded),[]);
 first.e.kv.angles='90 0 0';first.e.solids.push(extra);
 assert.deepEqual(C.read([replacement],loaded),[]);first.e.solids.pop();
 B.move([first],[0,0,8]);assert.deepEqual(C.read([replacement],B.flatten([...new Set(loaded.map(it=>it.e))])),[]);
}
console.log('Bhop 路径通过 · 整排逆序绑定、独立实体参数、行程、件数、几何变动和跨工程回读');
console.log('路径参数通过 · 七种构件工程保存与 MAP 指纹、二次建造、解除关联、重排、手改、删除、实体转换及双侧岩壁文字调整');
