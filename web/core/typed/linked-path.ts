// The linked wall is a strip cut out of each supporting roof face. Reusing
// the lower brush's diagonal keeps the two layers flush on sloped corners.
type Point = readonly [number, number, number];
type Edge = 'left' | 'right' | 'inner' | 'outer';
interface Section {
  readonly l: Point;
  readonly r: Point;
}

interface LinkedWall {
  edge: Edge;
  width: number;
  height: number;
  mat: string;
}

export function normalize(
  raw: unknown,
  closed: boolean,
  supportWidth: number,
  isOrdinaryMaterial: (name: string) => boolean,
): LinkedWall {
  if (!raw || typeof raw !== 'object') throw Error('上层墙参数无效。');
  const {edge, width, height, mat} = raw as Partial<LinkedWall>;
  if (!edge || !(closed ? ['inner', 'outer'] : ['left', 'right']).includes(edge)) {
    throw Error('请重新选择上层墙所在的边。');
  }
  if (typeof width !== 'number' || !Number.isFinite(width) || width < 1 || width > supportWidth) {
    throw Error('上层墙厚至少为 1 u，且不能超过底层宽度。');
  }
  if (typeof height !== 'number' || !Number.isFinite(height) || height < 1 || height > 8190) {
    throw Error('上层墙高应在 1–8190 u 之间。');
  }
  if (typeof mat !== 'string' || !(mat === 'SKY' || isOrdinaryMaterial(mat))) {
    throw Error('上层墙请选择 SKY 或普通纹理。');
  }
  return {edge, width, height, mat: mat.toUpperCase()};
}

function signedArea(points: readonly Point[]): number {
  let area = 0;
  for (const [index, point] of points.entries()) {
    const next = points[(index + 1) % points.length];
    area += point[0] * next[1] - point[1] * next[0];
  }
  return area;
}

export function isLeft(points: readonly Point[], edge: Edge): boolean {
  if (edge === 'left' || edge === 'right') return edge === 'left';
  const area = signedArea(points);
  if (Math.abs(area) < 1e-7) throw Error('闭合路径没有有效面积，请调整节点。');
  return (area > 0) === (edge === 'inner');
}

// A draft can temporarily have too few points for a valid loop. Keep its
// controls editable and leave geometry diagnostics to the preview.
export function changeClosure(points: readonly Point[], edge: Edge, closed: boolean): Edge {
  const innerOnLeft = signedArea(points) >= 0;
  if (closed) return (edge === 'left') === innerOnLeft ? 'inner' : 'outer';
  return (edge === 'inner') === innerOnLeft ? 'left' : 'right';
}

export function roofStrip(
  polygon: readonly Point[],
  start: Section,
  end: Section,
  left: boolean,
  ratio: number,
  elevation: number,
): Point[] {
  const side = left ? 'l' : 'r';
  const onEdge = (p: Point) => p === start[side] || p === end[side];
  const strip: Point[] = [];
  for (const [i, point] of polygon.entries()) {
    const next = polygon[(i + 1) % polygon.length];
    const keep = onEdge(point);
    if (keep || ratio === 1) strip.push([point[0], point[1], point[2] + elevation]);
    if (ratio === 1 || keep === onEdge(next)) continue;
    // Always interpolate in the same direction on shared diagonals.
    const [a, b] = keep ? [point, next] : [next, point];
    strip.push([
      a[0] + (b[0] - a[0]) * ratio,
      a[1] + (b[1] - a[1]) * ratio,
      a[2] + (b[2] - a[2]) * ratio + elevation,
    ]);
  }
  return strip;
}
