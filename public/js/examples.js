// ============ EXAMPLE SENTENCES ============
// A word is easier to use once you've seen it in a sentence. A card shows its own example
// ("Znam tego pana. — I know this man.") or, failing that, a sentence from the learner's
// stories (saved + starter) that uses the word in any of its forms (znam, znasz, znała…).

import { grammarFor } from './grammar.js';
import { STARTER_STORIES, wordsIn } from './starterStories.js';

const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const lower = (s) => String(s || '').toLocaleLowerCase();

// ---------- Sentences from stories ----------
let pool = null; // Promise<[{ text, words: Set, title }]>
function sentencesOf(text) {
  return String(text).split(/\n+/).flatMap((line) => line.match(/[^.!?…]+[.!?…]+["”»]?|[^.!?…]+$/g) || [])
    .map((s) => s.replace(/^[\s—–-]+/, '').trim())
    .filter((s) => s.length >= 12 && s.length <= 110 && wordsIn(s).length >= 3);
}
function storySentences(lang) {
  pool ??= fetch(`/api/library/stories?learningLang=${encodeURIComponent(lang)}`, { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } })
    .then((r) => (r.ok ? r.json() : []))
    .catch(() => [])
    .then((saved) => [...saved, ...STARTER_STORIES.filter((s) => s.lang === lang)]
      .flatMap((s) => sentencesOf(s.story).map((text) => ({ text, title: s.title, words: new Set(wordsIn(text).map(lower)) }))));
  return pool;
}
/** Call when a story is saved, so the next card can use it. */
export const forgetStorySentences = () => { pool = null; };

// Every spelling of the word: its forms from the grammar tables, or just itself.
const SKIP = new Set(['p', 'a', 'g', 'pair', 'part', 'vn', 'name']);
async function formsOf(word, lang) {
  const forms = new Set([lower(word)]);
  if (lang !== 'pl') return forms;
  const info = await grammarFor(word).catch(() => null);
  const walk = (v, key) => {
    if (SKIP.has(key)) return;
    if (typeof v === 'string') v.split('/').forEach((f) => f && forms.add(lower(f.trim())));
    else if (Array.isArray(v)) v.forEach((x) => walk(x));
    else if (v && typeof v === 'object') Object.entries(v).forEach(([k, x]) => walk(x, k));
  };
  if (info?.entry) walk(info.entry);
  return forms;
}

/** { text, translation?, source? } for a card, or null. */
export async function exampleFor(card, lang) {
  if (card?.example) {
    const [text, translation] = String(card.example).split(/\s+[—–]\s+|\s+-\s+/);
    return { text: text.trim(), translation: translation?.trim() };
  }
  const word = String(card?.answer || '').trim();
  if (!word || word.length < 2) return null;
  const phrase = word.includes(' ') ? lower(word) : null;
  const [sentences, forms] = await Promise.all([storySentences(lang), phrase ? null : formsOf(word, lang)]);
  const hits = sentences.filter((s) => (phrase ? lower(s.text).includes(phrase) : [...forms].some((f) => s.words.has(f))));
  if (!hits.length) return null;
  // Same word, same sentence every time (so it becomes familiar); short ones read best.
  hits.sort((a, b) => a.text.length - b.text.length);
  const pick = hits[Math.min(hits.length - 1, word.length % 3)];
  return { text: pick.text, source: pick.title, forms };
}

/** Fills a .card-example element; the word's own form is in bold. */
export async function showExample(box, card, lang) {
  if (!box) return;
  const token = (box.dataset.token = String(Math.random()));
  box.hidden = true;
  box.replaceChildren();
  const ex = await exampleFor(card, lang).catch(() => null);
  if (!ex || box.dataset.token !== token) return;
  const forms = ex.forms || await formsOf(card.answer, lang);
  const line = el('span', 'ex-text');
  // Bold every word that is a form of this card's word.
  for (const part of ex.text.split(/([\p{L}\p{M}]+)/u)) {
    line.append(part && forms.has(lower(part)) ? el('b', null, part) : part);
  }
  box.append(line);
  if (ex.translation) box.append(el('span', 'ex-translation', ex.translation));
  if (ex.source) box.append(el('span', 'ex-source', `From “${ex.source}”`));
  box.hidden = false;
}
