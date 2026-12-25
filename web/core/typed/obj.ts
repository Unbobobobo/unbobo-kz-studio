// Wavefront mesh export uses the same convex brush faces as the 3D view.

export type MapVector = readonly [number, number, number];
export type Valve220Axes = readonly [
  ux: number, uy: number, uz: number, ushift: number,
  vx: number, vy: number, vz: number, vshift: number,
  rotation: number, uscale: number, vscale: number,
];

interface BrushFace {
  readonly tex: string;
  readonly poly: readonly MapVector[];
  readonly n: MapVector;
  readonly axes: Valve220Axes;
}

interface MapItem {
  readonly point?: boolean;
  readonly cls: string;
  readonly ei: number;
  readonly id: number;
  readonly g: {readonly fs: readonly BrushFace[]};
}

interface WadTexture {
  readonly bytes: Uint8Array;
  readonly w: number;
  readonly h: number;
}

type TextureLookup = (name: string) => WadTexture | undefined;
interface ObjDependencies {
  dot(a: MapVector, b: MapVector): number;
  textureRGBA(texture: WadTexture): Uint8ClampedArray;
  signatureMaterial: string;
}

interface ObjOptions {
  baseName?: string;
  includeImages?: boolean;
}

interface ObjImage {
  image: string;
  texture: WadTexture;
  masked: boolean;
}

interface ObjFiles {
  obj: string;
  mtl: string;
  images: ObjImage[];
  faceCount: number;
  materialCount: number;
  missingCount: number;
}

interface FaceMaterial {
  id: string;
  width: number;
  height: number;
}

const helperTextures = new Set([
  'NULL', 'CLIP', 'CLIPHULL1', 'CLIPHULL2', 'CLIPHULL3', 'AAATRIGGER', 'SKY', 'ORIGIN',
  'HINT', 'SKIP', 'SOLIDHINT', 'BEVEL', 'BEVELBRUSH', 'BOUNDINGBOX',
]);
const helperEntities = /^(?:trigger_.*|func_buyzone|func_bomb_target|func_hostage_rescue|func_vip_safetyzone|func_escapezone|func_monsterclip)$/i;
const reserved = /^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])$/i;

function identifier(value: unknown, fallback: string, limit: number): string {
  return String(value ?? '').trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, limit) || fallback;
}

function fileStem(value: unknown): string {
  const stem = identifier(value, 'uks_map', 45);
  return reserved.test(stem) ? 'uks_' + stem : stem;
}

function formatNumber(value: number): string {
  if (!Number.isFinite(value)) throw Error('OBJ 导出遇到无效的坐标或 UV。');
  return String(+value.toFixed(6));
}

const tuple = (values: readonly number[]) => values.map(formatNumber).join(' ');

function averageColor(texture: WadTexture | undefined, masked: boolean): number[] {
  if (!texture) return [.65, .65, .65];
  const {bytes, w, h} = texture;
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const offset = data.getUint32(24, true);
  const palette = data.getUint32(36, true) + w * h / 64 + 2;
  const stride = Math.max(1, Math.ceil(w * h / 4096));
  const rgb = [0, 0, 0];
  let count = 0;
  for (let i = 0; i < w * h; i += stride) {
    const index = bytes[offset + i];
    if (masked && index === 255) continue;
    for (let channel = 0; channel < 3; channel++) {
      rgb[channel] += bytes[palette + index * 3 + channel];
    }
    count++;
  }
  return count ? rgb.map(x => x / (count * 255)) : [.65, .65, .65];
}

export function createOBJExport({dot, textureRGBA, signatureMaterial}: ObjDependencies) {
  function rgba(texture: WadTexture, masked: boolean): Uint8ClampedArray {
    const pixels = textureRGBA(texture);
    if (masked) {
      const {bytes, w, h} = texture;
      const offset = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(24, true);
      for (let i = 0; i < w * h; i++) {
        if (bytes[offset + i] === 255) pixels[i * 4 + 3] = 0;
      }
    }
    return pixels;
  }

  function build(items: readonly MapItem[], lookup: TextureLookup, {baseName, includeImages = false}: ObjOptions = {}): ObjFiles {
    const name = fileStem(baseName);
    const obj = ['# Unbobo KZ Studio OBJ export, Z up, map units', 'mtllib ' + name + '.mtl', 's off'];
    const mtl = ['# Unbobo KZ Studio MTL export'];
    const materials = new Map<string, FaceMaterial>();
    const materialIDs = new Set<string>();
    const images: ObjImage[] = [];
    let vertex = 0;
    let uv = 0;
    let normal = 0;
    let faceCount = 0;
    let missingCount = 0;

    function materialFor(source: string): FaceMaterial {
      const existing = materials.get(source);
      if (existing) return existing;
      // Stable names for usemtl and case-insensitively distinct PNG paths.
      const preferred = identifier(source, 'MATERIAL', 64);
      let id = preferred;
      for (let i = 2; materialIDs.has(id.toLowerCase()); i++) id = preferred + '_' + i;
      materialIDs.add(id.toLowerCase());
      const texture = lookup(source);
      const masked = source.startsWith('{');
      const image = texture && includeImages ? 'textures/tex_' + id + '.png' : '';
      const rgb = image ? [1, 1, 1] : averageColor(texture, masked);
      mtl.push('', 'newmtl ' + id, 'Ka 0 0 0', 'Kd ' + tuple(rgb), 'Ks 0 0 0', 'd 1', 'illum 1');
      if (texture && image) {
        mtl.push('map_Kd ' + image);
        if (masked) mtl.push('map_d -imfchan m ' + image);
        images.push({image, texture, masked});
      }
      if (!texture) missingCount++;
      const result = {id, width: texture?.w || 128, height: texture?.h || 128};
      materials.set(source, result);
      return result;
    }

    for (const item of items) {
      if (item.point || helperEntities.test(item.cls)) continue;
      const faces = item.g.fs.filter(face => face.poly.length >= 3 && !helperTextures.has(face.tex) && face.tex !== signatureMaterial);
      if (!faces.length) continue;
      const owner = identifier(item.cls, 'worldspawn', 60) + '_' + item.ei;
      obj.push('o ' + owner + '_brush_' + (item.id + 1), 'g ' + owner);
      // Weld brush corners without sharing UVs across faces or merging brushes.
      const corners = new Map<string, number>();
      let assigned = '';
      for (const face of faces) {
        const {id, width, height} = materialFor(face.tex);
        if (id !== assigned) {
          obj.push('usemtl ' + id);
          assigned = id;
        }
        obj.push('vn ' + tuple(face.n));
        normal++;
        const a = face.axes;
        const u: MapVector = [a[0], a[1], a[2]];
        const v: MapVector = [a[4], a[5], a[6]];
        const indices: string[] = [];
        // Brush construction orders vertices around the outward normal.
        for (const pos of face.poly) {
          const key = tuple(pos);
          let vertexIndex = corners.get(key);
          if (vertexIndex === undefined) {
            vertexIndex = ++vertex;
            corners.set(key, vertexIndex);
            obj.push('v ' + key);
          }
          const texcoord = [(dot(pos, u) / a[9] + a[3]) / width, 1 - (dot(pos, v) / a[10] + a[7]) / height];
          obj.push('vt ' + tuple(texcoord));
          indices.push(vertexIndex + '/' + (++uv) + '/' + normal);
        }
        obj.push('f ' + indices.join(' '));
        faceCount++;
      }
    }
    if (!faceCount) throw Error('地图没有可导出的固体表面。');
    return {obj: obj.join('\n') + '\n', mtl: mtl.join('\n') + '\n', images, faceCount, materialCount: materials.size, missingCount};
  }

  return {build, fileStem, rgba};
}
