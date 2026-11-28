import type { ComponentKind } from '@pcbk/domain';
import type { FootprintGeom } from '@pcbk/domain/footprints';

type LibraryMark =
  | { kind: 'text'; text: string; size: number }
  | { kind: 'plates'; gap: number; height: number }
  | { kind: 'path'; d: string };

export function libraryMark(
  kind: ComponentKind | undefined,
  footprint: string,
  { w, h }: FootprintGeom['body'],
): LibraryMark | undefined {
  if (w <= 0 || h <= 0) return undefined;

  switch (kind) {
    case 'resistor':
      return { kind: 'text', text: '103', size: Math.min(h * 0.44, w * 0.3) };
    case 'capacitor':
      return footprint === 'chip'
        ? { kind: 'plates', gap: w * 0.175, height: h * 0.36 }
        : undefined;
    case 'inductor': {
      const step = w * 0.16;
      const height = h * 0.24;
      const turn = `q${step / 2} ${-height} ${step} 0`;
      return { kind: 'path', d: `M${-2 * step} 0 ${turn} ${turn} ${turn} ${turn}` };
    }
    case 'fuse': {
      const x = w * 0.26;
      const mid = w * 0.14;
      const height = h * 0.17;
      return {
        kind: 'path',
        d: `M${-x} 0H${-mid}L${-mid / 2} ${-height}L${mid / 2} ${height}L${mid} 0H${x}`,
      };
    }
    default:
      return undefined;
  }
}
