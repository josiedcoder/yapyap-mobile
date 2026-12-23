import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Keyboard, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { Button, Chips, DarkPill, Media, Toggle, Txt } from '@/components/ui';
import { FiltersSheet } from '@/components/filters-sheet';
import { CameraPreview } from '@/components/live-media';
import { filtersAvailable } from '@/lib/filters';
import { api, errorMessage } from '@/lib/api';
import { useSession } from '@/lib/session';
import { haptics } from '@/lib/haptics';
import { createMatch, isMatchGame, MATCH_NAMES, maxOpponents } from '@/lib/match';
import { miniLive } from '@/lib/mini-live';
import { gutter, radius } from '@/theme';
import { AlwaysDark, makeStyles, useColors } from '@/lib/theme';

const liveTypes: { key: 'solo' | 'group' | 'game'; label: string; icon: IconName }[] = [
  { key: 'solo', label: 'Solo', icon: 'user' },
  { key: 'group', label: 'Group · up to 9', icon: 'users' },
  { key: 'game', label: 'With a game', icon: 'games' },
];

const categories = ['Chat', 'Music', 'Dance', 'Talk show', 'Comedy', 'Games'] as const;
type Category = (typeof categories)[number];

/** Sits on video and photos, so it stays dark in light mode too. */
export default function GoLiveScreen() {
  // Going live: stop any live still playing in the floating window (camera, mic and sound).
  useEffect(() => miniLive.close(), []);
  return (
    <AlwaysDark>
      <GoLiveScreenBody />
    </AlwaysDark>
  );
}

function GoLiveScreenBody() {
  const colors = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  // From a house you host: the live is the house's group live.
  const { house, game, computers } = useLocalSearchParams<{ house?: string; game?: string; computers?: string }>();
  // From a game against the computer: the live is a game live, and the game starts in it.
  const fromGame = isMatchGame(game) ? game : undefined;
  const [type, setType] = useState<'solo' | 'group' | 'game'>(fromGame ? 'game' : 'group');
  const [title, setTitle] = useState(fromGame ? `Playing ${MATCH_NAMES[fromGame]} · ask to play me` : '');
  const [showCity, setShowCity] = useState(true);
  const [inviteAll, setInviteAll] = useState(false);
  const [seats, setSeats] = useState<SeatChoice>('9 seats');
  const [category, setCategory] = useState<Category>('Music');
  const [front, setFront] = useState(true);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [starting, setStarting] = useState(false);
  // The options panel stays out of the camera's way: small to start (title, type, Go Live),
  // opened up for the rest, or tucked away so you can see yourself before going live.
  const [panel, setPanel] = useState<'compact' | 'full' | 'hidden'>('compact');
  const { me } = useSession();
  const qc = useQueryClient();

  const start = async () => {
    setStarting(true);
    try {
      const res = await api<{ live: { id: string } }>('/lives', {
        method: 'POST',
        body: { title: title.trim() || null, category: type === 'game' ? 'Games' : category, kind: house || type !== 'solo' ? 'group' : 'solo', house: house ?? null, inviteToStage: inviteAll, seats: Number.parseInt(seats, 10) },
      });
      if (fromGame) {
        // The game restarts in the live; if that fails, the Game button in the live still works.
        await createMatch(fromGame, [], res.live.id, Math.min(maxOpponents(fromGame), Math.max(1, Number(computers) || 1))).catch(() => {});
      }
      void qc.invalidateQueries({ queryKey: ['my-live'] });
      router.replace({ pathname: '/host-live', params: { id: res.live.id } });
    } catch (e) {
      Alert.alert("Couldn't go live", errorMessage(e));
      setStarting(false);
    }
  };

  return (
    <View style={styles.screen}>
      <Pressable
        accessible={false}
        style={StyleSheet.absoluteFill}
        onPress={() => {
          Keyboard.dismiss();
          setPanel((p) => (p === 'hidden' ? 'compact' : 'hidden'));
        }}>
        {!starting && (
          <CameraPreview
            front={front}
            fallback={
              <Media source={me?.photo ?? me?.avatar} style={StyleSheet.absoluteFill} iconSize={88}>
                <View style={[styles.previewLabel, { top: insets.top + 19 }]}>
                  <DarkPill icon="video">Camera preview</DarkPill>
                </View>
              </Media>
            }
          />
        )}
      </Pressable>

      <SafeAreaView edges={['top']} style={styles.topBar} pointerEvents="box-none">
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()} style={styles.darkRound}>
          <Icon name="x" />
        </Pressable>
        <View style={styles.tools}>
          <Tool icon="flip" label="Flip" onPress={() => setFront((f) => !f)} />
          {filtersAvailable && <Tool icon="wand" label="Filters" onPress={() => setFiltersOpen(true)} />}
          <Tool
            icon={panel === 'hidden' ? 'sliders' : 'eye'}
            label={panel === 'hidden' ? 'Options' : 'Preview'}
            onPress={() => {
              Keyboard.dismiss();
              setPanel((p) => (p === 'hidden' ? 'compact' : 'hidden'));
            }}
          />
        </View>
      </SafeAreaView>
      <FiltersSheet open={filtersOpen} onClose={() => setFiltersOpen(false)} />

      {panel === 'hidden' ? (
        <SafeAreaView edges={['bottom']} style={styles.floating} pointerEvents="box-none">
          <Pressable accessibilityRole="button" onPress={() => setPanel('compact')} style={styles.showPill}>
            <Icon name="sliders" size={15} />
            <Txt size={13} weight="semibold">
              Show options
            </Txt>
          </Pressable>
          <Button label={starting ? 'Starting…' : 'Go Live'} icon="video" size="lg" block haptic="success" disabled={starting} onPress={start} />
        </SafeAreaView>
      ) : (
      <KeyboardAvoidingView behavior="padding" style={[styles.sheetWrap, panel === 'compact' && { maxHeight: undefined }]}>
        <SafeAreaView edges={['bottom']} style={styles.sheet}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={panel === 'full' ? 'Show less' : 'Hide options'}
            hitSlop={10}
            onPress={() => {
              Keyboard.dismiss();
              setPanel(panel === 'full' ? 'compact' : 'hidden');
            }}
            style={styles.grabArea}>
            <View style={styles.grab} />
            <Icon name="chevronDown" size={18} color={colors.muted} />
          </Pressable>
          <ScrollView contentContainerStyle={{ gap: 14 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} scrollEnabled={panel === 'full'}>
            <View style={{ gap: 6 }}>
              <Txt size={12} weight="semibold" color={colors.muted}>
                Title
              </Txt>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder="What's your live about?"
                placeholderTextColor={colors.muted}
                style={styles.input}
                maxLength={60}
              />
              {fromGame && (
                <Txt size={12} color={colors.muted}>
                  Your {MATCH_NAMES[fromGame]} game against the computer starts again in your live. People watching can ask to play you.
                </Txt>
              )}
            </View>

            <View style={{ gap: 6 }}>
              <Txt size={12} weight="semibold" color={colors.muted}>
                Type of live
              </Txt>
              <View style={styles.seg}>
                {liveTypes.map((t) => {
                  const on = t.key === type;
                  return (
                    <Pressable
                      key={t.key}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}
                      onPress={() => {
                        if (!on) haptics.select();
                        setType(t.key);
                      }}
                      style={[styles.segItem, on && { backgroundColor: colors.surface2 }]}>
                      <Icon name={t.icon} color={on ? colors.text : colors.muted} />
                      <Txt size={13} weight="semibold" color={on ? colors.text : colors.muted}>
                        {t.label}
                      </Txt>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {panel === 'compact' && (
              <Pressable accessibilityRole="button" onPress={() => setPanel('full')} style={styles.moreRow}>
                <Icon name="sliders" size={16} color={colors.muted} />
                <Txt size={13} weight="semibold" color={colors.muted} style={{ flex: 1 }}>
                  More options
                </Txt>
                <Txt size={12} color={colors.muted} numberOfLines={1} style={{ flexShrink: 1 }}>
                  {[category, inviteAll ? 'Asking all up' : null, showCity ? me?.city : null].filter(Boolean).join(' · ')}
                </Txt>
                <Icon name="chevron" size={14} color={colors.muted} />
              </Pressable>
            )}
            {panel === 'full' && (type !== 'solo' || !!house) && (
              <View style={styles.optRow}>
                <View style={{ flex: 1 }}>
                  <Txt weight="bold">Invite viewers on stage</Txt>
                  <Txt size={12} color={colors.muted}>
                    {inviteAll ? 'Everyone who comes in is asked to join. Change it any time while live.' : 'People ask to join and you accept. Change it any time while live.'}
                  </Txt>
                </View>
                <Toggle value={inviteAll} onChange={setInviteAll} label="Invite viewers on stage" />
              </View>
            )}
            {panel === 'full' && (type !== 'solo' || !!house) && (
              <View style={[styles.optRow, { flexDirection: 'column', alignItems: 'stretch', gap: 8 }]}>
                <View>
                  <Txt weight="bold">Seats on stage</Txt>
                  <Txt size={12} color={colors.muted}>
                    You included. Change it any time while live.
                  </Txt>
                </View>
                <Chips options={SEAT_CHOICES} value={seats} onChange={setSeats} style={{ paddingHorizontal: 0 }} height={34} />
              </View>
            )}
            {panel === 'full' && <OptionRow title="Who can watch" value="Everyone" />}
            {panel === 'full' && (
            <View style={styles.optRow}>
              <View style={{ flex: 1 }}>
                <Txt weight="bold">Show my city</Txt>
                <Txt size={12} color={colors.muted}>
                  {`${me?.city ?? 'Your city'} · shown as a city, never your exact spot`}
                </Txt>
              </View>
              <Toggle value={showCity} onChange={setShowCity} label="Show my city" />
            </View>
            )}

            {panel === 'full' && <Chips options={categories} value={category} onChange={setCategory} style={{ paddingHorizontal: 0 }} height={36} />}
          </ScrollView>

          <Button label={starting ? 'Starting…' : 'Go Live'} icon="video" size="lg" block haptic="success" disabled={starting} onPress={start} style={{ marginTop: 14 }} />
        </SafeAreaView>
      </KeyboardAvoidingView>
      )}
    </View>
  );
}

const SEAT_CHOICES = ['4 seats', '6 seats', '9 seats'] as const;
type SeatChoice = (typeof SEAT_CHOICES)[number];

function Tool({ icon, label, onPress }: { icon: IconName; label: string; onPress?: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => (haptics.select(), onPress?.())} style={styles.tool}>
      <View style={styles.darkRound}>
        <Icon name={icon} />
      </View>
      <Txt size={11} weight="semibold" color={colors.white}>
        {label}
      </Txt>
    </Pressable>
  );
}

function OptionRow({ title, note, value }: { title: string; note?: string; value: string }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable accessibilityRole="button" style={styles.optRow}>
      <View style={{ flex: 1 }}>
        <Txt weight="bold">{title}</Txt>
        {note && (
          <Txt size={12} color={colors.muted}>
            {note}
          </Txt>
        )}
      </View>
      <Txt size={13} weight="semibold" color={colors.muted}>
        {value}
      </Txt>
      <Icon name="chevron" size={16} color={colors.muted} />
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: '#000' },
  previewLabel: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingHorizontal: 12, paddingTop: 8 },
  darkRound: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' },
  tools: { gap: 14, marginTop: 52 },
  tool: { alignItems: 'center', gap: 4 },
  sheetWrap: { position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '72%' },
  sheet: { backgroundColor: colors.bg, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: gutter, paddingTop: 10, paddingBottom: 12 },
  grabArea: { alignItems: 'center', gap: 2, marginBottom: 8 },
  grab: { width: 40, height: 4, borderRadius: 2, backgroundColor: colors.line },
  moreRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 40, paddingHorizontal: 12, borderRadius: 12, backgroundColor: colors.surface },
  floating: { position: 'absolute', left: gutter, right: gutter, bottom: 0, gap: 10, paddingBottom: 12, alignItems: 'center' },
  showPill: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 14, borderRadius: 17, backgroundColor: 'rgba(0,0,0,0.55)' },
  input: { outlineWidth: 0, height: 46, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, color: colors.text, paddingHorizontal: 14, fontSize: 15 },
  seg: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: radius.md, backgroundColor: colors.surface },
  segItem: { flex: 1, height: 56, borderRadius: 10, alignItems: 'center', justifyContent: 'center', gap: 3 },
  optRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
}));
