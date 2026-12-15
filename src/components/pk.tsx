import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ZoomIn } from 'react-native-reanimated';

import { Icon } from '@/components/icon';
import { LiveMedia, ParticipantVideo } from '@/components/live-media';
import { Media, PersonAvatar, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { useSocketEvent } from '@/lib/realtime';
import { clipOf, compact, type MediaGrant, type Person } from '@/lib/types';
import { radius } from '@/theme';

// PK battles: two hosts side by side for five minutes; gifts in either live count for
// that host. Each audience stays in its own live, so "us" is always on the left.

export const PK_RED = '#FF3B5C';
export const PK_BLUE = '#2F7BFF';

export type PkSide = {
  live: { id: string; title: string | null; host: Person; video: string | null; poster: string | null; image: string | null; demo: boolean };
  score: number;
  fans: { person: Person; coins: number }[];
  streak: number;
  wins: number;
};

export type PkBattle = {
  id: string;
  status: 'invited' | 'active' | 'punishment' | 'ended' | 'declined' | 'cancelled';
  a: PkSide;
  b: PkSide;
  startedAt: string | null;
  endsAt: string | null;
  punishUntil: string | null;
  winner: 'a' | 'b' | 'draw' | null;
  demo: boolean;
  now: string;
};

const OPEN = new Set(['invited', 'active', 'punishment']);

/** The battle this live is in, kept current over the socket. `skew` corrects the phone's clock. */
export function usePk(liveId: string) {
  const qc = useQueryClient();
  const key = ['pk', liveId];
  const q = useQuery({
    queryKey: key,
    queryFn: async () => {
      const r = await api<{ battle: PkBattle | null }>(`/pk/live/${liveId}`);
      return r.battle ? { ...r.battle, skew: Date.parse(r.battle.now) - Date.now() } : null;
    },
    // A sample battle starts again a few seconds after one ends; look now and then.
    refetchInterval: (query) => (query.state.data ? false : 15_000),
  });
  useSocketEvent<PkBattle>('pk:update', (b) => {
    if (b.a.live.id !== liveId && b.b.live.id !== liveId) return;
    qc.setQueryData(key, OPEN.has(b.status) ? { ...b, skew: Date.parse(b.now) - Date.now() } : null);
  });
  const battle = q.data ?? null;
  /** Which side this live is on. */
  const mine: 'a' | 'b' = battle && battle.b.live.id === liveId ? 'b' : 'a';
  return { battle, mine, refetch: q.refetch };
}

/** Seconds left until `iso`, ticking. */
export function useSecondsLeft(iso: string | null | undefined, skew = 0) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!iso) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [iso]);
  if (!iso) return 0;
  return Math.max(0, Math.ceil((Date.parse(iso) - (now + skew)) / 1000));
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** A sample host's clip or photo; a real host's camera over their own live's media room. */
function OpponentVideo({ side }: { side: PkSide }) {
  const [grant, setGrant] = useState<MediaGrant | null>(null);
  const { live } = side;
  useEffect(() => {
    if (live.demo) return;
    let gone = false;
    void api<{ media?: MediaGrant }>(`/lives/${live.id}/token`, { method: 'POST' })
      .then((r) => !gone && setGrant(r.media ?? null))
      .catch(() => {});
    return () => {
      gone = true;
    };
  }, [live.id, live.demo]);
  const fallback = <Media source={live.video ? undefined : (live.host.photo ?? live.image)} clip={clipOf(live.video, live.poster)} style={StyleSheet.absoluteFill} iconSize={48} />;
  if (live.demo || !grant) return fallback;
  return (
    <LiveMedia grant={grant} publish={false} nested>
      <ParticipantVideo identity={live.host.id} fallback={fallback} />
    </LiveMedia>
  );
}

/**
 * The split screen. `own` is this live's host video (camera or sample clip); the other
 * side's host plays on the right. Tapping a side picks who your gift goes to.
 */
export function PkStage({
  battle,
  mine,
  own,
  height = 320,
  onTapSide,
}: {
  battle: PkBattle & { skew?: number };
  mine: 'a' | 'b';
  own: ReactNode;
  height?: number;
  onTapSide?: (side: 'us' | 'them', host: Person, liveId: string) => void;
}) {
  const us = battle[mine];
  const them = battle[mine === 'a' ? 'b' : 'a'];
  const theirs = mine === 'a' ? 'b' : 'a';
  const active = battle.status === 'active';
  const punishing = battle.status === 'punishment';
  const left = useSecondsLeft(active ? battle.endsAt : punishing ? battle.punishUntil : null, battle.skew);
  const total = us.score + them.score;
  const share = total ? Math.min(0.92, Math.max(0.08, us.score / total)) : 0.5;
  const result = (side: 'a' | 'b') => (!punishing || !battle.winner ? null : battle.winner === 'draw' ? 'draw' : battle.winner === side ? 'win' : 'lose');

  return (
    <View style={styles.stage}>
      <View style={[styles.halves, { height }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Send ${us.live.host.name} a gift`} disabled={!onTapSide} onPress={() => onTapSide?.('us', us.live.host, us.live.id)} style={styles.half}>
          {own}
          <SideTag side={us} color={PK_RED} />
          <Outcome result={result(mine)} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`Send ${them.live.host.name} a gift`} disabled={!onTapSide} onPress={() => onTapSide?.('them', them.live.host, them.live.id)} style={styles.half}>
          <OpponentVideo side={them} />
          <SideTag side={them} color={PK_BLUE} right />
          <Outcome result={result(theirs)} />
        </Pressable>
        <View pointerEvents="none" style={styles.timerWrap}>
          <View style={[styles.timer, punishing && { backgroundColor: 'rgba(124,58,237,0.92)' }]}>
            {active && <Txt size={11} weight="displayHeavy" color="#FFD21F">PK</Txt>}
            <Txt size={12} weight="bold" color="#fff">
              {battle.status === 'invited' ? 'Waiting…' : punishing ? `Punishment ${mmss(left)}` : mmss(left)}
            </Txt>
          </View>
        </View>
        <View pointerEvents="none" style={styles.vs}>
          <Txt size={13} weight="displayHeavy" color="#fff" style={{ fontStyle: 'italic' }}>
            VS
          </Txt>
        </View>
      </View>

      <View style={styles.bar}>
        <Animated.View style={[styles.barUs, { width: `${share * 100}%`, transitionProperty: 'width', transitionDuration: 450 }]}>
          <Txt size={12} weight="displayHeavy" color="#fff">
            {compact(us.score)}
          </Txt>
        </Animated.View>
        <View style={styles.barThem}>
          <Txt size={12} weight="displayHeavy" color="#fff">
            {compact(them.score)}
          </Txt>
        </View>
      </View>

      <View style={styles.fansRow}>
        <Fans fans={us.fans} color={PK_RED} />
        <Fans fans={them.fans} color={PK_BLUE} right />
      </View>
    </View>
  );
}

function SideTag({ side, color, right }: { side: PkSide; color: string; right?: boolean }) {
  return (
    <View pointerEvents="none" style={[styles.sideTag, right ? { right: 6, alignItems: 'flex-end' } : { left: 6 }]}>
      <View style={[styles.nameChip, { backgroundColor: color }]}>
        <Txt size={11} weight="bold" color="#fff" numberOfLines={1}>
          {side.live.host.name}
        </Txt>
      </View>
      {side.streak > 1 && (
        <View style={styles.streak}>
          <Icon name="flame" size={11} color="#FFB020" strokeWidth={2.4} />
          <Txt size={10} weight="bold" color="#fff">
            {side.streak} wins in a row
          </Txt>
        </View>
      )}
    </View>
  );
}

function Outcome({ result }: { result: 'win' | 'lose' | 'draw' | null }) {
  if (!result) return null;
  const label = result === 'win' ? 'WIN' : result === 'lose' ? 'LOSE' : 'DRAW';
  const color = result === 'win' ? '#FFD21F' : result === 'lose' ? 'rgba(255,255,255,0.85)' : '#fff';
  return (
    <Animated.View entering={FadeIn.duration(250)} exiting={FadeOut} pointerEvents="none" style={[styles.outcome, result === 'lose' && { backgroundColor: 'rgba(0,0,0,0.45)' }]}>
      <Animated.View entering={ZoomIn.springify().damping(9)} style={{ alignItems: 'center' }}>
        {result === 'win' && <Txt size={30}>👑</Txt>}
        <Txt size={34} weight="displayHeavy" color={color} style={styles.outcomeText}>
          {label}
        </Txt>
      </Animated.View>
    </Animated.View>
  );
}

function Fans({ fans, color, right }: { fans: PkSide['fans']; color: string; right?: boolean }) {
  const slots = [0, 1, 2];
  return (
    <View style={[styles.fans, right && { flexDirection: 'row-reverse' }]}>
      {slots.map((i) => {
        const f = fans[i];
        return (
          <View key={i} style={[styles.fan, { borderColor: i === 0 ? '#FFD21F' : color }]}>
            {f ? <PersonAvatar person={f.person} size={26} ring="transparent" /> : <Txt size={10} color="rgba(255,255,255,0.5)">{i + 1}</Txt>}
          </View>
        );
      })}
      {fans[0] && (
        <Txt size={10} weight="semibold" color="rgba(255,255,255,0.7)" numberOfLines={1} style={{ flexShrink: 1, textAlign: right ? 'right' : 'left' }}>
          Top fan {fans[0].person.name}
        </Txt>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { gap: 0 },
  halves: { flexDirection: 'row', gap: 2, overflow: 'hidden' },
  half: { flex: 1, overflow: 'hidden', backgroundColor: '#111' },
  timerWrap: { position: 'absolute', top: 8, left: 0, right: 0, alignItems: 'center' },
  timer: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 26, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: 'rgba(0,0,0,0.6)' },
  vs: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: 40,
    height: 40,
    marginLeft: -20,
    marginTop: -20,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#14141A',
    borderWidth: 2,
    borderColor: '#FFD21F',
  },
  bar: { flexDirection: 'row', height: 22, overflow: 'hidden' },
  barUs: { backgroundColor: PK_RED, justifyContent: 'center', paddingLeft: 8 },
  barThem: { flex: 1, backgroundColor: PK_BLUE, justifyContent: 'center', alignItems: 'flex-end', paddingRight: 8 },
  fansRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 6, paddingVertical: 6, gap: 8 },
  fans: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4 },
  fan: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.08)' },
  sideTag: { position: 'absolute', bottom: 8, gap: 4, maxWidth: '92%' },
  nameChip: { height: 22, paddingHorizontal: 8, borderRadius: 11, justifyContent: 'center' },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 20, paddingHorizontal: 6, borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.55)' },
  outcome: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.25)' },
  outcomeText: { letterSpacing: 2, textShadowColor: 'rgba(0,0,0,0.7)', textShadowRadius: 8, textShadowOffset: { width: 0, height: 2 } },
});
