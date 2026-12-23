/**
 * Demo content for building the UI. Nothing here comes from a server yet.
 * The names are made up and the people pictured are stock models (credits in
 * assets/demo/CREDITS.md). Replace all of it before any public release.
 */
import type { IconName } from '@/components/icon';

/* ---------- media ---------- */

export const scenes = {
  stage: require('@/assets/images/scenes/stage-mic.jpg'),
  blueRoom: require('@/assets/images/scenes/blue-light-room.jpg'),
  mirror: require('@/assets/images/scenes/vanity-mirror.jpg'),
  cafe: require('@/assets/images/scenes/cafe-interior.jpg'),
  camera: require('@/assets/images/scenes/cinema-camera.jpg'),
  beach: require('@/assets/images/scenes/seashore.jpg'),
  mountain: require('@/assets/images/scenes/mountain-dusk.jpg'),
};

const avatar = {
  abena: require('@/assets/demo/avatars/abena.jpg'),
  adaeze: require('@/assets/demo/avatars/adaeze.jpg'),
  aisha: require('@/assets/demo/avatars/aisha.jpg'),
  ama: require('@/assets/demo/avatars/ama.jpg'),
  amara: require('@/assets/demo/avatars/amara.jpg'),
  bisi: require('@/assets/demo/avatars/bisi.jpg'),
  chidi: require('@/assets/demo/avatars/chidi.jpg'),
  efua: require('@/assets/demo/avatars/efua.jpg'),
  emeka: require('@/assets/demo/avatars/emeka.jpg'),
  fatou: require('@/assets/demo/avatars/fatou.jpg'),
  grace: require('@/assets/demo/avatars/grace.jpg'),
  halima: require('@/assets/demo/avatars/halima.jpg'),
  imani: require('@/assets/demo/avatars/imani.jpg'),
  jabari: require('@/assets/demo/avatars/jabari.jpg'),
  kofi: require('@/assets/demo/avatars/kofi.jpg'),
  kojo: require('@/assets/demo/avatars/kojo.jpg'),
  kwame: require('@/assets/demo/avatars/kwame.jpg'),
  lerato: require('@/assets/demo/avatars/lerato.jpg'),
  mariam: require('@/assets/demo/avatars/mariam.jpg'),
  naledi: require('@/assets/demo/avatars/naledi.jpg'),
  ngozi: require('@/assets/demo/avatars/ngozi.jpg'),
  nkechi: require('@/assets/demo/avatars/nkechi.jpg'),
  olu: require('@/assets/demo/avatars/olu.jpg'),
  sade: require('@/assets/demo/avatars/sade.jpg'),
  segun: require('@/assets/demo/avatars/segun.jpg'),
  thandi: require('@/assets/demo/avatars/thandi.jpg'),
  titi: require('@/assets/demo/avatars/titi.jpg'),
  tolu: require('@/assets/demo/avatars/tolu.jpg'),
  tunde: require('@/assets/demo/avatars/tunde.jpg'),
  wanjiru: require('@/assets/demo/avatars/wanjiru.jpg'),
  yemi: require('@/assets/demo/avatars/yemi.jpg'),
  zainab: require('@/assets/demo/avatars/zainab.jpg'),
  // The worldwide cast (see assets/demo/CREDITS.md).
  priya: require('@/assets/demo/avatars/priya.jpg'),
  ananya: require('@/assets/demo/avatars/ananya.jpg'),
  kavya: require('@/assets/demo/avatars/kavya.jpg'),
  mei: require('@/assets/demo/avatars/mei.jpg'),
  yuna: require('@/assets/demo/avatars/yuna.jpg'),
  lin: require('@/assets/demo/avatars/lin.jpg'),
  sofia: require('@/assets/demo/avatars/sofia.jpg'),
  isabela: require('@/assets/demo/avatars/isabela.jpg'),
  valentina: require('@/assets/demo/avatars/valentina.jpg'),
  leila: require('@/assets/demo/avatars/leila.jpg'),
  nour: require('@/assets/demo/avatars/nour.jpg'),
  emma: require('@/assets/demo/avatars/emma.jpg'),
  chloe: require('@/assets/demo/avatars/chloe.jpg'),
  sophie: require('@/assets/demo/avatars/sophie.jpg'),
  arjun: require('@/assets/demo/avatars/arjun.jpg'),
  rohan: require('@/assets/demo/avatars/rohan.jpg'),
  minh: require('@/assets/demo/avatars/minh.jpg'),
  diego: require('@/assets/demo/avatars/diego.jpg'),
  carlos: require('@/assets/demo/avatars/carlos.jpg'),
  liam: require('@/assets/demo/avatars/liam.jpg'),
  luca: require('@/assets/demo/avatars/luca.jpg'),
  omar: require('@/assets/demo/avatars/omar.jpg'),
  noah: require('@/assets/demo/avatars/noah.jpg'),
  hana: require('@/assets/demo/avatars/hana.jpg'),
  lucia: require('@/assets/demo/avatars/lucia.jpg'),
  mateo: require('@/assets/demo/avatars/mateo.jpg'),
  jia: require('@/assets/demo/avatars/jia.jpg'),
  zoe: require('@/assets/demo/avatars/zoe.jpg'),
  nina: require('@/assets/demo/avatars/nina.jpg'),
};

export const photos = {
  abena: require('@/assets/demo/photos/abena.jpg'),
  adaeze: require('@/assets/demo/photos/adaeze.jpg'),
  aisha: require('@/assets/demo/photos/aisha.jpg'),
  amara: require('@/assets/demo/photos/amara.jpg'),
  besties: require('@/assets/demo/photos/besties.jpg'),
  boys: require('@/assets/demo/photos/boys.jpg'),
  chidi: require('@/assets/demo/photos/chidi.jpg'),
  efua: require('@/assets/demo/photos/efua.jpg'),
  emeka: require('@/assets/demo/photos/emeka.jpg'),
  fatou: require('@/assets/demo/photos/fatou.jpg'),
  grace: require('@/assets/demo/photos/grace.jpg'),
  halima: require('@/assets/demo/photos/halima.jpg'),
  imani: require('@/assets/demo/photos/imani.jpg'),
  jabari: require('@/assets/demo/photos/jabari.jpg'),
  kofi: require('@/assets/demo/photos/kofi.jpg'),
  kojo: require('@/assets/demo/photos/kojo.jpg'),
  kwame: require('@/assets/demo/photos/kwame.jpg'),
  mariam: require('@/assets/demo/photos/mariam.jpg'),
  naledi: require('@/assets/demo/photos/naledi.jpg'),
  ngozi: require('@/assets/demo/photos/ngozi.jpg'),
  nkechi: require('@/assets/demo/photos/nkechi.jpg'),
  olu: require('@/assets/demo/photos/olu.jpg'),
  sade: require('@/assets/demo/photos/sade.jpg'),
  segun: require('@/assets/demo/photos/segun.jpg'),
  squad: require('@/assets/demo/photos/squad.jpg'),
  thandi: require('@/assets/demo/photos/thandi.jpg'),
  titi: require('@/assets/demo/photos/titi.jpg'),
  tolu: require('@/assets/demo/photos/tolu.jpg'),
  wanjiru: require('@/assets/demo/photos/wanjiru.jpg'),
  yemi: require('@/assets/demo/photos/yemi.jpg'),
  zainab: require('@/assets/demo/photos/zainab.jpg'),
  // The worldwide cast (see assets/demo/CREDITS.md).
  priya: require('@/assets/demo/photos/priya.jpg'),
  ananya: require('@/assets/demo/photos/ananya.jpg'),
  kavya: require('@/assets/demo/photos/kavya.jpg'),
  mei: require('@/assets/demo/photos/mei.jpg'),
  yuna: require('@/assets/demo/photos/yuna.jpg'),
  lin: require('@/assets/demo/photos/lin.jpg'),
  sofia: require('@/assets/demo/photos/sofia.jpg'),
  isabela: require('@/assets/demo/photos/isabela.jpg'),
  valentina: require('@/assets/demo/photos/valentina.jpg'),
  leila: require('@/assets/demo/photos/leila.jpg'),
  nour: require('@/assets/demo/photos/nour.jpg'),
  emma: require('@/assets/demo/photos/emma.jpg'),
  chloe: require('@/assets/demo/photos/chloe.jpg'),
  sophie: require('@/assets/demo/photos/sophie.jpg'),
  arjun: require('@/assets/demo/photos/arjun.jpg'),
  rohan: require('@/assets/demo/photos/rohan.jpg'),
  minh: require('@/assets/demo/photos/minh.jpg'),
  diego: require('@/assets/demo/photos/diego.jpg'),
  carlos: require('@/assets/demo/photos/carlos.jpg'),
  liam: require('@/assets/demo/photos/liam.jpg'),
  luca: require('@/assets/demo/photos/luca.jpg'),
  omar: require('@/assets/demo/photos/omar.jpg'),
  noah: require('@/assets/demo/photos/noah.jpg'),
  friends: require('@/assets/demo/photos/friends.jpg'),
  trio: require('@/assets/demo/photos/trio.jpg'),
  girls: require('@/assets/demo/photos/girls.jpg'),
  golden: require('@/assets/demo/photos/golden.jpg'),
  crew: require('@/assets/demo/photos/crew.jpg'),
};

export type Clip = { video: number; poster: number };

export const clips = {
  amaLive: { video: require('@/assets/demo/videos/ama-live.mp4'), poster: require('@/assets/demo/posters/ama-live.jpg') },
  amaKisses: { video: require('@/assets/demo/videos/ama-kisses.mp4'), poster: require('@/assets/demo/posters/ama-kisses.jpg') },
  amaDance: { video: require('@/assets/demo/videos/ama-dance.mp4'), poster: require('@/assets/demo/posters/ama-dance.jpg') },
  amaLaugh: { video: require('@/assets/demo/videos/ama-laugh.mp4'), poster: require('@/assets/demo/posters/ama-laugh.jpg') },
  amaPhone: { video: require('@/assets/demo/videos/ama-phone.mp4'), poster: require('@/assets/demo/posters/ama-phone.jpg') },
  amaCouch: { video: require('@/assets/demo/videos/ama-couch.mp4'), poster: require('@/assets/demo/posters/ama-couch.jpg') },
  tundeLive: { video: require('@/assets/demo/videos/tunde-live.mp4'), poster: require('@/assets/demo/posters/tunde-live.jpg') },
  leratoDance: { video: require('@/assets/demo/videos/lerato-dance.mp4'), poster: require('@/assets/demo/posters/lerato-dance.jpg') },
  bisiWalk: { video: require('@/assets/demo/videos/bisi-walk.mp4'), poster: require('@/assets/demo/posters/bisi-walk.jpg') },
  hanaLive: { video: require('@/assets/demo/videos/hana-live.mp4'), poster: require('@/assets/demo/posters/hana-live.jpg') },
  luciaLive: { video: require('@/assets/demo/videos/lucia-live.mp4'), poster: require('@/assets/demo/posters/lucia-live.jpg') },
  mateoLive: { video: require('@/assets/demo/videos/mateo-live.mp4'), poster: require('@/assets/demo/posters/mateo-live.jpg') },
  jiaDance: { video: require('@/assets/demo/videos/jia-dance.mp4'), poster: require('@/assets/demo/posters/jia-dance.jpg') },
  zoeDance: { video: require('@/assets/demo/videos/zoe-dance.mp4'), poster: require('@/assets/demo/posters/zoe-dance.jpg') },
  ninaNight: { video: require('@/assets/demo/videos/nina-night.mp4'), poster: require('@/assets/demo/posters/nina-night.jpg') },
} satisfies Record<string, Clip>;

/* ---------- people ---------- */

export type Person = {
  id: string;
  name: string;
  initial: string;
  avatar?: number | string;
  photo?: number | string;
  verified?: boolean;
  city?: string;
  job?: string;
  nationality?: string;
  followers?: string;
};

type PersonSeed = Omit<Person, 'id' | 'initial' | 'avatar' | 'photo'> & { avatarKey?: keyof typeof avatar };

const seeds: Record<string, PersonSeed> = {
  ama: { name: 'Ama', verified: true, city: 'Accra', job: 'Lifestyle creator', nationality: 'Ghanaian', followers: '48.2K' },
  tunde: { name: 'Tunde', verified: true, city: 'Lagos', job: 'Comedian', nationality: 'Nigerian', followers: '120K' },
  lerato: { name: 'Lerato', city: 'Johannesburg', job: 'Dancer', nationality: 'South African', followers: '9.8K' },
  bisi: { name: 'Bisi', city: 'Lagos', job: 'Travel vlogger', nationality: 'Nigerian', followers: '15.1K' },
  tolu: { name: 'Tolu', verified: true, city: 'Lagos', job: 'Singer', nationality: 'Nigerian', followers: '61K' },
  adaeze: { name: 'Adaeze', verified: true, city: 'Enugu', job: 'Makeup artist', nationality: 'Nigerian', followers: '33K' },
  zainab: { name: 'Zainab', verified: true, city: 'Abuja', job: 'Fashion designer', nationality: 'Nigerian', followers: '27K' },
  wanjiru: { name: 'Wanjiru', city: 'Nairobi', job: 'Nurse, sings on weekends', nationality: 'Kenyan', followers: '4.2K' },
  thandi: { name: 'Thandi', verified: true, city: 'Johannesburg', job: 'Dancer', nationality: 'South African', followers: '18K' },
  fatou: { name: 'Fatou', city: 'Dakar', job: 'Photographer', nationality: 'Senegalese', followers: '7.5K' },
  amara: { name: 'DJ Amara', verified: true, city: 'Accra', job: 'DJ', nationality: 'Ghanaian', followers: '52K' },
  efua: { name: 'Efua', city: 'Kumasi', job: 'Student', nationality: 'Ghanaian', followers: '1.9K' },
  ngozi: { name: 'Ngozi', city: 'Port Harcourt', job: 'Baker', nationality: 'Nigerian', followers: '3.3K' },
  aisha: { name: 'Aisha', city: 'Kano', job: 'Poet', nationality: 'Nigerian', followers: '2.6K' },
  nkechi: { name: 'Nkechi Obi', verified: true, city: 'Lagos', job: 'Content creator', nationality: 'Nigerian', followers: '12.4K' },
  yemi: { name: 'Yemi', city: 'Lagos', job: 'Podcaster', nationality: 'Nigerian', followers: '21K' },
  imani: { name: 'Imani', city: 'Dar es Salaam', job: 'Hair stylist', nationality: 'Tanzanian', followers: '5.7K' },
  grace: { name: 'Grace', city: 'Kampala', job: 'Software developer', nationality: 'Ugandan', followers: '3.1K' },
  abena: { name: 'Abena', city: 'Accra', job: 'Radio presenter', nationality: 'Ghanaian', followers: '14K' },
  halima: { name: 'Halima', city: 'Kigali', job: 'Artist', nationality: 'Rwandan', followers: '2.2K' },
  sade: { name: 'Sade', verified: true, city: 'Lagos', job: 'Model', nationality: 'Nigerian', followers: '88K' },
  naledi: { name: 'Naledi', city: 'Cape Town', job: 'Chef', nationality: 'South African', followers: '6.4K' },
  mariam: { name: 'Mariam', city: 'Addis Ababa', job: 'Life coach', nationality: 'Ethiopian', followers: '8.9K' },
  titi: { name: 'Auntie Titi', city: 'Ibadan', job: 'Home cook', nationality: 'Nigerian', followers: '40K' },
  kofi: { name: 'Kofi', city: 'Accra', job: 'Footballer', nationality: 'Ghanaian', followers: '11K' },
  chidi: { name: 'Chidi', city: 'Lagos', job: 'Gamer', nationality: 'Nigerian', followers: '19K' },
  kwame: { name: 'Kwame', city: 'Accra', job: 'Photographer', nationality: 'Ghanaian', followers: '6.1K' },
  emeka: { name: 'Emeka', city: 'Owerri', job: 'Sports analyst', nationality: 'Nigerian', followers: '9.4K' },
  segun: { name: 'Segun', city: 'Lagos', job: 'Lawyer', nationality: 'Nigerian', followers: '2.8K' },
  jabari: { name: 'Jabari', city: 'Nairobi', job: 'Rapper', nationality: 'Kenyan', followers: '23K' },
  olu: { name: 'Olu', city: 'Abeokuta', job: 'Barber', nationality: 'Nigerian', followers: '5.2K' },
  kojo: { name: 'Kojo', city: 'Cape Coast', job: 'Tour guide', nationality: 'Ghanaian', followers: '3.6K' },
};

export const people: Record<string, Person> = Object.fromEntries(
  Object.entries(seeds).map(([id, s]) => [
    id,
    {
      ...s,
      id,
      initial: s.name.replace('DJ ', '').replace('Auntie ', '')[0],
      avatar: avatar[id as keyof typeof avatar],
      photo: photos[id as keyof typeof photos],
    },
  ]),
);

const P = (id: string) => people[id];

/** The signed-in demo user. */
/** The player in the demo games: the signed-in person once known (see setGamePlayer). */
export const me: Person = { ...P('nkechi'), id: 'me', name: 'You', initial: 'Y' };
const guestPlayer = { ...me };

/** Games are still demo: they show the real person's name and photo, playing bots. */
export function setGamePlayer(p: { name: string; initial: string; avatar?: string | null } | null) {
  Object.assign(me, p ? { name: p.name.split(' ')[0], initial: p.initial, avatar: p.avatar ?? guestPlayer.avatar } : guestPlayer);
}

/* ---------- lives ---------- */

export type Live = {
  id: string;
  kind: 'group' | 'solo';
  host: Person;
  title?: string;
  viewers: string;
  /** Group lives: a featured image instead of the host's photo. */
  image?: number;
  /** A looping clip that stands in for the live video. */
  clip?: Clip;
  guests?: Person[];
  /** Set when the live is happening inside a house. */
  house?: string;
  category: string;
  distance?: string;
  isNew?: boolean;
  following?: boolean;
  gifts: string;
};

export const lives: Live[] = [
  { id: 'friday-jam', kind: 'group', host: P('tolu'), title: 'Friday Night Jam', viewers: '2.4K', image: scenes.stage, guests: [P('adaeze'), P('kofi'), P('zainab'), P('fatou'), P('chidi')], category: 'Music', following: true, gifts: '12.4K' },
  { id: 'ama', kind: 'solo', host: P('ama'), title: 'Morning gist with Ama', viewers: '3.1K', clip: clips.amaLive, category: 'Chat', following: true, gifts: '8.2K' },
  { id: 'tunde', kind: 'solo', host: P('tunde'), title: 'Comedy hour', viewers: '4.8K', clip: clips.tundeLive, category: 'Comedy', gifts: '21K' },
  { id: 'girls-night', kind: 'group', host: P('yemi'), title: "Girls' night in", viewers: '1.6K', image: photos.besties, guests: [P('imani'), P('ngozi'), P('abena')], category: 'Talk show', following: true, gifts: '5.9K' },
  { id: 'lerato', kind: 'solo', host: P('lerato'), title: 'Dance practice', viewers: '1.2K', clip: clips.leratoDance, category: 'Dance', isNew: true, gifts: '2.1K' },
  { id: 'zainab', kind: 'solo', host: P('zainab'), title: 'Styling my new collection', viewers: '2.0K', distance: '~3 km away', category: 'Fashion', gifts: '6.7K' },
  { id: 'afrobeats-party', kind: 'group', host: P('amara'), title: 'Afrobeats Listening Party', viewers: '1.8K', image: scenes.blueRoom, guests: [P('chidi'), P('wanjiru'), P('thandi'), P('segun')], house: 'afrobeats-heads', category: 'Music', gifts: '9.3K' },
  { id: 'bisi', kind: 'solo', host: P('bisi'), title: 'Walking through Lagos', viewers: '690', clip: clips.bisiWalk, distance: '~5 km away', category: 'Travel', isNew: true, gifts: '1.1K' },
  { id: 'sade', kind: 'solo', host: P('sade'), title: 'Ask me anything', viewers: '5.6K', category: 'Chat', following: true, gifts: '30K' },
  { id: 'football-banter', kind: 'group', host: P('emeka'), title: 'Football banter', viewers: '960', image: photos.squad, guests: [P('kojo'), P('olu'), P('jabari')], category: 'Sports', gifts: '3.4K' },
  { id: 'wanjiru', kind: 'solo', host: P('wanjiru'), title: 'Sunday songs', viewers: '530', category: 'Music', isNew: true, gifts: '780' },
  { id: 'thandi', kind: 'solo', host: P('thandi'), title: 'Amapiano steps', viewers: '410', category: 'Dance', gifts: '1.4K' },
  { id: 'titi', kind: 'solo', host: P('titi'), title: 'Cooking jollof live', viewers: '2.2K', distance: '~8 km away', category: 'Food', gifts: '4.0K' },
  { id: 'chidi', kind: 'solo', host: P('chidi'), title: 'Whot tournament', viewers: '299', category: 'Games', distance: '~5 km away', gifts: '920' },
];

/**
 * What a live tile is called: the house name for a house live, otherwise the
 * live's title, falling back to the host's name.
 */
export function liveTitle(live: Live): string {
  if (live.house) return houseById(live.house).name;
  return live.title ?? live.host.name;
}

export const liveTabs = ['Popular', 'Following', 'Nearby', 'Group', 'New'] as const;
export type LiveTab = (typeof liveTabs)[number];

export function livesFor(tab: LiveTab): Live[] {
  switch (tab) {
    case 'Following':
      return lives.filter((l) => l.following);
    case 'Nearby':
      return lives.filter((l) => l.distance);
    case 'Group':
      return lives.filter((l) => l.kind === 'group');
    case 'New':
      return lives.filter((l) => l.isNew);
    default:
      return lives;
  }
}

/* ---------- live chat ---------- */

export type ChatMessage = { id: string; kind: 'chat' | 'gift' | 'system' | 'join'; name?: string; avatar?: number; text: string };

export const sampleChat: ChatMessage[] = [
  { id: 'c1', kind: 'system', text: 'Welcome to the live. Be kind and keep it fun.' },
  { id: 'c2', kind: 'chat', name: 'Efua', avatar: avatar.efua, text: 'this is too good' },
  { id: 'c3', kind: 'gift', name: 'Chidi', avatar: avatar.chidi, text: 'sent 5 Microphones' },
  { id: 'c4', kind: 'chat', name: 'Segun', avatar: avatar.segun, text: 'do the slow one next' },
  { id: 'c5', kind: 'join', name: 'Wanjiru', text: 'joined' },
];

/** Messages that trickle in while a live is open, so the room feels busy. */
export const incomingChat: Omit<ChatMessage, 'id'>[] = [
  { kind: 'chat', name: 'Halima', avatar: avatar.halima, text: 'watching from Kigali' },
  { kind: 'chat', name: 'Kojo', avatar: avatar.kojo, text: 'who else is here from Cape Coast' },
  { kind: 'gift', name: 'Sade', avatar: avatar.sade, text: 'sent a Crown' },
  { kind: 'chat', name: 'Grace', avatar: avatar.grace, text: 'the vibes tonight' },
  { kind: 'join', name: 'Naledi', text: 'joined' },
  { kind: 'chat', name: 'Olu', avatar: avatar.olu, text: 'shout out to Abeokuta' },
  { kind: 'gift', name: 'Jabari', avatar: avatar.jabari, text: 'sent 10 Roses' },
  { kind: 'chat', name: 'Mariam', avatar: avatar.mariam, text: 'first time here, love it' },
  { kind: 'chat', name: 'Aisha', avatar: avatar.aisha, text: 'can I join the stage?' },
  { kind: 'join', name: 'Kwame', text: 'joined' },
  { kind: 'gift', name: 'Abena', avatar: avatar.abena, text: 'sent a Microphone' },
  { kind: 'chat', name: 'Imani', avatar: avatar.imani, text: 'hahaha stop' },
];

export const topGifters = [P('sade'), P('chidi'), P('jabari')];

/* ---------- gifts ---------- */

export const gifts = [
  { id: 'rose', name: 'Rose', coins: 1 },
  { id: 'clap', name: 'Applause', coins: 5 },
  { id: 'mic', name: 'Microphone', coins: 20 },
  { id: 'fire', name: 'Fire', coins: 50 },
  { id: 'crown', name: 'Crown', coins: 199 },
  { id: 'rocket', name: 'Rocket', coins: 999 },
];

/* ---------- games ---------- */

export const gameModes = ['Cozy', 'With friends', 'Vs computer', 'In lives'] as const;
export type GameMode = (typeof gameModes)[number];

/** What kind of game it is: the Games page groups by these. */
export const gameCategories = ['All', 'Board', 'Cards', 'Sports', 'Party', 'Cozy'] as const;
export type GameCategory = (typeof gameCategories)[number];
export const categoryInfo: Record<Exclude<GameCategory, 'All'>, { title: string; note: string }> = {
  Board: { title: 'Board games', note: 'Race, capture and checkmate.' },
  Cards: { title: 'Card games', note: 'Match, block and finish first.' },
  Sports: { title: 'Sports', note: 'Quick rounds, big moments.' },
  Party: { title: 'Party games', note: 'Best with a full live room.' },
  Cozy: { title: 'Chill and go live', note: 'Relaxed solo games. Go live while you play and let people drop in, chat and send gifts.' },
};

export type Game = {
  id: string;
  name: string;
  icon: IconName;
  players: string;
  mode: GameMode;
  category: Exclude<GameCategory, 'All'>;
  playing?: string;
  friends?: Person[];
  comingSoon?: boolean;
  /** Relaxed solo games you can stream while you play; viewers drop in, chat, gift and help out. */
  playOnLive?: boolean;
};

export const games: Game[] = [
  { id: 'ludo', name: 'Ludo', icon: 'dice', players: '2–4 players', mode: 'With friends', category: 'Board', playing: '18K', friends: [P('kofi'), P('efua')] },
  { id: 'whot', name: 'Whot', icon: 'cards', players: '2–6 players', mode: 'With friends', category: 'Cards', playing: '9.2K', friends: [P('chidi')] },
  { id: 'chess', name: 'Chess', icon: 'games', players: '2 players', mode: 'With friends', category: 'Board', playing: '4.1K' },
  { id: 'checkers', name: 'Checkers', icon: 'games', players: '2 players', mode: 'With friends', category: 'Board', playing: '2.9K' },
  { id: 'penalty', name: 'Penalty Shootout', icon: 'bolt', players: '2 players', mode: 'With friends', category: 'Sports', playing: '7.8K' },
  { id: 'basketball', name: 'Basketball Shootout', icon: 'bolt', players: '1–4 players', mode: 'With friends', category: 'Sports', playing: '6.1K' },
  { id: 'bowling', name: 'Bowling', icon: 'bolt', players: '1–4 players', mode: 'With friends', category: 'Sports', playing: '4.8K' },
  { id: 'golf', name: 'Mini Golf', icon: 'bolt', players: '1–4 players', mode: 'With friends', category: 'Sports', playing: '3.9K' },
  { id: 'pool', name: 'Pool', icon: 'bolt', players: '2 players', mode: 'With friends', category: 'Sports', playing: '7.4K' },
  { id: 'snakes', name: 'Snakes & Ladders', icon: 'dice', players: '2–4 players', mode: 'With friends', category: 'Board', playing: '5.4K' },
  { id: 'draw', name: 'Draw & Guess', icon: 'pencil', players: '3–8 players', mode: 'With friends', category: 'Party', playing: '2.7K', friends: [P('halima')] },
  { id: 'truth-dare', name: 'Truth or Dare', icon: 'flame', players: 'Host picks, room votes', mode: 'In lives', category: 'Party', playing: '6.5K' },
  { id: 'trivia', name: 'Trivia Clash', icon: 'question', players: 'Whole live room', mode: 'In lives', category: 'Party', playing: '3.2K' },
  { id: 'garden', name: 'Bloom Garden', icon: 'sparkle', players: 'Solo · play on live', mode: 'Cozy', category: 'Cozy', comingSoon: true, playOnLive: true },
  { id: 'glam', name: 'Glam Studio', icon: 'sparkle', players: 'Solo · play on live', mode: 'Cozy', category: 'Cozy', comingSoon: true, playOnLive: true },
  { id: 'harvest', name: 'Harvest Patch', icon: 'sparkle', players: 'Solo · play on live', mode: 'Cozy', category: 'Cozy', comingSoon: true, playOnLive: true },
];

export const gameInvites = [
  { id: 'i1', from: P('kofi'), game: 'Ludo', gameId: 'ludo', note: 'Room of 4 · 2 spots left' },
  { id: 'i2', from: P('efua'), game: 'Draw & Guess', gameId: 'draw', note: 'Starts in 5 min' },
];

export const gameRooms = [
  { id: 'chidi', gameId: 'whot', title: 'Whot tournament · Chidi', watching: '299', thumb: photos.chidi },
  { id: 'afrobeats-party', gameId: 'trivia', title: 'Trivia Clash · DJ Amara', watching: '1.8K', thumb: scenes.blueRoom },
  { id: 'girls-night', gameId: 'truth-dare', title: "Truth or Dare · Girls' night in", watching: '1.6K', thumb: photos.besties },
];

export const leaderboard = [
  { person: P('chidi'), score: '12,840', game: 'Whot', gameId: 'whot' },
  { person: P('efua'), score: '11,205', game: 'Trivia Clash', gameId: 'trivia' },
  { person: P('jabari'), score: '9,960', game: 'Draw & Guess', gameId: 'draw' },
  { person: P('kofi'), score: '8,410', game: 'Ludo', gameId: 'ludo' },
];

/* ---------- events ---------- */

export const eventFilters = ['All', 'Online', 'Offline', 'Free', 'Paid', 'This week'] as const;
export type EventFilter = (typeof eventFilters)[number];

export type YapEvent = {
  id: string;
  title: string;
  when: string;
  day: string;
  date: string;
  online: boolean;
  place: string;
  price?: string;
  coins?: number;
  going: number;
  goingFaces: Person[];
  image: number;
  host: Person;
  thisWeek?: boolean;
};

export const featuredEvent: YapEvent = {
  id: 'glow-up',
  title: 'Glow Up Masterclass',
  when: 'Sat 12 Dec · 6:00 PM WAT',
  day: 'SAT',
  date: '12',
  online: true,
  place: 'Online',
  coins: 500,
  going: 142,
  goingFaces: [P('zainab'), P('sade'), P('imani')],
  image: scenes.mirror,
  host: P('adaeze'),
};

export const events: YapEvent[] = [
  { id: 'comedy', title: 'Comedy Night with Tunde', when: 'Fri 4 Dec · 8 PM', day: 'FRI', date: '4', online: true, place: 'Online · Tunde', coins: 200, going: 830, goingFaces: [P('chidi'), P('yemi'), P('olu')], image: clips.tundeLive.poster, host: P('tunde'), thisWeek: true },
  { id: 'brunch', title: 'Brunch & Banter', when: 'Sat 5 Dec · 11 AM', day: 'SAT', date: '5', online: false, place: 'Victoria Island, Lagos', price: '₦5,000', going: 64, goingFaces: [P('ngozi'), P('abena')], image: photos.besties, host: P('yemi'), thisWeek: true },
  { id: 'watch-party', title: 'Derby Watch Party', when: 'Sun 6 Dec · 5 PM', day: 'SUN', date: '6', online: false, place: 'Osu, Accra', going: 210, goingFaces: [P('kofi'), P('kojo'), P('jabari')], image: photos.squad, host: P('emeka'), thisWeek: true },
  { id: 'afrobeats', title: 'Afrobeats Listening Party', when: 'Sat 12 Dec · 9 PM', day: 'SAT', date: '12', online: true, place: 'Online · DJ Amara', going: 86, goingFaces: [P('thandi'), P('segun')], image: scenes.blueRoom, host: P('amara') },
  { id: 'meetup', title: 'Creator Meetup', when: 'Sat 19 Dec · 2 PM', day: 'SAT', date: '19', online: false, place: 'Osu, Accra', price: 'GH₵ 80', going: 41, goingFaces: [P('kwame'), P('ama')], image: scenes.camera, host: P('kwame') },
  { id: 'hike', title: 'Sunrise Hike', when: 'Sun 20 Dec · 5 AM', day: 'SUN', date: '20', online: false, place: 'Ngong Hills, Nairobi', price: 'KSh 1,500', going: 23, goingFaces: [P('wanjiru'), P('jabari')], image: scenes.mountain, host: P('wanjiru') },
  { id: 'dance-class', title: 'Amapiano Dance Class', when: 'Tue 22 Dec · 6 PM', day: 'TUE', date: '22', online: true, place: 'Online · Lerato', coins: 150, going: 97, goingFaces: [P('thandi'), P('efua')], image: clips.leratoDance.poster, host: P('lerato') },
  { id: 'beach', title: 'Beach Day Out', when: 'Sun 27 Dec · 1 PM', day: 'SUN', date: '27', online: false, place: 'Tarkwa Bay, Lagos', going: 120, goingFaces: [P('fatou'), P('bisi'), P('sade')], image: scenes.beach, host: P('fatou') },
];

export function eventsFor(filter: EventFilter): YapEvent[] {
  switch (filter) {
    case 'Online':
      return events.filter((e) => e.online);
    case 'Offline':
      return events.filter((e) => !e.online);
    case 'Free':
      return events.filter((e) => !e.price && !e.coins);
    case 'Paid':
      return events.filter((e) => e.price || e.coins);
    case 'This week':
      return events.filter((e) => e.thisWeek);
    default:
      return events;
  }
}

/* ---------- stories ---------- */

export type StoryFrame = { image?: number; clip?: Clip; caption?: string; ago: string };
export type Story = { id: string; person: Person; seen: boolean; frames: StoryFrame[] };

export const stories: Story[] = [
  { id: 'ama', person: P('ama'), seen: false, frames: [
    { clip: clips.amaKisses, caption: 'Good morning from Accra', ago: '2h' },
    { clip: clips.amaDance, caption: 'New dance, rate it', ago: '1h' },
    { clip: clips.amaLaugh, ago: '40m' },
  ] },
  { id: 'lerato', person: P('lerato'), seen: false, frames: [{ clip: clips.leratoDance, caption: 'Park sessions', ago: '3h' }] },
  { id: 'bisi', person: P('bisi'), seen: false, frames: [{ clip: clips.bisiWalk, caption: 'Lagos, you are something else', ago: '5h' }] },
  { id: 'yemi', person: P('yemi'), seen: false, frames: [
    { image: photos.yemi, caption: 'City lights', ago: '6h' },
    { image: photos.besties, caption: 'Recording with the girls tonight', ago: '4h' },
  ] },
  { id: 'fatou', person: P('fatou'), seen: false, frames: [{ image: scenes.beach, caption: 'Tarkwa Bay was a whole vibe', ago: '8h' }, { image: photos.fatou, ago: '7h' }] },
  { id: 'adaeze', person: P('adaeze'), seen: true, frames: [{ image: scenes.mirror, caption: 'My makeup station tour', ago: '12h' }, { image: photos.adaeze, caption: 'Full beat done', ago: '11h' }] },
  { id: 'kofi', person: P('kofi'), seen: true, frames: [{ image: photos.kofi, caption: 'Match day', ago: '20h' }] },
  { id: 'thandi', person: P('thandi'), seen: true, frames: [{ image: photos.thandi, caption: 'Rehearsal tonight', ago: '22h' }] },
];

export function storyById(id: string) {
  return stories.find((s) => s.id === id) ?? stories[0];
}

/* ---------- discover ---------- */

export const nearby = [
  { person: P('zainab'), distance: '~2 km' },
  { person: P('sade'), distance: '~3 km' },
  { person: P('kwame'), distance: '~4 km' },
  { person: P('ngozi'), distance: '~5 km' },
  { person: P('olu'), distance: '~6 km' },
];

export type ForYouItem =
  | { kind: 'story'; id: string; storyId: string; title: string; by: Person; image?: number; clip?: Clip; height: number; isNew?: boolean }
  | { kind: 'profile'; id: string; person: Person; followedBy: string };

export const forYou: ForYouItem[] = [
  { kind: 'story', id: 'f1', storyId: 'ama', title: 'Good morning from Accra', by: P('ama'), clip: clips.amaKisses, height: 280, isNew: true },
  { kind: 'story', id: 'f2', storyId: 'fatou', title: 'Tarkwa Bay was a whole vibe', by: P('fatou'), image: scenes.beach, height: 220 },
  { kind: 'profile', id: 'f3', person: P('thandi'), followedBy: 'Followed by Kofi and 3 others' },
  { kind: 'story', id: 'f4', storyId: 'adaeze', title: 'My makeup station tour', by: P('adaeze'), image: scenes.mirror, height: 290 },
  { kind: 'story', id: 'f5', storyId: 'yemi', title: 'Recording with the girls tonight', by: P('yemi'), image: photos.besties, height: 200 },
  { kind: 'story', id: 'f6', storyId: 'lerato', title: 'Park sessions', by: P('lerato'), clip: clips.leratoDance, height: 250, isNew: true },
  { kind: 'profile', id: 'f7', person: P('jabari'), followedBy: 'Followed by Chidi and 12 others' },
  { kind: 'story', id: 'f8', storyId: 'yemi', title: 'City lights', by: P('yemi'), image: photos.yemi, height: 270 },
  { kind: 'story', id: 'f9', storyId: 'bisi', title: 'Lagos, you are something else', by: P('bisi'), clip: clips.bisiWalk, height: 220 },
  { kind: 'story', id: 'f10', storyId: 'kofi', title: 'Match day', by: P('kofi'), image: photos.kofi, height: 240 },
];

/* ---------- messages ---------- */

export type Conversation = {
  id: string;
  person: Person;
  last: string;
  time: string;
  unread?: number;
  /** A host who asks for a gift before strangers can message them. */
  giftToMessage?: number;
  online?: boolean;
};

export const conversations: Conversation[] = [
  { id: 'm1', person: P('ama'), last: 'Thank you for the Crown!! See you tomorrow', time: '2m', unread: 2, online: true },
  { id: 'm2', person: P('efua'), last: 'Ludo rematch tonight?', time: '18m', unread: 1, online: true },
  { id: 'm3', person: P('zainab'), last: 'The green one is available in your size', time: '1h' },
  { id: 'm4', person: P('kofi'), last: 'You: haha that goal was crazy', time: '3h' },
  { id: 'm5', person: P('halima'), last: 'Sent a photo', time: 'Yesterday' },
  { id: 'm6', person: P('yemi'), last: 'Want to come on the podcast next week?', time: 'Yesterday', online: true },
  { id: 'm7', person: P('grace'), last: 'You: thanks for the tip', time: 'Mon' },
];

export const messageRequests = 3;

export const giftToMessageHosts = [
  { person: P('tunde'), coins: 100 },
  { person: P('sade'), coins: 250 },
];

/* ---------- me ---------- */

export const myStats = { followers: '12.4K', following: '318', gifts: '86K' };
export const myMoments = [photos.nkechi, scenes.cafe, scenes.beach, scenes.mirror, scenes.stage, scenes.mountain];
export const profileVisitors = [P('kwame'), P('segun'), P('jabari')];

/* ---------- lookups ---------- */

export function personById(id?: string): Person {
  return (id && people[id]) || people.ama;
}

export function liveFor(personId: string): Live | undefined {
  return lives.find((l) => l.host.id === personId || l.guests?.some((g) => g.id === personId));
}

export function eventById(id?: string): YapEvent {
  return [featuredEvent, ...events].find((e) => e.id === id) ?? featuredEvent;
}

export function gameById(id?: string): Game {
  return games.find((g) => g.id === id) ?? games[0];
}

/* ---------- profiles ---------- */

export type Moment = { image?: number; clip?: Clip };

const bios: Record<string, string> = {
  ama: 'Accra girl, morning gist every weekday at 8. Send a rose if I make you laugh.',
  tunde: 'Comedian. If you no laugh, I go refund your data. Lives every evening.',
  tolu: 'Singer. Friday Night Jam is my church. New single out soon.',
  lerato: 'Amapiano and anything with a beat. Joburg to the world.',
  bisi: 'Showing you Lagos one street at a time.',
  sade: 'Model. AMA every Sunday. Be nice in my comments.',
  zainab: 'Fashion designer. Ready to wear, made in Abuja.',
  adaeze: 'Makeup artist. Glow Up Masterclass on the 12th, get your ticket.',
  amara: 'DJ. Afrobeats listening parties on Saturdays.',
  chidi: 'Whot champion three weeks running. Come and try me.',
  yemi: 'Podcaster. Girls night in every Thursday.',
  titi: 'Auntie Titi. I cook, you watch, we gist.',
  emeka: 'Football talk without the fighting. Mostly.',
  wanjiru: 'Nurse by day, singer on Sundays.',
};

const momentsByPerson: Record<string, Moment[]> = {
  ama: [{ clip: clips.amaLaugh }, { clip: clips.amaDance }, { image: clips.amaPhone.poster }, { clip: clips.amaCouch }, { image: clips.amaKisses.poster }, { image: scenes.beach }],
  tunde: [{ clip: clips.tundeLive }, { image: scenes.stage }, { image: scenes.camera }],
  lerato: [{ clip: clips.leratoDance }, { image: scenes.blueRoom }, { image: scenes.mountain }],
  bisi: [{ clip: clips.bisiWalk }, { image: scenes.beach }, { image: scenes.cafe }],
};

export type Profile = {
  handle: string;
  bio: string;
  following: string;
  likes: string;
  joined: string;
  languages: string;
  moments: Moment[];
  giftToMessage?: number;
};

export function profileFor(p: Person): Profile {
  const fallback: Moment[] = [p.photo, scenes.cafe, scenes.mountain, scenes.blueRoom].filter((x): x is number => !!x).map((image) => ({ image }));
  return {
    handle: `@${p.id}${p.verified ? '' : '.yap'}`,
    bio: bios[p.id] ?? `${p.job ?? 'On YapLive'} from ${p.city ?? 'somewhere lovely'}. Say hi in my lives.`,
    following: p.verified ? '214' : '486',
    likes: p.verified ? '1.2M' : '38K',
    joined: p.verified ? 'Joined March 2025' : 'Joined August 2026',
    languages: p.nationality === 'Nigerian' ? 'English, Pidgin, Yoruba' : p.nationality === 'Ghanaian' ? 'English, Twi' : p.nationality === 'Kenyan' ? 'English, Swahili' : 'English',
    moments: momentsByPerson[p.id] ?? fallback,
    giftToMessage: giftToMessageHosts.find((h) => h.person.id === p.id)?.coins,
  };
}

export const followersList = [P('efua'), P('kofi'), P('halima'), P('segun'), P('wanjiru'), P('jabari'), P('grace'), P('olu'), P('naledi'), P('mariam'), P('kojo'), P('aisha')];
export const followingList = [P('ama'), P('tunde'), P('tolu'), P('sade'), P('zainab'), P('adaeze'), P('amara'), P('yemi'), P('chidi'), P('lerato')];

/* ---------- houses ---------- */

export type HouseAccess = 'free' | 'private' | 'paid';

export type House = {
  id: string;
  name: string;
  cover: number;
  about: string;
  access: HouseAccess;
  /** Paid houses: coins a month. */
  coins?: number;
  members: string;
  faces: Person[];
  host: Person;
  online: number;
  joined?: boolean;
  unread?: number;
  last?: string;
  tags: string[];
};

export const houses: House[] = [
  { id: 'lagos-foodies', name: 'Lagos Foodies', cover: scenes.cafe, about: 'Where to eat in Lagos, recipes, and Saturday food crawls. Hosted by Auntie Titi.', access: 'free', members: '8.4K', faces: [P('titi'), P('ngozi'), P('segun'), P('yemi')], host: P('titi'), online: 142, joined: true, unread: 4, last: "Auntie Titi: who's coming on Saturday?", tags: ['Food', 'Lagos'] },
  { id: 'glow-gang', name: 'Glow Gang', cover: scenes.mirror, about: 'Makeup tips, product drops and weekly tutorials with Adaeze. Members get the masterclass replay.', access: 'paid', coins: 300, members: '1.2K', faces: [P('adaeze'), P('zainab'), P('imani')], host: P('adaeze'), online: 38, joined: true, unread: 12, last: 'Poll: which look for Saturday?', tags: ['Beauty'] },
  { id: 'afrobeats-heads', name: 'Afrobeats Heads', cover: scenes.blueRoom, about: 'New music, hot takes and listening parties every Saturday.', access: 'free', members: '22K', faces: [P('amara'), P('chidi'), P('thandi'), P('jabari')], host: P('amara'), online: 610, joined: true, last: 'DJ Amara: tracklist for Saturday is up', tags: ['Music'] },
  { id: 'ludo-kings', name: 'Ludo Kings', cover: photos.boys, about: 'Tournaments, rematches and trash talk. Weekly prizes in coins.', access: 'free', members: '5.1K', faces: [P('chidi'), P('kofi'), P('efua')], host: P('chidi'), online: 87, joined: true, last: 'Kofi: rematch at 9?', tags: ['Games'] },
  { id: 'creators-circle', name: 'Creators Circle', cover: scenes.camera, about: 'For creators growing on YapLive. Ask to join and tell us what you make.', access: 'private', members: '640', faces: [P('kwame'), P('ama'), P('bisi')], host: P('kwame'), online: 21, tags: ['Creators'] },
  { id: 'naija-banter', name: 'Football Banter', cover: photos.squad, about: 'Match threads, predictions and watch parties.', access: 'free', members: '14K', faces: [P('emeka'), P('kojo'), P('olu')], host: P('emeka'), online: 330, tags: ['Sports'] },
  { id: 'soft-life', name: 'Soft Life Travel', cover: scenes.beach, about: 'Weekend trips, beach days and travel deals across Africa.', access: 'paid', coins: 150, members: '2.3K', faces: [P('bisi'), P('fatou'), P('sade')], host: P('bisi'), online: 44, tags: ['Travel'] },
  { id: 'nairobi-hikers', name: 'Nairobi Hikers', cover: scenes.mountain, about: 'Sunrise hikes around Nairobi. Private so we can share meeting points safely.', access: 'private', members: '390', faces: [P('wanjiru'), P('jabari')], host: P('wanjiru'), online: 9, tags: ['Outdoors'] },
];

export function houseById(id?: string): House {
  return houses.find((h) => h.id === id) ?? houses[0];
}

export type HousePost =
  | { id: string; kind: 'text'; by: Person; text: string; time: string; mine?: boolean }
  | { id: string; kind: 'photo'; by: Person; image: number; text?: string; time: string }
  | { id: string; kind: 'poll'; by: Person; question: string; options: { label: string; votes: number }[]; closes: string; time: string }
  | { id: string; kind: 'system'; text: string };

export function housePostsFor(h: House): HousePost[] {
  const [a, b, c] = [h.faces[1] ?? P('efua'), h.faces[2] ?? P('kofi'), h.faces[3] ?? P('grace')];
  return [
    { id: 'p0', kind: 'system', text: `Welcome to ${h.name}. Be kind, no spam, no selling without asking ${h.host.name}.` },
    { id: 'p1', kind: 'text', by: h.host, text: h.id === 'lagos-foodies' ? 'Food crawl this Saturday: Yaba to Surulere, 4 spots. Who is coming?' : `Good morning ${h.name}! What are we talking about today?`, time: '9:02 AM' },
    { id: 'p2', kind: 'text', by: a, text: 'Count me in 🙋🏾‍♀️', time: '9:05 AM' },
    { id: 'p3', kind: 'photo', by: b, image: h.cover, text: 'From last week', time: '9:11 AM' },
    {
      id: 'p4',
      kind: 'poll',
      by: h.host,
      question: h.id === 'glow-gang' ? 'Which look for Saturday?' : 'What should we do next?',
      options: h.id === 'glow-gang'
        ? [{ label: 'Soft glam', votes: 64 }, { label: 'Bold lip', votes: 41 }, { label: 'No-makeup makeup', votes: 23 }]
        : [{ label: 'Group live on Friday', votes: 52 }, { label: 'Meet up in person', votes: 31 }, { label: 'Games night', votes: 18 }],
      closes: 'Closes in 2 days',
      time: '9:20 AM',
    },
    { id: 'p5', kind: 'text', by: c, text: 'Games night please, Ludo Kings vs everyone 😂', time: '9:31 AM' },
    { id: 'p6', kind: 'text', by: a, text: 'Saturday works for me', time: '9:40 AM' },
  ];
}

/* ---------- notifications ---------- */

export type Notice = {
  id: string;
  kind: 'live' | 'follow' | 'gift' | 'event' | 'game' | 'house' | 'visit' | 'mention';
  person?: Person;
  text: string;
  time: string;
  image?: number;
  unread?: boolean;
  /** Where tapping goes. */
  to?: { live?: string; user?: string; event?: string; game?: string; house?: string };
  day: 'Today' | 'Yesterday' | 'This week';
};

export const notices: Notice[] = [
  { id: 'n1', kind: 'live', person: P('tolu'), text: 'is live: Friday Night Jam', time: '2m', image: scenes.stage, unread: true, to: { live: 'friday-jam' }, day: 'Today' },
  { id: 'n2', kind: 'gift', person: P('sade'), text: 'sent you a Crown in your live', time: '1h', unread: true, to: { user: 'sade' }, day: 'Today' },
  { id: 'n3', kind: 'follow', person: P('jabari'), text: 'started following you', time: '2h', unread: true, to: { user: 'jabari' }, day: 'Today' },
  { id: 'n4', kind: 'game', person: P('kofi'), text: 'invited you to Ludo · 2 spots left', time: '3h', to: { game: 'ludo' }, day: 'Today' },
  { id: 'n5', kind: 'house', person: P('titi'), text: 'posted in Lagos Foodies: who’s coming on Saturday?', time: '4h', to: { house: 'lagos-foodies' }, day: 'Today' },
  { id: 'n6', kind: 'event', person: P('tunde'), text: 'Comedy Night with Tunde starts tomorrow at 8 PM', time: '6h', image: clips.tundeLive.poster, to: { event: 'comedy' }, day: 'Today' },
  { id: 'n7', kind: 'visit', text: '5 people viewed your profile', time: '1d', day: 'Yesterday' },
  { id: 'n8', kind: 'mention', person: P('yemi'), text: 'mentioned you: “@nkechi.vibes come on the podcast!”', time: '1d', to: { user: 'yemi' }, day: 'Yesterday' },
  { id: 'n9', kind: 'follow', person: P('grace'), text: 'started following you', time: '1d', to: { user: 'grace' }, day: 'Yesterday' },
  { id: 'n10', kind: 'gift', person: P('chidi'), text: 'sent you 5 Microphones', time: '3d', to: { user: 'chidi' }, day: 'This week' },
  { id: 'n11', kind: 'event', person: P('adaeze'), text: 'Your ticket for Glow Up Masterclass is confirmed', time: '4d', image: scenes.mirror, to: { event: 'glow-up' }, day: 'This week' },
];

/* ---------- search ---------- */

export const recentSearches = ['Ama', 'Afrobeats', 'Lagos Foodies', 'Ludo'];
export const trendingTags = ['#FridayJam', '#Amapiano', '#LagosFood', '#DerbyDay', '#GlowUp', '#WhotTournament', '#SundaySongs'];
export const searchScopes = ['Top', 'People', 'Lives', 'Events', 'Houses', 'Games'] as const;
export type SearchScope = (typeof searchScopes)[number];

const has = (q: string, ...fields: (string | undefined)[]) => fields.some((f) => f?.toLowerCase().includes(q));

export function searchAll(query: string) {
  const q = query.trim().toLowerCase().replace(/^#/, '');
  return {
    people: Object.values(people).filter((p) => p.id !== me.id && has(q, p.name, p.job, p.city, p.nationality)),
    lives: lives.filter((l) => has(q, l.title, l.host.name, l.category)),
    events: events.filter((e) => has(q, e.title, e.place, e.host.name)),
    houses: houses.filter((h) => has(q, h.name, h.about, ...h.tags)),
    games: games.filter((g) => has(q, g.name, g.mode, g.category)),
  };
}

/* ---------- nearby ---------- */

export const nearbyAll = [
  ...nearby,
  { person: P('segun'), distance: '~6 km' },
  { person: P('titi'), distance: '~8 km' },
  { person: P('chidi'), distance: '~5 km' },
  { person: P('bisi'), distance: '~5 km' },
  { person: P('yemi'), distance: '~9 km' },
  { person: P('tolu'), distance: '~11 km' },
];

/* ---------- direct messages ---------- */

export type DM = { id: string; mine?: boolean; text?: string; time: string; gift?: { name: string; coins: number }; image?: number; day?: string };

const threads: Record<string, DM[]> = {
  ama: [
    { id: 'd0', day: 'Yesterday', time: '9:14 PM', mine: true, gift: { name: 'Crown', coins: 199 } },
    { id: 'd1', time: '9:15 PM', mine: true, text: 'Your live today was too sweet 😂' },
    { id: 'd2', day: 'Today', time: '8:02 AM', text: 'Ahh Nkechi!! Thank you for the Crown 👑' },
    { id: 'd3', time: '8:02 AM', image: clips.amaPhone.poster },
    { id: 'd4', time: '8:03 AM', text: 'Thank you for the Crown!! See you tomorrow' },
  ],
  efua: [
    { id: 'd1', day: 'Today', time: '7:40 PM', text: 'You know you were lucky last night' },
    { id: 'd2', time: '7:41 PM', mine: true, text: 'Lucky?? I won fair and square' },
    { id: 'd3', time: '7:52 PM', text: 'Ludo rematch tonight?' },
  ],
};

export function threadFor(c: Conversation): DM[] {
  return (
    threads[c.person.id] ?? [
      { id: 'd1', day: 'Earlier', time: '10:20 AM', mine: true, text: `Hi ${c.person.name}! Loved your last live` },
      { id: 'd2', time: '10:34 AM', text: 'Thank you 🙏🏾 glad you enjoyed it' },
      { id: 'd3', time: c.time, text: c.last.replace(/^You: /, '') , mine: c.last.startsWith('You: ') },
    ]
  );
}

export function conversationById(id?: string): Conversation {
  return conversations.find((c) => c.id === id || c.person.id === id) ?? conversations[0];
}

export const requestList = [
  { person: P('jabari'), text: 'Yo! Can we do a collab live this weekend?', time: '1h' },
  { person: P('naledi'), text: 'Hi, I loved your jollof video. Recipe please?', time: '5h' },
  { person: P('olu'), text: 'Hello 👋🏾', time: '2d' },
];

/* ---------- wallet ---------- */

export const coinPacks = [
  { coins: 100, price: '₦1,500' },
  { coins: 300, price: '₦4,200' },
  { coins: 600, price: '₦8,000', bonus: 30 },
  { coins: 1200, price: '₦15,500', bonus: 100, popular: true },
  { coins: 3000, price: '₦37,000', bonus: 300 },
  { coins: 6000, price: '₦72,000', bonus: 800 },
];

export const transactions = [
  { id: 't1', label: 'Gift to Ama · Crown', amount: -199, time: 'Yesterday' },
  { id: 't2', label: 'Gifts in your live', amount: +1840, time: 'Yesterday' },
  { id: 't3', label: 'Top up', amount: +1200, time: 'Mon' },
  { id: 't4', label: 'Ticket · Glow Up Masterclass', amount: -500, time: 'Sun' },
  { id: 't5', label: 'Glow Gang membership', amount: -300, time: '1 Dec' },
  { id: 't6', label: 'Trivia Clash prize', amount: +150, time: '29 Nov' },
];

/* ---------- tickets ---------- */

export const myTickets = [
  { event: featuredEvent, code: 'YY-4821-GLW', status: 'Confirmed' },
  { event: events[1], code: 'YY-1093-BRN', status: 'Confirmed' },
];

/* ---------- premium ---------- */

export const premiumPerks: { icon: IconName; title: string; note: string }[] = [
  { icon: 'eye', title: 'See who viewed your profile', note: 'Names and times for the last 90 days' },
  { icon: 'chat', title: 'Message people you follow back', note: 'No gift needed when they follow you too' },
  { icon: 'star', title: 'Premium badge', note: 'A small star next to your name' },
  { icon: 'lock', title: 'Browse privately', note: 'Visit profiles without showing up in their visitors' },
  { icon: 'gift', title: '200 bonus coins every month', note: 'Added on the day you renew' },
  { icon: 'sparkle', title: 'No ads', note: 'No ads while scrolling or watching lives' },
];

export const visitorsList = [
  { person: P('kwame'), time: '12m ago', via: 'From Discover' },
  { person: P('segun'), time: '1h ago', via: 'From your live' },
  { person: P('jabari'), time: '3h ago', via: 'From search' },
  { person: P('grace'), time: '5h ago', via: 'From Lagos Foodies' },
  { person: P('kojo'), time: 'Yesterday', via: 'From Discover' },
  { person: P('naledi'), time: 'Yesterday', via: 'From your story' },
  { person: P('olu'), time: '2 days ago', via: 'Nearby' },
];

/* ---------- host's own live ---------- */

export const stageRequests = [P('efua'), P('halima'), P('kojo')];

/* ---------- details ---------- */

export const eventAbout: Record<string, string> = {
  'glow-up': 'A live, step by step session on soft glam for photos and video. Bring your kit, ask questions as we go, and get the replay for 7 days.',
  comedy: 'Tunde and two guests, one hour of jokes, and the room picks the last bit. Gifts go to the performers.',
  brunch: 'Small brunch with Yemi and friends. Food is included. Bring a friend, the table is long.',
  'watch-party': 'Big screen, loud room, good food. Wear your colours. Free to come, food and drinks on you.',
};

export const gameAbout: Record<string, string> = {
  ludo: 'Roll, race your four pieces home and knock friends off the board. Play 1 on 1, a room of 4, or against the computer.',
  whot: 'The classic card game. Match the shape or the number, call “last card”, and finish first.',
  draw: 'One person draws, everyone else guesses. Points for fast guesses and good drawings.',
  'truth-dare': 'The host picks, the room votes on the dare. Keep it fun and keep it kind.',
  trivia: 'Eight questions, fifteen seconds each. Fastest right answers climb the board.',
  chess: 'The classic. Play a real person online with a clock on every move, or checkmate the computer’s king on Easy, Medium or Hard.',
  checkers: 'Jump to capture, chain your jumps, and crown your kings at the far side. If you can take, you must.',
  penalty: 'Five kicks each, then sudden death. Aim, time your power, and guess the right way when it’s your turn in goal.',
  basketball: 'Five racks of five balls, each a step further from the hoop. The last ball of every rack is the money ball and counts double. Pull back to aim the arc and let go: swishes, rim rattles and bank shots all play out for real. Most points after five racks wins.',
  bowling: 'Ten frames on a lit lane. Drag the ball to line up, swipe up to bowl and curve your swipe to hook it into the pocket. Pins scatter for real, strikes and spares score the way they do in an alley, and the tenth frame gives you bonus balls.',
  golf: 'Nine holes under the string lights: bumpers, a ramp, sand, water, an island green and a funnel. Pull back from the ball to aim and let go to putt. Bank it off the rails, hole out in as few strokes as you can, and watch out for the splash.',
  pool: '8-ball on a walnut table under the lamp. Break, claim solids or stripes, clear your group and sink the 8. Drag to aim with the ghost-ball guide, pull the cue to set your power. Scratch or hit the wrong ball and your opponent gets the cue ball in hand.',
  snakes: 'Climb the ladders, dodge the snakes, and land on 100 exactly. Pure luck, loud fun.',
  garden: 'Plant, water and grow your own flower garden, then decorate it. Relaxed, no timer, no losing.',
  glam: 'Do makeup looks on your own models: pick skin prep, eyes, lips and lashes, then show off the finished look.',
  harvest: 'Grow crops on a little farm, harvest them and fill orders from your neighbours. Calm, at your own pace.',
};

/** How the cozy games will work on a live. Not built yet: these describe the plan. */
export const playOnLivePlan: Record<string, string[]> = {
  garden: ['Go live while you garden, solo', 'Anyone can drop into your live and watch', 'Viewers send gifts that become seeds, rain or rare flowers', 'Friends on stage can water a plant for you'],
  glam: ['Go live while you do a look, solo', 'Viewers vote on the lip colour or the eye look', 'Gifts unlock special palettes for that live', 'Save the finished look to your Moments'],
  harvest: ['Go live while you farm, solo', 'Viewers drop in, chat and cheer you on', 'Gifts become fertiliser or a helping hand', 'Guests on stage can harvest a row with you'],
};
