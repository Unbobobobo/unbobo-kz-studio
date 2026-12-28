// The caller supplies the existing Surface112 frame and projection functions.
type Vector = readonly [number, number, number];
type UV = readonly [number, number];
interface FaceFrame {
  readonly edges: readonly {readonly inside: Vector; readonly p: Vector}[];
}

interface Projection {
  uv(frame: FaceFrame, point: Vector, grid?: number): UV;
  point(frame: FaceFrame, uv: UV, offset?: number): Vector;
}

// A snapped point can fall off a narrow, oblique face. Retain the original
// projected hit in that case instead of placing an entity beyond the edge.
export function surfaceAnchor(frame: FaceFrame, hit: Vector, grid: number, projection: Projection) {
  const inside = (point: Vector) => frame.edges.every(edge =>
    edge.inside.reduce((dot, value, axis) => dot + value * (point[axis] - edge.p[axis]), 0) >= -0.001
  );
  let uv = projection.uv(frame, hit, grid);
  let base = projection.point(frame, uv);
  if (!inside(base)) {
    uv = projection.uv(frame, hit);
    base = projection.point(frame, uv);
  }
  if (!inside(base) || base.some(value => !Number.isFinite(value) || Math.abs(value) > 4095.000001)) {
    throw Error('落点超出可用表面，请重新选点。');
  }
  return {uv, base};
}

type EntityValues = Readonly<Record<string, string>>;

// Keep each class's draft separate. A round trip through another class must
// restore any custom keys, while later position/name edits follow the point.
export function changeClass(
  current: EntityValues,
  destination: string,
  defaults: EntityValues,
  saved?: EntityValues,
) {
  const next: Record<string, string> = {...(saved ?? defaults), classname: destination};
  for (const key of ['origin', 'targetname', 'target']) {
    if (Object.hasOwn(current, key)) next[key] = current[key];
    else delete next[key];
  }
  if (!saved) {
    if (current.angles && Object.hasOwn(defaults, 'angles')) next.angles = current.angles;
    const path = current.model ?? '';
    const model = /\.mdl$/i.test(path);
    const sprite = /\.spr$/i.test(path);
    if ((model && ['cycler', 'cycler_sprite'].includes(destination)) ||
        (sprite && ['env_sprite', 'cycler_sprite'].includes(destination))) {
      next.model = path;
    }
  }
  return next;
}
