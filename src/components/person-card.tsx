import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { Flag } from '@/components/flag';
import { LevelBadge } from '@/components/level-badge';
import { Button, PersonAvatar, PremiumBadge, SampleTag, Sheet, Txt, VerifiedTick } from '@/components/ui';
import { api } from '@/lib/api';
import { useFollows } from '@/lib/follow';
import { makeStyles, useColors } from '@/lib/theme';
import type { Person } from '@/lib/types';

type Card = { person: Person; bio: string | null; followers: string; following: string; starsEarned: string; isFollowing: boolean; liveId: string | null; isMe: boolean };

/** Open someone's profile from anywhere outside a live. */
export function openProfile(p: Pick<Person, 'id'>) {
  router.push({ pathname: '/user/[id]', params: { id: p.id } });
}

/**
 * The small card a tap on a name opens, as on Bigo: who they are, Follow, and the way to
 * their full profile, without leaving what you're doing. `onProfile` says how to get to the
 * profile from here (a live closes into the floating window first). `actions` adds buttons,
 * like the host's Invite on stage.
 */
export function PersonCard({ person, onClose, onProfile = openProfile, actions }: { person: Person | null; onClose: () => void; onProfile?: (p: Person) => void; actions?: (p: Person) => ReactNode }) {
  const colors = useColors();
  const styles = useStyles();
  const follows = useFollows();
  const q = useQuery({
    queryKey: ['person-card', person?.id],
    enabled: !!person,
    staleTime: 30_000,
    queryFn: () => api<Card>(`/users/${person!.id}/card`),
  });
  const card = q.data?.person.id === person?.id ? q.data : undefined;
  // What the chat line knew, until the card loads.
  const p = card?.person ?? person;
  const following = p ? follows.on(p.id, card?.isFollowing ?? false) : false;
  return (
    <Sheet open={!!person} onClose={onClose}>
      {p && (
        <View style={styles.wrap}>
          <PersonAvatar person={p} size={76} ring="transparent" />
          <View style={styles.nameRow}>
            <Txt size={19} weight="display" numberOfLines={1} style={{ flexShrink: 1 }}>
              {p.name}
            </Txt>
            {p.verified && <VerifiedTick size={16} />}
            {p.demo && <SampleTag />}
            {p.premium && <PremiumBadge size={16} />}
          </View>
          <View style={styles.tags}>
            {!!p.handle && (
              <Txt size={13} color={colors.muted}>
                @{p.handle}
              </Txt>
            )}
            {!!p.country && <Flag code={p.country} size={15} />}
            {!!p.level && <LevelBadge level={p.level} size="md" />}
          </View>
          {card ? (
            <>
              <View style={styles.stats}>
                <Stat value={card.followers} label="Followers" />
                <Stat value={card.following} label="Following" />
                <Stat value={card.starsEarned} label="Stars" />
              </View>
              {!!card.bio && (
                <Txt size={13} color={colors.muted} numberOfLines={2} style={{ textAlign: 'center', maxWidth: 320 }}>
                  {card.bio}
                </Txt>
              )}
            </>
          ) : (
            <ActivityIndicator style={{ marginVertical: 18 }} />
          )}
          <View style={styles.buttons}>
            {card && !card.isMe && (
              <Button label={following ? 'Following' : 'Follow'} variant={following ? 'ghost' : 'primary'} icon={following ? 'check' : 'plus'} style={{ flex: 1 }} onPress={() => void follows.toggle(p, card.isFollowing)} />
            )}
            <Button
              label="View profile"
              variant="ghost"
              icon="user"
              style={{ flex: 1 }}
              onPress={() => {
                onClose();
                onProfile(p);
              }}
            />
          </View>
          {actions?.(p)}
        </View>
      )}
    </Sheet>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  const colors = useColors();
  return (
    <View style={{ alignItems: 'center', flex: 1 }}>
      <Txt size={16} weight="bold">
        {value}
      </Txt>
      <Txt size={12} color={colors.muted}>
        {label}
      </Txt>
    </View>
  );
}

const useStyles = makeStyles(() => ({
  wrap: { alignItems: 'center', gap: 8, paddingTop: 4 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 5, maxWidth: '90%' },
  tags: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 20 },
  stats: { flexDirection: 'row', alignSelf: 'stretch', marginTop: 6, marginBottom: 2 },
  buttons: { flexDirection: 'row', gap: 10, alignSelf: 'stretch', marginTop: 8 },
}));
