import { NativeModules, Platform } from 'react-native';
import Purchases, { PRODUCT_CATEGORY, PURCHASES_ERROR_CODE, type PurchasesStoreProduct } from 'react-native-purchases';

import { api } from '@/lib/api';

/**
 * App Store and Google Play purchases, through RevenueCat. The app buys with the person's
 * YapLive id as their RevenueCat id; RevenueCat tells the API (webhook) and the API credits
 * coins or Premium. Right after a purchase the app also asks the API to check at once.
 *
 * Off on the web and in builds made before the SDK was added: the wallet then falls back to the
 * test top-up, or says buying isn't available.
 */
// RevenueCat public SDK keys (project YapLive). Public by design: they only let the app talk to
// RevenueCat; the env variables override them for testing.
const apiKey = Platform.select({
  ios: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY || "appl_DAZpCilupGshDecIGOiYrQXyZmx",
  android: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY || "goog_TiURSxtKpvuLKbWIErxTvBBjult",
});

/** This build can buy from the store. */
export const storeAvailable = Platform.OS !== 'web' && !!apiKey && !!NativeModules.RNPurchases;

let configured: string | null = null;

/** Points purchases at the signed-in person (or nobody). Call whenever the account changes. */
export async function identifyBuyer(userId: string | null) {
  if (!storeAvailable) return;
  try {
    if (!configured) {
      if (!userId) return;
      Purchases.configure({ apiKey: apiKey!, appUserID: userId });
      configured = userId;
    } else if (userId && userId !== configured) {
      await Purchases.logIn(userId);
      configured = userId;
    } else if (!userId) {
      // Signed out: an anonymous id until the next sign-in, so purchases never land on the last account.
      if (!(await Purchases.isAnonymous())) await Purchases.logOut();
      configured = 'anonymous';
    }
  } catch {
    // Purchases stay off until the next try; the wallet says so.
  }
}

const ready = () => storeAvailable && !!configured && configured !== 'anonymous';

/** Store products with local prices, by product id. Empty when the store isn't available. */
export async function storeProducts(ids: string[], kind: 'coins' | 'subscription') {
  if (!ready() || !ids.length) return {} as Record<string, PurchasesStoreProduct>;
  const list = await Purchases.getProducts(ids, kind === 'coins' ? PRODUCT_CATEGORY.NON_SUBSCRIPTION : PRODUCT_CATEGORY.SUBSCRIPTION);
  const out: Record<string, PurchasesStoreProduct> = {};
  for (const p of list) {
    out[p.identifier] = p;
    // Google Play subscriptions come back as "<subscription>:<base plan>".
    out[p.identifier.split(':')[0]!] ??= p;
  }
  return out;
}

/** ok: the store took the payment. The purchase-success screen then waits for the API to credit it. */
export type BuyResult = { ok: true } | { ok: false; cancelled: boolean; message?: string };

/** Asks the API to credit what was just bought, waiting a little for RevenueCat's webhook if needed. */
async function settle(check: (r: { coins: number; premium: boolean }) => boolean) {
  let last = { coins: 0, premium: false };
  for (let i = 0; i < 6; i++) {
    last = await api<{ checked: boolean; coins: number; premium: boolean }>('/wallet/purchases/sync', { method: 'POST' });
    if (check(last)) break;
    await new Promise((r) => setTimeout(r, 1500));
  }
  return last;
}

export async function buy(product: PurchasesStoreProduct): Promise<BuyResult> {
  if (!ready()) return { ok: false, cancelled: false, message: 'Buying isn’t available in this version of the app.' };
  try {
    await Purchases.purchaseStoreProduct(product);
  } catch (e) {
    const err = e as { code?: string; userCancelled?: boolean | null; message?: string };
    const cancelled = !!err.userCancelled || err.code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR;
    return { ok: false, cancelled, message: cancelled ? undefined : err.message };
  }
  // Ask the API to check now; the success screen keeps checking until it's credited.
  void api('/wallet/purchases/sync', { method: 'POST' }).catch(() => {});
  return { ok: true };
}

/** "Restore purchases": brings back a Premium subscription bought on another phone or account. */
export async function restore() {
  if (!ready()) return null;
  await Purchases.restorePurchases();
  return settle((r) => r.premium);
}

/** Opens the store's subscription settings (to cancel or change Premium). */
export async function manageSubscription() {
  if (!ready()) return false;
  await Purchases.showManageSubscriptions();
  return true;
}
