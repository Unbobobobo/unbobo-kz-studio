// GoldSrc 空中水平运动。参考 https://jwchong.com/hl/strafing.html §6.5–6.6
// 另参 ReGameDLL_CS 的 PM_AirAccelerate。wish 为引擎限速后的输入速度。
// 固定步长，单帧内无碰撞，不模拟地面摩擦、垂直运动及其他限速。
const StrafeMath = (() => {
  const DEG = 180 / Math.PI, HULL = 32, CORNER = 2 + Math.SQRT2;
  function solve(options = {}) {
    if (!options || typeof options !== 'object' || Array.isArray(options))
      throw new RangeError('请输入一组有效的空中运动参数。');
    const {speed: v = 250, wish = 250, fps = 100, aa = 10, friction = 1, width = 64, angle = 90} = options;
    for (const [name, value] of Object.entries({水平速度:v, 输入速度:wish, 帧率:fps, 空中加速系数:aa, 摩擦系数:friction, 净宽:width, 夹角:angle})) {
      if (!Number.isFinite(value) || value < 0) throw new RangeError(name + '必须是非负的有限数值。');
    }
    if (fps === 0) throw new RangeError('帧率必须大于 0。');
    if (angle > 180) throw new RangeError('夹角的范围是 0° 到 180°。');

    // 输入方向上的投影上限与未截断的每帧加速量是两个不同的量。
    const limit = Math.min(30, wish), accel = aa * wish * friction / fps;
    const radians = angle / DEG, cos = angle === 90 ? 0 : Math.cos(radians);
    const sin = (angle === 0 || angle === 180) ? 0 : Math.sin(radians);
    const gain = Math.max(0, Math.min(accel, limit - v * cos));
    const x = v + gain * cos, y = gain * sin;
    const stepSpeed = Math.hypot(x, y);
    const stepTurn = v && stepSpeed ? Math.atan2(y, x) * DEG : null;

    // 截断段与足量加速段的交点，受当前速度可达投影和零投影约束。
    const projection = Math.max(0, Math.min(v, limit - accel));
    const bestGain = Math.min(accel, limit - projection);
    const bestAngle = v && accel ? Math.acos(projection / v) * DEG : null;
    const bestSpeed = Math.hypot(v, Math.sqrt(bestGain * (bestGain + 2 * projection)));

    // 等速要求 2v·cosθ + μ = 0。以弦长 v / fps 求外接圆半径。
    const m = Math.min(accel, 2 * limit);
    let keepAngle = null, turn = null, radius = null, frames = null, minWidth = null;
    if (m > 0 && m <= 2 * v) {
      const halfSin = m / (2 * v);
      keepAngle = Math.acos(-halfSin) * DEG;
      turn = 2 * Math.asin(halfSin) * DEG;
      radius = (v / fps) * (v / m);
      const count = 90 / turn;
      // 避免本应恰好整帧时因浮点舍入多算一帧。
      frames = Math.ceil(count - 4 * Number.EPSILON * count);
      minWidth = HULL + radius / CORNER;
    }
    const maxRadius = width > HULL ? CORNER * (width - HULL) : null;
    const result = {limit, accel, bestAngle, bestSpeed, keepAngle, turn, radius, frames, minWidth,
      maxRadius, stepSpeed, stepTurn};
    if (Object.values(result).some(n => n !== null && !Number.isFinite(n)) ||
        (frames !== null && !Number.isSafeInteger(frames)))
      throw new RangeError('参数超出可计算范围，请调整输入。');
    return result;
  }
  return {solve};
})();
if (typeof module !== 'undefined' && module.exports) module.exports = StrafeMath;
