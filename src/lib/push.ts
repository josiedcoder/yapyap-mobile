import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { Linking, Platform } from 'react-native';
import { api } from './api';

// Phone notifications, the way Spotip does them: the phone's own push token (APNs on
// iPhone, FCM on Android) goes to the API, which sends to Apple and Firebase directly.

export type PushCategory = 'lives' | 'messages' | 'gifts' | 'follows' | 'events' | 'houses' | 'highlights';

export const pushCategories: { key: PushCategory; label: string; note: string }[] = [
  { key: 'lives', label: 'Lives', note: 'When people you follow go live, and stage invites' },
  { key: 'messages', label: 'Messages', note: 'New messages and message requests' },
  { key: 'gifts', label: 'Gifts and Gold', note: 'Gifts you get in chats, and Gold you earn' },
  { key: 'follows', label: 'New followers', note: 'When someone follows you' },
  { key: 'events', label: 'Events', note: 'New events, tickets sold, and reminders before they start' },
  { key: 'houses', label: 'Houses', note: 'New messages, polls, join requests and house lives' },
  { key: 'highlights', label: 'Highlights', note: 'Busy lives near you, game nights and reminders' },
];

export const isPushSupported = Platform.OS === 'ios' || Platform.OS === 'android';

/** Where a notification goes when tapped, as the API and the bell describe it. */
export type Target = { live?: string; user?: string; event?: string; game?: string; house?: string; chat?: string; match?: string; page?: string };

/** Screens a push can open by name. */
const PAGES: Record<string, Href> = {
  home: '/',
  games: '/games',
  discover: '/discover',
  messages: '/messages',
  visitors: '/visitors',
  rankings: '/rankings',
  premium: '/premium',
  me: '/me',
  wallet: '/wallet',
  rewards: '/rewards',
  support: '/admin/support',
  events: '/events',
  verify: '/verify',
  verifications: '/admin/verifications',
};

export function hrefFor(t: Target | null | undefined, kind?: string): Href | null {
  if (t?.live) return { pathname: '/live/[id]', params: { id: t.live } };
  if (t?.chat) return { pathname: '/chat/[id]', params: { id: t.chat } };
  if (t?.user) return { pathname: '/user/[id]', params: { id: t.user } };
  if (t?.event) return { pathname: '/event/[id]', params: { id: t.event } };
  if (t?.match) return { pathname: '/match/[id]', params: { id: t.match } };
  if (t?.game) return { pathname: '/game/[id]', params: { id: t.game } };
  if (t?.house) return { pathname: '/house/[id]', params: { id: t.house } };
  if (t?.page && PAGES[t.page]) return PAGES[t.page];
  if (kind === 'visit') return '/visitors';
  return null;
}

// ---------- What's on screen ----------

/** The chat or live open right now: its own pushes don't show a banner on top of it. */
let viewing: Target | null = null;
export function setViewing(t: Target | null) {
  viewing = t;
}

function targetOf(data: Record<string, unknown> | undefined): Target | null {
  const raw = data?.to;
  if (!raw) return null;
  try {
    return (typeof raw === 'string' ? JSON.parse(raw) : raw) as Target;
  } catch {
    return null;
  }
}

if (isPushSupported) {
  Notifications.setNotificationHandler({
    handleNotification: async (n) => {
      const t = targetOf(n.request.content.data);
      const onIt = !!t && !!viewing && ((!!t.chat && t.chat === viewing.chat) || (!!t.live && t.live === viewing.live));
      return { shouldShowBanner: !onIt, shouldShowList: !onIt, shouldPlaySound: !onIt, shouldSetBadge: false };
    },
  });
}

// ---------- Android channels ----------

/** One per kind, so people can tune them in Android's settings too. The API picks the channel. */
async function ensureChannels() {
  if (Platform.OS !== 'android') return;
  const base = { importance: AndroidImportance.HIGH, lightColor: '#FFD21F', vibrationPattern: [0, 200, 120, 200], sound: 'default' };
  await Promise.all([
    Notifications.setNotificationChannelAsync('lives', { ...base, name: 'Lives', description: 'People you follow going live, stage invites', importance: AndroidImportance.MAX }),
    Notifications.setNotificationChannelAsync('messages', { ...base, name: 'Messages', description: 'New messages and requests', importance: AndroidImportance.MAX }),
    Notifications.setNotificationChannelAsync('gifts', { ...base, name: 'Gifts and Gold', description: 'Gifts and earnings' }),
    Notifications.setNotificationChannelAsync('activity', { ...base, name: 'Activity', description: 'Followers, events, houses and highlights' }),
  ]).catch(() => {});
}

// ---------- Registering this phone ----------

let registered: string | null = null;

async function deviceToken() {
  if (!isPushSupported || !Device.isDevice) return null;
  await ensureChannels();
  try {
    const { data } = await Notifications.getDevicePushTokenAsync();
    return typeof data === 'string' && data.trim() ? data.trim() : null;
  } catch {
    // Android without Firebase set up, or the simulator.
    return null;
  }
}

let sending: { token: string; done: Promise<void> } | null = null;

/** One request per token: calls while it's on its way wait for that one. */
function send(token: string): Promise<void> {
  if (registered === token) return Promise.resolve();
  if (sending?.token === token) return sending.done;
  const done = api('/me/push-token', {
    method: 'PUT',
    // Our builds are all signed for Apple's production push service (the API falls back to the sandbox).
    body: { token, platform: Platform.OS, sandbox: false },
  })
    .then(() => {
      registered = token;
    })
    .finally(() => {
      if (sending?.done === done) sending = null;
    });
  sending = { token, done };
  return done;
}

/** The system handed us a new token (the push token listener): register that one, without asking again. */
export async function pushTokenChanged(token: unknown) {
  if (typeof token !== 'string' || !token.trim()) return;
  if ((await pushPermission()) !== 'granted') return;
  await send(token.trim()).catch(() => {});
}

export async function pushPermission(): Promise<'granted' | 'denied' | 'undetermined'> {
  if (!isPushSupported) return 'denied';
  try {
    const { status } = await Notifications.getPermissionsAsync();
    return status;
  } catch {
    return 'denied';
  }
}

/** Signed in with permission: makes sure the API has this phone's token. Quiet when it can't. */
// Asking iOS for the token makes the token listener fire too, so this must not run from
// the listener (that loops), and only one runs at a time.
let syncing: Promise<void> | null = null;
export function syncPushToken(): Promise<void> {
  syncing ??= (async () => {
    if ((await pushPermission()) !== 'granted') return;
    const token = await deviceToken();
    if (token) await send(token).catch(() => {});
  })().finally(() => {
    syncing = null;
  });
  return syncing;
}

/**
 * Asks for permission (the system prompt) and registers. When it was refused before, the
 * system won't ask again, so this opens the app's settings instead.
 */
export async function enablePush(): Promise<boolean> {
  if (!isPushSupported) return false;
  await AsyncStorage.setItem(ASKED_KEY, String(Date.now()));
  let status = await pushPermission();
  if (status === 'denied') {
    await Linking.openSettings();
    return false;
  }
  if (status !== 'granted') {
    status = (await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowBadge: true, allowSound: true } })).status;
  }
  if (status !== 'granted') return false;
  await syncPushToken();
  return true;
}

/** Signing out: this phone stops getting the account's pushes. */
export async function unregisterPush() {
  const token = registered ?? (await deviceToken());
  registered = null;
  if (token) await api('/me/push-token', { method: 'DELETE', body: { token } }).catch(() => {});
}

// ---------- The friendly ask ----------

const ASKED_KEY = 'yapyap.pushAskedAt';

/** True when it's a good time to show our own "turn on notifications" card first. */
export async function shouldAskForPush() {
  if (!isPushSupported || !Device.isDevice) return false;
  if ((await pushPermission()) !== 'undetermined') return false;
  const asked = Number(await AsyncStorage.getItem(ASKED_KEY));
  // "Not now" waits three days before asking again.
  return !asked || Date.now() - asked > 3 * 86400_000;
}

export async function dismissPushAsk() {
  await AsyncStorage.setItem(ASKED_KEY, String(Date.now()));
}

// ---------- Taps ----------

/** Opens what a tapped notification is about. */
export function openFromNotification(response: Notifications.NotificationResponse) {
  const data = response.notification.request.content.data as Record<string, unknown> | undefined;
  const href = hrefFor(targetOf(data), typeof data?.kind === 'string' ? data.kind : undefined);
  void Notifications.clearLastNotificationResponseAsync().catch(() => {});
  if (href) router.push(href);
  else router.push('/notifications');
}

export { Notifications };
