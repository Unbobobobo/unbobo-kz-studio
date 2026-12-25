'use strict';
const assert=require('node:assert/strict');
const {Build:B,IO:I,Advanced:A,KZCheck115:C,read}=require('../boot');
const box=(z=0,h=16)=>B.block([-16,-16,z],[16,16,z+h],'KB_TILE');
const brush=(classname,kv,solids=[box()])=>({kv:{classname,...kv},solids});
const ref=(target,solids)=>brush('trigger_teleport',{target},solids);
const landing=(targetname='one',p=[0,0,8])=>B.point('info_teleport_destination',p,{targetname});
const world=()=>I.ent();
const test=(d,opts={})=>{
 const before=JSON.stringify(d),items=B.flatten(d),issues=C.scan(d,items,opts);
 for(const issue of issues){
  assert.ok(issue.title&&issue.detail);
  assert.equal(items[issue.id]?.id,issue.id);
  assert.ok(Number.isInteger(issue.id))
 }
 assert.equal(JSON.stringify(d),before);
 return issues
};
const clean=d=>assert.deepEqual(test(d),[]);
const one=(d,pattern,id=0)=>{
 const a=test(d);assert.equal(a.length,1,JSON.stringify(a));assert.equal(a[0].id,id);
 assert.match(a[0].title,pattern)
};
const original=I.readMAP(read('orig/ubo_hb_lidu.map')).all;
assert.deepEqual(C.scan(original),[]);
clean(B.generated('6 跳，连跳，台宽 88，净距 96'));
clean([world()]);
// Sharing a single destination is valid. One multi-brush region is checked once.
clean([world(),ref('one'),ref('one'),landing()]);
clean([world(),ref('1'),landing('1')]);
one([world(),ref(' ',[box(),box(32)])],/未填写/);
one([world(),ref('one'),landing('One')],/找不到/);
one([world(),ref('one'),landing('one ')],/找不到/);
one([world(),ref('one'),ref('one'),landing(),landing()],/重名/);
one([world(),ref('one'),landing(),B.point('light',[99,0,0],{targetname:'one'})],/重名/);
one([world(),ref('one'),brush('func_wall',{targetname:'one'},[box(32),box(64)])],/类型/);
one([world(),{kv:{classname:'info_teleport_destination',origin:'0 x 2'},solids:[]}],/坐标/);
{
 const d=[world(),landing()];d[0].solids.push(box());one(d,/固体内部/,1);
 d[1].kv.origin='0 0 16';clean(d);
 d[1].kv.origin='0 0 16.001';clean(d);
 // A point in a rotated brush's bounding box may still be outside its faces.
 A.affine([B.flatten(d)[0]],A.matrix('rotate',2,45),[0,0,0]);
 d[1].kv.origin='20 20 8';clean(d);
 d[1].kv.origin='2 2 8';one(d,/固体内部/,1)
}
one([world(),brush('func_wall',{}),landing()],/固体内部/,1);
for(const t of ['trigger_once','func_illusionary','func_water','func_door','func_wall_toggle'])clean([world(),brush(t,{}),landing()]);
for(const cls of ['light','light_spot','light_environment']){
 for(const x of [undefined,0,'400','512 300 40','0 0 0 0','255 240 100 820',' 255\t.5   0  1.2e3 '])
  clean([world(),B.point(cls,[10,20,40],x==null?{}:{_light:x})]);
 for(const x of ['red','NaN','0x100','2 3','1 2 3 4 5','256 100 100 500','250 240 180 -1','1e309','-40 0 0'])
  one([world(),B.point(cls,[10,20,40],{_light:x})],/灯光/)
}
{
 const start=brush('func_button',{target:'counter_start'},[box(),box(64)]);
 const end=brush('func_button',{target:'counter_off'}),copy=brush('func_rot_button',{target:'counter_off'});
 const d=[world(),start,end,brush('func_button',{target:'restart_custom'})];
 clean(d);one([...d,B.copy(start)],/起点.*重复/,4);
 one([...d,copy],/终点.*重复/,4);
 one([...d,brush('func_button',{target:'timer_finish'})],/终点.*重复/,4);
 one([...d,brush('func_rot_button',{target:'KZ_StartButton'})],/起点.*重复/,4);
 clean([...d,brush('func_button',{target:'start_fan'}),brush('func_button',{target:'turn_off_lights'})]);
 assert.deepEqual(test([...d,copy],{kz:false}),[])
}
{
 const door=(kv,blocks)=>brush('func_door',{angles:'90 0 0',...kv},blocks);
 assert(C.down(door({}).kv));assert(C.down({classname:'func_door',angle:'-2'}));
 assert(!C.down({classname:'func_wall',angles:'90 0 0'}));
 assert(!C.down(door({dmg:-1}).kv));assert(!C.down(door({angles:'0 90 0'}).kv));
 for(const kv of [{},{lip:'0'},{lip:4},{lip:16,angles:'0 90 0'},{lip:40,dmg:'-1'}])clean([world(),door(kv)]);
 clean([world(),door({lip:24},[box(),box(32)])]);
 one([world(),door({lip:16})],/行程/);
 one([world(),door({lip:32,angles:undefined,angle:'-2'})],/行程/);
 one([world(),door({lip:48},[box(),box(32)])],/行程/);
 assert.deepEqual(test([world(),door({lip:24})],{kz:false}),[])
}
const many=[world(),...Array.from({length:200},()=>ref('missing'))];
assert.equal(test(many).length,80);
assert.equal(test(many,{limit:4}).length,4);
assert.equal(test(many,{limit:0}).length,0);
console.log('基础实体检查通过 · 原图、传送配对、落点嵌入、灯光格式、计时按钮、下沉行程、多固体归属和定位');
