import { LinearGradient } from "expo-linear-gradient";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Logo } from "@/components/logo";
import { Icon } from "@/components/icon";
import {
  Button,
  DarkPill,
  IconButton,
  LiveBadge,
  Media,
  PersonAvatar,
  Star,
  Txt,
  VerifiedTick,
} from "@/components/ui";
import { GridSkeleton } from "@/components/skeleton";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { clipOf, liveTitle, type Live } from "@/lib/types";
import { haptics } from "@/lib/haptics";
import { gutter } from "@/theme";
import { makeStyles, useColors } from "@/lib/theme";

const liveTabs = ["Popular", "Following", "Nearby", "Group", "New"] as const;
type LiveTab = (typeof liveTabs)[number];

/** Unread counts for the bell and messages. */
export function useBadges() {
  const { signedIn } = useSession();
  return useQuery({
    queryKey: ["badges"],
    queryFn: () => api<{ notifications: number; messages: number }>("/badges"),
    enabled: signedIn,
    refetchInterval: 60_000,
  }).data;
}

const GRID_PAD = 12;
const GRID_GAP = 8;

export default function HomeScreen() {
  const colors = useColors();
  const styles = useStyles();
  const [tab, setTab] = useState<LiveTab>("Popular");
  const { width } = useWindowDimensions();
  const tileWidth = (Math.min(width, 600) - GRID_PAD * 2 - GRID_GAP) / 2;
  const { signedIn, requireAuth } = useSession();
  const badges = useBadges();
  const query = useQuery({
    queryKey: ["lives", tab],
    queryFn: () =>
      api<{ lives: Live[] }>(`/lives?tab=${encodeURIComponent(tab)}`),
    refetchInterval: 30_000,
  });
  const items = query.data?.lives ?? [];
  const columns = masonry(items, tileWidth);

  return (
    <SafeAreaView edges={["top"]} style={styles.screen}>
      <View style={styles.top}>
        <View style={styles.logo}>
          <Logo size={32} text={24} />
        </View>
        <IconButton
          name="search"
          label="Search"
          onPress={() => router.push("/search")}
        />
        <IconButton
          name="trophy"
          label="Rankings"
          onPress={() => router.push("/rankings")}
        />
        <IconButton
          name="bell"
          label="Notifications"
          dot={!!badges?.notifications}
          onPress={() =>
            requireAuth("see your notifications") &&
            router.push("/notifications")
          }
        />
        <IconButton
          name="chat"
          label="Messages"
          dot={!!badges?.messages}
          onPress={() =>
            requireAuth("message people") && router.push("/messages")
          }
        />
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabsScroll}
        contentContainerStyle={styles.tabs}
      >
        {liveTabs.map((t) => {
          const on = t === tab;
          return (
            <Pressable
              key={t}
              onPress={() => {
                if (!on) haptics.select();
                setTab(t);
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={[styles.tab, on && styles.tabOn]}
            >
              <Txt weight="semibold" color={on ? colors.text : colors.muted}>
                {t}
              </Txt>
            </Pressable>
          );
        })}
      </ScrollView>

      <ScrollView
        contentContainerStyle={styles.grid}
        refreshControl={
          <RefreshControl
            refreshing={query.isRefetching}
            onRefresh={() => void query.refetch()}
            tintColor={colors.muted}
          />
        }
      >
        {!query.isLoading &&
          columns.map((col, c) => (
            <View key={c} style={styles.column}>
              {col.map((t) =>
                t.live.kind === "group" ? (
                  <GroupTile
                    key={t.live.id}
                    live={t.live}
                    width={tileWidth}
                    height={t.height}
                  />
                ) : (
                  <SoloTile
                    key={t.live.id}
                    live={t.live}
                    width={tileWidth}
                    height={t.height}
                  />
                ),
              )}
            </View>
          ))}
        {query.isLoading && (
          <GridSkeleton
            ragged
            count={6}
            aspect={1.45}
            style={{ flex: 1, paddingHorizontal: 0 }}
          />
        )}
        {!query.isLoading && items.length === 0 && (
          <View style={styles.empty}>
            <Txt color={colors.muted} style={{ textAlign: "center" }}>
              {query.isError
                ? "Couldn't load lives. Pull down to try again."
                : tab === "Following" && !signedIn
                  ? "Sign up to follow people and see their lives here."
                  : "Nobody is live here right now."}
            </Txt>
            {tab === "Following" && !signedIn && (
              <Button
                label="Sign up"
                style={{ marginTop: 12 }}
                onPress={() => requireAuth("follow people")}
              />
            )}
          </View>
        )}
      </ScrollView>

      <Button
        label="Go Live"
        icon="video"
        size="lg"
        haptic="press"
        onPress={() => requireAuth("go live") && router.push("/go-live")}
        style={styles.fab}
      />
    </SafeAreaView>
  );
}

function openLive(id: string) {
  router.push({ pathname: "/live/[id]", params: { id } });
}

/* ---------- grid ---------- */

/** Seats shown on a group tile: one row of faces, host first, then +N for the rest. */
const SEATS_PER_ROW = 4;
const SEAT_GAP = 6;
const TILE_PAD = 10;

function seatSize(width: number) {
  return Math.floor(
    (width - TILE_PAD * 2 - SEAT_GAP * (SEATS_PER_ROW - 1)) / SEATS_PER_ROW,
  );
}

function tileHeight(live: Live, width: number) {
  const solo = Math.round(width * 1.3);
  if (live.kind !== "group") return solo;
  // Taller than a solo tile by the row of faces on stage.
  return solo + seatSize(width) + SEAT_GAP + 8;
}

/** Two columns; each tile goes under whichever column is shorter, keeping the list order. */
function masonry(items: Live[], width: number) {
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
        <LiveBadge />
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

function GroupTile({
  live,
  width,
  height,
}: {
  live: Live;
  width: number;
  height: number;
}) {
  const colors = useColors();
  const styles = useStyles();
  const onStage = [live.host, ...(live.guests ?? [])];
  const extra =
    onStage.length > SEATS_PER_ROW ? onStage.length - (SEATS_PER_ROW - 1) : 0;
  const seats = extra ? onStage.slice(0, SEATS_PER_ROW - 1) : onStage;
  const size = seatSize(width);
  const title = liveTitle(live);
  return (
    <Pressable
      onPress={() => openLive(live.id)}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${onStage.length} on stage, hosted by ${live.host.name}`}
      style={[styles.tile, { width, height }]}
    >
      <Media source={live.image} scrim style={StyleSheet.absoluteFill} />
      <LinearGradient
        pointerEvents="none"
        colors={["rgba(0,0,0,0)", "rgba(0,0,0,0.7)"]}
        style={styles.stageShade}
      />
      <TileTop live={live} />
      <View style={styles.bottom}>
        <View style={styles.nameRow}>
          {live.house && <Icon name="house" size={14} color={colors.white} />}
          <Txt
            weight="bold"
            color={colors.white}
            numberOfLines={1}
            style={{ flexShrink: 1 }}
          >
            {title}
          </Txt>
        </View>
        <Txt
          size={12}
          color="rgba(255,255,255,0.78)"
          numberOfLines={1}
          style={{ marginBottom: 8 }}
        >
          {onStage.length} on stage
        </Txt>
        <View style={styles.seats}>
          {seats.map((p, i) => (
            <PersonAvatar
              key={p.id}
              person={p}
              size={size}
              ring={i === 0 ? colors.white : "transparent"}
            />
          ))}
          {!!extra && (
            <View
              style={[
                styles.more,
                { width: size, height: size, borderRadius: size / 2 },
              ]}
            >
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

function SoloTile({
  live,
  width,
  height,
}: {
  live: Live;
  width: number;
  height: number;
}) {
  const colors = useColors();
  const styles = useStyles();
  const title = liveTitle(live);
  const named = title !== live.host.name;
  const where = live.host.city;
  return (
    <Pressable
      onPress={() => openLive(live.id)}
      accessibilityRole="button"
      accessibilityLabel={
        named
          ? `${live.host.name} is live: ${title}`
          : `${live.host.name} is live`
      }
      style={[styles.tile, { width, height }]}
    >
      <Media
        source={live.video ? undefined : live.image}
        clip={clipOf(live.video, live.poster)}
        scrim
        style={StyleSheet.absoluteFill}
      />
      <TileTop live={live} />
      <View style={styles.bottom}>
        <View style={styles.nameRow}>
          {live.house && <Icon name="house" size={14} color={colors.white} />}
          <Txt
            weight="bold"
            color={colors.white}
            numberOfLines={named ? 2 : 1}
            style={{ flexShrink: 1 }}
          >
            {title}
          </Txt>
          {!named && live.host.verified && <VerifiedTick size={13} />}
        </View>
        <View style={styles.nameRow}>
          {named && (
            <>
              <Txt
                size={12}
                color="rgba(255,255,255,0.78)"
                numberOfLines={1}
                style={{ flexShrink: 1 }}
              >
                {live.host.name}
              </Txt>
              {live.host.verified && <VerifiedTick size={11} />}
            </>
          )}
          {!!where && (
            <Txt
              size={12}
              color="rgba(255,255,255,0.78)"
              numberOfLines={1}
              style={{ flexShrink: 1 }}
            >
              {named ? `· ${where}` : where}
            </Txt>
          )}
        </View>
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  top: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: gutter,
    paddingTop: 8,
    paddingBottom: 8,
  },
  logo: { flex: 1 },
  tabsScroll: {
    flexGrow: 0,
    flexShrink: 0,
    height: 44,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  tabs: { gap: 20, paddingHorizontal: gutter },
  tab: {
    justifyContent: "center",
    borderBottomWidth: 3,
    borderBottomColor: "transparent",
  },
  tabOn: { borderBottomColor: colors.yellow },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: GRID_GAP,
    padding: GRID_PAD,
    paddingBottom: 110,
    maxWidth: 600,
    width: "100%",
    alignSelf: "center",
  },
  column: { gap: GRID_GAP },
  tile: {
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: colors.surface,
  },
  stageShade: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: "45%",
  },
  seats: { flexDirection: "row", gap: SEAT_GAP },
  more: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.18)",
  },
  topLeft: {
    position: "absolute",
    top: 10,
    left: 10,
    alignItems: "flex-start",
    gap: 5,
  },
  topRight: { position: "absolute", top: 10, right: 10 },
  stars: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  bottom: {
    position: "absolute",
    left: TILE_PAD,
    right: TILE_PAD,
    bottom: TILE_PAD,
  },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  empty: { width: "100%", paddingVertical: 60, alignItems: "center" },
  fab: {
    position: "absolute",
    right: gutter,
    bottom: 16,
    shadowColor: "#000",
    shadowOpacity: 0.5,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
}));
