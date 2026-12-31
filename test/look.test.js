import test from 'node:test';
import assert from 'node:assert/strict';
import { lights } from '../keychron-q6/keys.js';
import { look } from '../keychron-q6/look.js';

const G = [85, 255], A = [28, 255], R = [0, 255], W = [0, 0];
const T = { 'a.k': 'k', 'a.K': 'K', 'f.3': 'F3', 'a.more': 'Alt+m', 'a.send': 'Ctrl+Enter', 'a.esc': 'Escape', 'q.yes': 'y', 'q.no': 'n', 'a.odd': 'Hyper+k' };
const st = (keys, extra) => ({ front: true, typing: false, question: false, keys, ...extra });
const seen = (m) => Object.fromEntries([...m].sort((a, b) => a[0] - b[0]));
const names = (n) => { const l = lights(n); return l && [[...l.main].sort((a, b) => a - b), [...l.mods].sort((a, b) => a - b)]; };

test('a key name gives its light and its modifiers', () => {
  assert.deepEqual(names('k'), [[69], []]);
  assert.deepEqual(names('K'), [[69], [78, 89]]);
  assert.deepEqual(names('?'), [[88], [78, 89]]);
  assert.deepEqual(names('Ctrl+Enter'), [[73], [94, 101]]);
  assert.deepEqual(names('Shift+F1'), [[1], [78, 89]]);
  assert.deepEqual(names(' '), [[97], []]);
  assert.deepEqual(names('-'), [[31], []]);
  assert.deepEqual(names('+'), [[32], [78, 89]]);
});
test('a range gives every digit', () => assert.deepEqual(names('1-9'), [[21, 22, 23, 24, 25, 26, 27, 28, 29], []]));
test('an unknown name gives nothing', () => { for (const n of ['Hyper+k', 'Zorp', '', undefined, 'constructor']) assert.equal(lights(n), null, String(n)); });
test('usable keys are lit and nothing else', () => assert.deepEqual(seen(look(st(['a.k', 'f.3']), T)), { 3: A, 69: G }));
test('a modifier is lit with its key', () => assert.deepEqual(seen(look(st(['a.more']), T)), { 85: G, 96: G, 98: G }));
test('a question shows yes red and no green', () => assert.deepEqual(seen(look(st(['q.yes', 'q.no'], { question: true }), T)), { 47: R, 84: G }));
test("a question's capital N lights no Shift: N answers with or without it", () => {
  assert.deepEqual(seen(look(st(['confirm.yes', 'confirm.no'], { question: true }), { 'confirm.yes': 'y', 'confirm.no': 'N' })), { 47: R, 84: G });
});
test('a question that wants a word typed first shows the typing keys, Enter and Esc', () => {
  const m = look(st([], { question: true, word: true }), T);
  for (const i of [69, 47, 84, 21, 97, 33]) assert.deepEqual(m.get(i), W, `light ${i}`);
  assert.deepEqual([m.get(73), m.get(0)], [G, G]);
  assert.equal(m.has(90), false); assert.equal(m.has(3), false);
});
test('while typing, a plain key that does nothing in a text box is dark', () => {
  const m = look(st(['l.read', 'l.down', 'a.esc'], { typing: true }), { ...T, 'l.read': 'Enter', 'l.down': 'ArrowDown' });
  assert.equal(m.has(73), false); assert.equal(m.has(103), false); assert.deepEqual(m.get(0), G);
});
test('y is green when no question is open', () => assert.deepEqual(seen(look(st(['q.yes']), T)), { 47: G }));
test('typing lights the typing keys white and keeps the keys that act', () => {
  const m = look(st(['a.esc', 'a.send', 'a.more', 'a.k', 'f.3'], { typing: true }), T);
  for (const i of [0, 73, 94, 101, 96, 98]) assert.deepEqual(m.get(i), G, `light ${i}`);
  assert.deepEqual(m.get(3), A);
  for (const i of [85, 69, 21, 30, 88, 97, 33, 78, 89, 20, 72]) assert.deepEqual(m.get(i), W, `light ${i}`);
  assert.equal(m.has(90), false);
});
test('an unknown tag is skipped', () => assert.deepEqual(seen(look(st(['no.such', 'a.odd', 'toString', 'a.k']), T)), { 69: G }));
test('normal lights when mARScom is not in front', () => assert.equal(look(st(['a.k'], { front: false }), T), null));

test('every key in the key list has a light', async () => {
  const { default: table } = await import('../keychron-q6/keys.json', { with: { type: 'json' } });
  assert.equal(table['msg-inbox.gotItQsl'], 'k');
  const unknown = Object.entries(table).filter(([, key]) => !lights(key)).map(([tag]) => tag);
  // The HELP screen's own lines name two or three keys in one; no action has these names.
  assert.deepEqual(unknown, ['radio-HELP-frame.guide', 'radio-HELP-frame.text-size']);
});
