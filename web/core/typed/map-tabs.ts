interface NamedInput {
  readonly name: string;
}

interface OpenContext {
  readonly hasSecond: boolean;
  readonly replaceStarter: boolean;
}

// A WAD-only import always belongs to the visible map. When opening a pair,
// parse the shared WADs independently so each tab owns its own texture library.
export function planOpen<T extends NamedInput>(files: readonly T[], context: OpenContext) {
  const maps = files.filter(input => !/\.wad$/i.test(input.name));
  const wads = files.filter(input => /\.wad$/i.test(input.name));
  if (!maps.length) return {kind: 'textures' as const};
  const capacity = context.hasSecond ? 0 : context.replaceStarter ? 2 : 1;
  if (maps.length > capacity) {
    throw new Error('最多同时打开两张地图。请先关闭一张地图，或减少本次选择的文件。');
  }
  return {
    kind: 'maps' as const,
    keepCurrent: !context.replaceStarter,
    canBindFile: wads.length === 0,
    groups: maps.map(input => [input, ...wads]),
  };
}
