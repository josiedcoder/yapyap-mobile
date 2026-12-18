#!/usr/bin/env node
/**
 * Collects the app's English text into src/i18n/source.json, for scripts/i18n-translate.py.
 * Picks up JSX text, and string literals and template strings that read like words a person
 * sees (labels, titles, notes, alerts, tab names). Template strings become patterns:
 * `${n} live now` → "{0} live now". Over-collecting is harmless; missing text stays English.
 *
 *   node scripts/i18n-extract.mjs
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript';

const root = new URL('..', import.meta.url).pathname;
const src = join(root, 'src');
const skipDirs = new Set(['i18n']);
// Place names stay as they are.
const skipFiles = new Set(['regions.ts', 'countries.ts', 'flags.ts', 'banks.ts']);
// In sample.ts and bots.ts, the demo people, lives, chats and posts are content too (its game, tab and
// filter lists are app text).
const sampleContent = new Set(['bots', 'seeds', 'people', 'me', 'guestPlayer', 'lives', 'sampleChat', 'incomingChat', 'gameInvites', 'gameRooms', 'leaderboard', 'featuredEvent', 'events', 'stories', 'nearby', 'forYou', 'conversations', 'giftToMessageHosts', 'bios', 'momentsByPerson', 'houses', 'notices', 'recentSearches', 'trendingTags', 'nearbyAll', 'threads', 'requestList', 'transactions', 'myTickets', 'visitorsList', 'eventAbout']);
const found = new Map(); // text → first file

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      if (!skipDirs.has(name)) walk(p);
    } else if (/\.(tsx?)$/.test(name) && !name.endsWith('.d.ts') && !skipFiles.has(name)) scan(p);
  }
}

const clean = (s) => s.replace(/\s+/g, ' ').trim();

/** Does this read like words someone sees? */
function looksLikeText(s) {
  if (!/[A-Za-z]{2}/.test(s)) return false;
  if (s.length > 400) return false;
  if (/^[#/@.]|https?:|\.(png|jpe?g|mp4|mov|json|ts|tsx|m4a|wav)\b|^\w+:\/\//.test(s)) return false;
  if (/[{}<>]|=>|;\s*$/.test(s) && !/\{\d\}/.test(s)) return false;
  if (/^[a-z0-9]+([A-Z][a-z0-9]*)*$/.test(s)) return false; // camelCase ids
  if (/^[a-z0-9_.:-]+$/.test(s)) return false; // keys, slugs, routes
  if (/^[A-Z0-9_]+$/.test(s) && s.length > 3 && s !== 'LIVE' && s !== 'PLAYING') return false; // CONSTANTS
  if (/^[A-Z]{2,3}$/.test(s) && !['VS', 'PK', 'OK', 'LV', 'YOU', 'NEW', 'HOT'].includes(s)) return false; // country and currency codes
  if (/^\w+_\w+$/.test(s)) return false; // font names, ids
  if (/^(rotate|translate|scale|matrix|skew)\w*\(|^Bearer /.test(s)) return false; // SVG transforms, headers
  if (/^\d{1,2}:\d{2}\b/.test(s)) return false; // times
  if (/^(rgba?|hsla?)\(|^\d+(\.\d+)?(px|%)?$/.test(s)) return false;
  if (/\b(flex|row|column|center|absolute|relative|hidden|cover|contain|bold|semibold|regular|display)\b/.test(s) && !/\s/.test(s)) return false;
  return /\s/.test(s) || /^[A-Z]/.test(s) || /[^\x00-\x7F]/.test(s);
}

// Places a string is code, not text.
const codeCalls = new Set(['require', 'import', 'useQuery', 'invalidateQueries', 'getItem', 'setItem', 'removeItem', 'api', 'push', 'replace', 'navigate', 'emit', 'on', 'off', 'useSocketEvent', 'StyleSheet', 'makeStyles', 'fetch', 'join', 'split', 'startsWith', 'endsWith', 'includes', 'match', 'test', 'addEventListener', 'getItemAsync', 'setItemAsync', 'deleteItemAsync', 'upload', 'pickAndUpload', 'Error', 'log', 'warn', 'error']);
const codeAttrs = new Set(['style', 'name', 'icon', 'variant', 'size', 'weight', 'color', 'pathname', 'href', 'key', 'testID', 'nativeID', 'source', 'id', 'role', 'accessibilityRole', 'keyboardType', 'autoCapitalize', 'autoComplete', 'textContentType', 'returnKeyType', 'resizeMode', 'contentFit', 'edges', 'behavior', 'animationType', 'mode', 'kind', 'type', 'haptic', 'align', 'pose']);

function add(text, file) {
  const s = clean(text);
  if (s && looksLikeText(s) && !found.has(s)) found.set(s, relative(root, file));
}

function templatePattern(node) {
  let out = clean(node.head.text) ? node.head.text : node.head.text;
  node.templateSpans.forEach((span, i) => {
    out += `{${Math.min(i, 9)}}` + span.literal.text;
  });
  // Patterns need some words around the gaps.
  const words = out.replace(/\{\d\}/g, '').trim();
  if (!/[A-Za-z]{2}/.test(words) || !/\s/.test(out.trim())) return null;
  if ((out.match(/\{\d\}/g) ?? []).length > 3) return null;
  return out;
}

function isCodePosition(node) {
  const p = node.parent;
  if (!p) return true;
  if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p) || ts.isExternalModuleReference(p)) return true;
  if (ts.isLiteralTypeNode(p) || ts.isTypeNode(p)) return true;
  if (ts.isPropertyAssignment(p) && p.name === node) return true; // object key
  if (ts.isElementAccessExpression(p)) return true;
  if (ts.isCaseClause(p)) return true;
  if (ts.isBinaryExpression(p) && [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken, ts.SyntaxKind.InKeyword].includes(p.operatorToken.kind)) return true;
  if (ts.isJsxAttribute(p) && codeAttrs.has(p.name.getText())) return true;
  if (ts.isJsxExpression(p) && p.parent && ts.isJsxAttribute(p.parent) && codeAttrs.has(p.parent.name.getText())) return true;
  if (ts.isPropertyAssignment(p) && codeAttrs.has(p.name.getText())) return true;
  if (ts.isCallExpression(p)) {
    const callee = p.expression.getText();
    const last = callee.split('.').pop();
    if (codeCalls.has(last) || codeCalls.has(callee)) return true;
  }
  return false;
}

/**
 * Text with values in it (<Txt>{a} of {b} free chats left</Txt>) is one sentence: the app
 * joins it before looking it up, so it's collected as "{0} of {1} free chats left", not as
 * pieces. Returns the JsxText nodes it used.
 */
function jsxSentence(node, file) {
  const kids = node.children.filter((c) => !(ts.isJsxText(c) && !c.text.trim()) && !(ts.isJsxExpression(c) && !c.expression));
  const texts = kids.filter(ts.isJsxText);
  const values = kids.filter(ts.isJsxExpression);
  if (!texts.length || !values.length || kids.length !== texts.length + values.length) return [];
  let i = 0;
  const out = kids.map((c) => (ts.isJsxText(c) ? c.text : `{${Math.min(i++, 9)}}`)).join('').replace(/\s+/g, ' ').trim();
  const words = out.replace(/\{\d\}/g, '').trim();
  if (i > 4 || !/[A-Za-z]{2}/.test(words)) return [];
  add(out, file);
  return texts;
}

function scan(file) {
  const text = readFileSync(file, 'utf8');
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const isSample = /\/data\/(sample|bots)\.ts$/.test(file);
  const used = new Set();
  const visit = (node) => {
    if (ts.isJsxElement(node)) for (const t of jsxSentence(node, file)) used.add(t);
    if (isSample && ts.isVariableDeclaration(node) && sampleContent.has(node.name.getText())) return;
    if (ts.isJsxText(node)) {
      if (!used.has(node)) add(node.text, file);
    } else if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      if (!isCodePosition(node)) add(node.text, file);
    } else if (ts.isTemplateExpression(node)) {
      if (!isCodePosition(node)) {
        const pat = templatePattern(node);
        if (pat) add(pat, file);
      }
    }
    // Skip whole style blocks.
    if (ts.isCallExpression(node)) {
      const callee = node.expression.getText();
      if (callee === 'StyleSheet.create' || callee === 'makeStyles') return;
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
}

walk(src);
const list = [...found.keys()].sort((a, b) => a.localeCompare(b));
writeFileSync(join(src, 'i18n/source.json'), JSON.stringify(list, null, 1) + '\n');
console.log(`${list.length} texts → src/i18n/source.json`);
