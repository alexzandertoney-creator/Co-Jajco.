// ============ DAILY CHALLENGE ============
// One small task a day on Home, picked by the date. It ticks itself off when you do it:
// saving a note, opening a story, or finishing a grammar round. Nothing is checked or scored.

import { dayKey } from './profile.js';

const TASKS = [
  { kind: 'note', text: 'Write a few sentences in your notebook', go: '/notes', label: 'Open notebook' },
  { kind: 'grammar', text: 'Finish a round of case practice', go: '/study/cases', label: 'Practise cases' },
  { kind: 'story', text: 'Read a story', go: '/stories', label: 'Pick a story' },
  { kind: 'grammar', text: 'Finish a round of verb practice', go: '/study/verbs', label: 'Practise verbs' },
  { kind: 'note', text: 'Write about your day in your notebook', go: '/notes', label: 'Open notebook' },
  { kind: 'grammar', text: 'Finish a round of preposition practice', go: '/study/prepositions', label: 'Practise prepositions' },
  { kind: 'story', text: 'Read a story out loud', go: '/stories', label: 'Pick a story' },
];
const KEY = 'challengeDone';

export function todayChallenge(now = new Date()) {
  const day = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
  const task = TASKS[day % TASKS.length];
  let done = false;
  try { done = localStorage.getItem(KEY) === dayKey(now); } catch { /* storage blocked */ }
  return { ...task, done };
}

/** Call when the learner does something; ticks today's challenge if it's that kind. */
export function completeChallenge(kind) {
  const task = todayChallenge();
  if (task.done || task.kind !== kind) return;
  try { localStorage.setItem(KEY, dayKey()); } catch { return; }
  window.toast?.('Today’s challenge done. Nice work!', 'success');
}
