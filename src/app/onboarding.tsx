import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, useWindowDimensions, View, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GameLogo } from '@/components/game-logo';
import { Logo } from '@/components/logo';
import { Icon } from '@/components/icon';
import { Coin, LiveBadge, Media, Star, STAR_COLOR, Txt, type Clip } from '@/components/ui';
import { clips, photos, scenes } from '@/data/sample';
import { haptics } from '@/lib/haptics';
import { useSession } from '@/lib/session';
import { AlwaysDark, useColors } from '@/lib/theme';
import { gutter } from '@/theme';

// The first-run tour: five cards over live video, each with a little phone that acts
// out the feature. Swipe or tap Next; Skip or the last card goes to Home.

type Page = { key: string; clip: Clip; kicker: string; title: string; body: string; phone: (active: boolean) => ReactNode };

const pages: Page[] = [
  {
    key: 'live',
    clip: clips.luciaLive,
    kicker: 'Go live',
    title: 'Go live, solo or with friends',
    body: 'Start a live in seconds. Bring up to 8 people on stage for a group live, or watch anyone without signing up.',
    phone: (active) => <GroupLivePhone active={active} />,
  },
  {
    key: 'gifts',
    clip: clips.tundeLive,
    kicker: 'Coins & Gold',
    title: 'Send gifts. Earn Gold.',
    body: 'Fans send gifts with Coins. Every gift you receive becomes Gold you can watch grow, live, as you stream.',
    phone: (active) => <GiftsPhone active={active} />,
  },
  {
    key: 'games',
    clip: clips.zoeDance,
    kicker: 'Games',
    title: 'Play games in your lives',
    body: 'Whot, Ludo, Truth or Dare, Arena battles and more. Play with viewers while they chat and cheer.',
    phone: (active) => <GamesPhone active={active} />,
  },
  {
    key: 'houses',
    clip: clips.hanaLive,
    kicker: 'Events & Houses',
    title: 'Find your people',
    body: 'Join houses for chats and polls with people who love what you love. Get tickets to events online and near you.',
    phone: (active) => <HousesPhone active={active} />,
  },
  {
    key: 'discover',
    clip: clips.amaDance,
    kicker: 'Discover',
    title: 'Meet people near you',
    body: 'See who’s in your town and around the world, follow them and catch their stories. You choose if people can see you.',
    phone: (active) => <DiscoverPhone active={active} />,
  },
];

export default function OnboardingScreen() {
  return (
    <AlwaysDark>
      <Onboarding />
    </AlwaysDark>
  );
}

function Onboarding() {
  const colors = useColors();
  const { width } = useWindowDimensions();
  const { finishOnboarding } = useSession();
  const x = useSharedValue(0);
  const [index, setIndex] = useState(0);
  const list = useRef<Animated.ScrollView>(null);
  const last = index === pages.length - 1;

  const onScroll = useAnimatedScrollHandler((e) => {
    x.value = e.contentOffset.x;
  });

  const done = async () => {
    haptics.success();
    await finishOnboarding();
    router.replace('/');
  };
  const next = () => {
    if (last) return void done();
    haptics.select();
    list.current?.scrollTo({ x: (index + 1) * width, animated: true });
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      {/* The page's own video, cross-fading as you swipe. */}
      <Animated.View key={pages[index]!.key} entering={FadeIn.duration(500)} exiting={FadeOut.duration(400)} style={{ position: 'absolute', inset: 0 } as ViewStyle}>
        <Media clip={pages[index]!.clip} style={{ flex: 1, borderRadius: 0 }} />
      </Animated.View>
      <LinearGradient colors={['rgba(0,0,0,0.55)', 'rgba(0,0,0,0.35)', 'rgba(0,0,0,0.92)', '#000']} locations={[0, 0.35, 0.72, 1]} style={{ position: 'absolute', inset: 0 } as ViewStyle} />

      <SafeAreaView style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: gutter, height: 48 }}>
          <Logo size={30} text={20} color="#fff" />
          {!last && (
            <Pressable accessibilityRole="button" onPress={done} hitSlop={12}>
              <Txt weight="semibold" color="rgba(255,255,255,0.8)">
                Skip
              </Txt>
            </Pressable>
          )}
        </View>

        <Animated.ScrollView showsVerticalScrollIndicator={false}
          ref={list}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
          onMomentumScrollEnd={(e) => {
            const i = Math.round(e.nativeEvent.contentOffset.x / width);
            if (i !== index) {
              haptics.select();
              setIndex(i);
            }
          }}
          style={{ flex: 1 }}>
          {pages.map((p, i) => (
            <PageView key={p.key} page={p} i={i} x={x} width={width} active={i === index} />
          ))}
        </Animated.ScrollView>

        <View style={{ paddingHorizontal: gutter, paddingBottom: 12, gap: 18 }}>
          <View style={{ flexDirection: 'row', gap: 6, justifyContent: 'center' }}>
            {pages.map((p, i) => (
              <Dot key={p.key} i={i} x={x} width={width} />
            ))}
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={next}
            style={({ pressed }) => ({
              height: 54,
              borderRadius: 27,
              backgroundColor: colors.yellow,
              alignItems: 'center',
              justifyContent: 'center',
              flexDirection: 'row',
              gap: 8,
              opacity: pressed ? 0.85 : 1,
            })}>
            <Txt size={16} weight="bold" color={colors.onYellow}>
              {last ? 'Start watching' : 'Next'}
            </Txt>
            {!last && <Icon name="chevron" size={16} color={colors.onYellow} strokeWidth={2.4} />}
          </Pressable>
          <Txt size={12} color="rgba(255,255,255,0.6)" style={{ textAlign: 'center' }}>
            No sign-up needed to look around.
          </Txt>
        </View>
      </SafeAreaView>
    </View>
  );
}

function Dot({ i, x, width }: { i: number; x: SharedValue<number>; width: number }) {
  const style = useAnimatedStyle(() => {
    const d = Math.abs(x.value / width - i);
    const t = Math.max(0, 1 - d);
    return { width: 8 + 18 * t, opacity: 0.35 + 0.65 * t };
  });
  return <Animated.View style={[{ height: 8, borderRadius: 4, backgroundColor: '#fff' }, style]} />;
}

function PageView({ page, i, x, width, active }: { page: Page; i: number; x: SharedValue<number>; width: number; active: boolean }) {
  const phone = useAnimatedStyle(() => {
    const p = x.value / width - i;
    return {
      opacity: interpolate(p, [-0.8, 0, 0.8], [0, 1, 0]),
      transform: [
        { translateX: interpolate(p, [-1, 0, 1], [width * 0.35, 0, -width * 0.35]) },
        { rotate: `${interpolate(p, [-1, 0, 1], [8, 0, -8])}deg` },
        { scale: interpolate(p, [-1, 0, 1], [0.85, 1, 0.85]) },
      ],
    };
  });
  const text = useAnimatedStyle(() => {
    const p = x.value / width - i;
    return { opacity: interpolate(p, [-0.6, 0, 0.6], [0, 1, 0]), transform: [{ translateX: interpolate(p, [-1, 0, 1], [60, 0, -60]) }] };
  });
  return (
    <View style={{ width, paddingHorizontal: gutter, justifyContent: 'flex-end', paddingBottom: 18 }}>
      <Animated.View style={[{ flex: 1, alignItems: 'center', justifyContent: 'center' }, phone]}>
        <PhoneFrame>{page.phone(active)}</PhoneFrame>
      </Animated.View>
      <Animated.View style={[{ gap: 8, marginTop: 20 }, text]}>
        <Txt size={13} weight="bold" color="#FFD21F" style={{ letterSpacing: 1, textTransform: 'uppercase' }}>
          {page.kicker}
        </Txt>
        <Txt size={30} weight="displayHeavy" color="#fff" style={{ letterSpacing: -0.8, lineHeight: 34 }}>
          {page.title}
        </Txt>
        <Txt size={15} color="rgba(255,255,255,0.78)" style={{ lineHeight: 21 }}>
          {page.body}
        </Txt>
      </Animated.View>
    </View>
  );
}

function PhoneFrame({ children }: { children: ReactNode }) {
  return (
    <View
      style={{
        width: 196,
        height: 330,
        borderRadius: 34,
        borderWidth: 6,
        borderColor: '#1d1d22',
        backgroundColor: '#0D0D0F',
        overflow: 'hidden',
        shadowColor: '#000',
        shadowOpacity: 0.6,
        shadowRadius: 30,
        shadowOffset: { width: 0, height: 18 },
        elevation: 20,
      }}>
      {children}
      <View style={{ position: 'absolute', top: 6, alignSelf: 'center', width: 60, height: 16, borderRadius: 8, backgroundColor: '#000' }} />
    </View>
  );
}

/* ---------- the little phones ---------- */

/** Pops in when the page becomes active, with a delay. */
function usePop(active: boolean, delay: number) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = active ? withDelay(delay, withSpring(1, { damping: 12, stiffness: 140 })) : withTiming(0, { duration: 150 });
  }, [active, delay, v]);
  return useAnimatedStyle(() => ({ opacity: v.value, transform: [{ scale: 0.6 + 0.4 * v.value }] }));
}

function Pop({ active, delay, style, children }: { active: boolean; delay: number; style?: ViewStyle; children: ReactNode }) {
  const anim = usePop(active, delay);
  return <Animated.View style={[style, anim]}>{children}</Animated.View>;
}

function GroupLivePhone({ active }: { active: boolean }) {
  const faces = [photos.priya, photos.kofi, photos.mei, photos.diego];
  return (
    <View style={{ flex: 1, paddingTop: 28, paddingHorizontal: 8, gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <LiveBadge />
        <Txt size={10} color="#fff" weight="semibold">
          👁 2.4K
        </Txt>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, flex: 1 }}>
        {faces.map((f, i) => (
          <Pop key={i} active={active} delay={150 + i * 260} style={{ width: '48.5%', height: '49%', borderRadius: 12, overflow: 'hidden' }}>
            <Media source={f} style={{ flex: 1, borderRadius: 12 }} />
            {i > 0 && (
              <View style={{ position: 'absolute', bottom: 4, left: 4, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1 }}>
                <Txt size={8} color="#fff" weight="semibold">
                  Joined stage
                </Txt>
              </View>
            )}
          </Pop>
        ))}
      </View>
      <View style={{ height: 30, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.12)', marginBottom: 8, justifyContent: 'center', paddingHorizontal: 10 }}>
        <Txt size={10} color="rgba(255,255,255,0.7)">
          Say something…
        </Txt>
      </View>
    </View>
  );
}

function GiftsPhone({ active }: { active: boolean }) {
  const [stars, setStars] = useState(1240);
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setStars((s) => s + [20, 50, 199][Math.floor(Math.random() * 3)]!), 900);
    return () => {
      clearInterval(t);
      setStars(1240);
    };
  }, [active]);
  return (
    <View style={{ flex: 1 }}>
      <Media source={photos.leila} style={{ ...absolute, borderRadius: 0 }} scrim />
      <View style={{ paddingTop: 30, paddingHorizontal: 8, flexDirection: 'row', gap: 6, alignItems: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 12, paddingHorizontal: 6, height: 22 }}>
          <Star size={14} />
          <Txt size={11} weight="bold" color="#fff">
            {stars.toLocaleString()}
          </Txt>
        </View>
        <LiveBadge />
      </View>
      {['🌹', '🎤', '👑', '🔥', '🚀'].map((g, i) => (
        <FloatingGift key={g} emoji={g} active={active} delay={i * 520} left={30 + ((i * 37) % 120)} />
      ))}
      <View style={{ position: 'absolute', bottom: 10, left: 8, right: 8, gap: 4 }}>
        <GiftLine active={active} name="Arjun" text="sent 5 Microphones" delay={300} />
        <GiftLine active={active} name="Sade" text="sent a Crown 👑" delay={1200} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 10, paddingHorizontal: 6, height: 20 }}>
          <Coin size={12} />
          <Txt size={10} color="#fff" weight="semibold">
            You have 2,450
          </Txt>
        </View>
      </View>
    </View>
  );
}

const absolute = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const;

function FloatingGift({ emoji, active, delay, left }: { emoji: string; active: boolean; delay: number; left: number }) {
  const y = useSharedValue(0);
  useEffect(() => {
    y.value = 0;
    if (active) y.value = withDelay(delay, withRepeat(withTiming(1, { duration: 2600, easing: Easing.out(Easing.quad) }), -1, false));
  }, [active, delay, y]);
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(y.value, [0, 0.1, 0.8, 1], [0, 1, 1, 0]),
    transform: [{ translateY: interpolate(y.value, [0, 1], [230, 60]) }, { scale: interpolate(y.value, [0, 0.2, 1], [0.4, 1.2, 0.9]) }],
  }));
  return (
    <Animated.View style={[{ position: 'absolute', left, top: 0 }, style]}>
      <Txt size={26}>{emoji}</Txt>
    </Animated.View>
  );
}

function GiftLine({ active, name, text, delay }: { active: boolean; name: string; text: string; delay: number }) {
  return (
    <Pop active={active} delay={delay} style={{ alignSelf: 'flex-start', backgroundColor: STAR_COLOR, borderRadius: 10, paddingHorizontal: 7, paddingVertical: 3 }}>
      <Txt size={10} color="#fff">
        <Txt size={10} weight="bold" color="#fff">
          {name}
        </Txt>{' '}
        {text}
      </Txt>
    </Pop>
  );
}

function GamesPhone({ active }: { active: boolean }) {
  const ids = ['whot', 'ludo', 'truth-dare', 'draw', 'trivia', 'snakes'];
  const spin = useSharedValue(0);
  useEffect(() => {
    spin.value = active ? withRepeat(withSequence(withTiming(1, { duration: 1400 }), withTiming(0, { duration: 1400 })), -1) : 0;
  }, [active, spin]);
  const wobble = useAnimatedStyle(() => ({ transform: [{ rotate: `${interpolate(spin.value, [0, 1], [-6, 6])}deg` }] }));
  return (
    <View style={{ flex: 1, paddingTop: 32, paddingHorizontal: 10, gap: 10 }}>
      <Txt size={13} weight="display" color="#fff">
        Games
      </Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {ids.map((id, i) => (
          <Pop key={id} active={active} delay={100 + i * 140} style={{ width: '30%', aspectRatio: 1 }}>
            <Animated.View style={i === 0 ? wobble : undefined}>
              <GameLogo id={id} size={50} />
            </Animated.View>
          </Pop>
        ))}
      </View>
      <Pop active={active} delay={1000} style={{ backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 14, padding: 8, gap: 4 }}>
        <Txt size={10} weight="bold" color="#fff">
          Chidi vs Kofi · Whot
        </Txt>
        <Txt size={9} color="rgba(255,255,255,0.7)">
          312 watching · 48 gifts
        </Txt>
      </Pop>
    </View>
  );
}

function HousesPhone({ active }: { active: boolean }) {
  const bubbles = [
    { who: 'Kavya', text: 'Food crawl this Saturday!', mine: false },
    { who: 'Carlos', text: 'Count me in 🙋🏽‍♂️', mine: false },
    { who: 'You', text: 'Saturday works for me', mine: true },
  ];
  return (
    <View style={{ flex: 1, paddingTop: 30, paddingHorizontal: 8, gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Media source={scenes.cafe} style={{ width: 26, height: 26, borderRadius: 8 }} />
        <View>
          <Txt size={11} weight="bold" color="#fff">
            World Kitchen
          </Txt>
          <Txt size={8} color="rgba(255,255,255,0.6)">
            12.8K members · 142 online
          </Txt>
        </View>
      </View>
      {bubbles.map((b, i) => (
        <Pop key={i} active={active} delay={200 + i * 500} style={{ alignSelf: b.mine ? 'flex-end' : 'flex-start', maxWidth: '82%' }}>
          <View style={{ backgroundColor: b.mine ? '#FFD21F' : 'rgba(255,255,255,0.1)', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 5 }}>
            {!b.mine && (
              <Txt size={8} weight="bold" color="#FFD21F">
                {b.who}
              </Txt>
            )}
            <Txt size={10} color={b.mine ? '#121212' : '#fff'}>
              {b.text}
            </Txt>
          </View>
        </Pop>
      ))}
      <Pop active={active} delay={1800} style={{ marginTop: 'auto', marginBottom: 10, borderRadius: 14, overflow: 'hidden' }}>
        <Media source={scenes.mirror} style={{ height: 78, borderRadius: 14 }} scrim>
          <View style={{ position: 'absolute', left: 8, bottom: 6, right: 8, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
            <View>
              <Txt size={8} weight="bold" color="#FFD21F">
                SAT 6 PM · ONLINE
              </Txt>
              <Txt size={11} weight="bold" color="#fff">
                Glow Up Masterclass
              </Txt>
            </View>
            <View style={{ backgroundColor: '#FFD21F', borderRadius: 8, paddingHorizontal: 6, paddingVertical: 3 }}>
              <Txt size={8} weight="bold" color="#121212">
                Get ticket
              </Txt>
            </View>
          </View>
        </Media>
      </Pop>
    </View>
  );
}

function DiscoverPhone({ active }: { active: boolean }) {
  const ring = [photos.yuna, photos.fatou, photos.arjun, photos.emma];
  const tiles = [
    { src: photos.isabela, h: 106, town: 'Pinheiros' },
    { src: photos.zainab, h: 106, town: 'Wuse' },
    { src: photos.minh, h: 100, town: 'District 1' },
    { src: photos.sophie, h: 100, town: 'Kreuzberg' },
  ];
  return (
    <View style={{ flex: 1, paddingTop: 30, paddingHorizontal: 8, gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {ring.map((r, i) => (
          <Pop key={i} active={active} delay={i * 150} style={{ width: 38, height: 38, borderRadius: 19, borderWidth: 2, borderColor: '#FFD21F', padding: 2 }}>
            <Media source={r} style={{ flex: 1, borderRadius: 16 }} />
          </Pop>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 5 }}>
        {[0, 1].map((col) => (
          <View key={col} style={{ flex: 1, gap: 5 }}>
            {tiles
              .filter((_, i) => i % 2 === col)
              .map((t, i) => (
                <Pop key={i} active={active} delay={600 + (col + i * 2) * 180} style={{ height: t.h, borderRadius: 10, overflow: 'hidden' }}>
                  <Media source={t.src} style={{ flex: 1, borderRadius: 10 }} />
                  <View style={{ position: 'absolute', left: 5, top: 5, flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 5, height: 15, borderRadius: 4, backgroundColor: 'rgba(0,0,0,0.6)' }}>
                    <Icon name="pin" size={8} color="#fff" strokeWidth={2.4} />
                    <Txt size={8} weight="bold" color="#fff">
                      {t.town}
                    </Txt>
                  </View>
                </Pop>
              ))}
          </View>
        ))}
      </View>
    </View>
  );
}
