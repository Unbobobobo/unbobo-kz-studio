'use strict';
const assert = require('node:assert/strict');
const {solve} = require('../web/core/strafe.js');
function near(value, expected, eps = 1e-10) {
  assert.ok(Number.isFinite(value) && Math.abs(value - expected) <= eps * Math.max(1, Math.abs(expected)),
    String(value) + ' ≠ ' + expected);
}
const def = solve();
for (const [key, n] of Object.entries({
  limit:30, accel:25, bestAngle:88.8540080016114, bestSpeed:251.7439175034821,
  keepAngle:92.86598398259886, turn:5.7319679651977244, radius:25, frames:16,
  minWidth:39.32233047033631, maxRadius:(2 + Math.SQRT2) * 32,
  stepSpeed:Math.hypot(250, 25), stepTurn:Math.atan2(25, 250) * 180 / Math.PI
})) near(def[key], n);
assert.equal(solve({angle:0}).stepSpeed, 250);
assert.equal(solve({angle:180}).stepSpeed, 225);
assert.equal(solve({angle:180}).stepTurn, 0);
const high = solve({aa:40, fps:125, friction:0.9, angle:90});
near(high.accel,72); near(high.bestSpeed,Math.hypot(250,30)); near(high.bestAngle,90);
near(high.radius,250 * 250 / (125 * 60));
const slow = solve({speed:5, wish:20, aa:5, fps:50, friction:0.5, width:32});
near(slow.limit,20); near(slow.accel,1); near(slow.bestAngle,0); near(slow.bestSpeed,6);
assert.equal(slow.maxRadius,null);
assert.equal(solve({width:20}).maxRadius,null);
for (const p of [{speed:0}, {speed:10}, {aa:0}, {wish:0}, {friction:0}]) {
  const r = solve(p);
  for (const key of ['keepAngle','turn','radius','frames','minWidth']) assert.equal(r[key],null);
  if (p.speed === 10) continue;
  assert.equal(r.bestAngle,null);
  near(r.bestSpeed,p.speed === 0 ? 25 : 250);
}
assert.equal(solve({speed:0}).stepTurn,null);
assert.equal(solve({speed:10,angle:180}).stepTurn,180);
assert.equal(solve({speed:25,angle:180}).stepTurn,null);
const reverse = solve({speed:12.5, angle:180});
near(reverse.keepAngle,180); near(reverse.turn,180); near(reverse.frames,1);
near(solve({speed:25 / Math.SQRT2}).frames,1);
near(solve({width:def.minWidth}).maxRadius,def.radius);
for (const bad of [null, [], 1, {speed:NaN}, {wish:-1}, {aa:-1}, {fps:0}, {friction:-1},
  {angle:181}, {speed:'250'}, {width:-1}, {fps:Infinity}, {aa:1e308}, {width:1e308}])
  assert.throws(() => solve(bad), RangeError);

// 用单帧向量更新逐角扫描，与独立求得的闭式最优解、等速解交叉检验。
let cases = 0;
for (const speed of [1,12,15,30,90,250,800])
  for (const wish of [5,25,30,100,250,400])
    for (const aa of [0.5,10,25,100,300]) {
      const p = {speed,wish,aa}, r = solve(p);
      near(solve({...p,angle:r.bestAngle}).stepSpeed,r.bestSpeed);
      for (let angle = 0; angle <= 180; angle++)
        assert.ok(solve({...p,angle}).stepSpeed <= r.bestSpeed + 1e-9);
      if (r.keepAngle !== null) {
        const step = solve({...p,angle:r.keepAngle});
        near(step.stepSpeed,speed); near(step.stepTurn,r.turn);
        near(2 * r.radius * Math.sin(r.turn * Math.PI / 360),speed / 100);
        assert.ok(r.frames * r.turn >= 90 - 1e-10 && (r.frames - 1) * r.turn < 90);
      }
      cases++;
    }
console.log('空中运动计算通过，含 ' + cases + ' 组逐角扫描。');
