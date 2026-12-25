'use strict';
const assert=require('node:assert/strict'),boot=require('../boot');
const {J,B,I,A}=new Function('module',boot.code+(boot.code.includes('const JumpLab=')?'':'\n'+boot.read('web/core/jump.js'))+
 '\nreturn {J:JumpLab,B:Build,I:IO,A:Advanced}')(undefined);
const near=(x,y,e=.001)=>assert.ok(Number.isFinite(x)&&Math.abs(x-y)<=e,x+' ≠ '+y);
function course(gap=128,dz=0,boxes=[],depth=128){
 const doc=[I.ent()];
 for(const box of [[0,-64,-32,128,128,32],[128+gap,-64,dz-32,depth,128,32],...boxes])B.fill(doc,box);
 return B.flatten(doc)
}
function jump(l,p={},back=false){return J.simulate(l,l[back?1:0],l[back?0:1],p)}
const main=course(),r=jump(main);
assert.equal(r.status,'landed');near(r.launchMargin,8);near(r.gap,128);near(r.needed,104);
near(r.peak,44.99157348);near(r.time,.67081,.0001);near(r.end[0],303.702,.01);
near(r.landingMargin,63.702,.01);near(r.travel,250*r.time);near(r.speed,250);
const reverse=jump(main,{},true);assert.equal(reverse.status,'landed');near(reverse.travel,r.travel);near(reverse.gap,128);
const short=jump(course(220));assert.equal(short.status,'short');near(short.remaining,28.298,.01);
assert.equal(jump(course(220),{stance:'duck',strategy:'alternate'}).status,'landed');
assert.equal(jump(course(220),{stance:'duck',strategy:'aim'}).status,'landed');
near(jump(course(220),{strategy:'aim',sync:0}).travel,short.travel);
assert.equal(jump(course(220),{strategy:'alternate',sync:0}).status,'short');
const duck=jump(course(80,48),{stance:'duck'});assert.equal(duck.status,'landed');near(duck.peak,62.99157);
assert.equal(jump(course(80,48)).status,'ledge');
assert.equal(jump(course(260,48)).status,'high');
near(jump(course(),{stance:'crouch'}).peak,r.peak);
assert.equal(jump(course(80,-48),{speed:170}).status,'landed');
assert.equal(jump(course(32,0,[],40),{speed:350}).status,'long');
assert.equal(jump(course(128),{yaw:35}).status,'lateral');
assert.equal(jump(course(128),{strategy:'brake'}).status,'short');
assert.equal(jump(course(128),{speed:0}).status,'otherFloor');
assert.equal(jump(course(128,0,[[160,-64,98,100,128,20]])).status,'ceiling');
assert.equal(jump(course(128,0,[[145,-64,64,100,128,20]])).status,'startBlocked');
const thin=course(128,0,[[165,-40,-64,1,80,200]]);
assert.equal(jump(thin).status,'wall');assert.equal(jump(thin).hit,2);
assert.equal(jump(thin,{fps:10,speed:2200}).status,'wall');
for(const ignored of ['trigger_teleport','func_illusionary','func_water']){
 thin[2].cls=ignored;assert.equal(jump(thin).status,'landed')
}
thin[2].cls='func_door';assert.equal(jump(thin).status,'wall');
const obs=course(128,0,[[165,0,-64,32,32,200]]);
A.affine([obs[2]],A.matrix('rotate',2,37),obs[2].g.center);
const rebuilt=B.flatten([obs[0].e]);assert.equal(jump(rebuilt).status,'wall');
A.affine([rebuilt[1]],A.matrix('rotate',0,17),rebuilt[1].g.center);
assert.throws(()=>jump(B.flatten([rebuilt[0].e])),/水平顶面/);
const diag=course(64);
A.affine(diag,A.matrix('rotate',2,45),[0,0,0]);const angle=jump(B.flatten([diag[0].e]));
near(angle.gap,64,.01);near(angle.needed,64+8-32*Math.SQRT2,.01);assert.equal(angle.status,'landed');
assert.throws(()=>jump(main,{fps:0}));assert.throws(()=>jump(main,{speed:NaN}));
assert.throws(()=>jump(main,{retreat:200}));assert.throws(()=>jump(main,{retreat:0}));
assert.throws(()=>jump(main,{swap:0}));assert.throws(()=>jump(main,{stance:'unknown'}));
assert.throws(()=>jump(main,{lateral:512}));
assert.deepEqual(jump(main),r);
console.log('UKS V'+require('../desktop/package.json').version+' · 单跳、收腿、加速、水平余量、斜跳和凸体扫掠检查通过');
