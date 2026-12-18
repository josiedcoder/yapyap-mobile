import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, View } from 'react-native';

import { GameLogo } from '@/components/game-logo';
import { Icon } from '@/components/icon';
import { ListRow, PersonAvatar, Sheet, Txt } from '@/components/ui';
import { errorMessage } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { createMatch, MATCH_GAMES, MATCH_NAMES, type MatchGame } from '@/lib/match';
import { useSession } from '@/lib/session';
import { makeStyles, useColors } from '@/lib/theme';
import type { Person } from '@/lib/types';
import { radius } from '@/theme';

/**
 * Someone's quick menu (Rankings, profiles): invite them to Ludo or another game, or open
 * their profile. The invite lands in their game requests and opens the table for you.
 */
export function PlayInviteSheet({ person, onClose, profile = true }: { person: Person | null; onClose: () => void; profile?: boolean }) {
  const colors = useColors();
  const styles = useStyles();
  const { me, requireAuth } = useSession();
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState<MatchGame | null>(null);
  const close = () => {
    setMore(false);
    onClose();
  };
  const invite = async (game: MatchGame) => {
    if (!person || busy) return;
    if (!requireAuth(`play ${MATCH_NAMES[game]}`)) return;
    setBusy(game);
    try {
      const m = await createMatch(game, [person.id]);
      haptics.success();
      close();
      router.push({ pathname: '/match/[id]', params: { id: m.id } });
    } catch (e) {
      haptics.error();
      Alert.alert(MATCH_NAMES[game], errorMessage(e));
    } finally {
      setBusy(null);
    }
  };
  const isMe = !!person && person.id === me?.id;

  return (
    <Sheet open={!!person} onClose={close}>
      {person && (
        <>
          <View style={styles.who}>
            <PersonAvatar person={person} size={44} ring="transparent" />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Txt size={16} weight="bold" numberOfLines={1}>
                {person.name}
              </Txt>
              <Txt size={12} color={colors.muted} numberOfLines={1}>
                {`@${person.handle}`}
              </Txt>
            </View>
          </View>
          <View style={styles.group}>
            {!isMe && (
              <ListRow
                leading={<GameLogo id="ludo" size={30} />}
                label="Invite to Ludo"
                onPress={() => void invite('ludo')}
                right={busy === 'ludo' ? <ActivityIndicator color={colors.muted} /> : null}
              />
            )}
            {!isMe && (
              <ListRow
                icon="games"
                label="Invite to another game"
                onPress={() => {
                  haptics.select();
                  setMore((m) => !m);
                }}
                right={<Icon name={more ? 'chevronDown' : 'chevron'} size={16} color={colors.muted} />}
                last={!profile}
              />
            )}
            {!isMe && more && (
              <View style={styles.games}>
                {MATCH_GAMES.filter((g) => g !== 'ludo').map((g) => (
                  <Pressable key={g} accessibilityRole="button" accessibilityLabel={`Invite to ${MATCH_NAMES[g]}`} onPress={() => void invite(g)} style={styles.game}>
                    {busy === g ? <ActivityIndicator color={colors.muted} style={{ height: 44 }} /> : <GameLogo id={g} size={44} />}
                    <Txt size={11} weight="semibold" numberOfLines={1}>
                      {g === 'basketball' ? 'Basketball' : MATCH_NAMES[g]}
                    </Txt>
                  </Pressable>
                ))}
              </View>
            )}
            {profile && (
              <ListRow
                icon="user"
                label="View profile"
                onPress={() => {
                  close();
                  router.push({ pathname: '/user/[id]', params: { id: person.id } });
                }}
                last
              />
            )}
          </View>
        </>
      )}
    </Sheet>
  );
}

const useStyles = makeStyles((colors) => ({
  who: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
  group: { borderRadius: radius.md, backgroundColor: colors.surface, overflow: 'hidden', marginTop: 8, marginBottom: 8 },
  games: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, padding: 12 },
  game: { width: 68, alignItems: 'center', gap: 4 },
}));
