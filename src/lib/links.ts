import * as WebBrowser from 'expo-web-browser';
import { Linking } from 'react-native';

/** YapLive's website: the legal and help pages the app and the stores link to. */
export const SITE_URL = 'https://yapliveapp.com';

export const PAGES = {
  terms: `${SITE_URL}/terms`,
  privacy: `${SITE_URL}/privacy`,
  community: `${SITE_URL}/community`,
  support: `${SITE_URL}/support`,
} as const;
export type SitePage = keyof typeof PAGES;

/** Opens one of the website's pages in a browser sheet over the app. */
export function openPage(page: SitePage) {
  WebBrowser.openBrowserAsync(PAGES[page], {
    controlsColor: '#FFD21F',
    toolbarColor: '#0D0D0F',
    presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
  }).catch(() => Linking.openURL(PAGES[page]));
}
