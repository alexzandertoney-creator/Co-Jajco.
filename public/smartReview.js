// ============ REVIEW (spaced repetition) ============
// Shows the cards whose review date has arrived, plus a few new ones each session.
// "I knew it" schedules a card further out; "Not yet" brings it back later in
// this session and resets its schedule. See scheduleCard() in js/utils.js.

import { scheduleCard, isDue, isNew, shuffleArray, gradeAnswer } from './js/utils.js';
import { speakText } from './js/tts.js';
import { loadProfile, recordAnswer } from './js/profile.js';
import { renderIdentity } from './js/home.js';
import { mascot } from './js/art.js';
import { showCardGrammar, grammarFor } from './js/grammar.js';
import { fixReversedDecks } from './js/data.js';
import { showExample } from './js/examples.js';

const NEW_PER_SESSION = 10;
const ALL = 'all';

const $ = (id) => document.getElementById(id);
const cardEl = $('card');
const questionEl = $('question');
const answerEl = $('answer');
const noteEl = $('answerNote');
const progressEl = $('cardProgress');
const deckSelect = $('reviewDeckSelect');
const speakModeSelect = $('speakMode');

let user = null;
let decks = [];
let queue = [];        // [{ card, deck }]
let index = 0;
let frontIsQuestion = true; // question = meaning, answer = word being learned
let reviewedThisSession = 0;
let practice = false;  // "Review again" round: answers don't move the schedule
let seen = [];         // cards answered this round, for "Review again"

const authHeaders = () => ({ Authorization: `Bearer ${localStorage.getItem('token')}` });

// ---------- Loading ----------

async function loadUser() {
  if (!localStorage.getItem('token')) return (window.location.href = '/login'), null;
  try {
    const res = await fetch('/api/auth/me', { headers: authHeaders() });
    if (res.status === 401 || res.status === 403) {
      localStorage.removeItem('token');
      window.location.href = '/login';
      return null;
    }
    if (!res.ok) throw new Error(res.status);
    return res.json();
  } catch {
    toast('Can’t reach the server right now. Refresh to try again.', 'error');
    return null;
  }
}

async function init() {
  const profileReady = loadProfile();
  user = await loadUser();
  if (!user) return document.body.classList.remove('app-loading');
  await profileReady;
  renderIdentity(user);
  try {
    const res = await fetch('/api/library/decks', { headers: authHeaders() });
    if (!res.ok) throw new Error(res.status);
    decks = (await res.json()).filter(d => d.learningLang === user.learningLang && d.nativeLang === user.nativeLang);
    await fixReversedDecks(decks);
  } catch {
    toast('Couldn’t load your decks. Refresh to try again.', 'error');
    document.body.classList.remove('app-loading');
    return;
  }

  const dueIn = (deck) => deck.cards.filter(c => isDue(c)).length;
  deckSelect.replaceChildren(new Option(`All decks`, ALL));
  decks.forEach(d => deckSelect.add(new Option(`${d.name}${dueIn(d) ? ` (${dueIn(d)} due)` : ''}`, String(d.id))));
  // "Review this deck" from Flashcards preselects that deck.
  const wanted = new URLSearchParams(location.search).get('deck');
  if (wanted && decks.some((d) => String(d.id) === wanted)) deckSelect.value = wanted;
  deckSelect.addEventListener('change', buildQueue);
  buildQueue();
}

function chosenItems() {
  const chosen = deckSelect.value === ALL ? decks : decks.filter(d => String(d.id) === deckSelect.value);
  return chosen.flatMap(deck => (deck.cards || []).map(card => ({ card, deck })));
}

function buildQueue() {
  const items = chosenItems();
  // Shuffled every session so the order itself can't be memorised.
  const due = shuffleArray(items.filter(i => isDue(i.card)));
  const fresh = shuffleArray(items.filter(i => isNew(i.card))).slice(0, NEW_PER_SESSION);
  startRound([...due, ...fresh], false, queue => (queue.length
    ? `${due.length} due for review${fresh.length ? ` · ${fresh.length} new` : ''}`
    : 'Cards come back right before you’d forget them.'));
  document.body.classList.remove('app-loading');
}

function startRound(items, isPractice, summary) {
  queue = items;
  index = 0;
  practice = isPractice;
  seen = [];
  reviewedThisSession = 0;
  $('reviewSummary').textContent = summary(queue);
  updateBadge();
  showCard();
}

// ---------- Session ----------

function showCard() {
  const done = !queue.length;
  $('smartReviewContainer').style.display = done ? 'none' : 'flex';
  $('reviewDone').hidden = !done;
  if (done) return renderDone();

  const { card } = queue[index];
  cardEl.classList.add('no-transition');
  cardEl.classList.remove('flipped');
  requestAnimationFrame(() => {
    questionEl.textContent = frontIsQuestion ? card.question : card.answer;
    answerEl.textContent = frontIsQuestion ? card.answer : card.question;
    noteEl.textContent = card.note || '';
    noteEl.hidden = !card.note;
    showExample(document.getElementById('answerExample'), card, user?.learningLang);
    showCardGrammar(cardEl, card, frontIsQuestion, user?.learningLang);
    requestAnimationFrame(() => cardEl.classList.remove('no-transition'));
    setTimeout(autoSpeak, 50); // after the new word is on screen: starting speech can stall a frame
  });
  // Load the next card's grammar now, so its line is ready when it comes up.
  const next = queue[(index + 1) % queue.length]?.card;
  if (next?.answer && user?.learningLang === 'pl') grammarFor(next.answer).catch(() => {});
  progressEl.textContent = `${index + 1} / ${queue.length}`;
  showTyping();
}

// ---------- Typed answers ----------
// Typing the word is an honest test: “I knew it” is easy to click when you half knew it.
const answerMode = $('answerMode');
try { answerMode.value = localStorage.getItem('reviewAnswerMode') || 'flip'; } catch { /* storage blocked */ }
let typedResult = null;
function showTyping() {
  const typing = answerMode.value === 'type';
  $('studyControls').hidden = typing;
  $('typeAnswer').hidden = !typing;
  $('typedFeedback').hidden = true;
  typedResult = null;
  const input = $('typedAnswer');
  input.value = ''; input.readOnly = false; input.className = '';
  $('typedCheck').textContent = 'Check';
  if (typing) input.focus({ preventScroll: true });
}
$('typeAnswer').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!queue.length) return;
  if (typedResult) return answer(typedResult !== 'wrong'); // second Enter: next card
  const input = $('typedAnswer');
  if (!input.value.trim()) return input.focus();
  const { card } = queue[index];
  const expected = frontIsQuestion ? card.answer : card.question;
  const { result, expected: shown } = gradeAnswer(input.value, expected);
  typedResult = result;
  input.readOnly = true;
  input.className = result === 'wrong' ? 'incorrect' : 'correct';
  const fb = $('typedFeedback');
  fb.className = `typed-feedback ${result === 'wrong' ? 'incorrect' : 'correct'}`;
  fb.textContent = result === 'correct' ? 'Correct!' : result === 'almost' ? `Nearly: ${shown || expected}. Mind the accents.` : `Not quite. It’s ${expected}.`;
  fb.hidden = false;
  $('typedCheck').textContent = 'Next';
  if (!cardEl.classList.contains('flipped')) flip();
  $('typedCheck').focus({ preventScroll: true });
});
answerMode.addEventListener('change', () => {
  try { localStorage.setItem('reviewAnswerMode', answerMode.value); } catch { /* storage blocked */ }
  showTyping();
});

function answer(correct) {
  if (!queue.length) return;
  const item = queue[index];
  const { card, deck } = item;
  if (!practice) {
    if (!card.stats) card.stats = { correct: 0, incorrect: 0 };
    card.stats[correct ? 'correct' : 'incorrect']++;
    scheduleCard(card, correct);
    saveCard(deck, card);
  }
  recordAnswer();
  if (!seen.includes(item)) seen.push(item);
  reviewedThisSession++;

  queue.splice(index, 1);
  if (!correct) queue.push(item); // try it again before the session ends
  if (index >= queue.length) index = 0;
  updateBadge();
  showCard();
}

function renderDone() {
  $('reviewSummary').textContent = reviewedThisSession
    ? `Session complete · ${reviewedThisSession} review${reviewedThisSession === 1 ? '' : 's'}`
    : 'Cards come back right before you’d forget them.';
  const box = $('reviewDone');
  box.replaceChildren();
  const h = document.createElement('h2');
  const p = document.createElement('p');
  p.className = 'meta';
  const all = decks.flatMap(d => d.cards || []);

  if (!all.length) {
    h.textContent = 'Nothing to review yet';
    p.textContent = 'Add a deck and study it once. Cards then come back here when they’re due.';
  } else {
    h.textContent = reviewedThisSession ? 'All caught up!' : 'Nothing due right now';
    const next = Math.min(...all.filter(c => c.srs && c.srs.due > Date.now()).map(c => c.srs.due));
    p.textContent = Number.isFinite(next)
      ? `Next review ${whenText(next)}. Come back then and these words will stick.`
      : 'Study some cards and they’ll be scheduled here.';
  }
  const actions = document.createElement('div');
  actions.className = 'actions';
  const button = (text, ghost, onClick) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    if (ghost) b.className = 'ghost';
    b.addEventListener('click', onClick);
    actions.appendChild(b);
  };
  const unseen = chosenItems().filter(i => isNew(i.card));
  if (unseen.length) {
    const n = Math.min(NEW_PER_SESSION, unseen.length);
    button(`Learn ${n} new word${n === 1 ? '' : 's'}`, false, () =>
      startRound(shuffleArray(unseen).slice(0, n), false, q => `${q.length} new`));
  }
  if (seen.length) {
    const again = seen;
    button('Review again', !!unseen.length, () =>
      startRound(shuffleArray(again), true, () => 'Practice round · your schedule stays as it is'));
  }
  const home = document.createElement('a');
  home.href = '/';
  home.className = unseen.length || seen.length ? 'button-link ghost' : 'button-link';
  home.textContent = 'Back to studying';
  actions.appendChild(home);
  const art = document.createElement('div');
  art.innerHTML = mascot(reviewedThisSession ? 'cheer' : 'rest');
  box.append(art.firstElementChild, h, p, actions);
}

function whenText(ts) {
  const days = Math.round((new Date(ts).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86400000);
  if (days <= 0) return 'later today';
  if (days === 1) return 'tomorrow';
  return `in ${days} days`;
}

// Saves just the answered card's progress (no whole-deck rewrite), one request at a time.
let saveChain = Promise.resolve();
function saveCard(deck, card) {
  saveChain = saveChain.then(async () => {
    try {
      const res = await fetch(`/api/library/decks/${deck.id}/card`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({
          match: { question: card.question, answer: card.answer },
          set: { stats: card.stats, srs: card.srs, lastReviewed: card.lastReviewed },
        }),
      });
      if (!res.ok) throw new Error(res.status);
    } catch {
      toast('Couldn’t save your progress. Check your connection.', 'error');
    }
  });
}

function updateBadge() {
  const badge = $('dueBadge');
  if (!badge) return;
  const n = decks.reduce((sum, d) => sum + (d.cards || []).filter(c => isDue(c)).length, 0);
  badge.textContent = n > 99 ? '99+' : String(n);
  badge.hidden = n === 0;
}

// ---------- Speech ----------

function speakSide(back) {
  const { card } = queue[index] || {};
  if (!card) return;
  // question = meaning (native language), answer = word being learned
  const showingQuestion = frontIsQuestion !== back;
  speakText(showingQuestion ? card.question : card.answer, showingQuestion ? user.nativeLang : user.learningLang);
}

function autoSpeak() {
  const mode = speakModeSelect.value;
  if (mode === 'off' || !queue.length) return;
  const flipped = cardEl.classList.contains('flipped');
  const showingQuestion = frontIsQuestion !== flipped;
  if (mode === 'both' || (mode === 'learning' && !showingQuestion) || (mode === 'native' && showingQuestion)) speakSide(flipped);
}

// ---------- Controls ----------

function flip() {
  cardEl.classList.toggle('flipped');
  setTimeout(autoSpeak, 50);
}
const step = (d) => {
  if (!queue.length) return;
  index = (index + d + queue.length) % queue.length;
  showCard();
};

$('correctBtn').addEventListener('click', () => answer(true));
$('incorrectBtn').addEventListener('click', () => answer(false));
$('next').addEventListener('click', () => step(1));
$('prev').addEventListener('click', () => step(-1));
$('swapSides').addEventListener('click', () => { frontIsQuestion = !frontIsQuestion; showCard(); });
$('speakFrontBtn').addEventListener('click', (e) => { e.stopPropagation(); speakSide(false); });
$('speakBackBtn').addEventListener('click', (e) => { e.stopPropagation(); speakSide(true); });
cardEl.addEventListener('click', (e) => { if (!e.target.closest('button')) flip(); });

document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || !queue.length) return;
  if (e.target.closest('input, textarea, select, [contenteditable], .select-wrap') || document.querySelector('dialog[open]')) return;
  if (e.key === ' ') { e.preventDefault(); flip(); }
  else if (e.key === 'ArrowRight') step(1);
  else if (e.key === 'ArrowLeft') step(-1);
  else if (e.key === 'c' || e.key === '2') answer(true);
  else if (e.key === 'i' || e.key === '1') answer(false);
});

$('logoutBtn')?.addEventListener('click', () => {
  localStorage.removeItem('token');
  window.location.href = '/login';
});

document.body.classList.add('study-mode');
init();
