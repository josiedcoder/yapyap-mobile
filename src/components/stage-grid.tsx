import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

// The cameras of a live with guests, laid out the way Bigo and TikTok do it as people join:
// 2 side by side, 3 with the host tall on the left, 4 in a 2×2, 5 with the host tall on the
// left of a 2×2, 6 in a 3×2, 7 to 9 in a 3×3. The first tile is the host. Alone, the host
// fills the screen instead (the live screens don't use the grid then).

type Rect = { left: number; top: number; width: number; height: number };

/** Where each of n tiles goes, as fractions of the grid (columns × rows). */
function layout(n: number): { cols: number; rows: number; cells: [col: number, row: number, colSpan: number, rowSpan: number][] } {
  switch (n) {
    case 1:
      return { cols: 1, rows: 1, cells: [[0, 0, 1, 1]] };
    case 2:
      return { cols: 2, rows: 1, cells: [[0, 0, 1, 1], [1, 0, 1, 1]] };
    case 3:
      return { cols: 2, rows: 2, cells: [[0, 0, 1, 2], [1, 0, 1, 1], [1, 1, 1, 1]] };
    case 4:
      return { cols: 2, rows: 2, cells: [[0, 0, 1, 1], [1, 0, 1, 1], [0, 1, 1, 1], [1, 1, 1, 1]] };
    case 5:
      return { cols: 3, rows: 2, cells: [[0, 0, 1, 2], [1, 0, 1, 1], [2, 0, 1, 1], [1, 1, 1, 1], [2, 1, 1, 1]] };
    case 6:
      return { cols: 3, rows: 2, cells: [[0, 0, 1, 1], [1, 0, 1, 1], [2, 0, 1, 1], [0, 1, 1, 1], [1, 1, 1, 1], [2, 1, 1, 1]] };
    default:
      return { cols: 3, rows: 3, cells: Array.from({ length: n }, (_, i) => [i % 3, Math.floor(i / 3), 1, 1] as [number, number, number, number]) };
  }
}

export function stageRects(n: number, width: number, height: number, gap = 3): Rect[] {
  const { cols, rows, cells } = layout(Math.max(1, Math.min(MAX_TILES, n)));
  const cw = (width - gap * (cols - 1)) / cols;
  const rh = (height - gap * (rows - 1)) / rows;
  return cells.map(([c, r, cs, rs]) => ({
    left: c * (cw + gap),
    top: r * (rh + gap),
    width: cw * cs + gap * (cs - 1),
    height: rh * rs + gap * (rs - 1),
  }));
}

export const MAX_TILES = 9;

/**
 * How tall the grid should be: most of the screen, leaving room for the chat. A 3×3 is
 * square tiles, so it needs no more than the width.
 */
export function stageHeight(screenHeight: number, n: number, width = Infinity) {
  if (n >= 7) return Math.round(Math.min(screenHeight * 0.52, width));
  const share = n <= 2 ? 0.42 : n <= 4 ? 0.5 : 0.46;
  return Math.round(screenHeight * share);
}

/**
 * Lays out up to 9 tiles, host first. Each tile's content should fill its box
 * (StyleSheet.absoluteFill); the box is positioned and rounded here.
 */
export function StageGrid({ tiles, width, height, gap = 3 }: { tiles: { key: string; node: ReactNode }[]; width: number; height: number; gap?: number }) {
  const shown = tiles.slice(0, MAX_TILES);
  const rects = stageRects(shown.length, width, height, gap);
  return (
    <View style={[styles.grid, { width, height }]}>
      {shown.map((t, i) => (
        <View key={t.key} style={[styles.tile, rects[i]]}>
          {t.node}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { alignSelf: 'center', position: 'relative' },
  tile: { position: 'absolute', borderRadius: 10, overflow: 'hidden', backgroundColor: '#111' },
});
