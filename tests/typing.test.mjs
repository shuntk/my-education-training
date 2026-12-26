// Run with: node tests/typing.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const source = readFileSync(new URL('../typing.js', import.meta.url), 'utf8').replaceAll('export function ', 'function ');
const listeners = {}, windowListeners = {};
function element() {
  const nodes = new Map(), classes = new Set();
  return {
    dataset: {}, style: {}, textContent: '', hidden: false, disabled: false,
    classList: { add: x => classes.add(x), remove: x => classes.delete(x), toggle(x, v) { v ? classes.add(x) : classes.delete(x); }, contains: x => classes.has(x) },
    addEventListener(type, fn) { this[type] = fn; },
    querySelector(selector) { if (!nodes.has(selector)) nodes.set(selector, element()); return nodes.get(selector); },
    querySelectorAll() { return []; },
    setAttribute() {}, focus() {}, scrollIntoView() {}, replaceWith() {},
    set innerHTML(s) { this.html = s; nodes.clear(); this.firstElementChild = { html: s }; },
  };
}
const document = { hidden: false, createElement: element, addEventListener: (type, fn) => { listeners[type] = fn; } };
const window = { addEventListener: (type, fn) => { windowListeners[type] = fn; } };
const api = new Function('document', 'window', `${source}\nreturn { createTypingGame, makeTypingLesson, recognizeTypingLayout, normalizeTypingProgress, typingRound, nextTypingStage, awardTypingCapture, typingEvolution, typingCreatureName };`)(document, window);
const { createTypingGame, makeTypingLesson, recognizeTypingLayout, normalizeTypingProgress, typingRound, nextTypingStage, typingEvolution, typingCreatureName } = api;

// Exercise varied seeds, including constant extreme inputs, rather than a single lucky shuffle.
let seed = 1947;
const seeded = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const pools = ['fj', 'fjdk', 'fjdk', 'fjdksl', 'fjdksl', 'fjdksl', ...Array(6).fill('fjdksla;')];
const left = key => 'asdf'.includes(key);
for (let stage = 0; stage < 12; stage++) {
  for (const random of [() => 0, () => .999999, ...Array(30).fill(seeded)]) {
    const keys = makeTypingLesson(stage, random);
    assert.equal(keys.length, 10, 'every new encounter requires ten correct keystrokes');
    assert.ok(keys.every(key => pools[stage].includes(key)), 'only unlocked home-row keys');
    assert.equal(keys.filter(left).length, 5, 'five presses per hand');
    for (let i = 1; i < keys.length; i++) {
      assert.notEqual(keys[i], keys[i - 1], 'no consecutive duplicate key');
      assert.notEqual(left(keys[i]), left(keys[i - 1]), 'alternate hands');
      if (i >= 2 && pools[stage].length > 2) assert.notEqual(keys[i], keys[i - 2], 'change fingers on the same hand');
    }
    const usage = [...pools[stage]].map(key => keys.filter(k => k === key).length);
    assert.ok(usage.every(n => n > 0), 'every unlocked finger participates');
    assert.ok(Math.max(...usage) - Math.min(...usage) <= 1, 'key usage is balanced');
  }
}
for (let stage=0; stage<12; stage++) {
  const keys=makeTypingLesson(stage, seeded, [], 2);
  assert.equal(new Set(keys).size, 8, 'every repeat encounter uses all learned keys');
  assert.equal(keys.filter(left).length, 5);
  for(let i=1;i<keys.length;i++) assert.notEqual(keys[i],keys[i-1]);
}
assert.equal(recognizeTypingLayout('KeyF'), null);
assert.equal(recognizeTypingLayout('IntlRo'), 'jp');
assert.equal(recognizeTypingLayout('Convert'), 'jp');
assert.deepEqual([0, 1, 2, 3, 4, 100].map(typingEvolution), [0, 0, 1, 2, 2, 2]);
assert.equal(new Set(Array.from({ length: 12 }, (_, i) => [1, 2, 3].map(l => typingCreatureName(i, l))).flat()).size, 36, 'each form has its own name');
const normalized = normalizeTypingProgress({ caught: [0, 0, 12, -1, '4'], captures: { 2: 3, 4: NaN, 6: -1 } });
assert.deepEqual(normalized.caught, [0, 2]);
assert.deepEqual(normalized.captures, { 0: 1, 2: 3 });
assert.equal(typingRound(normalized), 1);
assert.equal(nextTypingStage(normalized), 1);

let player = 'one', active = true, saves = 0;
let clock = 0, timerId = 0;
const pendingTimers = new Map();
const advance = ms => { clock += ms; for (const tick of [...pendingTimers.values()]) tick(); };
const data = { records: [{ score: 10 }] }, root = element();
const game = createTypingGame({ root, getData: () => data, saveData: () => saves++, getPlayerId: () => player, isActive: () => active, now: () => clock, scheduleTick: fn => { pendingTimers.set(++timerId, fn); return timerId; }, cancelTick: id => pendingTimers.delete(id) });
const p = () => data.typingProgress[player];
const node = selector => root.querySelector(selector);
function click(action) { root.click({ target: { closest: () => ({ dataset: { action } }) } }); }
function choose(stage) { root.click({ target: { closest: () => ({ dataset: { stage: String(stage) } }) } }); }
function press(key, overrides = {}) {
  listeners.keydown({ key, code: `Key${key.toUpperCase()}`, target: { closest: () => null }, preventDefault() {}, ...overrides });
}
function finishCurrent() { for (const key of p().session.keys.slice(p().session.cursor)) press(key); }
function playNext() { click('next'); click('start'); finishCurrent(); }

game.open(); click('start');
assert.equal(p().session.keys.length, 10);
press('x');
assert.equal(p().session.cursor, 0);
assert.equal(p().session.mistakes, 1);
const firstKey = p().session.keys[0];
for (const overrides of [{ repeat: true }, { ctrlKey: true }, { metaKey: true }, { isComposing: true }]) press(firstKey, overrides);
assert.equal(p().session.cursor, 0, 'repeat, shortcuts and IME must not answer');
click('start');
press(firstKey.toUpperCase());
assert.equal(p().session.cursor, 1, 'caps lock is accepted');
game.leave(); press(p().session.keys[1]);
assert.equal(p().session.cursor, 1, 'leaving pauses');
const storedKeys = [...p().session.keys];
data.typingProgress[player] = JSON.parse(JSON.stringify(p()));
game.open(); click('start');
assert.deepEqual(p().session.keys, storedKeys, 'reload must not reroll');
for (const key of storedKeys.slice(1, 9)) press(key);
assert.equal(p().session.cursor, 9);
assert.equal(p().caught.length, 0, 'nine keystrokes do not capture');
press(storedKeys[9]);
assert.deepEqual(p().caught, [0]);
assert.equal(p().captures[0], 1);
assert.equal(p().session, null);
assert.match(node('.typing-feedback').textContent, /リフミィ/);
press(storedKeys[9]);
assert.equal(p().captures[0], 1, 'duplicate events after finish do not award again');

// Before the full first lap, replay is practice only, so it cannot bypass collecting.
choose(0); click('start'); finishCurrent();
assert.equal(p().captures[0], 1);
assert.match(node('.typing-feedback').textContent, /12ひき/);
choose(11); click('start');
assert.notEqual(p().session.stage, 11, 'locked cards cannot start');
// Pause the valid practice started above, then complete it without another reward.
windowListeners.blur(); press(p().session.keys[0]);
assert.equal(p().session.cursor, 0);
click('start'); finishCurrent();
for (let stage = 1; stage < 12; stage++) playNext();
assert.equal(p().caught.length, 12);
assert.deepEqual(Object.values(p().captures), Array(12).fill(1));
assert.equal(typingRound(p()), 2);
assert.equal(nextTypingStage(p()), 0);
assert.match(node('[data-action=start]').textContent, /2周目/);

// Second lap mixes all eight learned keys, even for the first companion.
click('next'); click('start');
assert.equal(p().session.round, 2);
assert.equal(new Set(p().session.keys).size, 8);
const secondLapKeys = [...p().session.keys];
game.leave(); game.open(); click('start');
assert.deepEqual(p().session.keys, secondLapKeys, 'full-key second-lap sessions survive reload');
finishCurrent();
assert.equal(p().captures[0], 2);
assert.match(node('.typing-feedback').textContent, /リフリアに しんか/);
assert.ok(node('.typing-adventure').classList.contains('typing-evolution'));
assert.match(root.html, /evolution-1/);
assert.equal(nextTypingStage(p()), 1);
for (let stage = 1; stage < 12; stage++) playNext();
assert.deepEqual(Object.values(p().captures), Array(12).fill(2));
assert.equal(typingRound(p()), 3);
// Third encounter evolves to a distinct final form, later levels keep that form.
playNext();
assert.equal(p().captures[0], 3);
assert.match(node('.typing-feedback').textContent, /ヴェルリーフに しんか/);
assert.match(root.html, /evolution-2/);
assert.match(node('.typing-scene-caption').textContent, /さいしゅうしんか/);
choose(0); click('start'); finishCurrent();
assert.equal(p().captures[0], 4);
assert.match(node('.typing-feedback').textContent, /Lv.4/);
assert.match(root.html, /evolution-2/);
assert.equal(p().caught.length, 12, 'evolution does not duplicate collection entries');
assert.deepEqual(data.records, [{ score: 10 }], 'quiz records are untouched');

// A second player has independent sessions, captures, and growth.
player = 'two'; game.open(); click('start');
const twoKey = p().session.keys[0]; active = false; press(twoKey); active = true;
assert.equal(p().session.cursor, 0);
press(twoKey); assert.equal(p().session.cursor, 1);
assert.equal(p().caught.length, 0);
assert.equal(data.typingProgress.one.captures[0], 4);
game.leave(); game.open(); click('start'); finishCurrent();
assert.equal(p().captures[0], 1);

// Old short sessions retain all answered and pending keys and extend to ten.
const oldCounts = [2, 3, 5, 2, 3, 5, 2, 5, 8, 2, 5, 8];
const oldPools = ['fj', 'fj', 'fj', 'dk', 'fjdk', 'fjdk', 'sl', 'fjdksl', 'fjdksl', 'a;', 'fjdksla;', 'fjdksla;'];
for (let stage = 0; stage < 12; stage++) {
  const oldKeys = Array.from({ length: oldCounts[stage] }, (_, i) => oldPools[stage][i % oldPools[stage].length]);
  player = 'legacy-' + stage;
  data.typingProgress[player] = { caught: [0, 2, 7], session: { stage, keys: [...oldKeys], cursor: 1, mistakes: 2 } };
  game.open();
  assert.equal(p().session.keys.length, 10);
  assert.deepEqual(p().session.keys.slice(0, oldKeys.length), oldKeys);
  assert.equal(p().session.cursor, 1);
  assert.equal(p().session.mistakes, 2);
  const migrated = [...p().session.keys]; game.open();
  assert.deepEqual(p().session.keys, migrated, 'migration is idempotent');
  assert.equal(p().captures[0], 1);
  click('start'); finishCurrent();
  assert.ok(p().caught.includes(stage));
  assert.equal(p().captures[stage], 1);
}
player = 'legacy-full';
data.typingProgress[player] = { caught: Array.from({ length: 12 }, (_, i) => i), session: null };
game.open();
assert.equal(typingRound(p()), 2, 'old complete collections enter round two');
assert.equal(p().captures[0], 1);
click('start'); finishCurrent();
assert.equal(p().captures[0], 2);
assert.match(node('.typing-feedback').textContent, /リフリアに しんか/);
const grown = JSON.parse(JSON.stringify(p())); game.open();
assert.deepEqual(p().captures, grown.captures, 'opening the screen never awards a capture');
player = 'invalid';
data.typingProgress[player] = { caught: [], session: { stage: 0, keys: ['invalid'], cursor: 0 } };
game.open(); assert.equal(p().session, null, 'invalid sessions are discarded without awarding');
// Battle lives and deadline: ten attacks win, three mixed failures lose with no rewards.
player = 'battle'; game.open(); click('start');
assert.equal(p().session.lives, 3);
assert.equal(p().session.partner, 1, 'new players get the helper partner');
assert.equal(pendingTimers.size, 1);
const battleKey = p().session.keys[0];
press('x'); assert.equal(p().session.lives, 2); assert.equal(p().session.cursor, 0);
advance(4999); assert.equal(p().session.lives, 2, 'deadline has not elapsed');
advance(1); assert.equal(p().session.lives, 1); assert.equal(p().session.cursor, 0);
assert.match(node('.typing-feedback').textContent, /時間ぎれ/);
press('x'); assert.equal(p().session, null); assert.equal(pendingTimers.size, 0);
assert.equal(p().caught.length, 0); assert.deepEqual(p().captures, {});
assert.ok(node('.typing-adventure').classList.contains('typing-defeat'));
assert.ok(node('.battle-lives').textContent.includes('0/3'));
assert.equal(node('[data-action=start]').dataset.action, 'retry');
press(battleKey); assert.equal(p().caught.length, 0, 'input after defeat cannot win');
click('retry'); assert.equal(p().session.lives, 3); assert.equal(p().session.cursor, 0);
assert.equal(pendingTimers.size, 1, 'retry has exactly one clock');
const rewardKey=p().session.keys[0];
advance(4000); press(rewardKey); assert.equal(p().session.remainingMs, 5000, 'correct attacks reset deadline');
assert.equal(node('.battle-enemy-health').textContent, 'HP 9 / 10');
finishCurrent(); assert.equal(p().captures[0], 1); assert.equal(pendingTimers.size, 0);
// Deadline is checked before input, even if the interval callback was delayed.
click('next'); click('start'); const lateKey=p().session.keys[0]; clock += 5000; press(lateKey);
assert.equal(p().session.cursor, 0); assert.equal(p().session.lives, 2);
advance(5000); assert.equal(p().session.lives, 1);
advance(5000); assert.equal(p().session, null, 'three timeouts can lose a battle');
assert.equal(p().captures[0], 1); assert.equal(p().caught.length, 1);
// Pause, screen leave, blur and pagehide stop the clock and preserve remaining time and lives.
click('retry'); advance(3200); game.leave();
assert.equal(p().session.remainingMs, 1800); assert.equal(pendingTimers.size, 0);
advance(60000); assert.equal(p().session.lives, 3);
data.typingProgress[player]=JSON.parse(JSON.stringify(p())); game.open(); click('start');
assert.equal(p().session.remainingMs, 1800); advance(1799); assert.equal(p().session.lives, 3);
advance(1); assert.equal(p().session.lives, 2);
windowListeners.pagehide(); assert.equal(pendingTimers.size, 0);
advance(20000); game.open(); click('start'); assert.equal(p().session.lives, 2);
windowListeners.blur(); assert.equal(pendingTimers.size, 0);
// Switching keyboard layout pauses, rather than consuming time while selecting.
click('start'); advance(1000);
root.change({ target: { value: 'us', matches: selector => selector === '[data-layout]' } });
assert.equal(pendingTimers.size, 0); assert.equal(p().session.remainingMs, 4000);
assert.equal(data.typingLayout, 'us');
// A chosen owned partner, including evolved art, persists; losses preserve the entire collection.
player='partners';
data.typingProgress[player]={ caught:Array.from({length:12},(_,i)=>i), captures:{0:3,1:2}, session:null };
game.open(); root.change({ target:{value:'1',matches:selector=>selector==='[data-partner]'} });
assert.equal(p().partner, 1); click('start'); assert.equal(p().session.partner,1);
const collection=JSON.parse(JSON.stringify({caught:p().caught,captures:p().captures}));
press('x'); press('x'); press('x');
assert.deepEqual({caught:p().caught,captures:p().captures},collection);
assert.equal(p().partner,1); assert.equal(pendingTimers.size,0);
game.open(); click('start'); assert.equal(p().session.partner,1); game.leave();
// Pre-battle saved mistakes do not retroactively remove lives; battle sessions never refill them.
player='old-mistakes';
data.typingProgress[player]={caught:[],session:{version:2,stage:0,keys:makeTypingLesson(0),cursor:3,mistakes:20}};
game.open(); assert.equal(p().session.lives,3); assert.equal(p().session.cursor,3);
click('start'); press('x'); game.leave(); game.open();
assert.equal(p().session.lives,2); assert.equal(p().session.cursor,3);
player='invalid-battle';
data.typingProgress[player]={caught:[],session:{version:3,stage:0,keys:makeTypingLesson(0),cursor:0,lives:0}};
game.open(); assert.equal(p().session,null); assert.equal(pendingTimers.size,0);
// Training restores the untimed version, with its own resumable session and shared collection.
function switchMode(mode) { root.click({ target:{closest:()=>({dataset:{typingMode:mode}})} }); }
function finishTraining() { for (const key of p().trainingSession.keys.slice(p().trainingSession.cursor)) press(key); }
player='dual-mode'; game.open(); click('start');
press(p().session.keys[0]); press('x'); advance(3200);
switchMode('training');
assert.equal(p().playMode,'training'); assert.equal(pendingTimers.size,0);
assert.equal(p().session.cursor,1); assert.equal(p().session.lives,2); assert.equal(p().session.remainingMs,1800);
const frozenBattle=JSON.parse(JSON.stringify(p().session));
assert.match(root.html,/時間せいげんも ライフも なし/);
assert.match(root.html,/class="monster-encounter"/);
assert.ok(!root.html.includes('class="battle-status"'));
assert.ok(!root.html.includes('class="battle-arena"'));
assert.ok(!root.html.includes('data-partner'));
click('start');
assert.equal(p().trainingSession.cursor,0); assert.equal(pendingTimers.size,0);
advance(120000);
for(let i=0;i<20;i++) press('x');
assert.equal(p().trainingSession.cursor,0); assert.equal(p().trainingSession.mistakes,20);
assert.equal(p().trainingSession.lives,3, 'training mistakes never cost lives');
assert.deepEqual(p().session,frozenBattle, 'training must not mutate the paused battle');
press(p().trainingSession.keys[0]);
assert.equal(p().trainingSession.cursor,1);
game.leave(); data.typingProgress[player]=JSON.parse(JSON.stringify(p())); game.open();
assert.equal(p().playMode,'training'); assert.equal(p().trainingSession.cursor,1);
switchMode('battle');
assert.deepEqual(p().session,frozenBattle);
assert.equal(p().trainingSession.cursor,1); assert.equal(pendingTimers.size,0);
click('start'); advance(1799); assert.equal(p().session.lives,2);
advance(1); assert.equal(p().session.lives,1, 'battle still enforces the saved deadline');
switchMode('training'); assert.equal(pendingTimers.size,0);
const damagedBattle=JSON.parse(JSON.stringify(p().session));
click('start'); finishTraining();
assert.equal(p().trainingSession,null); assert.equal(p().captures[0],1);
assert.deepEqual(p().session,damagedBattle, 'training reward preserves the other mode session');
switchMode('battle'); assert.equal(p().session.partner,1, 'paused helper partner survives collecting in training');
assert.ok(root.html.includes('value="1" selected'), 'saved helper is visibly selected even after training adds an owned companion');
click('start'); finishCurrent();
assert.equal(p().session,null); assert.equal(p().captures[0],1, 'first-lap shared collection does not duplicate captures');
// Training also grants growth and both evolution forms after the first complete collection.
player='training-growth';
data.typingProgress[player]={ playMode:'training',caught:Array.from({length:12},(_,i)=>i),session:null };
game.open(); click('start');
assert.equal(pendingTimers.size,0); assert.equal(new Set(p().trainingSession.keys).size,8);
for(let i=0;i<5;i++) press('x');
finishTraining(); assert.equal(p().captures[0],2);
assert.match(node('.typing-feedback').textContent,/リフリアに しんか/);
assert.match(root.html,/evolution-1/);
choose(0); click('start'); finishTraining(); assert.equal(p().captures[0],3);
assert.match(node('.typing-feedback').textContent,/ヴェルリーフに しんか/);
assert.match(root.html,/evolution-2/);
switchMode('battle');
assert.equal(p().captures[0],3); assert.match(root.html,/ヴェルリーフ/);
const sharedCollection=JSON.parse(JSON.stringify(p().captures));
click('start'); press('x'); press('x'); press('x');
assert.deepEqual(p().captures,sharedCollection, 'battle defeat cannot undo training growth');
switchMode('training'); game.open(); assert.equal(p().playMode,'training');
assert.equal(pendingTimers.size,0);
// Mode preference and both saved sessions belong to each named player.
player='new-mode-player'; game.open(); assert.ok(root.html.includes('class="battle-status"'));
assert.equal(p().trainingSession,undefined);
player='dual-mode'; game.open(); assert.equal(p().playMode,'battle');
switchMode('training'); click('start'); press(p().trainingSession.keys[0]);
switchMode('battle'); switchMode('training');
assert.equal(p().trainingSession.cursor,1); assert.equal(pendingTimers.size,0);
click('start'); finishTraining();
assert.equal(p().trainingSession,null);
assert.deepEqual(data.records,[{score:10}], 'both modes preserve quiz records');

assert.ok(saves > 100);
console.log('PASS: untimed training, independent mode sessions, shared captures and evolution, saved mode preferences; battle lives, wrong keys, mixed failures, 5-second deadlines, retries, partner selection, timer cleanup and pause/resume; ten balanced alternating keystrokes, no repeated keys, guards, resume, ten-hit capture, three laps, level-up and two real evolution forms, practice rules, player separation and old save migration.');
