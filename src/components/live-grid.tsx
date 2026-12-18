import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { GameLogo } from '@/components/game-logo';
import { Icon } from '@/components/icon';
import { DarkPill, LiveBadge, Media, PersonAvatar, PremiumBadge, Star, Txt, VerifiedTick } from '@/components/ui';
import { isMatchGame, MATCH_NAMES } from '@/lib/match';
import { clipOf, liveTitle, type Live } from '@/lib/types';
import { makeStyles, useColors } from '@/lib/theme';

export const GRID_PAD = 12;
export const GRID_GAP = 8;

/** Two tiles across, up to a 600-wide column. */
export function useTileWidth() {
  const { width } = useWindowDimensions();
  return (Math.min(width, 600) - GRID_PAD * 2 - GRID_GAP) / 2;
}

/** Lives in two columns, each tile under the shorter column: solo tiles, and group tiles with their stage. */
export function LiveGrid({ lives, tileWidth }: { lives: Live[]; tileWidth: number }) {
  const styles = useStyles();
  return (
    <>
      {masonry(lives, tileWidth).map((col, c) => (
        <View key={c} style={styles.column}>
          {col.map((t) =>
            t.live.kind === 'group' ? (
              <GroupTile key={t.live.id} live={t.live} width={tileWidth} height={t.height} />
            ) : (
              <SoloTile key={t.live.id} live={t.live} width={tileWidth} height={t.height} />
            ),
          )}
        </View>
      ))}
    </>
  );
}

function openLive(id: string) {
  router.push({ pathname: '/live/[id]', params: { id } });
}

/* ---------- grid ---------- */

/** Seats shown on a group tile: one row of faces, host first, then +N for the rest. */
const SEATS_PER_ROW = 4;
const SEAT_GAP = 6;
const TILE_PAD = 10;

function seatSize(width: number) {
  return Math.floor((width - TILE_PAD * 2 - SEAT_GAP * (SEATS_PER_ROW - 1)) / SEATS_PER_ROW);
}

function tileHeight(live: Live, width: number) {
  const solo = Math.round(width * 1.3);
  if (live.kind !== 'group') return solo;
  // Taller than a solo tile by the row of faces on stage.
  return solo + seatSize(width) + SEAT_GAP + 8;
}

/** Two columns; each tile goes under whichever column is shorter, keeping the list order. */
export function masonry(items: Live[], width: number) {
  const cols: { live: Live; height: number }[][] = [[], []];
  const heights = [0, 0];
  for (const live of items) {
    const c = heights[1]! < heights[0]! ? 1 : 0;
    const height = tileHeight(live, width);
    cols[c]!.push({ live, height });
    heights[c]! += height + GRID_GAP;
  }
  return cols;
}

function TileTop({ live }: { live: Live }) {
  const styles = useStyles();
  return (
    <>
      <View style={styles.topLeft}>
        <View style={styles.liveRow}>
          <LiveBadge />
          {live.pk && (
            // A PK battle: a lightning bolt beside LIVE.
            <View style={styles.pk} accessibilityLabel="PK battle">
              <Icon name="bolt" size={12} color="#FFD21F" strokeWidth={1.5} filled />
            </View>
          )}
          {live.house && (
            // A house's live: the Houses icon beside LIVE.
            <View style={styles.houseTag} accessibilityLabel={`Live in ${live.house.name}`}>
              <Icon name="house" size={13} color="#121212" strokeWidth={2.4} />
            </View>
          )}
        </View>
        {live.starCount > 0 && (
          <View style={styles.stars}>
            <Star size={13} />
            <Txt size={11} weight="bold" color="#fff">
              {live.stars}
            </Txt>
          </View>
        )}
      </View>
      <View style={styles.topRight}>
        <DarkPill icon="eye">{live.viewers}</DarkPill>
      </View>
    </>
  );
}

const gameName = (id: string) => (isMatchGame(id) ? MATCH_NAMES[id] : id);

/** The game being played in the live: its own logo and name, above the title. */
function PlayingBadge({ live }: { live: Live }) {
  const styles = useStyles();
  if (!live.game) return null;
  // Short enough for a tile: Basketball Shootout is just Basketball here.
  const name = live.game === 'basketball' ? 'Basketball' : gameName(live.game);
  return (
    <View style={styles.playing} accessibilityLabel={`Playing ${name}`}>
      <GameLogo id={live.game} size={30} />
      <View style={{ flexShrink: 1 }}>
        <Txt size={9} weight="bold" color="#FFD21F" style={{ letterSpacing: 0.8, lineHeight: 11 }}>
          PLAYING
        </Txt>
        <Txt size={13} weight="bold" color="#fff" numberOfLines={1} style={{ lineHeight: 16 }}>
          {name}
        </Txt>
      </View>
    </View>
  );
}

function GroupTile({ live, width, height }: { live: Live; width: number; height: number }) {
  const colors = useColors();
  const styles = useStyles();
  const onStage = [live.host, ...(live.guests ?? [])];
  const extra = onStage.length > SEATS_PER_ROW ? onStage.length - (SEATS_PER_ROW - 1) : 0;
  const seats = extra ? onStage.slice(0, SEATS_PER_ROW - 1) : onStage;
  const size = seatSize(width);
  const title = liveTitle(live);
  return (
    <Pressable
      onPress={() => openLive(live.id)}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${onStage.length} on stage, hosted by ${live.host.name}${live.game ? `, playing ${gameName(live.game)}` : ''}`}
      style={[styles.tile, { width, height }]}>
      <Media source={live.image} scrim style={StyleSheet.absoluteFill} />
      <LinearGradient pointerEvents="none" colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.7)']} style={styles.stageShade} />
      <TileTop live={live} />
      <View style={styles.bottom}>
        <PlayingBadge live={live} />
        <View style={styles.nameRow}>
          <Txt weight="bold" color={colors.white} numberOfLines={1} style={{ flexShrink: 1 }}>
            {title}
          </Txt>
        </View>
        <Txt size={12} color="rgba(255,255,255,0.78)" numberOfLines={1} style={{ marginBottom: 8 }}>
          {onStage.length} on stage
        </Txt>
        <View style={styles.seats}>
          {seats.map((p, i) => (
            <PersonAvatar key={p.id} person={p} size={size} ring={i === 0 ? colors.white : 'transparent'} />
          ))}
          {!!extra && (
            <View style={[styles.more, { width: size, height: size, borderRadius: size / 2 }]}>
              <Txt size={12} weight="bold" color={colors.white}>
                +{extra}
              </Txt>
            </View>
          )}
        </View>
      </View>
    </Pressable>
  );
}

function SoloTile({ live, width, height }: { live: Live; width: number; height: number }) {
  const colors = useColors();
  const styles = useStyles();
  const title = liveTitle(live);
  const named = title !== live.host.name;
  const where = live.host.city;
  return (
    <Pressable
      onPress={() => openLive(live.id)}
      accessibilityRole="button"
      accessibilityLabel={`${named ? `${live.host.name} is live: ${title}` : `${live.host.name} is live`}${live.game ? `, playing ${gameName(live.game)}` : ''}`}
      style={[styles.tile, { width, height }]}>
      <Media source={live.video ? undefined : live.image} clip={clipOf(live.video, live.poster)} scrim style={StyleSheet.absoluteFill} />
      <TileTop live={live} />
      <View style={styles.bottom}>
        <PlayingBadge live={live} />
        <View style={styles.nameRow}>
          <Txt weight="bold" color={colors.white} numberOfLines={named ? 2 : 1} style={{ flexShrink: 1 }}>
            {title}
          </Txt>
          {!named && live.host.verified && <VerifiedTick size={13} />}
          {!named && live.host.premium && <PremiumBadge size={13} />}
        </View>
        <View style={styles.nameRow}>
          {named && (
            <>
              <Txt size={12} color="rgba(255,255,255,0.78)" numberOfLines={1} style={{ flexShrink: 1 }}>
                {live.host.name}
              </Txt>
              {live.host.verified && <VerifiedTick size={11} />}
              {live.host.premium && <PremiumBadge size={11} />}
            </>
          )}
          {!!where && (
            <Txt size={12} color="rgba(255,255,255,0.78)" numberOfLines={1} style={{ flexShrink: 1 }}>
              {named ? `· ${where}` : where}
            </Txt>
          )}
        </View>
      </View>
    </Pressable>
  );
}


const useStyles = makeStyles((colors) => ({
  column: { gap: GRID_GAP },
  tile: { borderRadius: 14, overflow: 'hidden', backgroundColor: colors.surface },
  stageShade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '45%' },
  seats: { flexDirection: 'row', gap: SEAT_GAP },
  more: { alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.18)' },
  topLeft: { position: 'absolute', top: 10, left: 10, alignItems: 'flex-start', gap: 5 },
  topRight: { position: 'absolute', top: 10, right: 10 },
  stars: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 20, paddingHorizontal: 6, borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.5)' },
  liveRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  playing: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    maxWidth: '100%',
    gap: 7,
    padding: 4,
    paddingRight: 10,
    marginBottom: 7,
    borderRadius: 11,
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderWidth: 1,
    borderColor: 'rgba(255,210,31,0.55)',
  },
  houseTag: { width: 22, height: 18, borderRadius: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
  pk: { width: 18, height: 18, borderRadius: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.55)' },
  bottom: { position: 'absolute', left: TILE_PAD, right: TILE_PAD, bottom: TILE_PAD },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
}));
