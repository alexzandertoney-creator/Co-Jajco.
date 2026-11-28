// ============ GRAMMAR PRACTICE (Study → Cases · Verbs · Prepositions) ============
// Fill-the-gap games. Each game builds 10 questions; one shared quiz runs them, with
// pick-an-answer or typed answers, and for cases and prepositions a pop-up endings chart.

import { CASES, grammarFor, openGrammarSheet } from './grammar.js';
import { shuffleArray, gradeAnswer } from './utils.js';
import { mascot, loader } from './art.js';
import { CASE_CHART } from './caseChart.js';
import { nouns, fewFiles, chartTable } from './grammarGuide.js';
import { completeChallenge } from './challenge.js';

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
function runQuiz(panel, makeQuestions, { typed }) {
  let qs = []; let i = 0; let score = 0;
  const start = () => { qs = makeQuestions(); i = 0; score = 0; show(); };

  const show = () => {
    panel.replaceChildren();
    if (!qs.length) {
      panel.appendChild(el('p', 'meta', 'Not enough words to make questions here. Try another deck or “All cases”.'));
      return;
    }
    if (i >= qs.length) {
      completeChallenge('grammar');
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
    sentence.append(q.before, el('span', 'gg-gap', '____'), q.after);
    if (q.base) sentence.appendChild(el('span', 'gg-base', ` (${q.base})`));
    panel.appendChild(sentence);
    const fb = el('p', 'gg-feedback');

    const finish = (result) => {
      const ok = result !== 'wrong';
      if (ok) score++;
      sentence.querySelector('.gg-gap').textContent = q.answer;
      fb.className = `gg-feedback ${ok ? 'correct' : 'incorrect'}`;
      fb.textContent = `${result === 'correct' ? 'Correct! ' : result === 'almost' ? `Nearly — it’s ${q.answer} (mind the accents). ` : `It’s ${q.answer}. `}${q.why}${/[.?!]$/.test(q.why) ? '' : '.'}`;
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
      input.setAttribute('aria-label', 'Your answer'); input.placeholder = 'Type the missing word';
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
    if (e?.p !== 'v' || e.pres?.length !== 6 || !e.pres.every(Boolean) || seen.has(e.inf)) return false;
    seen.add(e.inf);
    return true;
  });
}

async function verbsGame(root, { deck, typed }) {
  let pool = await verbsOf(fewFiles(deck.words));
  const fromDeck = pool.length >= 4;
  if (!fromDeck) pool = await verbsOf(DEFAULT_VERBS);
  const panel = el('div', 'panel quiz gg-quiz');
  root.append(el('p', 'meta', `Present tense: the right form for each person. ${fromDeck ? `Using verbs from “${deck.name}”.` : 'Using everyday verbs.'}`), panel);
  runQuiz(panel, () => tenOf(() => {
    const g = pick(pool); const p = Math.floor(Math.random() * 6);
    const forms = g.entry.pres.map(first);
    const options = optionsFor(forms[p], forms);
    if (!options) return null;
    return { before: `${pick(PRONOUNS[p])} `, after: '.', base: g.entry.inf, answer: forms[p], options, forms,
      why: `${PERSON[p]}: ${forms[p]} — present tense of ${g.entry.inf}`, more: [`All forms of ${g.entry.inf}`, () => openGrammarSheet(g)] };
  }), { typed });
}

// ---------- Prepositions ----------
// Hand-written so every sentence is natural. Two kinds: pick the preposition, or pick the
// form that follows it. c = the case the preposition takes here (for the chart).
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
];
const PREP_FORMS = [
  ['Idę do ___.', 'sklep', 'sklepu', ['sklep', 'sklepu', 'sklepie', 'sklepem'], D, 'do + dopełniacz'],
  ['Mieszkam w ___.', 'Warszawa', 'Warszawie', ['Warszawa', 'Warszawy', 'Warszawie', 'Warszawę'], M, 'w + miejscownik: where?'],
  ['Idę na ___.', 'poczta', 'pocztę', ['poczta', 'poczty', 'pocztę', 'poczcie'], B, 'na + biernik: where to?'],
  ['Jestem na ___.', 'poczta', 'poczcie', ['poczta', 'poczty', 'pocztę', 'poczcie'], M, 'na + miejscownik: where?'],
  ['Kawa z ___.', 'mleko', 'mlekiem', ['mleko', 'mleka', 'mlekiem', 'mleku'], N, 'z + narzędnik: with'],
  ['Herbata bez ___.', 'cukier', 'cukru', ['cukier', 'cukru', 'cukrem', 'cukrze'], D, 'bez + dopełniacz'],
  ['Rozmawiamy o ___.', 'praca', 'pracy', ['praca', 'pracy', 'pracę', 'pracą'], M, 'o + miejscownik: about'],
  ['Kot śpi pod ___.', 'łóżko', 'łóżkiem', ['łóżko', 'łóżka', 'łóżkiem', 'łóżku'], N, 'pod + narzędnik: where?'],
  ['Kot wchodzi pod ___.', 'łóżko', 'łóżko', ['łóżko', 'łóżka', 'łóżkiem', 'łóżku'], B, 'pod + biernik: where to? (moving under it)'],
  ['To prezent dla ___.', 'mama', 'mamy', ['mama', 'mamy', 'mamie', 'mamę'], D, 'dla + dopełniacz'],
  ['Idę z ___.', 'kolega', 'kolegą', ['kolega', 'kolegi', 'koledze', 'kolegą'], N, 'z + narzędnik: with someone'],
  ['Wracam ze ___.', 'szkoła', 'szkoły', ['szkoła', 'szkoły', 'szkole', 'szkołą'], D, 'z (ze) + dopełniacz: from a place'],
  ['Jestem w ___.', 'szkoła', 'szkole', ['szkoła', 'szkoły', 'szkole', 'szkołą'], M, 'w + miejscownik: where?'],
  ['Idę do ___.', 'lekarz', 'lekarza', ['lekarz', 'lekarza', 'lekarzu', 'lekarzem'], D, 'do + dopełniacz, for people too'],
  ['Dziękuję za ___.', 'pomoc', 'pomoc', ['pomoc', 'pomocy', 'pomocą'], B, 'za + biernik: thanks for'],
  ['Spotkajmy się przed ___.', 'kino', 'kinem', ['kino', 'kina', 'kinem', 'kinie'], N, 'przed + narzędnik: in front of'],
  ['Jedziemy nad ___.', 'morze', 'morze', ['morze', 'morza', 'morzem', 'morzu'], B, 'nad + biernik: where to? (to the sea, a lake)'],
  ['Jesteśmy nad ___.', 'morze', 'morzem', ['morze', 'morza', 'morzem', 'morzu'], N, 'nad + narzędnik: where? (by the sea)'],
];

function prepositionsGame(root, { typed }) {
  const panel = el('div', 'panel quiz gg-quiz');
  root.append(el('p', 'meta', 'Pick the preposition, or the form that comes after it.'), panel);
  const questions = [
    ...PREP_WORDS.map(([s, answer, options, c, why]) => ({ s, answer, options, c, why })),
    ...PREP_FORMS.map(([s, base, answer, options, c, why]) => ({ s, base, answer, options, c, why })),
  ];
  runQuiz(panel, () => shuffleArray(questions).slice(0, 10).map(({ s, base, answer, options, c, why }) => {
    const [before, after] = s.split('___');
    return { before, after, base, answer, options: shuffleArray(options), why, chart: c };
  }), { typed });
}

// ---------- Page ----------
const GAMES = {
  cases: ['Cases', 'Put the noun in the right case.', casesGame],
  verbs: ['Verbs', 'Match the verb to the person.', verbsGame],
  prepositions: ['Prepositions', 'Which preposition, and which case after it?', prepositionsGame],
};

let token = 0;
/** Renders one game into #practiceContainer. deck = { name, words } (the deck picked in Study). */
export async function renderPractice(kind, { learningLang, deck }) {
  const root = document.getElementById('practiceContainer');
  if (!root) return;
  const t = ++token;
  if (learningLang && learningLang !== 'pl') {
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
  await game(body, { deck, typed, controls });
  if (t !== token) return; // switched game while loading
  root.replaceChildren(head, body);
}
