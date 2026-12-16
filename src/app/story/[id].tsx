import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { KeyboardStickyView } from 'react-native-keyboard-controller';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { Media, PersonAvatar, PremiumBadge, Txt, VerifiedTick } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { openChat } from '@/lib/chat';
import { haptics } from '@/lib/haptics';
import { useSession } from '@/lib/session';
import { clipOf, type Person, type StoryFrame, type StoryRailItem } from '@/lib/types';
import { radius } from '@/theme';
import { AlwaysDark, makeStyles, useColors } from '@/lib/theme';

const FRAME_MS = 6000;
const TICK_MS = 100;

/** Sits on video and photos, so it stays dark in light mode too. */
export default function StoryScreen() {
  return (
    <AlwaysDark>
      <StoryScreenBody />
    </AlwaysDark>
  );
}

type Story = { person: Person; frames: StoryFrame[]; isMine: boolean };

/** The id is the person whose stories to show. */
function StoryScreenBody() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const qc = useQueryClient();
  const { requireAuth } = useSession();
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useQuery({ queryKey: ['story', id], queryFn: () => api<Story>(`/stories/${id}`) });
  const [index, setIndex] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [liked, setLiked] = useState(false);
  const [paused, setPaused] = useState(false);
  const [reply, setReply] = useState('');
  const elapsedRef = useRef(0);
  const story = query.data;
  const frame = story?.frames[Math.min(index, story.frames.length - 1)];

  // Seeing a frame marks it seen, which greys out the ring on the rail.
  useEffect(() => {
    if (!frame || story?.isMine) return;
    void api(`/stories/view/${frame.id}`, { method: 'POST' }).catch(() => {});
  }, [frame, story?.isMine]);
  useEffect(() => () => void qc.invalidateQueries({ queryKey: ['discover'] }), [qc]);

  const restart = () => {
    elapsedRef.current = 0;
    setElapsed(0);
  };

  const next = () => {
    if (!story) return;
    if (index < story.frames.length - 1) {
      setIndex(index + 1);
      restart();
      return;
    }
    // Last frame: move on to the next person's story on the rail, or close.
    const rail = qc.getQueryData<{ stories: StoryRailItem[] }>(['discover'])?.stories ?? [];
    const pos = rail.findIndex((s) => s.id === story.person.id);
    const following = pos >= 0 ? rail[pos + 1] : undefined;
    if (following) router.replace({ pathname: '/story/[id]', params: { id: following.id } });
    else router.back();
  };

  const prev = () => {
    setIndex(Math.max(0, index - 1));
    restart();
  };

  // Each frame shows for FRAME_MS, then moves on. Holding or typing pauses it.
  const onTick = useEffectEvent(() => {
    elapsedRef.current += TICK_MS;
    if (elapsedRef.current >= FRAME_MS) next();
    else setElapsed(elapsedRef.current);
  });

  useEffect(() => {
    if (paused || !story?.frames.length) return;
    const t = setInterval(onTick, TICK_MS);
    return () => clearInterval(t);
  }, [paused, story?.frames.length]);

  if (!story || !frame) {
    return (
      <View style={[styles.screen, { alignItems: 'center', justifyContent: 'center', gap: 16 }]}>
        {query.isError || story ? (
          <Txt color={colors.white}>{query.isError ? errorMessage(query.error) : 'No stories right now.'}</Txt>
        ) : (
          <ActivityIndicator color={colors.white} />
        )}
        <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.close}>
          <Icon name="x" color={colors.white} />
        </Pressable>
      </View>
    );
  }

  /** Replies land in their messages, quoting the story. */
  const send = async (text: string) => {
    if (!requireAuth(`reply to ${story.person.name}`)) return false;
    try {
      const { id: chat } = await api<{ id: string }>('/conversations', { method: 'POST', body: { to: story.person.id } });
      await api(`/conversations/${chat}/messages`, { method: 'POST', body: { text } });
      return true;
    } catch (e) {
      Alert.alert('Reply', errorMessage(e));
      return false;
    }
  };
  const sendReply = async () => {
    const text = reply.trim();
    if (!text) return;
    setReply('');
    if (await send(`Replied to your story: ${text}`)) {
      haptics.success();
      Alert.alert('Sent', `Your reply is in your chat with ${story.person.name}.`);
    } else setReply(text);
  };
  const like = async () => {
    if (liked) return;
    haptics.tap();
    setLiked(true);
    if (!(await send('❤️ your story'))) setLiked(false);
  };
  const remove = () => {
    setPaused(true);
    Alert.alert('Delete this story?', undefined, [
      { text: 'Cancel', style: 'cancel', onPress: () => setPaused(false) },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await api(`/stories/item/${frame.id}`, { method: 'DELETE' });
            void qc.invalidateQueries({ queryKey: ['discover'] });
            void qc.invalidateQueries({ queryKey: ['me'] });
            if (story.frames.length > 1) {
              setIndex(Math.max(0, index - 1));
              restart();
              void query.refetch();
            } else router.back();
          } catch (e) {
            Alert.alert('Story', errorMessage(e));
          } finally {
            setPaused(false);
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.screen}>
      <Media key={frame.id} source={frame.image ?? story.person.photo} clip={clipOf(frame.video, frame.image)} scrim style={StyleSheet.absoluteFill} iconSize={80} />

      {/* Tap the left third to go back, the rest to go forward. Hold to pause. */}
      <View style={styles.tapZones}>
        <Pressable style={{ flex: 1 }} onPress={prev} onLongPress={() => {
            haptics.press();
            setPaused(true);
          }} onPressOut={() => setPaused(false)} accessibilityLabel="Previous" />
        <Pressable style={{ flex: 2 }} onPress={next} onLongPress={() => {
            haptics.press();
            setPaused(true);
          }} onPressOut={() => setPaused(false)} accessibilityLabel="Next" />
      </View>

      <SafeAreaView style={styles.overlay} pointerEvents="box-none">
        <View style={styles.bars} pointerEvents="none">
          {story.frames.map((f, i) => {
            const fill = i < index ? 1 : i === index ? Math.min(elapsed / FRAME_MS, 1) : 0;
            return (
              <View key={f.id} style={styles.bar}>
                <View style={[styles.barFill, { width: `${fill * 100}%` }]} />
              </View>
            );
          })}
        </View>

        <View style={styles.head}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${story.person.name}'s profile`}
            onPress={() => router.push({ pathname: '/user/[id]', params: { id: story.person.id } })}
            style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <PersonAvatar person={story.person} size={34} ring="transparent" />
          <View style={{ flex: 1 }}>
            <View style={styles.nameRow}>
              <Txt weight="bold" color={colors.white}>
                {story.person.name}
              </Txt>
              {story.person.verified && <VerifiedTick size={13} />}
              {story.person.premium && <PremiumBadge size={13} />}
              <Txt size={12} color="rgba(255,255,255,0.7)">
                {frame.ago}
              </Txt>
            </View>
            {!!story.person.city && (
              <Txt size={12} color="rgba(255,255,255,0.7)">
                {story.person.city}
              </Txt>
            )}
          </View>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Close story" onPress={() => router.back()} hitSlop={10} style={styles.close}>
            <Icon name="x" color={colors.white} />
          </Pressable>
        </View>

        <View style={{ flex: 1 }} pointerEvents="none" />

        {frame.caption && (
          <Txt size={22} weight="display" color={colors.white} style={styles.caption} pointerEvents="none">
            {frame.caption}
          </Txt>
        )}

        {story.isMine ? (
          <View style={[styles.reply, { justifyContent: 'flex-end' }]}>
            <Pressable accessibilityRole="button" accessibilityLabel="Delete this story" onPress={remove} style={styles.like}>
              <Icon name="trash" color={colors.white} />
            </Pressable>
          </View>
        ) : (
          // Rides up with the keyboard; the safe-area gap under it isn't needed while typing.
          <KeyboardStickyView offset={{ closed: 0, opened: insets.bottom }} style={styles.reply}>
            <TextInput
              value={reply}
              onChangeText={setReply}
              onSubmitEditing={sendReply}
              returnKeyType="send"
              placeholder={`Reply to ${story.person.name}…`}
              placeholderTextColor="rgba(255,255,255,0.7)"
              style={styles.input}
              onFocus={() => setPaused(true)}
              onBlur={() => setPaused(false)}
            />
            <Pressable accessibilityRole="button" accessibilityLabel={liked ? 'Liked' : 'Like'} onPress={like} style={styles.like}>
              <Icon name="heart" color={liked ? colors.alert : colors.white} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Send a gift"
              onPress={() => requireAuth(`send ${story.person.name} a gift`) && void openChat(story.person.id, true)}
              style={styles.like}>
              <Icon name="gift" color={colors.white} />
            </Pressable>
          </KeyboardStickyView>
        )}
      </SafeAreaView>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: '#000' },
  tapZones: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, flexDirection: 'row' },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  bars: { flexDirection: 'row', gap: 4, paddingHorizontal: 10, paddingTop: 8 },
  bar: { flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.35)', overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: colors.white },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingTop: 12 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  close: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  caption: { paddingHorizontal: 16, paddingBottom: 14, textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } },
  reply: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingBottom: 8 },
  input: { outlineWidth: 0, flex: 1, minWidth: 0, height: 46, borderRadius: radius.pill, borderWidth: 1, borderColor: 'rgba(255,255,255,0.45)', color: colors.white, paddingHorizontal: 16, fontSize: 14 },
  like: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
}));
