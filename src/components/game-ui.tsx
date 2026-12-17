import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Avatar, Button, Coin, PersonAvatar, Sheet, Txt } from '@/components/ui';
import type { Person } from '@/data/sample';
import { api } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { useSession } from '@/lib/session';
import { palettes } from '@/theme';

/** Game screens always sit inside AlwaysDark, so they use the dark palette directly. */
const palette = palettes.dark;

/** Close button, title and a line under it. Same on every game. */
export function GameTop({ title, subtitle, right, onClose }: { title: string; subtitle?: string; right?: ReactNode; onClose?: () => void }) {
  return (
    <View style={styles.top}>
      <Pressable accessibilityRole="button" accessibilityLabel="Leave game" onPress={onClose ?? (() => router.back())} hitSlop={8} style={styles.round}>
        <Icon name="x" color={palette.white} />
      </Pressable>
      <View style={{ flex: 1, alignItems: 'center' }}>
        <Txt weight="display" size={17} color={palette.white}>
          {title}
        </Txt>
        {subtitle && (
          <Txt size={11} color="rgba(255,255,255,0.65)">
            {subtitle}
          </Txt>
        )}
      </View>
      <View style={styles.side}>{right}</View>
    </View>
  );
}

/**
 * Playing the computer and not live: take the game live, where people watch and can ask to
 * play you. Hidden while you're already live.
 */
export function GoLiveButton({ game, computers }: { game: 'ludo' | 'whot'; computers: number }) {
  const { me, requireAuth } = useSession();
  const myLive = useQuery({
    queryKey: ['my-live', me?.id],
    enabled: !!me,
    queryFn: () => api<{ liveId: string | null }>(`/users/${me!.id}`).then((p) => p.liveId),
    staleTime: 30_000,
  });
  if (me && (myLive.isPending || myLive.data)) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Go live with this game"
      onPress={() => {
        if (!requireAuth('go live')) return;
        haptics.press();
        router.push({ pathname: '/go-live', params: { game, computers: String(computers) } });
      }}
      hitSlop={6}
      style={styles.goLive}>
      <View style={styles.goLiveDot} />
      <Txt size={13} weight="bold" color="#fff">
        Go live
      </Txt>
    </Pressable>
  );
}

/** A small "CPU" tag so computer players are never mistaken for people. */
export function CpuTag() {
  return (
    <View style={styles.cpu}>
      <Txt size={9} weight="bold" color="rgba(255,255,255,0.8)">
        CPU
      </Txt>
    </View>
  );
}

export function PlayerChip({ person, you, cpu, active, children }: { person: Person; you?: boolean; cpu?: boolean; active?: boolean; children?: ReactNode }) {
  return (
    <View style={[styles.chip, active && styles.chipOn]}>
      {person.avatar ? <PersonAvatar person={person} size={28} ring="transparent" /> : <Avatar initial={person.initial} size={28} ring="transparent" />}
      <View style={{ flexShrink: 1 }}>
        <View style={styles.row}>
          <Txt size={12} weight="bold" color={palette.white} numberOfLines={1}>
            {you ? 'You' : person.name}
          </Txt>
          {cpu && <CpuTag />}
        </View>
        {children}
      </View>
    </View>
  );
}

/** End of game: who won, any coins, play again or leave. */
export function ResultSheet({
  open,
  title,
  note,
  coins,
  onAgain,
  againLabel = 'Play again',
  standings,
}: {
  open: boolean;
  title: string;
  note?: string;
  coins?: number;
  onAgain: () => void;
  againLabel?: string;
  standings?: { person: Person; label: string; you?: boolean }[];
}) {
  return (
    <Sheet open={open} onClose={() => router.back()}>
      <View style={{ alignItems: 'center', gap: 6, paddingVertical: 10 }}>
        <Txt size={26} weight="display">
          {title}
        </Txt>
        {!!coins && (
          <View style={styles.row}>
            <Coin size={18} />
            <Txt weight="bold">+{coins} coins</Txt>
          </View>
        )}
        {note && (
          <Txt size={13} color={palette.muted} style={{ textAlign: 'center' }}>
            {note}
          </Txt>
        )}
      </View>
      {standings && (
        <View style={styles.standings}>
          {standings.map((s, i) => (
            <View key={s.person.id} style={[styles.standing, i < standings.length - 1 && styles.line]}>
              <Txt weight="display" color={palette.muted} style={{ width: 20 }}>
                {i + 1}
              </Txt>
              {s.person.avatar ? <PersonAvatar person={s.person} size={30} ring="transparent" /> : <Avatar initial={s.person.initial} size={30} ring="transparent" />}
              <Txt weight="bold" style={{ flex: 1 }}>
                {s.you ? 'You' : s.person.name}
              </Txt>
              <Txt weight="semibold" color={palette.muted}>
                {s.label}
              </Txt>
            </View>
          ))}
        </View>
      )}
      <View style={{ gap: 8 }}>
        <Button label={againLabel} size="lg" block onPress={onAgain} />
        <Button label="Back to games" variant="ghost" block onPress={() => router.back()} />
      </View>
    </Sheet>
  );
}

const pips: Record<number, [number, number][]> = {
  1: [[1, 1]],
  2: [[0, 0], [2, 2]],
  3: [[0, 0], [1, 1], [2, 2]],
  4: [[0, 0], [2, 0], [0, 2], [2, 2]],
  5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
  6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
};

/** A six-sided die; the border takes the colour of whoever's turn it is. */
export function Die({ value, color, glow }: { value: number; color: string; glow?: boolean }) {
  const size = 58;
  return (
    <View style={[styles.die, { width: size, height: size, borderColor: glow ? palette.white : color }]}>
      {pips[value].map(([x, y], i) => (
        <View key={i} style={[styles.pip, { left: 6 + x * 15, top: 6 + y * 15, backgroundColor: color === '#888' ? '#333' : '#1A1A1A' }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingTop: 4, height: 52 },
  round: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.25)' },
  side: { minWidth: 40, alignItems: 'flex-end' },
  goLive: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 12, borderRadius: 17, backgroundColor: '#E5243F' },
  goLiveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#fff' },
  cpu: { paddingHorizontal: 4, paddingVertical: 1, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.15)' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 6, paddingRight: 10, borderRadius: 14, backgroundColor: 'rgba(0,0,0,0.25)', borderWidth: 1, borderColor: 'transparent' },
  chipOn: { borderColor: 'rgba(255,255,255,0.6)', backgroundColor: 'rgba(255,255,255,0.1)' },
  standings: { marginBottom: 12, borderRadius: 14, backgroundColor: palette.surface2, paddingHorizontal: 12 },
  standing: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  line: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.line },
  die: { borderRadius: 14, backgroundColor: '#fff', borderWidth: 3 },
  pip: { position: 'absolute', width: 10, height: 10, borderRadius: 5 },
});
