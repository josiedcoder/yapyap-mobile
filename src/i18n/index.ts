/* Made by scripts/i18n-translate.py: one dictionary per language, English text to translation. */
import fr from './fr.json';
import es from './es.json';
import pt from './pt.json';
import ar from './ar.json';
import sw from './sw.json';
import ha from './ha.json';
import yo from './yo.json';
import ig from './ig.json';
import am from './am.json';
import zu from './zu.json';
import hi from './hi.json';
import ur from './ur.json';
import bn from './bn.json';
import id from './id.json';
import ms from './ms.json';
import tl from './tl.json';
import vi from './vi.json';
import th from './th.json';
import zh from './zh.json';
import ja from './ja.json';
import ko from './ko.json';
import tr from './tr.json';
import ru from './ru.json';
import uk from './uk.json';
import de from './de.json';
import it from './it.json';
import nl from './nl.json';
import pl from './pl.json';
import fa from './fa.json';
import { glossaryFor } from './glossary';

const machine: Record<string, Record<string, string>> = { fr, es, pt, ar, sw, ha, yo, ig, am, zu, hi, ur, bn, id, ms, tl, vi, th, zh, ja, ko, tr, ru, uk, de, it, nl, pl, fa };

/** Machine translations, with the checked glossary (glossary.ts) on top. */
export const dictionaries: Record<string, Record<string, string>> = Object.fromEntries(
  Object.entries(machine).map(([code, dict]) => [code, { ...dict, ...glossaryFor(code) }]),
);
