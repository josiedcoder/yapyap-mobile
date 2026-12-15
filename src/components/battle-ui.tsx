import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { CpuTag } from '@/components/game-ui';
import { Avatar, Coin, PersonAvatar, Txt } from '@/components/ui';
import { me, type Person } from '@/data/sample';
import type { Side, Tier } from '@/lib/games/battle';
import { palettes } from '@/theme';

/** Shared pieces of every gift battle screen: the two hosts, the gift feed and the gift tray. */
const palette = palettes.dark;

export function HostCams({ rival, colors, labels }: { rival: Person; colors: readonly [string, string]; labels?: readonly [string, string] }) {
  return (
    <View style={styles.cams}>
      {[0, 1].map((side) => (
        <View key={side} style={[styles.cam, { borderColor: colors[side] }]}>
          {side === 0 ? <PersonAvatar person={me} size={40} ring="transparent" /> : <Avatar initial={rival.initial} size={40} ring="transparent" />}
          <View style={{ flex: 1 }}>
            <View style={styles.row}>
              <Txt weight="bold" size={13} color={palette.white} numberOfLines={1}>
                {side === 0 ? 'You' : rival.name}
              </Txt>
              {side === 1 && <CpuTag />}
            </View>
            <Txt size={11} color="rgba(255,255,255,0.65)" numberOfLines={1}>
              {labels?.[side] ?? (side === 0 ? '1.2K watching' : '980 watching')}
            </Txt>
          </View>
        </View>
      ))}
    </View>
  );
}

export type FeedLine = { id: number; side: Side; from: string; text: string };

export function GiftFeed({ lines, colors, note }: { lines: FeedLine[]; colors: readonly [string, string]; note?: string | null }) {
  return (
    <View style={styles.feed}>
      {lines.map((l) => (
        <Txt key={l.id} size={12} color="rgba(255,255,255,0.8)" numberOfLines={1}>
          <Txt size={12} weight="bold" color={colors[l.side]}>
            {l.from}{' '}
          </Txt>
          {l.text}
        </Txt>
      ))}
      {note && (
        <Txt size={12} color="#FFB3B3">
          {note}
        </Txt>
      )}
    </View>
  );
}

export type TrayItem = { key: string; gift: string; effect: string; coins: number; tier: Tier };

export function GiftTray({
  title,
  coins,
  free,
  paid,
  freeWait,
  host,
  disabled,
  onSend,
}: {
  title: string;
  coins: number;
  free: TrayItem[];
  paid: TrayItem[];
  /** Milliseconds until this viewer's next free tap. */
  freeWait: number;
  host: { label: string; ready: boolean; wait: number; onPress: () => void };
  disabled?: boolean;
  onSend: (key: string) => void;
}) {
  return (
    <View style={styles.tray}>
      <View style={styles.trayHead}>
        <Txt size={12} weight="semibold" color="rgba(255,255,255,0.7)" style={{ flex: 1 }}>
          {title}
        </Txt>
        <View style={styles.row}>
          <Coin size={14} />
          <Txt size={13} weight="bold" color={palette.white}>
            {coins.toLocaleString()}
          </Txt>
        </View>
      </View>
      <View style={styles.freeRow}>
        {free.map((f) => (
          <Pressable key={f.key} accessibilityRole="button" accessibilityLabel={`${f.gift}, free`} onPress={() => onSend(f.key)} disabled={disabled} style={[styles.freeBtn, freeWait > 0 && { opacity: 0.5 }]}>
            <Txt weight="bold" color={palette.white}>
              {f.gift}
            </Txt>
            <Txt size={10} weight="bold" color="#7CE3A6">
              {freeWait > 0 ? `${Math.ceil(freeWait / 100) / 10}s` : 'FREE'}
            </Txt>
          </Pressable>
        ))}
        <Pressable accessibilityRole="button" accessibilityLabel={host.label} disabled={!host.ready || disabled} onPress={host.onPress} style={[styles.freeBtn, styles.hostBtn, !host.ready && { opacity: 0.5 }]}>
          <Txt weight="bold" color={palette.white}>
            {host.label}
          </Txt>
          <Txt size={10} weight="bold" color="rgba(255,255,255,0.7)">
            {host.ready ? 'HOST' : `${Math.ceil(host.wait / 1000)}s`}
          </Txt>
        </Pressable>
      </View>
      <ScrollView showsVerticalScrollIndicator={false} horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={styles.paidRow}>
        {paid.map((p) => (
          <Pressable key={p.key} accessibilityRole="button" accessibilityLabel={`${p.gift}, ${p.coins} coins, ${p.effect}`} onPress={() => onSend(p.key)} disabled={disabled} style={[styles.paid, p.tier === 'big' && styles.paidBig]}>
            <Txt size={13} weight="bold" color={palette.white} numberOfLines={1}>
              {p.gift}
            </Txt>
            <Txt size={10} color="rgba(255,255,255,0.75)" numberOfLines={1}>
              {p.effect}
            </Txt>
            <View style={styles.row}>
              <Coin size={11} />
              <Txt size={11} weight="bold" color={palette.white}>
                {p.coins}
              </Txt>
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  cams: { flexDirection: 'row', gap: 8, paddingHorizontal: 8, marginBottom: 8 },
  cam: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 8, borderRadius: 14, borderWidth: 2, backgroundColor: 'rgba(255,255,255,0.06)' },
  feed: { minHeight: 58, justifyContent: 'flex-end', gap: 2, paddingHorizontal: 16, paddingVertical: 6 },
  tray: { flex: 1, justifyContent: 'flex-end', gap: 8, paddingBottom: 6 },
  trayHead: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 },
  freeRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 12 },
  freeBtn: { flex: 1, height: 54, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 1, borderColor: 'rgba(124,227,166,0.5)' },
  hostBtn: { borderColor: 'rgba(159,211,255,0.6)' },
  paidRow: { gap: 8, paddingHorizontal: 12, alignItems: 'flex-start' },
  paid: { width: 104, gap: 2, padding: 10, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.08)' },
  paidBig: { backgroundColor: 'rgba(255,122,46,0.22)', borderWidth: 1, borderColor: 'rgba(255,122,46,0.6)' },
});
