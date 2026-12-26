// Run with: node tests/typing.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const source = readFileSync(new URL('../typing.js', import.meta.url), 'utf8').replaceAll('export function ', 'function ');
const listeners = {}, windowListeners = {};
function element() {
  const nodes = new Map(), classes = new Set();
  return {
    dataset: {}, textContent: '', hidden: false, disabled: false,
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
const { createTypingGame, makeTypingLesson, recognizeTypingLayout } = new Function('document', 'window', `${source}\nreturn { createTypingGame, makeTypingLesson, recognizeTypingLayout };`)(document, window);
assert.deepEqual(makeTypingLesson(0), ['f', 'j']);
assert.deepEqual(makeTypingLesson(3), ['d', 'k']);
assert.deepEqual(makeTypingLesson(6), ['s', 'l']);
assert.deepEqual(makeTypingLesson(9), ['a', ';']);
for (const [stage, length] of [[0, 2], [1, 3], [2, 5], [3, 2], [8, 8], [9, 2], [11, 8]]) {
  assert.equal(makeTypingLesson(stage).length, length);
}
assert.equal(recognizeTypingLayout('KeyF'), null, 'shared letter keys must not guess US or JP');
assert.equal(recognizeTypingLayout('IntlRo'), 'jp');
assert.equal(recognizeTypingLayout('Convert'), 'jp');
let player = 'one', active = true, saves = 0;
const data = { records: [{ score: 10 }] }, root = element();
const game = createTypingGame({ root, getData: () => data, saveData: () => saves++, getPlayerId: () => player, isActive: () => active });
const node = selector => root.querySelector(selector);
function click(action) { root.click({ target: { closest: () => ({ dataset: { action } }) } }); }
function press(key, overrides = {}) {
  listeners.keydown({ key, code: `Key${key.toUpperCase()}`, target: { closest: () => null }, preventDefault() {}, ...overrides });
}
game.open(); click('start');
assert.deepEqual(data.typingProgress.one.session.keys, ['f', 'j']);
press('x');
assert.equal(data.typingProgress.one.session.cursor, 0);
assert.equal(data.typingProgress.one.session.mistakes, 1);
press('f', { repeat: true });
press('f', { ctrlKey: true });
press('f', { isComposing: true });
assert.equal(data.typingProgress.one.session.cursor, 0, 'repeat, shortcuts and IME must not answer');
press('F');
assert.equal(data.typingProgress.one.session.cursor, 1, 'caps lock is accepted');
game.leave(); press('j');
assert.equal(data.typingProgress.one.caught.length, 0, 'leaving must pause');
game.open(); click('start'); press('j');
assert.deepEqual(data.typingProgress.one.caught, [0]);
assert.equal(data.typingProgress.one.session, null);
assert.match(node('.typing-feedback').textContent, /リフミィ/);
// A second player starts independently; restoring the first player's session does not reroll it.
player = 'two'; game.open(); click('start'); press('f');
assert.equal(data.typingProgress.two.session.cursor, 1);
player = 'one'; game.open();
assert.match(root.html, /ステップ 2/);
click('start');
const sequence = [...data.typingProgress.one.session.keys];
game.leave(); game.open(); click('start');
assert.deepEqual(data.typingProgress.one.session.keys, sequence);
windowListeners.blur(); press(sequence[0]);
assert.equal(data.typingProgress.one.session.cursor, 0, 'losing window focus pauses');
click('start');
for (const key of sequence) press(key);
assert.deepEqual(data.typingProgress.one.caught, [0, 1]);
// Finish all remaining lessons and verify collection completion, including semicolon.
for (let stage = 2; stage < 12; stage++) {
  click('next'); click('start');
  const keys = [...data.typingProgress.one.session.keys];
  for (const key of keys) press(key);
}
assert.equal(data.typingProgress.one.caught.length, 12);
click('next');
assert.match(root.html, /なかま 12 \/ 12/);
assert.deepEqual(data.records, [{ score: 10 }], 'typing does not alter quiz records');
// Replay is allowed, but never duplicates collection entries.
root.click({ target: { closest: () => ({ dataset: { stage: '0' } }) } });
click('start'); press('f'); press('j');
assert.equal(data.typingProgress.one.caught.length, 12);
player = 'two'; game.open(); click('start');
active = false; press('j'); active = true;
assert.equal(data.typingProgress.two.session.cursor, 1, 'inactive screen ignores keys');
press('j');
assert.deepEqual(data.typingProgress.two.caught, [0]);
// Existing v40 collection/session data uses stable numeric IDs after the art/name update.
data.typingProgress.legacy = { caught: [0, 2, 7], session: { stage: 3, keys: ['d', 'k'], cursor: 1, mistakes: 0 } };
player = 'legacy'; game.open();
assert.match(root.html, /ステップ 4/);
assert.match(root.html, /リフミィ/);
assert.match(root.html, /No.008/);
click('start'); press('k');
assert.deepEqual(data.typingProgress.legacy.caught, [0, 2, 7, 3]);
assert.equal(data.typingProgress.legacy.session, null);
assert.ok(saves > 10);
console.log('PASS: gentle curriculum, layout evidence, wrong-key retry, repeat/IME/shortcut guards, pause/resume, player separation, all 12 companions and duplicate-free replay.');
