import AsyncStorage from '@react-native-async-storage/async-storage';
import { Children, isValidElement, type ReactNode } from 'react';
import { Alert, Platform } from 'react-native';
import { useSyncExternalStore } from 'react';

import { dictionaries } from '@/i18n';

/**
 * The app's languages: the main international ones only, no local languages such as Yoruba
 * or Hausa. The app is written in English; each other language is a dictionary from the
 * English text to its translation (src/i18n/<code>.json, made by scripts/i18n-extract.mjs
 * and scripts/i18n-translate.py). Text with numbers or names in it
 * is matched by pattern: "{0} live now" covers "9 live now".
 */
export const LANGUAGES: { code: string; name: string; english: string }[] = [
  { code: 'en', name: 'English', english: 'English' },
  { code: 'fr', name: 'Français', english: 'French' },
  { code: 'es', name: 'Español', english: 'Spanish' },
  { code: 'pt', name: 'Português', english: 'Portuguese' },
  { code: 'ar', name: 'العربية', english: 'Arabic' },
  { code: 'sw', name: 'Kiswahili', english: 'Swahili' },
  { code: 'hi', name: 'हिन्दी', english: 'Hindi' },
  { code: 'ur', name: 'اردو', english: 'Urdu' },
  { code: 'bn', name: 'বাংলা', english: 'Bengali' },
  { code: 'id', name: 'Bahasa Indonesia', english: 'Indonesian' },
  { code: 'ms', name: 'Bahasa Melayu', english: 'Malay' },
  { code: 'tl', name: 'Filipino', english: 'Filipino' },
  { code: 'vi', name: 'Tiếng Việt', english: 'Vietnamese' },
  { code: 'th', name: 'ไทย', english: 'Thai' },
  { code: 'zh', name: '中文', english: 'Chinese' },
  { code: 'ja', name: '日本語', english: 'Japanese' },
  { code: 'ko', name: '한국어', english: 'Korean' },
  { code: 'tr', name: 'Türkçe', english: 'Turkish' },
  { code: 'ru', name: 'Русский', english: 'Russian' },
  { code: 'uk', name: 'Українська', english: 'Ukrainian' },
  { code: 'de', name: 'Deutsch', english: 'German' },
  { code: 'it', name: 'Italiano', english: 'Italian' },
  { code: 'nl', name: 'Nederlands', english: 'Dutch' },
  { code: 'pl', name: 'Polski', english: 'Polish' },
  { code: 'fa', name: 'فارسی', english: 'Persian' },
];

const KEY = 'yapyap.language';
const supported = new Set(LANGUAGES.map((l) => l.code));

/** The phone's own language, when the app has it (English otherwise). */
export function phoneLanguage() {
  try {
    const tag = Intl.DateTimeFormat().resolvedOptions().locale ?? 'en';
    const base = tag.toLowerCase().split(/[-_]/)[0] ?? 'en';
    // Filipino phones often say "fil".
    const code = base === 'fil' ? 'tl' : base;
    return supported.has(code) ? code : 'en';
  } catch {
    return 'en';
  }
}

// ---------- current language ----------

let current = phoneLanguage();
let chosen = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

void AsyncStorage.getItem(KEY)
  .then((saved) => {
    if (saved && supported.has(saved) && saved !== current) {
      current = saved;
      cache.clear();
      emit();
    }
    chosen = !!saved;
  })
  .catch(() => {});

export function getLanguage() {
  return current;
}

/** Whether the person picked a language themselves (otherwise it follows the phone). */
export function languageChosen() {
  return chosen;
}

export function setLanguage(code: string | null) {
  const next = code && supported.has(code) ? code : phoneLanguage();
  chosen = !!code;
  void (code ? AsyncStorage.setItem(KEY, code) : AsyncStorage.removeItem(KEY)).catch(() => {});
  if (next === current) return;
  current = next;
  cache.clear();
  emit();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** The current language; components using it redraw when it changes. */
export function useLanguage() {
  return useSyncExternalStore(subscribe, getLanguage, getLanguage);
}

// ---------- translating ----------

type Pattern = { re: RegExp; to: string; short: boolean };
const patterns = new Map<string, Pattern[]>();
const cache = new Map<string, string>();

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const literalLength = (k: string) => k.replace(/\{\d\}/g, '').trim().length;

/**
 * Sentences with values in them, most specific first: "{0} on {1}" would otherwise take any
 * line with " on " in it before that line's own pattern got a look.
 */
function patternsFor(code: string, dict: Record<string, string>) {
  let list = patterns.get(code);
  if (!list) {
    list = Object.entries(dict)
      .filter(([k]) => k.includes('{0}'))
      .sort(([a], [b]) => literalLength(b) - literalLength(a))
      .map(([k, to]) => ({
        re: new RegExp('^' + escapeRe(k).replace(/\\\{(\d)\\\}/g, '(.+?)') + '$', 's'),
        to,
        short: literalLength(k) < 12,
      }));
    patterns.set(code, list);
  }
  return list;
}

/**
 * A short pattern ("sent {0}", "{0} on {1}") stands for a name, a gift or a number, not a
 * sentence: a value that reads like one is someone's own words (a bio, a chat line).
 */
const valueFits = (v: string) =>
  v.length <= 32 && !/[!?…·]|\.(\s|$)/.test(v) && v.trim().split(/\s+/).length <= 3;

/**
 * One piece of text in a language (the current one unless given); English, or anything the
 * dictionary doesn't have, comes back as is. Components pass the language from useLanguage()
 * so the React Compiler knows their text depends on it.
 */
export function t(text: string, lang: string = current): string {
  if (lang === 'en' || !text) return text;
  const dict = dictionaries[lang];
  if (!dict) return text;
  const cached = lang === current;
  const hit = cached ? cache.get(text) : undefined;
  if (hit !== undefined) return hit;
  // Keep the spaces around it (JSX text next to a {name} has them).
  const lead = text.match(/^\s*/)![0];
  const tail = text.match(/\s*$/)![0];
  const core = text.trim().replace(/\s+/g, ' ');
  let out = dict[core];
  if (out === undefined && /[A-Za-z]/.test(core)) {
    for (const p of patternsFor(lang, dict)) {
      const m = core.match(p.re);
      if (m && (!p.short || m.slice(1).every(valueFits))) {
        out = p.to.replace(/\{(\d)\}/g, (_, i: string) => m[Number(i) + 1] ?? '');
        break;
      }
    }
  }
  const result = out === undefined ? text : lead + out + tail;
  if (cached) {
    if (cache.size > 5000) cache.clear();
    cache.set(text, result);
  }
  return result;
}

/**
 * Translates a Text's children. Text with values in it ("You have ", 3, " messages") is
 * joined and matched as one sentence ("You have {0} messages"); when there are elements in
 * it, only whole strings are looked up.
 */
export function tChildren(children: ReactNode, lang: string = current): ReactNode {
  if (lang === 'en') return children;
  if (typeof children === 'string') return t(children, lang);
  if (Array.isArray(children)) {
    const parts = Children.toArray(children);
    if (parts.every((p) => typeof p === 'string' || typeof p === 'number')) return t(parts.join(''), lang);
    return parts.map((c) => (typeof c === 'string' ? t(c, lang) : isValidElement(c) ? c : c));
  }
  return children;
}

// Alerts: titles, messages and button names.
// The web has no native alert: React Native's is empty there, so use the browser's own
// boxes (one action: OK/Cancel picks it or the cancel button).
const alert: typeof Alert.alert =
  Platform.OS === 'web'
    ? (title, message, buttons) => {
        const text = [title, message].filter(Boolean).join('\n\n');
        const cancel = buttons?.find((b) => b.style === 'cancel');
        const actions = buttons?.filter((b) => b !== cancel) ?? [];
        if (!actions.length) {
          window.alert(text);
          return cancel?.onPress?.();
        }
        // More than one action can't fit a confirm box: the first is the yes.
        if (window.confirm(text)) actions[0].onPress?.();
        else cancel?.onPress?.();
      }
    : Alert.alert.bind(Alert);
Alert.alert = (title, message, buttons, options) =>
  alert(
    t(title ?? ""),
    message ? t(message) : (message ?? undefined),
    buttons?.map((b) => ({ ...b, text: b.text ? t(b.text) : b.text })),
    options,
  );
