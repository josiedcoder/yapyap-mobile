import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';

import { Icon } from '@/components/icon';
import { Button, Sheet, Txt } from '@/components/ui';
import { NO_FILTERS, LOOKS, setFilters, useFilters, type FilterLook, type Filters } from '@/lib/filters';
import { haptics } from '@/lib/haptics';
import { useColors } from '@/lib/theme';

/** Camera filters: beauty sliders and colour looks. Changes show on the camera straight away. */

const BEAUTY: { key: 'smooth' | 'brighten' | 'sharpen'; label: string }[] = [
  { key: 'smooth', label: 'Smooth skin' },
  { key: 'brighten', label: 'Brighten' },
  { key: 'sharpen', label: 'Sharpen' },
];

const LOOK_NAMES: Record<FilterLook, string> = { none: 'None', warm: 'Warm', cool: 'Cool', vivid: 'Vivid', film: 'Film', mono: 'Mono', rose: 'Rose' };
const LOOK_COLORS: Record<FilterLook, [string, string]> = {
  none: ['#2a2a2e', '#2a2a2e'],
  warm: ['#F2B05E', '#C8693A'],
  cool: ['#7FB2E5', '#3F6FA8'],
  vivid: ['#FF5A8A', '#FFC93C'],
  film: ['#C9AE8C', '#7D6A55'],
  mono: ['#D9D9D9', '#4A4A4A'],
  rose: ['#F3B6C6', '#B5657F'],
};

export function FiltersSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const f = useFilters();
  const colors = useColors();
  const changed = JSON.stringify(f) !== JSON.stringify(NO_FILTERS);
  return (
    <Sheet open={open} onClose={onClose} title="Filters" clear>
      <Txt size={13} color={colors.muted} style={{ marginBottom: 6 }}>
        Everyone watching sees your filters.
      </Txt>
      {BEAUTY.map((b) => (
        <View key={b.key} style={styles.row}>
          <Txt size={14} weight="semibold" style={{ width: 104 }}>
            {b.label}
          </Txt>
          <Slider value={f[b.key]} label={b.label} onChange={(v) => setFilters({ [b.key]: v } as Partial<Filters>)} />
          <Txt size={13} color={colors.muted} style={{ width: 40, textAlign: 'right' }}>
            {Math.round(f[b.key] * 100)}
          </Txt>
        </View>
      ))}
      <Txt size={14} weight="semibold" style={{ marginTop: 10, marginBottom: 8 }}>
        Looks
      </Txt>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingBottom: 4 }}>
        {LOOKS.map((look) => {
          const on = f.look === look;
          const [a, b] = LOOK_COLORS[look];
          return (
            <Pressable
              key={look}
              accessibilityRole="button"
              accessibilityLabel={LOOK_NAMES[look]}
              accessibilityState={{ selected: on }}
              onPress={() => (haptics.select(), setFilters({ look }))}
              style={styles.look}>
              <View style={[styles.swatch, { borderColor: on ? colors.yellow : 'transparent' }]}>
                <View style={[styles.swatchFill, { backgroundColor: a }]}>
                  {look === 'none' ? <Icon name="x" size={20} color={colors.muted} /> : <View style={[styles.swatchHalf, { backgroundColor: b }]} />}
                </View>
              </View>
              <Txt size={12} weight={on ? 'bold' : 'regular'} color={on ? colors.text : colors.muted}>
                {LOOK_NAMES[look]}
              </Txt>
            </Pressable>
          );
        })}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
        <Button label="Reset" variant="ghost" disabled={!changed} onPress={() => setFilters(NO_FILTERS)} style={{ flex: 1 }} />
        <Button label="Done" onPress={onClose} style={{ flex: 1 }} />
      </View>
    </Sheet>
  );
}

/** A 0–1 slider: drag or tap along the track. */
function Slider({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  const colors = useColors();
  const [width, setWidth] = useState(0);
  // The rail and thumb ignore touches, so the position is measured from the slider itself.
  const at = (e: GestureResponderEvent) => {
    if (width <= 0) return;
    const v = Math.min(1, Math.max(0, e.nativeEvent.locationX / width));
    onChange(Math.round(v * 100) / 100);
  };
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  const step = (d: number) => onChange(Math.min(1, Math.max(0, Math.round((value + d) * 10) / 10)));
  return (
    <View
      onLayout={onLayout}
      style={styles.slider}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 0.1 : -0.1)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={at}
      onResponderMove={at}>
      <View pointerEvents="none" style={[styles.rail, { backgroundColor: colors.line }]} />
      <View pointerEvents="none" style={[styles.rail, { width: `${value * 100}%`, backgroundColor: colors.yellow }]} />
      <View pointerEvents="none" style={[styles.thumb, { left: Math.max(0, value * width - 11) }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  slider: { flex: 1, height: 34, justifyContent: 'center', userSelect: 'none' },
  rail: { position: 'absolute', left: 0, width: '100%', height: 4, borderRadius: 2 },
  thumb: { position: 'absolute', width: 22, height: 22, borderRadius: 11, backgroundColor: '#fff', shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 3 },
  look: { alignItems: 'center', gap: 6, width: 58 },
  swatch: { width: 54, height: 54, borderRadius: 27, borderWidth: 2.5, padding: 2 },
  swatchFill: { flex: 1, borderRadius: 24, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  swatchHalf: { position: 'absolute', right: 0, top: 0, bottom: 0, width: '50%' },
});
