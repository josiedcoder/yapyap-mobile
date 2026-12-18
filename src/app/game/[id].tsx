import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GameLogo } from '@/components/game-logo';
import { Icon, type IconName } from '@/components/icon';
import { AvatarStack, Button, CoinBalance, Header, LiveBadge, Media, PersonAvatar, SectionHeader, Sheet, Tag, Txt } from '@/components/ui';
import { followingList, gameAbout, gameById, gameRooms, leaderboard, playOnLivePlan } from '@/data/sample';
import { errorMessage } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { isMatchGame, quickMatch } from '@/lib/match';
import { useSession } from '@/lib/session';
import { NewMatchSheet } from '@/components/game-requests';
import { gutter, radius } from '@/theme';
import { makeStyles, useColors } from '@/lib/theme';

type Mode = { key: string; icon: IconName; title: string; note: string };

/** Games with a playable practice version against the computer. */
const practice: Partial<Record<string, Href>> = {
  whot: '/play/whot',
  ludo: '/play/ludo',
  snakes: '/play/snakes',
  'truth-dare': '/play/truth-dare',
  trivia: '/play/trivia',
  draw: '/play/draw-guess',
  chess: '/play/chess',
  checkers: '/play/checkers',
  penalty: '/play/penalty',
  basketball: '/play/basketball',
  bowling: '/play/bowling',
  golf: '/play/golf',
  pool: '/play/pool',
};

const cpuNote: Record<string, string> = {
  whot: '1 to 3 computer players, no coins needed',
  ludo: '1 to 3 computer players, no coins needed',
  snakes: '1 to 3 computer players, no coins needed',
  'truth-dare': 'Computer players on stage, the room is simulated',
  trivia: 'Three computer players, eight questions',
  draw: 'Two computer players, four rounds',
  chess: 'Easy, Medium or Hard · play White or Black',
  checkers: 'Easy, Medium or Hard, no coins needed',
  penalty: 'Five kicks each against the computer',
  basketball: 'Easy, Medium or Hard · five racks each',
  bowling: 'Easy, Medium or Hard · ten frames each',
  golf: 'Easy, Medium or Hard · nine holes',
  pool: 'Easy, Medium or Hard · 8-ball',
};

function modesFor(id: string): Mode[] {
  const cpu: Mode[] = practice[id] ? [{ key: 'cpu', icon: 'games', title: 'Play Demo', note: cpuNote[id] }] : [];
  if (id === 'trivia' || id === 'truth-dare') {
    return [
      ...cpu,
      { key: 'live', icon: 'video', title: 'Start in your live', note: 'Everyone watching can play' },
      { key: 'join', icon: 'users', title: 'Join a live that’s playing', note: `${gameRooms.length} rooms right now` },
    ];
  }
  if (isMatchGame(id)) {
    return [
      ...cpu,
      { key: 'anyone', icon: 'bolt', title: 'Play anyone online', note: 'Get matched with a real player now' },
      { key: 'online', icon: 'users', title: 'Invite people', note: 'Search anyone on YapLive, or share a link' },
      { key: 'live', icon: 'video', title: 'Play in your live', note: 'Viewers watch and cheer' },
    ];
  }
  return [
    ...cpu,
    { key: 'quick', icon: 'bolt', title: 'Quick match', note: 'Play people online now' },
    { key: 'friends', icon: 'users', title: 'Play with friends', note: 'Make a private room' },
    { key: 'live', icon: 'video', title: 'Play in your live', note: 'Viewers watch and cheer' },
  ];
}

export default function GameScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const game = gameById(id);
  const modes = modesFor(game.id);
  const [mode, setMode] = useState(modes[0].key);
  const [inviting, setInviting] = useState(false);
  const [invited, setInvited] = useState<Set<string>>(new Set());
  const [searching, setSearching] = useState(false);
  const [online, setOnline] = useState(false);
  const { requireAuth, me } = useSession();
  const board = [...leaderboard].sort((a) => (a.gameId === game.id ? -1 : 1));
  const rooms = gameRooms.filter((r) => r.gameId === game.id);
  const realPeople = mode === 'anyone' || mode === 'online';

  const play = () => {
    const route = practice[game.id];
    if (mode === 'cpu' && route) router.push(route);
    else if (mode === 'online') {
      if (requireAuth('play online')) setOnline(true);
    } else if (mode === 'anyone' && isMatchGame(game.id)) {
      if (!requireAuth('play online')) return;
      const kind = game.id;
      void quickMatch(kind)
        .then((m) => router.push({ pathname: '/match/[id]', params: { id: m.id } }))
        .catch((e: unknown) => Alert.alert('Play anyone', errorMessage(e)));
    }
    else if (mode === 'friends' || mode === 'friend') setInviting(true);
    else if (mode === 'live') router.push(isMatchGame(game.id) ? { pathname: '/go-live', params: { game: game.id } } : '/go-live');
    else if (mode === 'join' && gameRooms[0]) router.push({ pathname: '/live/[id]', params: { id: (rooms[0] ?? gameRooms[0]).id } });
    else setSearching(true);
  };

  return (
    <SafeAreaView style={styles.screen}>
      <Header>
        <CoinBalance amount={(me?.coins ?? 0).toLocaleString()} />
      </Header>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
        <View style={styles.hero}>
          <GameLogo id={game.id} size={96} />
          <Txt size={28} weight="display" style={{ letterSpacing: -0.5 }}>
            {game.name}
          </Txt>
          <View style={styles.row}>
            <Tag>{game.players}</Tag>
            {game.playing && (
              <Txt size={12} color={colors.muted}>
                {game.playing} playing now
              </Txt>
            )}
          </View>
          <Txt size={14} color={colors.muted} style={{ textAlign: 'center', lineHeight: 20, maxWidth: 320 }}>
            {gameAbout[game.id]}
          </Txt>
          {game.friends && (
            <View style={styles.row}>
              <AvatarStack people={game.friends} size={24} ring={colors.bg} />
              <Txt size={12} color={colors.muted}>
                {game.friends.map((f) => f.name).join(' and ')} played this week
              </Txt>
            </View>
          )}
        </View>

        {game.comingSoon ? (
          <>
          {playOnLivePlan[game.id] && (
            <>
              <SectionHeader title="Play it on your live" />
              <View style={styles.plan}>
                {playOnLivePlan[game.id].map((line, i) => (
                  <View key={line} style={styles.planRow}>
                    <View style={styles.planNum}>
                      <Txt size={12} weight="bold">
                        {i + 1}
                      </Txt>
                    </View>
                    <Txt size={14} style={{ flex: 1 }}>
                      {line}
                    </Txt>
                  </View>
                ))}
              </View>
            </>
          )}
          <View style={styles.soon}>
            <Icon name="clock" size={22} color={colors.muted} />
            <Txt weight="bold">Coming soon</Txt>
            <Txt size={13} color={colors.muted} style={{ textAlign: 'center' }}>
              We’ll let you know when it’s ready.
            </Txt>
            <Button label="Notify me" variant="light" size="sm" haptic="success" />
          </View>
          </>
        ) : (
          <>
            <SectionHeader title="How do you want to play?" />
            <View style={styles.modes}>
              {modes.map((m) => {
                const on = m.key === mode;
                return (
                  <Pressable
                    key={m.key}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    onPress={() => {
                      if (!on) haptics.select();
                      setMode(m.key);
                    }}
                    style={[styles.mode, on && { borderColor: colors.text, backgroundColor: colors.surface2 }]}>
                    <Icon name={m.icon} color={on ? colors.text : colors.muted} />
                    <View style={{ flex: 1 }}>
                      <Txt weight="bold">{m.title}</Txt>
                      <Txt size={12} color={colors.muted}>
                        {m.note}
                      </Txt>
                    </View>
                    <View style={[styles.radio, on && { borderColor: colors.text }]}>{on && <View style={styles.radioDot} />}</View>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}

        {rooms.length > 0 && (
          <>
            <SectionHeader title="Playing in lives" />
            <View style={{ gap: 8, paddingHorizontal: gutter }}>
              {rooms.map((r) => (
                <Pressable key={r.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/live/[id]', params: { id: r.id } })} style={styles.room}>
                  <Media source={r.thumb} style={{ width: 56, height: 56, borderRadius: 10 }}>
                    <View style={{ position: 'absolute', left: 4, top: 4 }}>
                      <LiveBadge />
                    </View>
                  </Media>
                  <View style={{ flex: 1 }}>
                    <Txt weight="bold">{r.title}</Txt>
                    <Txt size={12} color={colors.muted}>
                      {r.watching} watching
                    </Txt>
                  </View>
                </Pressable>
              ))}
            </View>
          </>
        )}

        {/* Playing real people: the choice and its button are all that matter here. */}
        {!game.comingSoon && !realPeople && <SectionHeader title="Leaderboard" action="This week" />}
        {!game.comingSoon && !realPeople && (
        <View style={styles.board}>
          {board.map((l, i) => (
            <Pressable key={l.person.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/user/[id]', params: { id: l.person.id } })} style={[styles.boardRow, i < board.length - 1 && styles.line]}>
              <Txt size={15} weight="display" color={colors.muted} style={{ width: 20 }}>
                {i + 1}
              </Txt>
              <PersonAvatar person={l.person} size={36} ring="transparent" />
              <View style={{ flex: 1 }}>
                <Txt weight="bold">{l.person.name}</Txt>
                <Txt size={12} color={colors.muted}>
                  {l.person.city}
                </Txt>
              </View>
              <Txt weight="bold">{l.score}</Txt>
            </Pressable>
          ))}
        </View>
        )}
      </ScrollView>

      {!game.comingSoon && (
        <View style={styles.footer}>
          <Button label={mode === 'cpu' ? 'Play' : mode === 'quick' ? 'Find a match' : mode === 'anyone' ? 'Find a player' : mode === 'online' ? 'Invite people' : mode === 'live' ? 'Go live with it' : mode === 'join' ? 'Watch and play' : 'Invite friends'} size="lg" block haptic="press" onPress={play} />
        </View>
      )}

      <Sheet open={inviting} onClose={() => setInviting(false)} title="Invite friends">
        <Txt size={13} color={colors.muted}>
          Pick up to 3. They get a notification and a link to your room.
        </Txt>
        <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 320 }}>
          {followingList.slice(0, 7).map((p) => {
            const on = invited.has(p.id);
            return (
              <Pressable
                key={p.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                onPress={() => {
                  haptics.select();
                  setInvited((s) => {
                    const n = new Set(s);
                    if (n.has(p.id)) n.delete(p.id);
                    else if (n.size < 3) n.add(p.id);
                    return n;
                  });
                }}
                style={styles.inviteRow}>
                <PersonAvatar person={p} size={40} ring="transparent" />
                <Txt weight="semibold" style={{ flex: 1 }}>
                  {p.name}
                </Txt>
                <View style={[styles.check, on && { backgroundColor: colors.text, borderColor: colors.text }]}>{on && <Icon name="check" size={14} color={colors.bg} strokeWidth={3} />}</View>
              </Pressable>
            );
          })}
        </ScrollView>
        <Button label={invited.size ? `Send ${invited.size} invite${invited.size > 1 ? 's' : ''}` : 'Send invites'} size="lg" block disabled={!invited.size} haptic="success" onPress={() => setInviting(false)} />
      </Sheet>

      <Sheet open={searching} onClose={() => setSearching(false)}>
        <View style={{ alignItems: 'center', gap: 10, paddingVertical: 16 }}>
          <GameLogo id={game.id} size={64} />
          <Txt size={18} weight="display">
            {mode === 'cpu' ? 'Setting up the board…' : 'Finding players…'}
          </Txt>
          <Txt size={13} color={colors.muted}>
            {mode === 'cpu' ? 'You vs the computer' : 'Usually takes under 20 seconds'}
          </Txt>
        </View>
        <Button label="Cancel" variant="ghost" block onPress={() => setSearching(false)} />
      </Sheet>
      {isMatchGame(game.id) && <NewMatchSheet open={online} onClose={() => setOnline(false)} game={game.id} inviteOnly />}
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  hero: { alignItems: 'center', gap: 10, paddingHorizontal: gutter, paddingTop: 4 },
  soon: { alignItems: 'center', gap: 8, margin: gutter, padding: 20, borderRadius: radius.md, backgroundColor: colors.surface },
  modes: { gap: 8, paddingHorizontal: gutter },
  plan: { gap: 12, marginHorizontal: gutter, padding: 14, borderRadius: radius.md, backgroundColor: colors.surface },
  planRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  planNum: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  mode: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: 'transparent' },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.text },
  room: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: radius.md, backgroundColor: colors.surface },
  board: { marginHorizontal: gutter, borderRadius: radius.md, backgroundColor: colors.surface, overflow: 'hidden' },
  boardRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10 },
  line: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  footer: { paddingHorizontal: gutter, paddingTop: 12, paddingBottom: 8, backgroundColor: colors.bg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  inviteRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  check: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
}));
