import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GameLogo } from '@/components/game-logo';
import { Icon } from '@/components/icon';
import { Button, Empty, LiveBadge, Media, PersonAvatar, PremiumBadge, SectionHeader, Tag, Txt, UnderlineTabs, VerifiedTick } from '@/components/ui';
import { games, type Game } from '@/data/sample';
import { api, errorMessage } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { useSession } from '@/lib/session';
import { liveTitle, type House, type Live, type Person, type YapEvent } from '@/lib/types';
import { gutter, radius, type Scheme } from '@/theme';
import { makeStyles, useColors, useTheme } from '@/lib/theme';

const searchScopes = ['Top', 'People', 'Lives', 'Events', 'Houses', 'Games'] as const;
type SearchScope = (typeof searchScopes)[number];
type Results = { people: Person[]; lives: Live[]; events: YapEvent[]; houses: House[]; games: Game[] };
const topics = ['Music', 'Comedy', 'Talk', 'Afrobeats', 'Lagos', 'Football', 'Fashion'];
const RECENT_KEY = 'yapyap.recentSearches';

const browse: { label: string; to: () => void; tone: Record<Scheme, string> }[] = [
  { label: 'Lives near you', to: () => router.push('/nearby'), tone: { dark: '#2A2416', light: '#FAEFCF' } },
  { label: 'Houses', to: () => router.push('/houses'), tone: { dark: '#1C2430', light: '#E1EBF6' } },
  { label: 'Events this week', to: () => router.navigate('/events'), tone: { dark: '#2A1C24', light: '#F6E2EA' } },
  { label: 'Games', to: () => router.navigate('/games'), tone: { dark: '#1C2A22', light: '#E0F0E6' } },
];

export default function SearchScreen() {
  const { scheme } = useTheme();
  const colors = useColors();
  const styles = useStyles();
  const [query, setQuery] = useState('');
  const [term, setTerm] = useState('');
  const [scope, setScope] = useState<SearchScope>('Top');
  const [recent, setRecent] = useState<string[]>([]);
  const searching = query.trim().length > 0;
  useEffect(() => {
    void AsyncStorage.getItem(RECENT_KEY).then((v) => v && setRecent(JSON.parse(v) as string[]));
  }, []);
  // Waits for a pause in typing, then searches; a search you stop on becomes "recent".
  useEffect(() => {
    const q = query.trim();
    const t = setTimeout(() => setTerm(q), 300);
    const keep = setTimeout(() => {
      if (q.length < 2) return;
      setRecent((old) => {
        const next = [q, ...old.filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 8);
        void AsyncStorage.setItem(RECENT_KEY, JSON.stringify(next));
        return next;
      });
    }, 2000);
    return () => (clearTimeout(t), clearTimeout(keep));
  }, [query]);
  const found = useQuery({
    queryKey: ['search', term],
    enabled: term.length > 0,
    placeholderData: (prev) => prev,
    queryFn: () => api<Omit<Results, 'games'>>(`/search?q=${encodeURIComponent(term)}`),
  });
  const g = term.toLowerCase().replace(/^#/, '');
  const r: Results = {
    people: found.data?.people ?? [],
    lives: found.data?.lives ?? [],
    events: found.data?.events ?? [],
    houses: found.data?.houses ?? [],
    games: g ? games.filter((x) => x.name.toLowerCase().includes(g) || x.mode.toLowerCase().includes(g) || x.category.toLowerCase().includes(g)) : [],
  };
  const total = r.people.length + r.lives.length + r.events.length + r.houses.length + r.games.length;

  const show = (s: SearchScope) => scope === 'Top' || scope === s;
  const limit = scope === 'Top' ? 3 : 50;

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.top}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} hitSlop={8} style={styles.back}>
          <Icon name="back" />
        </Pressable>
        <View style={styles.box}>
          <Icon name="search" size={18} color={colors.muted} />
          <TextInput
            autoFocus
            value={query}
            onChangeText={setQuery}
            placeholder="People, lives, events, houses"
            placeholderTextColor={colors.muted}
            returnKeyType="search"
            style={styles.input}
          />
          {searching && (
            <Pressable accessibilityRole="button" accessibilityLabel="Clear" onPress={() => setQuery('')} hitSlop={8}>
              <Icon name="x" size={18} color={colors.muted} />
            </Pressable>
          )}
        </View>
      </View>

      {searching && <UnderlineTabs options={searchScopes} value={scope} onChange={setScope} scroll />}

      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 40 }}>
        {!searching ? (
          <>
            {recent.length > 0 && (
              <>
                <SectionHeader title="Recent" action="Clear" onAction={() => (setRecent([]), void AsyncStorage.removeItem(RECENT_KEY))} />
                <View style={styles.wrap}>
                  {recent.map((t) => (
                    <Pressable key={t} accessibilityRole="button" onPress={() => setQuery(t)} style={styles.recent}>
                      <Icon name="clock" size={14} color={colors.muted} />
                      <Txt size={13} weight="semibold">
                        {t}
                      </Txt>
                    </Pressable>
                  ))}
                </View>
              </>
            )}

            <SectionHeader title="Popular topics" />
            <View style={styles.wrap}>
              {topics.map((t) => (
                <Pressable key={t} accessibilityRole="button" onPress={() => setQuery(t)} style={styles.recent}>
                  <Icon name="trend" size={14} color={colors.muted} />
                  <Txt size={13} weight="semibold">
                    {t}
                  </Txt>
                </Pressable>
              ))}
            </View>

            <SectionHeader title="Browse" />
            <View style={styles.browse}>
              {browse.map((b) => (
                <Pressable key={b.label} accessibilityRole="button" onPress={b.to} style={[styles.browseTile, { backgroundColor: b.tone[scheme] }]}>
                  <Txt size={15} weight="display">
                    {b.label}
                  </Txt>
                </Pressable>
              ))}
            </View>
          </>
        ) : total === 0 && (found.isFetching || term !== query.trim()) ? (
          <ActivityIndicator color={colors.muted} style={{ marginTop: 40 }} />
        ) : total === 0 ? (
          <Empty title={`Nothing for “${query.trim()}”`} note="Check the spelling, or try a name, a city or a hashtag." />
        ) : (
          <>
            {show('People') && r.people.length > 0 && (
              <Section title="People" more={scope === 'Top' && r.people.length > limit} onMore={() => setScope('People')}>
                {r.people.slice(0, limit).map((p) => (
                  <PersonRow key={p.id} p={p} />
                ))}
              </Section>
            )}
            {show('Lives') && r.lives.length > 0 && (
              <Section title="Live now" more={scope === 'Top' && r.lives.length > limit} onMore={() => setScope('Lives')}>
                {r.lives.slice(0, limit).map((l) => (
                  <LiveRow key={l.id} l={l} />
                ))}
              </Section>
            )}
            {show('Events') && r.events.length > 0 && (
              <Section title="Events" more={scope === 'Top' && r.events.length > limit} onMore={() => setScope('Events')}>
                {r.events.slice(0, limit).map((e) => (
                  <EventRow key={e.id} e={e} />
                ))}
              </Section>
            )}
            {show('Houses') && r.houses.length > 0 && (
              <Section title="Houses" more={scope === 'Top' && r.houses.length > limit} onMore={() => setScope('Houses')}>
                {r.houses.slice(0, limit).map((h) => (
                  <HouseRow key={h.id} h={h} />
                ))}
              </Section>
            )}
            {show('Games') && r.games.length > 0 && (
              <Section title="Games">
                {r.games.slice(0, limit).map((g) => (
                  <GameRow key={g.id} g={g} />
                ))}
              </Section>
            )}
            {scope !== 'Top' && !hasScope(r, scope) && <Empty title={`No ${scope.toLowerCase()} match`} note="Try the Top tab to see everything." />}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function hasScope(r: Results, scope: SearchScope) {
  const map = { People: r.people, Lives: r.lives, Events: r.events, Houses: r.houses, Games: r.games, Top: [] } as const;
  return map[scope].length > 0;
}

function Section({ title, children, more, onMore }: { title: string; children: ReactNode; more?: boolean; onMore?: () => void }) {
  return (
    <>
      <SectionHeader title={title} action={more ? 'See all' : undefined} onAction={onMore} />
      <View>{children}</View>
    </>
  );
}

function Row({ children, onPress }: { children: ReactNode; onPress: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable accessible={false} onPress={onPress} style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surface }]}>
      {children}
    </Pressable>
  );
}

function PersonRow({ p }: { p: Person }) {
  const colors = useColors();
  const styles = useStyles();
  const { me, requireAuth } = useSession();
  const [on, setOn] = useState(false);
  const follow = async () => {
    if (!requireAuth(`follow ${p.name}`)) return;
    haptics.tap();
    setOn(!on);
    try {
      await api(`/users/${p.id}/follow`, { method: on ? 'DELETE' : 'POST' });
    } catch (e) {
      setOn(on);
      Alert.alert('Follow', errorMessage(e));
    }
  };
  return (
    <Row onPress={() => router.push({ pathname: '/user/[id]', params: { id: p.id } })}>
      <PersonAvatar person={p} size={48} ring="transparent" />
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={styles.nameRow}>
          <Txt weight="bold">{p.name}</Txt>
          {p.verified && <VerifiedTick size={13} />}
          {p.premium && <PremiumBadge size={13} />}
        </View>
        <Txt size={12} color={colors.muted} numberOfLines={1}>
          {[p.job, p.city, p.followers && `${p.followers} followers`].filter(Boolean).join(' · ') || `@${p.handle}`}
        </Txt>
      </View>
      {p.id !== me?.id && <Button label={on ? 'Following' : 'Follow'} variant={on ? 'ghost' : 'light'} size="sm" onPress={() => void follow()} />}
    </Row>
  );
}

function LiveRow({ l }: { l: Live }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Row onPress={() => router.push({ pathname: '/live/[id]', params: { id: l.id } })}>
      <Media source={l.image ?? l.poster ?? l.host.photo} style={styles.thumb} iconSize={22}>
        <View style={{ position: 'absolute', left: 4, top: 4 }}>
          <LiveBadge />
        </View>
      </Media>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt weight="bold" numberOfLines={1}>
          {liveTitle(l)}
        </Txt>
        <Txt size={12} color={colors.muted}>
          {l.host.name} · {l.viewers} watching
        </Txt>
      </View>
    </Row>
  );
}

function EventRow({ e }: { e: YapEvent }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Row onPress={() => router.push({ pathname: '/event/[id]', params: { id: e.id } })}>
      <Media source={e.image} style={styles.thumb} iconSize={22} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt weight="bold" numberOfLines={1}>
          {e.title}
        </Txt>
        <Txt size={12} color={colors.muted} numberOfLines={1}>
          {e.when} · {e.online ? 'Online' : e.place}
        </Txt>
      </View>
    </Row>
  );
}

function HouseRow({ h }: { h: House }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Row onPress={() => router.push({ pathname: '/house/[id]', params: { id: h.id } })}>
      <Media source={h.cover} style={styles.thumb} iconSize={22} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt weight="bold" numberOfLines={1}>
          {h.name}
        </Txt>
        <Txt size={12} color={colors.muted}>
          {h.members} members
        </Txt>
      </View>
      <Tag>{h.access === 'free' ? 'Free' : h.access === 'paid' ? `${h.coins}/mo` : 'Private'}</Tag>
    </Row>
  );
}

function GameRow({ g }: { g: Game }) {
  const colors = useColors();
  return (
    <Row onPress={() => router.push({ pathname: '/game/[id]', params: { id: g.id } })}>
      <GameLogo id={g.id} size={48} />
      <View style={{ flex: 1 }}>
        <Txt weight="bold">{g.name}</Txt>
        <Txt size={12} color={colors.muted}>
          {g.players}
        </Txt>
      </View>
    </Row>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 8, paddingRight: gutter, paddingTop: 4, paddingBottom: 8 },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  box: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: colors.surface },
  input: { outlineWidth: 0, flex: 1, minWidth: 0, color: colors.text, fontSize: 15, height: 44 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: gutter },
  recent: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: colors.surface },
  browse: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: gutter },
  browseTile: { width: '48%', flexGrow: 1, height: 84, borderRadius: radius.md, padding: 14, justifyContent: 'flex-end' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: gutter, paddingVertical: 8 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  thumb: { width: 56, height: 56, borderRadius: 10 },
}));
