// ============ GRAMMAR PRACTICE (Study → Cases · Verbs · Prepositions) ============
// Fill-the-gap games. Each game builds 10 questions; one shared quiz runs them, with
// pick-an-answer or typed answers, and for cases and prepositions a pop-up endings chart.

import { CASES, grammarFor, openGrammarSheet } from './grammar.js';
import { shuffleArray, gradeAnswer } from './utils.js';
import { mascot, loader } from './art.js';
import { CASE_CHART } from './caseChart.js';
import { nouns, fewFiles, chartTable } from './grammarGuide.js';
import { completeChallenge } from './challenge.js';
import { addMistakes } from './data.js';
import { speakText, hasVoiceFor } from './tts.js';

const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const first = (cell) => String(cell || '').split('/')[0];
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { /* storage blocked */ } return null; };

// ---------- Endings chart pop-up ----------
let chartDlg = null;
function openChart(caseIndex) {
  if (!chartDlg) {
    chartDlg = el('dialog', 'app-dialog gram-sheet');
    chartDlg.setAttribute('aria-labelledby', 'practiceChartTitle');
    chartDlg.addEventListener('click', (e) => { if (e.target === chartDlg) chartDlg.close(); });
    document.body.appendChild(chartDlg);
  }
  const c = CASE_CHART[caseIndex];
  const head = el('div', 'gram-head');
  const h = el('h2', null, c.pl); h.id = 'practiceChartTitle';
  const close = el('button', 'icon-btn gram-close', '✕'); close.type = 'button';
  close.setAttribute('aria-label', 'Close');
  close.addEventListener('click', () => chartDlg.close());
  head.append(h, el('p', 'meta', `${c.en} · ${c.q}`), close);
  const body = el('div', 'gram-body');
  body.appendChild(chartTable('Liczba pojedyncza', c.sg));
  if (c.plural) body.appendChild(chartTable('Liczba mnoga', c.plural));
  chartDlg.replaceChildren(head, body);
  chartDlg.showModal();
}

// ---------- Shared quiz ----------
// A question: { before, after, base, answer, options, forms?, why, chart?: caseIndex, more?: [label, fn] }.
// forms = every form of the word, so a typed answer that is another real form counts as wrong.
function runQuiz(panel, makeQuestions, { typed, kind = 'grammar' }) {
  let qs = []; let i = 0; let score = 0;
  const start = () => { qs = makeQuestions(); i = 0; score = 0; show(); };

  const show = () => {
    panel.replaceChildren();
    if (!qs.length) {
      panel.appendChild(el('p', 'meta', kind === 'listen' ? 'This deck needs at least 3 words for listening. Pick another deck.' : 'Not enough words to make questions here. Try another deck or “All cases”.'));
      return;
    }
    if (i >= qs.length) {
      if (kind === 'grammar') completeChallenge('grammar');
      const good = score >= qs.length * 0.7;
      const art = el('div', 'gg-done-art');
      art.innerHTML = mascot(good ? 'cheer' : 'wave');
      const again = el('button', null, 'Practice again'); again.type = 'button';
      again.addEventListener('click', start);
      panel.append(art, el('p', 'quiz-label', good ? 'Nicely done!' : 'Keep going — it clicks with practice'), el('p', 'prompt-word', `${score} / ${qs.length}`), again);
      again.focus({ preventScroll: true });
      return;
    }
    const q = qs[i];
    const top = el('div', 'gg-q-top');
    top.appendChild(el('p', 'quiz-label', `Question ${i + 1} of ${qs.length}`));
    if (q.chart != null) {
      const hint = el('button', 'ghost small', 'Show chart'); hint.type = 'button';
      hint.addEventListener('click', () => openChart(q.chart));
      top.appendChild(hint);
    }
    panel.appendChild(top);

    const sentence = el('p', 'gg-sentence');
    if (q.audio) {
      // Listening: the word is heard, not shown, until it's answered.
      const play = (rate) => speakText(q.audio, q.lang, rate);
      const again = el('button', 'gg-play', '▶ Play'); again.type = 'button';
      again.setAttribute('aria-label', 'Play the word again');
      again.addEventListener('click', () => play(0.85));
      const slow = el('button', 'ghost small', 'Slower'); slow.type = 'button';
      slow.addEventListener('click', () => play(0.55));
      const row = el('div', 'gg-listen');
      row.append(again, slow);
      panel.appendChild(row);
      sentence.append('You heard: ', el('span', 'gg-gap', '____'));
      setTimeout(() => play(0.85), 150);
    } else {
      sentence.append(q.before, el('span', 'gg-gap', '____'), q.after);
      if (q.base) sentence.appendChild(el('span', 'gg-base', ` (${q.base})`));
    }
    panel.appendChild(sentence);
    const fb = el('p', 'gg-feedback');

    const finish = (result) => {
      const ok = result !== 'wrong';
      if (ok) score++;
      sentence.querySelector('.gg-gap').textContent = q.answer;
      fb.className = `gg-feedback ${ok ? 'correct' : 'incorrect'}`;
      fb.textContent = `${result === 'correct' ? 'Correct! ' : result === 'almost' ? `Nearly — it’s ${q.answer} (mind the accents). ` : `It’s ${q.answer}. `}${q.why}${/[.?!]$/.test(q.why) ? '' : '.'}`;
      // A wrong answer comes back in Review tomorrow, as a card in “My mistakes”.
      if (!ok && !q.audio) {
        const question = `${q.before}___${q.after}${q.base ? ` (${q.base})` : ''}`.replace(/\s+/g, ' ').trim();
        addMistakes([{ question, answer: q.answer, note: q.why }])
          .then((n) => { if (n) fb.appendChild(el('span', 'gg-saved', ' It’ll come back in your review tomorrow.')); })
          .catch(() => {});
      }
      const next = el('button', null, i + 1 < qs.length ? 'Next' : 'See score'); next.type = 'button';
      next.addEventListener('click', () => { i++; show(); });
      const row = el('div', 'gg-next');
      if (q.more) { const more = el('button', 'ghost', q.more[0]); more.type = 'button'; more.addEventListener('click', q.more[1]); row.appendChild(more); }
      row.appendChild(next);
      panel.appendChild(row);
      next.focus({ preventScroll: true });
    };

    if (typed) {
      const form = el('form', 'gg-type');
      const input = el('input'); input.autocomplete = 'off'; input.spellcheck = false;
      input.setAttribute('autocapitalize', 'off');
      input.setAttribute('aria-label', 'Your answer'); input.placeholder = q.audio ? 'Type what you hear' : 'Type the missing word';
      const check = el('button', null, 'Check'); check.type = 'submit';
      form.append(input, check);
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        if (form.dataset.done || !input.value.trim()) return input.focus();
        form.dataset.done = '1';
        input.readOnly = true; check.disabled = true;
        // Accents are forgiven, unless the typed word is another real form: pracuję (ja) is
        // not a slip for pracuje (on) — that difference is the point of the question.
        const typedWord = input.value.trim().toLowerCase();
        const otherForm = (q.forms || q.options).some((o) => o && o !== q.answer && o.toLowerCase() === typedWord);
        const result = otherForm ? 'wrong' : gradeAnswer(input.value, q.answer).result;
        input.classList.add(result === 'wrong' ? 'incorrect' : 'correct');
        finish(result);
      });
      panel.append(form, fb);
      input.focus({ preventScroll: true });
    } else {
      const opts = el('div', 'gg-options');
      q.options.forEach((o) => {
        const btn = el('button', 'test-option', o); btn.type = 'button';
        btn.addEventListener('click', () => {
          if (opts.dataset.done) return;
          opts.dataset.done = '1';
          for (const x of opts.children) { x.disabled = true; if (x.textContent === q.answer) x.classList.add('correct'); }
          if (o !== q.answer) btn.classList.add('incorrect');
          finish(o === q.answer ? 'correct' : 'wrong');
        });
        opts.appendChild(btn);
      });
      panel.append(opts, fb);
    }
  };
  start();
}

// Ten questions from a generator that may return null (a word without the right form).
// The same sentence never comes up twice in one round.
function tenOf(make) {
  const out = []; const seen = new Set();
  for (let n = 0; n < 80 && out.length < 10; n++) {
    const q = make();
    const key = q && `${q.before}|${q.base}|${q.after}`;
    if (q && !seen.has(key)) { seen.add(key); out.push(q); }
  }
  return out;
}

// Up to three wrong options + the answer, shuffled.
const optionsFor = (answer, forms) => {
  const others = shuffleArray([...new Set(forms.filter((f) => f && f !== answer))]).slice(0, 3);
  return others.length >= 2 ? shuffleArray([answer, ...others]) : null;
};

// ---------- Cases ----------
const DEFAULT_NOUNS = ['kot', 'pies', 'kobieta', 'mama', 'dom', 'okno', 'książka', 'samochód', 'miasto', 'brat', 'siostra', 'kawa', 'stół', 'szkoła', 'telefon', 'dziecko'];
const notPerson = (g) => g.entry.g === 'm-pers'; // "pięć braci" / "te braci" don't follow the simple rule
// idx: position in the noun's forms (0–6 singular, 7–13 plural); the case is idx % 7.
const CASE_TEMPLATES = [
  { idx: 1, text: 'Nie widzę ___.', why: 'dopełniacz: the object of a negated verb' },
  { idx: 1, text: 'Nie mam ___.', why: 'dopełniacz: the object of a negated verb' },
  { idx: 1, text: 'Idę do ___.', why: 'dopełniacz: after do' },
  { idx: 1, text: 'Szukam ___.', why: 'dopełniacz: szukać kogo? czego?' },
  { idx: 1, text: 'Boję się ___.', why: 'dopełniacz: bać się kogo? czego?' },
  { idx: 8, text: 'Mam pięć ___.', why: 'dopełniacz plural: after 5 and more', skip: notPerson },
  { idx: 2, text: 'Przyglądam się ___.', why: 'celownik: przyglądać się komu? czemu?' },
  { idx: 2, text: 'Dziękuję ___.', why: 'celownik: dziękować komu?' },
  { idx: 2, text: 'Pomagam ___.', why: 'celownik: pomagać komu? czemu?' },
  { idx: 2, text: 'Ufam ___.', why: 'celownik: ufać komu? czemu?' },
  { idx: 3, text: 'Widzę ___.', why: 'biernik: the direct object (kogo? co?)' },
  { idx: 3, text: 'Mam ___.', why: 'biernik: mieć kogo? co?' },
  { idx: 3, text: 'Lubię ___.', why: 'biernik: lubić kogo? co?' },
  { idx: 3, text: 'Kupuję ___.', why: 'biernik: kupować kogo? co?' },
  { idx: 10, text: 'Lubię te ___.', why: 'biernik plural', skip: notPerson },
  { idx: 4, text: 'Rozmawiam z ___.', why: 'narzędnik: after z meaning “with”' },
  { idx: 4, text: 'Interesuję się ___.', why: 'narzędnik: interesować się kim? czym?' },
  { idx: 4, text: 'Stoję przed ___.', why: 'narzędnik: after przed meaning “in front of”' },
  { idx: 11, text: 'Rozmawiam z tymi ___.', why: 'narzędnik plural: after z meaning “with”' },
  { idx: 5, text: 'Myślę o ___.', why: 'miejscownik: after o meaning “about”' },
  { idx: 5, text: 'Mówimy o ___.', why: 'miejscownik: after o meaning “about”' },
  { idx: 5, text: 'Opowiadam o ___.', why: 'miejscownik: after o meaning “about”' },
  { idx: 12, text: 'Myślę o tych ___.', why: 'miejscownik plural: after o meaning “about”' },
];
const CASE_FILTERS = [[0, 'All cases'], [1, 'Dopełniacz'], [2, 'Celownik'], [3, 'Biernik'], [4, 'Narzędnik'], [5, 'Miejscownik']];

async function casesGame(root, { deck, typed, controls }) {
  let pool = await nouns(fewFiles(deck.words));
  const fromDeck = pool.length >= 4;
  if (!fromDeck) pool = await nouns(DEFAULT_NOUNS);
  let only = Number(store('practiceCase')) || null;

  const panel = el('div', 'panel quiz gg-quiz');
  const play = () => {
    const templates = CASE_TEMPLATES.filter((t) => only == null || t.idx % 7 === only);
    runQuiz(panel, () => tenOf(() => {
      const g = pick(pool); const t = pick(templates);
      if (t.skip?.(g)) return null;
      const forms = g.entry.f.map(first);
      const answer = forms[t.idx];
      const options = answer && optionsFor(answer, forms);
      if (!options) return null;
      const [before, after] = t.text.split('___');
      return { before, after, base: forms[0], answer, options, forms, why: t.why, chart: t.idx % 7, more: [`All forms of ${forms[0]}`, () => openGrammarSheet(g)] };
    }), { typed });
  };
  // Which case: one small dropdown next to Pick / Type.
  const label = el('label', 'inline-select gg-case-pick');
  const select = el('select'); select.setAttribute('aria-label', 'Which case');
  CASE_FILTERS.forEach(([c, text]) => select.add(new Option(text, String(c))));
  select.value = String(only ?? 0);
  select.addEventListener('change', () => { only = Number(select.value) || null; store('practiceCase', select.value === '0' ? '' : select.value); play(); });
  label.appendChild(select);
  controls.prepend(label);
  root.append(el('p', 'meta', fromDeck ? `Using nouns from “${deck.name}”.` : 'Using everyday nouns (this deck has too few nouns).'), panel);
  play();
}

// ---------- Verbs ----------
const DEFAULT_VERBS = ['pracować', 'mieszkać', 'czytać', 'pisać', 'mówić', 'robić', 'jeść', 'pić', 'iść', 'mieć', 'chcieć', 'móc',
  'lubić', 'kupować', 'gotować', 'spać', 'rozumieć', 'wiedzieć', 'widzieć', 'słuchać', 'oglądać', 'grać', 'płacić', 'pytać', 'jechać', 'brać'];
const PRONOUNS = [['Ja'], ['Ty'], ['On', 'Ona'], ['My'], ['Wy'], ['Oni', 'One']];
const PERSON = ['ja (I)', 'ty (you)', 'on / ona (he / she)', 'my (we)', 'wy (you all)', 'oni / one (they)'];

async function verbsOf(words) {
  const found = await Promise.all([...new Set(words)].map((w) => grammarFor(w).catch(() => null)));
  const seen = new Set();
  return found.filter((g) => {
    const e = g?.entry;
    const forms = e?.a === 'pf' ? e.fut : e?.pres; // perfective verbs have a future instead of a present
    if (e?.p !== 'v' || forms?.length !== 6 || !forms.every(Boolean) || seen.has(e.inf)) return false;
    seen.add(e.inf);
    return true;
  });
}

// Past and future need the gender for ja / ty / my / wy, so those get a ♂ / ♀ hint.
const BE_FUTURE = ['będę', 'będziesz', 'będzie', 'będziemy', 'będziecie', 'będą'];
const TENSES = [['all', 'All tenses'], ['pres', 'Present'], ['past', 'Past'], ['fut', 'Future']];
const PAST_WHO = [ // [pronoun, past row, index in row, gender hint]
  ['ja', 'm', 0, '♂'], ['ja', 'f', 0, '♀'], ['ty', 'm', 1, '♂'], ['ty', 'f', 1, '♀'],
  ['on', 'm', 2], ['ona', 'f', 2], ['my', 'v', 0, '♂'], ['my', 'nv', 0, '♀'],
  ['wy', 'v', 1, '♂'], ['wy', 'nv', 1, '♀'], ['oni', 'v', 2], ['one', 'nv', 2],
];

function verbQuestion(g, tense, perfective) {
  const e = g.entry; const p = Math.floor(Math.random() * 6);
  const more = [`All forms of ${e.inf}`, () => openGrammarSheet(g)];
  const pf = e.a === 'pf';
  if (tense === 'pres') {
    if (pf) return null; // perfective verbs have no present tense
    const forms = e.pres.map(first);
    const options = optionsFor(forms[p], forms);
    return options && { before: `${pick(PRONOUNS[p])} `, after: '.', base: e.inf, answer: forms[p], options, forms,
      why: `${PERSON[p]}: ${forms[p]} — present tense of ${e.inf}`, more };
  }
  if (tense === 'past') {
    const [who, row, k, hint] = pick(PAST_WHO);
    // Neuter ja / ty forms (robiłom) are never used, so they don't make fair options.
    const forms = ['m', 'f', 'v', 'nv'].flatMap((r) => e.past?.[r] || []).concat(e.past?.n?.[2] || []).map(first);
    const answer = first(e.past?.[row]?.[k]);
    const options = answer && optionsFor(answer, forms);
    return options && { before: `Wczoraj ${who} `, after: '.', base: hint ? `${e.inf}, ${hint}` : e.inf, answer, options, forms,
      why: `${who}${hint ? ` (${hint === '♀' ? 'women' : 'men or mixed'})` : ''}: ${answer} — past tense of ${e.inf}`, more };
  }
  // Future: a perfective verb has its own future forms; an imperfective one is będę + infinitive.
  // Usually an imperfective verb uses its perfective partner instead (robić → zrobię).
  if (!pf && perfective && Math.random() < 0.65) return verbQuestion(perfective, 'fut');
  if (pf) {
    const forms = e.fut.map(first);
    const options = optionsFor(forms[p], forms);
    return options && { before: `Jutro ${pick(PRONOUNS[p]).toLowerCase()} `, after: '.', base: e.inf, answer: forms[p], options, forms,
      why: `${e.inf} is perfective (a finished action), so it has its own future: ${forms[p]}`, more };
  }
  if (e.inf === 'móc') return null; // “będę mógł”, not “będę móc”
  return { before: `Jutro ${pick(PRONOUNS[p]).toLowerCase()} `, after: ` ${e.inf}.`, answer: BE_FUTURE[p], options: optionsFor(BE_FUTURE[p], BE_FUTURE), forms: BE_FUTURE,
    why: `future = będę, będziesz, będzie… + infinitive: ${BE_FUTURE[p]} ${e.inf}`, more };
}

async function verbsGame(root, { deck, typed, controls }) {
  let pool = await verbsOf(fewFiles(deck.words));
  const fromDeck = pool.length >= 4;
  if (!fromDeck) pool = await verbsOf(DEFAULT_VERBS);
  const partners = new Map(await Promise.all(pool.filter((g) => g.entry.pair).map(async (g) => {
    const p = await grammarFor(g.entry.pair).catch(() => null);
    return [g.entry.inf, p?.entry?.a === 'pf' && p.entry.fut?.length === 6 ? p : null];
  })));
  let tense = store('practiceTense') || 'all';
  const panel = el('div', 'panel quiz gg-quiz');
  const play = () => runQuiz(panel, () => tenOf(() =>
    { const g = pick(pool); return verbQuestion(g, tense === 'all' ? pick(['pres', 'past', 'fut']) : tense, partners.get(g.entry.inf)); }), { typed });

  const label = el('label', 'inline-select gg-case-pick');
  const select = el('select'); select.setAttribute('aria-label', 'Which tense');
  TENSES.forEach(([k, text]) => select.add(new Option(text, k)));
  select.value = tense;
  select.addEventListener('change', () => { tense = select.value; store('practiceTense', tense); play(); });
  label.appendChild(select);
  controls.prepend(label);
  root.append(el('p', 'meta', fromDeck ? `Using verbs from “${deck.name}”.` : 'Using everyday verbs.'), panel);
  play();
}

// ---------- Prepositions ----------
// Hand-written so every sentence is natural: pick the preposition that fits.
// c = the case the preposition takes here (for the chart).
const D = 1, C = 2, B = 3, N = 4, M = 5;
const PREP_WORDS = [
  ['Idę ___ sklepu.', 'do', ['do', 'na', 'w', 'z'], D, 'do + dopełniacz: going to a place you go into'],
  ['Kawa ___ mlekiem.', 'z', ['z', 'do', 'na', 'o'], N, 'z + narzędnik: “with”'],
  ['Mieszkam ___ Polsce.', 'w', ['w', 'na', 'do', 'o'], M, 'w + miejscownik: in a country, town or building'],
  ['Książka jest ___ stole.', 'na', ['na', 'w', 'do', 'za'], M, 'na + miejscownik: on a surface'],
  ['Mówimy ___ filmie.', 'o', ['o', 'na', 'z', 'w'], M, 'o + miejscownik: talking or thinking about something'],
  ['Kot jest ___ stołem.', 'pod', ['pod', 'na', 'do', 'o'], N, 'pod + narzędnik: under (where?)'],
  ['Herbata ___ cukru.', 'bez', ['bez', 'z', 'do', 'dla'], D, 'bez + dopełniacz: without'],
  ['To prezent ___ mamy.', 'dla', ['dla', 'do', 'u', 'o'], D, 'dla + dopełniacz: for someone'],
  ['Jestem ___ lekarza.', 'u', ['u', 'do', 'w', 'na'], D, 'u + dopełniacz: at someone’s place'],
  ['Idę ___ pocztę.', 'na', ['na', 'do', 'w', 'o'], B, 'na + biernik: where to, for places like poczta, dworzec, koncert'],
  ['Dziękuję ___ kawę.', 'za', ['za', 'o', 'na', 'dla'], B, 'dziękować za + biernik: thanks for something'],
  ['Spotkamy się ___ obiedzie.', 'po', ['po', 'przed', 'za', 'o'], M, 'po + miejscownik: after'],
  ['Myję ręce ___ jedzeniem.', 'przed', ['przed', 'po', 'za', 'przy'], N, 'przed + narzędnik: before'],
  ['Lampa wisi ___ stołem.', 'nad', ['nad', 'na', 'pod', 'w'], N, 'nad + narzędnik: above'],
  ['Siedzę ___ oknie.', 'przy', ['przy', 'na', 'do', 'z'], M, 'przy + miejscownik: by, next to'],
  ['Wracam ___ pracy.', 'z', ['z', 'do', 'na', 'o'], D, 'z + dopełniacz: back from a place'],
  ['Mam list ___ brata.', 'od', ['od', 'z', 'do', 'u'], D, 'od + dopełniacz: from a person'],
  ['Jedziemy ___ wakacje.', 'na', ['na', 'do', 'w', 'o'], B, 'na + biernik: going on holiday or to an event'],
  ['Gram ___ gitarze.', 'na', ['na', 'w', 'z', 'o'], M, 'grać na + miejscownik: playing an instrument'],
  ['Gram ___ piłkę.', 'w', ['w', 'na', 'z', 'do'], B, 'grać w + biernik: playing a game or sport'],
  ['Jestem ___ poczcie.', 'na', ['na', 'w', 'do', 'u'], M, 'na + miejscownik: where? for places like poczta, dworzec, koncert'],
  ['Jestem ___ szkole.', 'w', ['w', 'na', 'do', 'u'], M, 'w + miejscownik: inside a building'],
  ['Kot wchodzi ___ łóżko.', 'pod', ['pod', 'w', 'do', 'o'], B, 'pod + biernik: where to? (moving under it)'],
  ['Idę ___ kolegą.', 'z', ['z', 'do', 'u', 'o'], N, 'z + narzędnik: with someone'],
  ['Wracam ___ szkoły.', 'ze', ['ze', 'do', 'od', 'na'], D, 'ze + dopełniacz: from a place (z becomes ze before sz-, z-, s- clusters)'],
  ['Spotkajmy się ___ kinem.', 'przed', ['przed', 'po', 'w', 'do'], N, 'przed + narzędnik: in front of'],
  ['Jesteśmy ___ morzem.', 'nad', ['nad', 'do', 'w', 'o'], N, 'nad + narzędnik: by the sea or a lake'],
  ['Rozmawiamy ___ pracy.', 'o', ['o', 'do', 'z', 'na'], M, 'o + miejscownik: talking about something'],
  ['Czekam ___ autobus.', 'na', ['na', 'do', 'o', 'w'], B, 'czekać na + biernik: waiting for'],
  ['Idę ___ spacer.', 'na', ['na', 'do', 'w', 'z'], B, 'na + biernik: going for a walk, to a concert, to lunch'],
];

function prepositionsGame(root, { typed }) {
  const panel = el('div', 'panel quiz gg-quiz');
  root.append(panel);
  runQuiz(panel, () => shuffleArray(PREP_WORDS).slice(0, 10).map(([s, answer, options, c, why]) => {
    const [before, after] = s.split('___');
    return { before, after, answer, options: shuffleArray(options), why, chart: c };
  }), { typed });
}

// ---------- Aspect ----------
// The real verb difficulty: robić or zrobić? Each sentence has a clear cue (codziennie, cały
// wieczór, już, w końcu…). [sentence, the pair, right form, the other aspect's form, why]
const ASPECT = [
  ['Codziennie ___ obiad.', 'gotować / ugotować', 'gotuję', 'ugotuję', 'codziennie = a habit, so imperfective'],
  ['Wczoraj ___ obiad i poszłam na spacer.', 'gotować / ugotować', 'ugotowałam', 'gotowałam', 'one finished action, then the next one: perfective'],
  ['Kiedy zadzwonił telefon, ___ książkę.', 'czytać / przeczytać', 'czytałem', 'przeczytałem', 'an action in progress when something happened: imperfective'],
  ['Wczoraj ___ całą książkę.', 'czytać / przeczytać', 'przeczytałem', 'czytałem', 'całą: finished, with a result. Perfective'],
  ['Cały wieczór ___ telewizję.', 'oglądać / obejrzeć', 'oglądaliśmy', 'obejrzeliśmy', 'cały wieczór = how long it went on: imperfective'],
  ['Jutro ___ ten film do końca.', 'oglądać / obejrzeć', 'obejrzę', 'będę oglądać', 'one complete action in the future: perfective future'],
  ['Często ___ do mamy.', 'dzwonić / zadzwonić', 'dzwonię', 'zadzwonię', 'często = again and again: imperfective'],
  ['Obiecuję, że jutro ___ do mamy.', 'dzwonić / zadzwonić', 'zadzwonię', 'będę dzwonić', 'one call you promise to make: perfective future'],
  ['Zawsze ___ kawę z mlekiem.', 'pić / wypić', 'piję', 'wypiję', 'zawsze = a habit: imperfective'],
  ['___ kawę i wyszedłem z domu.', 'pić / wypić', 'Wypiłem', 'Piłem', 'finished, then the next action: perfective'],
  ['Kiedy byłem dzieckiem, często ___ w piłkę.', 'grać / zagrać', 'grałem', 'zagrałem', 'something you used to do: imperfective'],
  ['Już ___ zadanie domowe. Mogę wyjść?', 'robić / zrobić', 'zrobiłem', 'robiłem', 'już + the result matters now: perfective'],
  ['Długo ___ to zadanie.', 'robić / zrobić', 'robiłem', 'zrobiłem', 'długo = how long it took: imperfective'],
  ['Codziennie ___ chleb w tym sklepie.', 'kupować / kupić', 'kupuję', 'kupię', 'codziennie = a habit: imperfective'],
  ['Wczoraj ___ nowy telefon.', 'kupować / kupić', 'kupiłam', 'kupowałam', 'one purchase, done: perfective'],
  ['Zwykle ___ o siódmej.', 'wstawać / wstać', 'wstaję', 'wstanę', 'zwykle = usually: imperfective'],
  ['Jutro ___ o piątej, bo mam samolot.', 'wstawać / wstać', 'wstanę', 'będę wstawać', 'one moment in the future: perfective future'],
  ['Kiedy ___ do domu, zadzwoń do mnie.', 'wracać / wrócić', 'wrócisz', 'będziesz wracać', 'once you have got home: perfective future'],
  ['Proszę, ___ okno, jest gorąco.', 'otwierać / otworzyć', 'otwórz', 'otwieraj', 'asking for one action: perfective imperative'],
  ['Nie ___ okna, jest zimno!', 'otwierać / otworzyć', 'otwieraj', 'otwórz', 'don’t do it: negative commands are usually imperfective'],
  ['Ona ___ list już dwie godziny.', 'pisać / napisać', 'pisze', 'napisze', 'still going on now: imperfective (perfective verbs have no present)'],
  ['Jak tylko ___ list, wyślę go.', 'pisać / napisać', 'napiszę', 'będę pisać', 'as soon as it’s finished: perfective future'],
  ['W końcu ___ ten problem!', 'rozwiązywać / rozwiązać', 'rozwiązałem', 'rozwiązywałem', 'w końcu = finally done: perfective'],
  ['Zwykle ___ śniadanie o ósmej.', 'jeść / zjeść', 'jem', 'zjem', 'zwykle = a habit: imperfective'],
  ['Szybko ___ śniadanie i pobiegłem do pracy.', 'jeść / zjeść', 'zjadłem', 'jadłem', 'finished, then the next action: perfective'],
];

function aspectGame(root, { typed }) {
  const panel = el('div', 'panel quiz gg-quiz');
  root.append(el('p', 'meta', 'Imperfective = ongoing, repeated or how long. Perfective = one finished action with a result.'), panel);
  runQuiz(panel, () => shuffleArray(ASPECT).slice(0, 10).map(([s, base, answer, other, why]) => {
    const [before, after] = s.split('___');
    return { before, after, base, answer, options: shuffleArray([answer, other]), forms: [answer, other], why };
  }), { typed });
}

// ---------- Listen ----------
// Hear a word from the deck, then pick or type it: reading a word and catching it by ear are
// different skills, and listening is the one learners usually lack.
function listenGame(root, { deck, typed, learningLang }) {
  const word = (c) => String(c.answer || '').split(/\s+\/\s+/)[0].trim();
  const pool = (deck.cards || []).filter((c) => word(c) && word(c).length <= 40);
  const panel = el('div', 'panel quiz gg-quiz');
  const voice = !window.speechSynthesis?.getVoices().length || hasVoiceFor(learningLang);
  root.append(el('p', 'meta', voice
    ? `Words from “${deck.name}”. Press Play as often as you like.`
    : 'Your device has no voice for this language, so there’s nothing to hear. Add one in your system’s speech settings.'), panel);
  const words = [...new Set(pool.map(word))];
  runQuiz(panel, () => shuffleArray(pool).slice(0, 10).map((c) => {
    const answer = word(c);
    const options = optionsFor(answer, words);
    return options && { audio: answer, lang: learningLang, answer, options, forms: words, why: `${answer} means “${c.question}”` };
  }).filter(Boolean), { typed, kind: 'listen' });
}

// ---------- Page ----------
const GAMES = {
  cases: ['Cases', 'Put the noun in the right case.', casesGame],
  verbs: ['Verbs', 'The right form for the person and the tense.', verbsGame],
  prepositions: ['Prepositions', 'Pick the preposition that fits the sentence.', prepositionsGame],
  aspect: ['Aspect', 'Robić or zrobić? Pick the form that fits.', aspectGame],
  listen: ['Listen', 'Hear the word, then pick or type it.', listenGame],
};

let token = 0;
/** Renders one game into #practiceContainer. deck = { name, words } (the deck picked in Study). */
export async function renderPractice(kind, { learningLang, deck }) {
  const root = document.getElementById('practiceContainer');
  if (!root) return;
  const t = ++token;
  if (learningLang && learningLang !== 'pl' && kind !== 'listen') {
    root.replaceChildren(el('h2', null, 'Grammar practice'), el('p', 'meta', 'Grammar practice is for Polish for now.'));
    return;
  }
  const [title, intro, game] = GAMES[kind] || GAMES.cases;
  const typed = store('practiceAnswerMode') === 'type';

  const head = el('div', 'gg-practice-head');
  const text = el('div');
  text.append(el('h2', null, title), el('p', 'meta', intro));
  const controls = el('div', 'gg-controls');
  const modes = el('div', 'segmented gg-answer-mode');
  modes.setAttribute('role', 'group'); modes.setAttribute('aria-label', 'How to answer');
  [['pick', 'Pick'], ['type', 'Type']].forEach(([k, label]) => {
    const b = el('button', null, label); b.type = 'button';
    b.setAttribute('aria-pressed', String((k === 'type') === typed));
    b.addEventListener('click', () => { store('practiceAnswerMode', k); renderPractice(kind, { learningLang, deck }); });
    modes.appendChild(b);
  });
  controls.appendChild(modes);
  head.append(text, controls);

  root.innerHTML = loader('Loading…');
  const body = el('div', 'gg-practice');
  await game(body, { deck, typed, controls, learningLang });
  if (t !== token) return; // switched game while loading
  root.replaceChildren(head, body);
}
