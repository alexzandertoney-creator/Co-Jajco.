// Self-check for the answer grader: node tests/grading.test.mjs
import assert from 'node:assert/strict';
import { gradeAnswer as g, esc } from '../public/js/utils.js';

assert.equal(g('Dziękuję', 'dziękuję').result, 'correct');
assert.equal(g('  dziękuję! ', 'Dziękuję.').result, 'correct');
assert.equal(g('dziekuje', 'dziękuję').result, 'almost');
assert.equal(g('zolw', 'żółw').result, 'almost');
assert.equal(g('hi', 'hello / hi').result, 'correct');
assert.equal(g('hi', 'hello / hi').expected, 'hi');
assert.equal(g('helo', 'hello').result, 'almost');      // one typo, 5+ letters
assert.equal(g('cat', 'car').result, 'wrong');          // short words must be exact
assert.equal(g('', 'jajko').result, 'wrong');
assert.equal(g('mleko', 'jajko').result, 'wrong');
assert.equal(esc('<img onerror=x>"\''), '&lt;img onerror=x&gt;&quot;&#39;');
console.log('grading ok');

// Spaced repetition schedule
import { scheduleCard, isDue, isNew } from '../public/js/utils.js';
const t0 = new Date('2026-01-10T15:00:00').getTime();
const c = { question: 'egg', answer: 'jajko' };
assert.ok(isNew(c));
scheduleCard(c, true, t0);   assert.equal(c.srs.interval, 1);
assert.ok(!isDue(c, t0));
assert.ok(isDue(c, new Date('2026-01-11T08:00:00').getTime())); // due next morning
scheduleCard(c, true, t0);   assert.equal(c.srs.interval, 3);
scheduleCard(c, true, t0);   assert.ok(c.srs.interval > 3);    // then grows by ease
scheduleCard(c, false, t0);  assert.equal(c.srs.interval, 0);
assert.ok(isDue(c, t0));                                          // a miss comes back today
assert.ok(c.srs.ease >= 1.3);
console.log('srs ok');

// Streak math
import { streak, bestStreak } from '../public/js/profile.js';
const key = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toLocaleDateString('en-CA'); };
const act = { [key(0)]: 3, [key(1)]: 5, [key(2)]: 1, [key(5)]: 2, [key(6)]: 2, [key(7)]: 2, [key(8)]: 2 };
assert.equal(streak(act), 3);                       // today, yesterday, day before
assert.equal(streak({ [key(1)]: 2, [key(2)]: 2 }), 2); // not studied yet today: streak still counts
assert.equal(streak({ [key(2)]: 2 }), 0);            // missed yesterday: broken
assert.equal(bestStreak(act), 4);                    // days 5–8
console.log('streak ok');

// Decks saved with sides swapped (Polish on the question side) are spotted by their accents.
import { looksReversed } from '../public/js/utils.js';
const pl = [['cat', 'kot'], ['spoon', 'łyżka'], ['match', 'zapałka'], ['kitchen', 'kuchnia'], ['fridge', 'lodówka'], ['pot', 'garnek'], ['plate', 'talerz'], ['oven', 'piekarnik'], ['bread', 'chleb'], ['water', 'woda'], ['honey', 'miód']];
const deck = (pairs, learningLang = 'pl') => ({ learningLang, cards: pairs.map(([question, answer]) => ({ question, answer })) });
assert.equal(looksReversed(deck(pl)), false);                              // English → Polish: right way round
assert.equal(looksReversed(deck(pl.map(([q, a]) => [a, q]))), true);       // Polish on the front: reversed
assert.equal(looksReversed(deck(pl.slice(0, 2).map(([q, a]) => [a, q]))), false); // too few cards to be sure
assert.equal(looksReversed(deck(pl.map(([q, a]) => [a, q]), 'en')), false); // Polish speaker learning English
assert.equal(looksReversed(deck(pl.map(([q, a]) => [`Correct this: ${a}`, a]))), false); // both sides Polish
console.log('reversed decks ok');

// Voice choice: never a macOS novelty voice, better voices first.
import { bestVoice } from '../public/js/tts.js';
const V = (name, lang, d = false) => ({ name, lang, default: d });
const mac = [V('Albert', 'en-US'), V('Bad News', 'en-US'), V('Fred', 'en-US'), V('Samantha', 'en-US'), V('Zosia', 'pl-PL'), V('Daniel', 'en-GB')];
assert.equal(bestVoice(mac, 'en-US').name, 'Samantha');
assert.equal(bestVoice([V('Albert', 'en-US'), V('Daniel', 'en-GB')], 'en-US').name, 'Daniel');
assert.equal(bestVoice([V('Samantha', 'en-US'), V('Ava (Premium)', 'en-US')], 'en-US').name, 'Ava (Premium)');
assert.equal(bestVoice(mac, 'pl-PL').name, 'Zosia');
assert.equal(bestVoice([V('Albert', 'en-US')], 'en-US'), null); // the browser's default beats a joke voice
console.log('VOICE CHECKS PASSED');
