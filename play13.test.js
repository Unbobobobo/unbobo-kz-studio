'use strict';
const assert=require('node:assert/strict');
const {Play13:P,JumpLab:J,Build:B,IO:I,K:S,Advanced:A}=require('./boot');
const xyz=[0,0,64],dir=[1,0,0];
const near=(x,y,e=1e-4)=>assert.ok(Number.isFinite(x)&&Math.abs(x-y)<e,x+' ≠ '+y);
const make=(...boxes)=>{const d=[I.ent()];for(const box of boxes)B.fill(d,box);return d};
const floor=[-500,-500,-32,1000,1000,32];
const begin=(d,eye=xyz)=>{const s=P.create(B.flatten(d));s.start(eye,dir);return s};
const drive=(s,input={},steps=100)=>{for(let j=0;j<steps;j++)s.step(input,.01);return s.state};
const solid=(d,cls,lo,hi,kv={},tex='KB_TILE')=>{
 const e=I.ent(cls);Object.assign(e.kv,kv);e.solids.push(B.block(lo,hi,tex));d.push(e);return e
};
assert.throws(()=>begin(make()),/可站立/);
{
 const d=make(floor),s=begin(d),before=I.rawMap(d);
 assert.ok(s.state.ground&&!s.state.duck);
 assert.deepEqual(s.state.eye,xyz);
 let st=drive(s,{forward:1},55);
 near(st.vel[0],250);near(st.speed,250);
 st=s.save();assert.ok(st.hasSave);const at=st.eye.slice();
 const air=s.step({jump:true,forward:1},.004);assert.equal(air.ground,true);
 st=s.step({right:1},.006);assert.ok(!st.ground&&st.vel[2]>250&&st.vel[1]<0);
 near(st.vel[1],-25);near(st.vel[0],250);
 let peak=0;
 for(let i=0;i<85;i++){st=s.step({},.01);peak=Math.max(peak,st.foot[2])}
 near(peak,44.99157348,.001);assert.ok(st.ground);assert.equal(st.jumpCount,1);
 st=s.load();assert.deepEqual(st.eye,at);near(st.speed,250);assert.equal(st.jumpCount,0);
 st=drive(s);near(st.speed,0);
 st=s.reset();assert.ok(st.hasSave);assert.deepEqual(st.eye,xyz);
 st=drive(s,{jump:true},180);assert.equal(st.jumpCount,1);
 st=s.step({jumpPulse:true},.01);assert.equal(st.jumpCount,2);
 assert.equal(I.rawMap(d),before);
}
{
 const d=make(floor),a=begin(d),b=begin(d);
 for(let i=0;i<60;i++)a.step({forward:1,right:1,yaw:.3},1/60);
 for(let i=0;i<144;i++)b.step({forward:1,right:1,yaw:.3},1/144);
 assert.deepEqual(a.state.eye,b.state.eye);near(a.state.speed,250);
 const c=begin(d);near(drive(c,{forward:1,walk:true}).speed,130);
 const u=begin(d);near(drive(u,{forward:1,duck:true}).speed,85);
 const p=begin(d);const st=drive(p,{yaw:Math.PI*.5,right:1});near(st.vel[0],250);near(st.vel[1],0);
}
{
 const d=make(floor,[80,-90,0,1,180,240]),s=begin(d);
 near(drive(s,{forward:1}).eye[0],64);near(s.state.vel[0],0);
 const diag=begin(d);drive(diag,{forward:1,right:.2});near(diag.state.eye[0],64);assert.ok(diag.state.eye[1]<-15);
 const low=begin(make(floor,[80,-90,0,40,180,18],[120,-90,0,96,180,36]));
 const steps=drive(low,{forward:1},72);near(steps.foot[2],36);assert.ok(steps.ground);
 const high=begin(make(floor,[80,-90,0,128,180,19]));
 near(drive(high,{forward:1}).eye[0],64);
 const roof=begin(make(floor,[80,-90,40,128,180,32]));
 drive(roof,{forward:1},55);near(roof.state.eye[0],64);
 drive(roof,{forward:1,duck:true},80);assert.ok(roof.state.eye[0]>100);near(roof.state.eye[2],30);
 drive(roof);assert.ok(roof.state.duck,'不能在低顶下起身');
 drive(roof,{forward:1},175);assert.ok(!roof.state.duck);near(roof.state.eye[2],64);
 const ceiling=begin(make(floor,[-100,-100,88,200,200,32]));
 let peak=0;for(let j=0;j<55;j++)peak=Math.max(peak,ceiling.step({jump:true},.01).foot[2]);
 near(peak,16);assert.ok(ceiling.state.ground);
}
{
 const d=make(floor,[24,-64,-16,240,128,16]);
 A.affine([B.flatten(d)[1]],[[1,0,0],[0,1,0],[.25,0,1]],[24,0,0]);
 const s=begin(d);drive(s,{forward:1},90);
 assert.ok(s.state.ground&&s.state.foot[2]>32);
 const t=begin(make(floor));
 drive(t,{jump:true},20);const a=t.state.foot[2];
 const c=t.step({duck:true},.01);assert.ok(c.duck&&c.foot[2]-a>18);
}
{
 const d=make(floor);d.push(B.point('info_player_start',[40,100,40],{angles:'0 90 0'}));
 const s=begin(d);const spawn=s.start([0,0,64],dir,true);
 assert.deepEqual(spawn.eye,[40,100,64]);near(spawn.yaw,Math.PI/2);
 assert.deepEqual(s.start([5000,6000,-200],dir).eye,spawn.eye);
 const small=begin(make([0,0,-32,96,96,32]),[-200,48,225]);
 assert.ok(small.state.ground);
 drive(small,{forward:1},105);assert.ok(small.state.foot[2]>=-230);
}
{
 const d=make(floor);
 solid(d,'trigger_teleport',[64,-50,0],[65,50,80],{target:'back'},'AAATRIGGER');
 d.push(B.point('info_teleport_destination',[-256,64,0],{targetname:'back',angles:'0 90 0'}));
 const before=I.rawMap(d),s=begin(d);let st;
 for(let j=0;j<75;j++){st=s.step({forward:1},.01);if(st.message==='已回传')break}
 assert.equal(st.message,'已回传');near(st.yaw,Math.PI/2);assert.ok(st.ground);
 assert.deepEqual(st.eye,[-256,64,64]);near(st.speed,0);
 assert.equal(I.rawMap(d),before);
 d.push(B.point('info_teleport_destination',[-384,64,0],{targetname:'back'}));
 assert.match(drive(begin(d),{forward:1},55).message,/重名/);
 d.pop();B.fill(d,[-260,32,0,64,64,104]);
 assert.match(drive(begin(d),{forward:1},55).message,/净空/);
}
{
 const d=make([-256,-256,-96,512,512,16]);
 const e=solid(d,'func_door',[-40,-40,-32],[40,40,0],{angles:'90 0 0',lip:'16',wait:'.25',speed:'100'});
 const before=I.rawMap(d),s=begin(d);
 assert.equal(s.state.offsets.size,1);
 const st=drive(s,{},16);near(st.offsets.get(1),-16);near(st.eye[2],48);assert.ok(st.ground);
 s.save();drive(s,{},12);near(s.state.eye[2],48);
 drive(s,{},29);near(s.state.eye[2],64);
 s.load();near(s.state.eye[2],48);near(s.state.offsets.get(1),-16);
 s.reset();near(s.state.eye[2],64);near(s.state.offsets.get(1),0);
 assert.equal(I.rawMap(d),before);
 for(const [key,v] of [['targetname','linked'],['health','5'],['dmg','-10'],['angles','0 180 0'],['lip','32'],['spawnflags','1']]){
  const orig=e.kv;e.kv={...orig,[key]:v};assert.equal(begin(d).state.offsets.size,0);e.kv=orig
 }
}
{
 const d=make(floor);
 solid(d,'func_button',[48,-16,48],[56,16,80],{target:'counter_start'});
 solid(d,'func_button',[-56,-16,48],[-48,16,80],{target:'counter_off'});
 const s=begin(d);
 assert.equal(s.state.timer,null);
 assert.ok(s.step({use:true},.01).running);
 drive(s,{use:true},50);near(s.state.timer,.5);
 s.step({},.01);const t=s.step({use:true,yaw:Math.PI},.01);
 assert.ok(!t.running);near(t.timer,.52);
 const blocked=make(floor,[28,-64,0,8,128,120]);blocked.push(d[1]);
 assert.equal(begin(blocked).step({use:true},.01).timer,null,'墙后按钮不可达');
}
{
 const d=I.readMAP(S.rebuild(S.initial()).text).all,old=I.rawMap(d),items=B.flatten(d);
 const s=P.create(items);const p=s.start(xyz,dir,true);
 assert.equal(p.offsets.size,62);assert.ok(p.ground&&p.eye.every(Number.isFinite));
 drive(s,{forward:1},120);assert.ok(s.state.eye.every(Number.isFinite));
 s.reset();assert.deepEqual(s.state.eye,p.eye);assert.equal(I.rawMap(d),old);
 assert.ok(items.every(it=>!it.point||!J.solid(it)));
}
console.log('即时试跳通过 · 固定步长、站蹲跳跃、空中加速、台阶斜坡、斜滑、触发回传、动态跳台、存读点与计时按钮');
