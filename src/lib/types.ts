import type { MatchGame } from '@/lib/match';
/** What the API sends. Images are URLs; screens also accept bundled pictures (numbers). */
export type Img = string | number | null | undefined;

/**
 * An image source with a cache key that ignores a storage link's signature, so a picture
 * signed again later (signed links change every so often) comes from the phone's cache
 * instead of downloading again.
 */
export function cached<T>(src: T): T | { uri: string; cacheKey: string } {
  if (typeof src !== 'string' || !src.includes('X-Amz-Signature=')) return src;
  return { uri: src, cacheKey: src.slice(0, src.indexOf('?')) };
}

export type Person = {
  id: string;
  handle?: string;
  name: string;
  initial: string;
  avatar?: Img;
  photo?: Img;
  verified?: boolean;
  /** YapLive Premium: a crown by the name, a gold name in lives. */
  premium?: boolean;
  city?: string | null;
  /** Where they live, as a two-letter code: NG, GH… */
  country?: string | null;
  /** The part of the city, e.g. Wuse. Missing for people hidden from Discover. */
  town?: string | null;
  job?: string | null;
  nationality?: string | null;
  /** State, province or region (Lagos, Gauteng), confirmed in sign-up. */
  region?: string | null;
  followers?: string;
  followerCount?: number;
  level?: number;
  charm?: number;
  starsTotal?: number;
  online?: boolean;
  /** When they were last in the app; null while online. */
  lastSeen?: string | null;
  /** A seeded sample person: labelled, and coins can't be spent on them. */
  demo?: boolean;
  /** The YapLive Support account. */
  support?: boolean;
};

/** "Online now" or "Last seen 5m ago", from someone's online state. Null when it isn't known. */
export function seenText(p: { online?: boolean; lastSeen?: string | null }, now = Date.now()) {
  if (p.online) return 'Online now';
  if (!p.lastSeen) return null;
  const mins = Math.max(0, Math.floor((now - new Date(p.lastSeen).getTime()) / 60000));
  if (mins < 1) return 'Last seen just now';
  if (mins < 60) return `Last seen ${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `Last seen ${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Last seen yesterday';
  if (days < 7) return `Last seen ${days} days ago`;
  return 'Last seen a while ago';
}

/** A short status for photo badges: online, away (within the hour), seen recently, or away a while. */
export function seenBadge(p: { online?: boolean; lastSeen?: string | null }, now = Date.now()): { tone: 'online' | 'away' | 'recent' | 'gone'; text: string } | null {
  if (p.online) return { tone: 'online', text: 'Online' };
  if (!p.lastSeen) return null;
  const mins = Math.max(0, Math.floor((now - new Date(p.lastSeen).getTime()) / 60000));
  if (mins < 1) return { tone: 'away', text: 'Active just now' };
  if (mins < 60) return { tone: 'away', text: `Active ${mins}m ago` };
  const hours = Math.floor(mins / 60);
  if (hours < 24) return { tone: 'recent', text: `Active ${hours}h ago` };
  const days = Math.floor(hours / 24);
  if (days === 1) return { tone: 'recent', text: 'Active yesterday' };
  if (days < 7) return { tone: 'recent', text: `Active ${days}d ago` };
  return { tone: 'gone', text: 'Away a while' };
}

export type Me = Person & {
  email: string | null;
  bio: string;
  languages: string | null;
  coins: number;
  /** Bonus coins from daily rewards: spent on gifts before coins. */
  bonusCoins?: number;
  stars: number;
  coinsSpent: number;
  /** XP from daily rewards; the level counts it on top of coins spent. */
  xp?: number;
  /** Premium: unlimited new chats. */
  premium?: boolean;
  premiumUntil?: string | null;
  /** New chats: a few free each month, then coins or Premium. */
  chats?: { freePerMonth: number; freeLeft: number; price: number };
  /** Premium's weekly Discover boost: on until `until`; the next one is ready at `nextAt`. */
  boost?: { on: boolean; until: string | null; nextAt: string | null };
  profileDone: boolean;
  /** Shown to others on Discover. */
  discoverable?: boolean;
  /** Others can't open their followers and following lists. */
  hideFollows?: boolean;
  /** Others don’t see when you were last in the app. */
  hideLastSeen?: boolean;
  /** Admins get the admin tools (hiding accounts from each other). */
  isAdmin?: boolean;
  /** Null until they choose; Discover shows them the other one. */
  gender?: 'woman' | 'man' | null;
  /** Their gallery, with the keys the API needs to keep or reorder them. */
  photos?: { key: string; url: string; video?: boolean }[];
  followingCount: number;
  /** What they're into, from src/data/interests. */
  interests?: string[];
  hasPassword: boolean;
  joined: string;
};

export type Live = {
  id: string;
  kind: 'solo' | 'group';
  host: Person;
  title: string | null;
  category: string;
  image: string | null;
  video: string | null;
  poster: string | null;
  guests: Person[];
  house: { id: string; name: string } | null;
  viewers: string;
  viewerCount: number;
  stars: string;
  starCount: number;
  isNew: boolean;
  following: boolean;
  demo: boolean;
  /** In a PK battle right now. */
  pk?: boolean;
  /** The game being played in it right now (ludo, pool…), shown as its logo on the tile. */
  game?: string | null;
  /** Group lives: the host asks everyone who comes in on stage. */
  inviteToStage?: boolean;
  /** Group lives: seats on the stage, host included (4, 6 or 9). */
  seats?: number;
  /** The host's goal, reached with Stars from gifts in this live. */
  goal?: LiveGoal | null;
  likes?: number;
  startedAt: string;
  status: 'live' | 'ended';
};
export type LiveGoal = { text: string; target: number };

export type LiveMessage = { id: string; kind: 'chat' | 'gift' | 'join' | 'system'; text: string; user: Person | null };
export type Gifter = { person: Person; coins: number };
export type LiveSummary = {
  liveId: string;
  seconds: number;
  peakViewers: number;
  stars: number;
  starsValue: number;
  newFollowers: number;
  gifts: number;
  topGifters: Gifter[];
};
export type LiveDetail = {
  live: Live;
  isHost: boolean;
  topGifters: Gifter[];
  messages: LiveMessage[];
  stage: { on: Person[]; requests: Person[]; invited: Person[] };
  myStage: 'requested' | 'invited' | 'on' | null;
  /** Ludo or Whot being played in this live (or just finished). */
  game?: { id: string; game: MatchGame; status: 'waiting' | 'playing' | 'done' | 'cancelled' } | null;
  summary: LiveSummary | null;
  /** Stars each person got from gifts in this live, by id: the tally on their seat. */
  points?: Record<string, number>;
  /** Where this live stands by gifts in the last hour (top 99), or null. */
  hourlyRank?: number | null;
};
export type MediaGrant = { url: string; token: string };

export type YapEvent = {
  id: string;
  title: string;
  about: string;
  when: string;
  day: string;
  date: string;
  startsAt: string;
  online: boolean;
  place: string;
  price: string | null;
  coins: number | null;
  going: number;
  goingFaces: Person[];
  image: string | null;
  host: Person;
  thisWeek: boolean;
  isGoing: boolean;
  ticketCode: string | null;
  isHost: boolean;
};

export type House = {
  id: string;
  uuid: string;
  name: string;
  cover: string | null;
  about: string;
  access: 'free' | 'private' | 'paid';
  /** Only members see it in lists and search; others need the link. */
  hidden?: boolean;
  coins: number | null;
  members: string;
  memberCount: number;
  faces: Person[];
  host: Person;
  online: number;
  joined: boolean;
  requested: boolean;
  /** The host said no to your request; you can ask again a week later. */
  declined?: boolean;
  /** When you asked to join, or when they said no. */
  requestedAt?: string | null;
  expired: boolean;
  until: string | null;
  unread: number;
  /** You muted its new-message pushes; it stays out of the Houses tab's count. */
  muted?: boolean;
  last?: string;
  lastAt?: string | null;
  lastBy?: Person | null;
  /** The last two messages, oldest first, read or not (houses you're in). */
  recent?: { by: Person; text: string; at: string; unread: boolean; mine: boolean }[];
  tags: string[];
  isHost: boolean;
  liveId: string | null;
  /** When the host made it. */
  createdAt?: string;
  requests?: Person[];
};

/** Likes and the message it answers, on everything but house notices. */
export type HousePostSocial = { likes?: number; liked?: boolean; replyTo?: { id: string; by: Person | null; text: string } | null };
export type HousePost =
  | ({ id: string; kind: 'text'; by: Person | null; text: string; time: string; at?: string; mine?: boolean; image?: null } & HousePostSocial)
  | ({ id: string; kind: 'photo'; by: Person | null; image: string; text?: string | null; time: string; at?: string; mine?: boolean } & HousePostSocial)
  | ({ id: string; kind: 'voice'; by: Person | null; audio: string | null; seconds: number; time: string; at?: string; mine?: boolean; text?: null } & HousePostSocial)
  | ({ id: string; kind: 'poll'; by: Person | null; question: string; options: { label: string; votes: number }[]; myVote: number | null; closes: string; closed: boolean; time: string; at?: string; mine?: boolean } & HousePostSocial)
  | { id: string; kind: 'system'; text: string; time: string; at?: string };
/** Someone in a house, for its member list. */
export type HouseMember = { person: Person; host: boolean; isFollowing: boolean; joinedAt: string };

export type StoryRailItem = { id: string; person: Person; seen: boolean; following: boolean; mine: boolean };
export type StoryFrame = { id: string; image: string | null; video: string | null; caption: string | null; ago: string };

export type Conversation = { id: string; person: Person; last: string; time: string; unread: number; online: boolean; accepted: boolean };
export type DM = {
  id: string;
  mine: boolean;
  text: string | null;
  image: string | null;
  gift: { id: string; name: string; coins: number } | null;
  time: string;
  at: string;
  day?: string;
};

export type Notice = {
  id: string;
  kind: 'live' | 'follow' | 'gift' | 'event' | 'game' | 'house' | 'visit' | 'mention' | 'message' | 'account';
  person: Person | null;
  text: string;
  time: string;
  image: string | null;
  unread: boolean;
  to: { live?: string; user?: string; event?: string; game?: string; house?: string; chat?: string; match?: string } | null;
  day: 'Today' | 'Yesterday' | 'This week' | 'Earlier';
};

export type Profile = {
  person: Person;
  /** The gallery's photos, first photo first. */
  photos?: string[];
  /** The whole slideshow: photos and short videos, in order. */
  gallery?: { url: string; video: boolean }[];
  /** PK battles won, and the current winning streak. */
  pk?: { wins: number; streak: number };
  events: YapEvent[];
  houses: House[];
  bio: string;
  interests?: string[];
  following: string;
  followers: string;
  starsEarned: string;
  giftsSent: string;
  joined: string;
  languages: string;
  moments: { id: string; image: string | null; video: string | null }[];
  isFollowing: boolean;
  followsYou: boolean;
  blocked: boolean;
  liveId: string | null;
  isMe: boolean;
};

export type Wallet = {
  coins: number;
  bonusCoins?: number;
  stars: number;
  starsTotal: number;
  /** Naira per Gold when cashed out. */
  starValue: number;
  /** The share of a gift's worth the creator keeps, e.g. 0.6. */
  creatorShare?: number;
  testTopup: boolean;
  packs: { id: string; coins: number; price: string; bonus?: number; popular?: boolean; product?: string }[];
  /** App Store / Google Play purchases (RevenueCat), when the API has them switched on. */
  store?: { on: boolean; premiumProduct: string; premiumEntitlement: string };
  earnings: {
    today: number;
    week: number;
    month: number;
    all: number;
    gifters: number;
    sources: { key: string; label: string; stars: number }[];
  };
  history: { id: string; label: string; amount: number; currency: 'coins' | 'stars' | 'bonus'; time: string }[];
  lives: { id: string; title: string | null; startedAt: string; seconds: number; stars: number; peakViewers: number }[];
};

/** `premium`: only Premium members can send it. */
export type Gift = { id: string; name: string; coins: number; premium?: boolean };
export const giftEmoji: Record<string, string> = {
  rose: '🌹',
  clap: '👏',
  mic: '🎤',
  fire: '🔥',
  crown: '👑',
  drum: '🪘',
  rocket: '🚀',
  car: '🏎️',
  lion: '🦁',
  jet: '✈️',
  palace: '🏰',
  goldheart: '💛',
  diamond: '💎',
};
/** Gifts that play a full-screen animation with sound. */
export const BIG_GIFTS = new Set(['crown', 'drum', 'rocket', 'car', 'lion', 'jet', 'palace']);
export const GIFTS: Gift[] = [
  { id: 'rose', name: 'Rose', coins: 1 },
  { id: 'clap', name: 'Applause', coins: 5 },
  { id: 'mic', name: 'Microphone', coins: 20 },
  { id: 'fire', name: 'Fire', coins: 50 },
  { id: 'crown', name: 'Crown', coins: 199 },
  { id: 'drum', name: 'Talking Drum', coins: 299 },
  { id: 'rocket', name: 'Rocket', coins: 999 },
  { id: 'car', name: 'Sports Car', coins: 1999 },
  { id: 'lion', name: 'King Lion', coins: 2999 },
  { id: 'jet', name: 'Private Jet', coins: 4999 },
  { id: 'palace', name: 'Gold Palace', coins: 9999 },
  { id: 'goldheart', name: 'Golden Heart', coins: 25, premium: true },
  { id: 'diamond', name: 'Diamond', coins: 99, premium: true },
];

/** 12400 → "12.4K". */
export function compact(n: number): string {
  if (n < 1000) return String(n);
  const t = (x: number) => (x >= 100 ? Math.round(x) : Math.round(x * 10) / 10).toString();
  return n < 1_000_000 ? `${t(n / 1000)}K` : `${t(n / 1_000_000)}M`;
}

/** The tile title: the house name for a house live, else the title, else the host. */
export function liveTitle(live: Live): string {
  return live.house?.name ?? live.title ?? live.host.name;
}

/** A clip for <Media> from an API video and its poster. */
export function clipOf(video: string | null | undefined, poster: string | null | undefined) {
  return video ? { video, poster: poster ?? undefined } : undefined;
}

/** Where Gold gets paid, and past cash-outs (GET /wallet/payout). */
export type PayoutMethod = {
  type: 'bank' | 'crypto' | 'paypal';
  country?: string | null;
  bankName?: string | null;
  accountNumber?: string | null;
  accountName?: string | null;
  network?: 'TRC20' | 'BEP20' | 'ERC20' | null;
  address?: string | null;
  email?: string | null;
  label?: string;
};
export type PayoutInfo = {
  open: boolean;
  minGold: number;
  goldValue: number;
  method: PayoutMethod | null;
  payouts: { id: string; gold: number; valueNgn: number; label: string; status: 'pending' | 'paid' | 'returned'; time: string }[];
};

/** A daily task (GET /rewards). Watch and live30 count seconds; viewers20 counts viewers at once. */
export type RewardTask = { id: 'watch' | 'chat' | 'follow' | 'game' | 'gift' | 'live30' | 'pk' | 'viewers20'; goal: number; progress: number; bonus: number; xp: number; claimed: boolean };

/** Daily rewards: the 7-day check-in, the tasks and the level (GET /rewards). */
export type Rewards = {
  day: string;
  premium: boolean;
  /** `today` is day 1 to 7 of the week's cycle; `rewards` are the bonus coins for each day. */
  checkIn: { done: boolean; streak: number; today: number; rewards: number[]; xp: number };
  viewer: RewardTask[];
  creator: RewardTask[];
  spotlightUntil: string | null;
  spotlightHours: number;
  bonusCoins: number;
  level: { level: number; score: number; from: number; to: number; xp: number };
  ready: number;
};
