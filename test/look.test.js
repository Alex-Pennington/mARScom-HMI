import test from 'node:test';
import assert from 'node:assert/strict';
import { lights } from '../keychron-q6/keys.js';
import { look } from '../keychron-q6/look.js';

const G = [85, 255], A = [28, 255], R = [0, 255], W = [0, 0];
const st = (keys, extra) => ({ front: true, typing: false, keys, yes: false, ...extra });
const seen = (m) => Object.fromEntries([...m].sort((a, b) => a[0] - b[0]));
const names = (n) => { const l = lights(n); return l && [[...l.main].sort((a, b) => a - b), [...l.mods].sort((a, b) => a - b)]; };

test('a key name gives its light and its modifiers', () => {
  assert.deepEqual(names('k'), [[69], []]);
  assert.deepEqual(names('K'), [[69], [78, 89]]);
  assert.deepEqual(names('?'), [[88], [78, 89]]);
  assert.deepEqual(names('Ctrl+Enter'), [[73], [94, 101]]);
  assert.deepEqual(names('Ctrl+='), [[32], [94, 101]]);
  assert.deepEqual(names('Ctrl+-'), [[31], [94, 101]]);
  assert.deepEqual(names('Shift+F1'), [[1], [78, 89]]);
  assert.deepEqual(names(' '), [[97], []]);
  assert.deepEqual(names('-'), [[31], []]);
  assert.deepEqual(names('+'), [[32], [78, 89]]);
});
test('an unknown name gives nothing', () => { for (const n of ['Hyper+k', 'Zorp', '1-9', '', undefined, 'constructor']) assert.equal(lights(n), null, String(n)); });
test('the keys in the list are lit and nothing else', () => assert.deepEqual(seen(look(st(['k', 'f', 'F3']))), { 3: A, 65: G, 69: G }));
test('a modifier is lit with its key', () => {
  assert.deepEqual(seen(look(st(['Alt+m']))), { 85: G, 96: G, 98: G });
  assert.deepEqual(seen(look(st(['K']))), { 69: G, 78: G, 89: G });
});
test('arrows are lit like any other key', () => assert.deepEqual(seen(look(st(['ArrowUp', 'ArrowDown']))), { 90: G, 103: G }));
test('under a question yes is red and the rest green', () => {
  assert.deepEqual(seen(look(st(['y', 'n', 'Escape'], { yes: true }))), { 0: G, 47: R, 84: G });
});
test('y is green when it does not answer a question', () => assert.deepEqual(seen(look(st(['y']))), { 47: G }));
test('typing lights the typing keys white and keeps the rest of the list in color', () => {
  const m = look(st(['Escape', 'Ctrl+Enter', 'Alt+m', 'k', 'F3', 'ArrowDown'], { typing: true }));
  for (const i of [0, 73, 94, 101, 96, 98, 103]) assert.deepEqual(m.get(i), G, `light ${i}`);
  assert.deepEqual(m.get(3), A);
  for (const i of [85, 69, 21, 30, 88, 97, 33, 78, 89, 20, 72]) assert.deepEqual(m.get(i), W, `light ${i}`);
  assert.equal(m.has(90), false);
});
test('a question that wants a word typed shows the typing keys, Enter and Esc', () => {
  const m = look(st(['Escape', 'Enter'], { typing: true }));
  for (const i of [69, 47, 84, 21, 97, 33]) assert.deepEqual(m.get(i), W, `light ${i}`);
  assert.deepEqual([m.get(73), m.get(0)], [G, G]);
  assert.equal(m.has(3), false);
});
test('a name it does not know is skipped', () => assert.deepEqual(seen(look(st(['Zorp', 'Hyper+k', 'toString', 'k']))), { 69: G }));
test('a list with nothing ready lights nothing', () => assert.deepEqual(seen(look(st([]))), {}));
test('normal lights when mARScom is not in front', () => assert.equal(look(st(['k'], { front: false })), null));

// Each key name in a key list read from mARScom-web's inbox, with and without a question.
const SAMPLE = ['/', '?', 'ArrowDown', 'ArrowUp', 'Ctrl+-', 'Ctrl+0', 'Ctrl+=', 'D', 'End', 'Enter', 'Escape',
  'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12', 'Home', 'K', 'M', 'P', 'PageDown', 'PageUp',
  'Shift+F1', 'e', 'k', 'n', 'q', 'r', 'u', 'x', 'y'];
test('every key in the sample key list has a light', () => assert.deepEqual(SAMPLE.filter((n) => !lights(n)), []));
