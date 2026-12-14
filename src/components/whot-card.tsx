import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { Txt } from '@/components/ui';
import type { Card, Shape } from '@/lib/games/whot';

const ink = '#8E1B2C';
const paper = '#FFF8EC';

/** One Whot shape on a 24×24 grid. */
export function ShapeMark({ shape, size, color = ink }: { shape: Shape; size: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {shape === 'circle' && <Circle cx={12} cy={12} r={10} fill={color} />}
      {shape === 'triangle' && <Path d="M12 2.5 22 21H2z" fill={color} />}
      {shape === 'cross' && <Path d="M9 2h6v7h7v6h-7v7H9v-7H2V9h7z" fill={color} />}
      {shape === 'square' && <Rect x={3} y={3} width={18} height={18} fill={color} />}
      {shape === 'star' && <Path d="m12 1.8 3 6.6 7.2.8-5.4 4.9 1.5 7.1L12 17.6l-6.3 3.6 1.5-7.1L1.8 9.2 9 8.4z" fill={color} />}
      {shape === 'whot' && (
        <>
          <Circle cx={12} cy={12} r={10.5} fill="none" stroke={color} strokeWidth={1.6} />
          <Path d="M5.5 9l1.6 6 1.8-4.6L10.7 15l1.6-6M14 9v6M14 12h3.5M17.5 9v6" stroke={color} strokeWidth={1.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
    </Svg>
  );
}

export const CARD_RATIO = 1.42;

export function WhotCard({ card, width = 64, dim, style }: { card: Card; width?: number; dim?: boolean; style?: StyleProp<ViewStyle> }) {
  const height = Math.round(width * CARD_RATIO);
  const corner = Math.max(11, Math.round(width * 0.2));
  return (
    <View
      accessibilityLabel={card.shape === 'whot' ? 'Whot 20' : `${card.shape} ${card.n}`}
      style={[styles.card, { width, height, borderRadius: width * 0.13, opacity: dim ? 0.45 : 1 }, style]}>
      <View style={styles.cornerTop}>
        <Txt size={corner} weight="bold" color={ink} style={{ lineHeight: corner * 1.05 }}>
          {card.n}
        </Txt>
        <ShapeMark shape={card.shape} size={corner * 0.7} />
      </View>
      <View style={styles.middle}>
        <ShapeMark shape={card.shape} size={width * (card.shape === 'whot' ? 0.6 : 0.48)} />
      </View>
      <View style={[styles.cornerTop, styles.cornerBottom]}>
        <Txt size={corner} weight="bold" color={ink} style={{ lineHeight: corner * 1.05 }}>
          {card.n}
        </Txt>
        <ShapeMark shape={card.shape} size={corner * 0.7} />
      </View>
    </View>
  );
}

export function CardBack({ width = 64, style }: { width?: number; style?: StyleProp<ViewStyle> }) {
  const height = Math.round(width * CARD_RATIO);
  return (
    <View style={[styles.back, { width, height, borderRadius: width * 0.13 }, style]}>
      <View style={[styles.backInner, { borderRadius: width * 0.09 }]}>
        {width >= 40 && (
          <Txt size={Math.max(8, width * 0.2)} weight="displayHeavy" color={paper} style={{ letterSpacing: -0.3, transform: [{ rotate: '-20deg' }] }}>
          Whot
          </Txt>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: paper,
    padding: 4,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  cornerTop: { position: 'absolute', left: 5, top: 4, alignItems: 'center' },
  cornerBottom: { left: undefined, top: undefined, right: 5, bottom: 4, transform: [{ rotate: '180deg' }] },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  back: {
    backgroundColor: ink,
    padding: 3,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  backInner: { flex: 1, borderWidth: 1.5, borderColor: 'rgba(255,248,236,0.55)', alignItems: 'center', justifyContent: 'center' },
});
