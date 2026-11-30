// ============ TODAY'S PLAN ============
// A short route through the day, so nobody opens the app wondering what to do:
// review what's due → reach the daily goal → one grammar round → read or write.
// Each step ticks itself off when it's done. Nothing is scored.

import { dayKey } from './profile.js';

const GRAMMAR = [
  ['/study/verbs', 'Practise verbs'], ['/study/cases', 'Practise cases'],
  ['/study/aspect', 'Practise aspect'], ['/study/prepositions', 'Practise prepositions'],
];
const dayNumber = (now = new Date()) => Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
const did = (kind) => { try { return localStorage.getItem(`did-${kind}`) === dayKey(); } catch { return false; } };

/** Call when the learner does something; ticks that step of today's plan. */
export function completeChallenge(kind) {
  if (did(kind)) return;
  try { localStorage.setItem(`did-${kind}`, dayKey()); } catch { return; }
  window.toast?.('Ticked off on today’s plan. Nice work!', 'success');
}

/** The four steps for today. due / done / goal come from the learner's cards and activity. */
export function todayPlan({ due, done, goal }) {
  const day = dayNumber();
  const [grammarGo, grammarLabel] = GRAMMAR[day % GRAMMAR.length];
  const read = day % 2 === 0;
  return [
    { text: due ? `Review ${due} word${due === 1 ? '' : 's'} that ${due === 1 ? 'is' : 'are'} due` : 'Review: nothing due right now', done: !due, go: '/review', label: 'Review' },
    { text: done >= goal ? `Daily goal reached: ${done} cards answered` : `Answer ${goal} cards (${done} so far)`, done: done >= goal, go: '/study/learn', label: 'Learn new words' },
    { text: `One round of ${grammarLabel.replace('Practise ', '')}`, done: did('grammar'), go: grammarGo, label: grammarLabel },
    read
      ? { text: 'Read a short story, out loud if you can', done: did('story'), go: '/stories', label: 'Pick a story' }
      : { text: 'Write a few sentences in your notebook', done: did('note'), go: '/notes', label: 'Open notebook' },
  ];
}
