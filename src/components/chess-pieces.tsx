import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type PieceKind = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

/** Our own simple piece shapes, drawn on a 40×40 grid. */
const BODY: Record<PieceKind, string> = {
  p: 'M13 33 C13 28 16 25 17 22 H23 C24 25 27 28 27 33 Z',
  r: 'M12 33 L13.5 17 H26.5 L28 33 Z M11 17 V9 H15 V12 H18 V9 H22 V12 H25 V9 H29 V17 Z',
  b: 'M13 33 C14 29 16 27 16 25 H24 C24 27 26 29 27 33 Z M20 6 C14 11 13 16 15 22 H25 C27 16 26 11 20 6 Z',
  n: 'M12 33 C12 27 15 24 17 21 C14 21 11 22 9.5 20.5 C8 19 8.5 16.5 10.5 15 L16.5 9.5 C17.5 7.5 18.5 6 20 4 L22 8 C27 9 30.5 14 30.5 20 C30.5 26 28.5 29.5 28 33 Z',
  q: 'M12 33 L14 24 H26 L28 33 Z M9 12 L13.5 24 H26.5 L31 12 L26 19 L24 9.5 L20 18 L16 9.5 L14 19 Z',
  k: 'M12 33 L14 23 H26 L28 33 Z M13.5 23 C11 17 14 13 20 15.5 C26 13 29 17 26.5 23 Z',
};

export function ChessPiece({ kind, white, size }: { kind: PieceKind; white: boolean; size: number }) {
  const fill = white ? '#FBF7EE' : '#2B2622';
  const line = white ? '#3A2F27' : '#E9DFCF';
  const common = { fill, stroke: line, strokeWidth: 1.6, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Path d={BODY[kind]} {...common} />
      {/* A collar and a base on every piece. */}
      {kind === 'p' && <Rect x={14} y={19.5} width={12} height={3} rx={1.5} {...common} />}
      {kind === 'p' && <Circle cx={20} cy={13.5} r={6} {...common} />}
      {kind === 'b' && <Rect x={14} y={22} width={12} height={3} rx={1.5} {...common} />}
      {kind === 'b' && <Circle cx={20} cy={4.5} r={2} {...common} />}
      {kind === 'b' && <Path d="M22.5 11 L18 16" stroke={line} strokeWidth={1.6} strokeLinecap="round" />}
      {kind === 'n' && <Circle cx={18.5} cy={12} r={1.3} fill={line} />}
      {kind === 'n' && <Path d="M23 9.5 C26 13 26.5 18 24.5 23" stroke={line} strokeWidth={1.2} fill="none" strokeLinecap="round" />}
      {kind === 'q' &&
        [
          [9, 11],
          [16, 8.5],
          [24, 8.5],
          [31, 11],
        ].map(([x, y]) => <Circle key={x} cx={x} cy={y} r={2} {...common} />)}
      {kind === 'k' && <Rect x={18.8} y={4} width={2.4} height={10} rx={1} {...common} />}
      {kind === 'k' && <Rect x={16} y={6.8} width={8} height={2.4} rx={1} {...common} />}
      <Rect x={9} y={32.5} width={22} height={4} rx={1.6} {...common} />
    </Svg>
  );
}
