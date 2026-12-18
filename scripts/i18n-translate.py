#!/usr/bin/env python3
"""
Translates src/i18n/source.json (from scripts/i18n-extract.mjs) into every app language with
Meta's NLLB-200 model, run offline on this computer through CTranslate2. No paid service.

Only missing texts are translated, so after adding screens: extract, then run this again.
Fix a translation by hand in src/i18n/<code>.json; it's kept on the next run.

  python3 -m venv venv && venv/bin/pip install ctranslate2 sentencepiece "transformers<4.47"
  venv/bin/python scripts/i18n-translate.py /path/to/nllb-200-distilled-1.3B-ct2-int8 [fr es ...]

The model: huggingface.co/OpenNMT/nllb-200-distilled-1.3B-ct2-int8
"""
import json
import os
import re
import sys
import time

import ctranslate2
from transformers import AutoTokenizer

HERE = os.path.dirname(os.path.abspath(__file__))
I18N = os.path.join(HERE, "..", "src", "i18n")

# App code → NLLB code.
LANGS = {
    "fr": "fra_Latn", "es": "spa_Latn", "pt": "por_Latn", "ar": "arb_Arab", "sw": "swh_Latn",
    "ha": "hau_Latn", "yo": "yor_Latn", "ig": "ibo_Latn", "am": "amh_Ethi", "zu": "zul_Latn",
    "hi": "hin_Deva", "ur": "urd_Arab", "bn": "ben_Beng", "id": "ind_Latn", "ms": "zsm_Latn",
    "tl": "tgl_Latn", "vi": "vie_Latn", "th": "tha_Thai", "zh": "zho_Hans", "ja": "jpn_Jpan",
    "ko": "kor_Hang", "tr": "tur_Latn", "ru": "rus_Cyrl", "uk": "ukr_Cyrl", "de": "deu_Latn",
    "it": "ita_Latn", "nl": "nld_Latn", "pl": "pol_Latn", "fa": "pes_Arab",
}

# Names and words that stay as they are in every language.
KEEP = ["YapLive", "PK", "Premium", "Ludo", "Whot", "VS", "LV"]

PLACEHOLDER = re.compile(r"\{(\d)\}")
SENTENCE = re.compile(r"(?<=[.!?])\s+(?=[A-Z“\"])")
# "Ball in hand · drag the cue ball": each side is translated on its own and the dot kept.
DOT = " · "


def protect(text):
    """Swaps {0} and kept names for tokens the model copies through untouched."""
    marks = {}
    def sub_ph(m):
        tok = f"Z{m.group(1)}Q"
        marks[tok] = "{" + m.group(1) + "}"
        return tok
    out = PLACEHOLDER.sub(sub_ph, text)
    return out, marks


def restore(text, marks):
    for tok, value in marks.items():
        text = re.sub(re.escape(tok), lambda _m: value, text, flags=re.IGNORECASE)
    return text


SYMBOLS = "₦$€£·#%+×₵"


def tidy(src, out):
    """Undoes the model's habits: a full stop the English didn't have, spaces before punctuation."""
    out = re.sub(r"\s+([.,!?;:%)])", r"\1", out)
    out = re.sub(r"([(])\s+", r"\1", out)
    out = out.replace("C' est", "C'est").replace("l' ", "l'").replace("d' ", "d'")
    if not re.search(r"[.!?。।]$", src.strip()):
        out = re.sub(r"[.。।۔]+$", "", out.strip())
    return out.strip()


def rambles(src, out):
    """A short label that came back as a sentence ("YapLive Premium" -> "... es un juego de azar")."""
    words = len(src.split())
    return words <= 4 and len(out.split()) > words * 2 + 2


def usable(src, out, marks):
    """Every placeholder, name and symbol made it through, and the model didn't ramble."""
    if not out.strip():
        return False
    for word in KEEP:
        if re.search(rf"\b{re.escape(word)}\b", src) and word not in out:
            return False
    for ch in SYMBOLS:
        if ch in src and ch not in out:
            return False
    for value in marks.values():
        if value.startswith("{") and value not in out:
            return False
    if PLACEHOLDER.search(out) and len(set(PLACEHOLDER.findall(out))) != len(set(PLACEHOLDER.findall(src))):
        return False
    if rambles(src, out):
        return False
    return len(out) < len(src) * 4 + 20


WORD = re.compile(r"[a-z]{2,}")
OUT_SENTENCE = re.compile(r"(?<=[.!?。！？])\s*")


def norm(sentence):
    return re.sub(r"[\s\W_]+", " ", sentence).strip().lower()


def drop_filler(done):
    """The model pads names and fragments with a stock phrase ("Ama" -> "Je vous en prie").
    A sentence that turns up in the translations of five or more texts sharing no English
    word is that padding: it's cut, and a text left with nothing stays in English."""
    seen = {}
    for en, out in done.items():
        for sent in OUT_SENTENCE.split(out):
            n = norm(sent)
            if len(n) > 1:
                seen.setdefault(n, set()).add(en)
    filler = set()
    for n, keys in seen.items():
        if len(keys) < 5:
            continue
        common = None
        for en in keys:
            words = set(WORD.findall(en.lower()))
            common = words if common is None else common & words
        if not common:
            filler.add(n)
    removed = 0
    for en in list(done):
        parts = [p for p in OUT_SENTENCE.split(done[en]) if p.strip()]
        kept = [p for p in parts if norm(p) not in filler]
        if len(kept) == len(parts):
            continue
        removed += 1
        text = " ".join(kept).strip(" -")
        if text and norm(text):
            done[en] = text
        else:
            del done[en]
    return removed


def clean_only(codes):
    source = set(json.load(open(os.path.join(I18N, "source.json"))))
    for code in codes:
        path = os.path.join(I18N, f"{code}.json")
        if not os.path.exists(path):
            continue
        done = json.load(open(path))
        stale = [k for k in done if k not in source or rambles(k, done[k])]
        for k in stale:
            del done[k]
        removed = drop_filler(done)
        json.dump(dict(sorted(done.items())), open(path, "w"), ensure_ascii=False, indent=0)
        print(f"{code}: {removed} padded texts fixed, {len(stale)} old or rambling texts removed", flush=True)


def main():
    if sys.argv[1] == "--clean":
        return clean_only(sys.argv[2:] or list(LANGS))
    model_dir = sys.argv[1]
    only = sys.argv[2:] or list(LANGS)
    source = json.load(open(os.path.join(I18N, "source.json")))
    tok = AutoTokenizer.from_pretrained(model_dir, src_lang="eng_Latn")
    # Leaves a couple of cores free for everything else on the computer.
    model = ctranslate2.Translator(model_dir, device="cpu", compute_type="int8", intra_threads=max(2, (os.cpu_count() or 4) - 4))

    for code in only:
        target = LANGS[code]
        path = os.path.join(I18N, f"{code}.json")
        done = json.load(open(path)) if os.path.exists(path) else {}
        todo = [s for s in source if s not in done]
        if not todo:
            print(code, "up to date", flush=True)
            continue
        started = time.time()
        # Similar lengths batch well.
        todo.sort(key=len)
        failed = 0
        # The model tends to drop a second sentence, so each sentence goes in on its own.
        split = {s: [[p for p in SENTENCE.split(side) if p.strip()] for side in s.split(DOT)] for s in todo}
        pieces = sorted({p for sides in split.values() for side in sides for p in side if p.strip()}, key=len)
        out_of = {}
        for i in range(0, len(pieces), 24):
            batch = pieces[i : i + 24]
            prepared = [protect(s) for s in batch]
            tokens = [tok.convert_ids_to_tokens(tok.encode(p)) for p, _ in prepared]
            results = model.translate_batch(
                tokens,
                target_prefix=[[target]] * len(batch),
                beam_size=2,
                max_decoding_length=min(256, max(len(t) for t in tokens) * 3 + 10),
                repetition_penalty=1.1,
            )
            for src, (_, marks), res in zip(batch, prepared, results):
                hyp = res.hypotheses[0][1:]  # drop the language token
                out = tok.decode(tok.convert_tokens_to_ids(hyp), skip_special_tokens=True)
                out = tidy(src, restore(out, marks))
                if usable(src, out, marks):
                    out_of[src] = out
        joiner = "" if code in ("zh", "ja") else " "
        for s in todo:
            sides = split[s]
            if all(p in out_of or not p.strip() for side in sides for p in side):
                done[s] = DOT.join(joiner.join(out_of[p] for p in side if p.strip()) for side in sides)
            else:
                failed += 1
        failed += drop_filler(done)
        json.dump(dict(sorted(done.items())), open(path, "w"), ensure_ascii=False, indent=0)
        print(f"{code}: {len(todo) - failed} translated, {failed} left in English, {time.time() - started:.0f}s", flush=True)


if __name__ == "__main__":
    main()
