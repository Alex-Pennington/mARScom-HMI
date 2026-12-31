import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';
import { Board, choose } from '../keychron-q6/board.js';
import { Lights } from '../keychron-q6/lights.js';
import { FakeQ6 } from '../dev/fake-q6.js';

const T = { k: 'k', x: 'x', e: 'e' };
const on = (...keys) => ({ front: true, typing: false, question: false, keys });
const off = { front: false, typing: false, question: false, keys: [] };
const LIGHT = { k: 69, x: 80, e: 44 };
const lit = (q6) => q6.zones.flatMap((z, i) => (z === 0 ? [i] : []));

/** A keyboard, a storage that outlives the worker, and workers to run on them. */
function rig(...devices) {
  const q6s = devices.length ? devices : [new FakeQ6()];
  const kept = {};
  const storage = { get: async () => structuredClone(kept.normal), set: async (n) => { kept.normal = structuredClone(n); }, remove: async () => { delete kept.normal; } };
  const getBoard = async () => { const d = choose(q6s.filter((q) => q.mode !== 'gone')); return d && new Board(d); };
  return { q6: q6s[0], q6s, kept, worker: () => new Lights({ getBoard, storage, table: T, awayMs: 30, startMs: 30 }) };
}
const shows = (q6, ...keys) => { assert.equal(q6.effect, 24); assert.deepEqual(lit(q6), keys.map((k) => LIGHT[k]).sort((a, b) => a - b)); };

test('lights while in front, normal lights when away', async () => {
  const { q6, kept, worker } = rig(), w = worker(), before = q6.look();
  w.state(1, on('k')); await w.idle(); shows(q6, 'k');
  w.state(1, off); await sleep(60); await w.idle();
  assert.deepEqual(q6.look(), before); assert.equal(kept.normal, undefined);
});
test('a quick look away and back changes nothing', async () => {
  const { q6, worker } = rig(), w = worker();
  w.state(1, on('k')); await w.idle(); q6.sent.length = 0;
  w.state(1, off); await sleep(5); w.state(1, on('k')); await sleep(60); await w.idle();
  shows(q6, 'k'); assert.deepEqual(q6.sent, []);
});
test('moving between two mARScom windows shows the one in front', async () => {
  const { q6, worker } = rig(), w = worker();
  w.state(1, on('k')); await w.idle();
  w.state(2, on('x')); w.state(1, off); await sleep(60); await w.idle();
  shows(q6, 'x');
});
test('closing a page that is not in front changes nothing', async () => {
  const { q6, worker } = rig(), w = worker();
  w.state(1, on('k')); w.state(2, off); w.gone(2); await sleep(60); await w.idle();
  shows(q6, 'k');
});
test('closing the page restores at once', async () => {
  const { q6, worker } = rig(), w = worker(), before = q6.look();
  w.state(1, on('k')); await w.idle();
  w.gone(1); await w.idle();
  assert.deepEqual(q6.look(), before);
});
test('many quick changes end on the last one', async () => {
  const { q6, worker } = rig(), w = worker();
  for (const k of ['k', 'x', 'k', 'x', 'k', 'e']) w.state(1, on(k));
  await w.idle(); shows(q6, 'e');
});
test('a new worker keeps the normal lights the first one saved', async () => {
  const { q6, worker } = rig(), before = q6.look();
  const a = worker(); a.state(1, on('k')); await a.idle();
  const b = worker(); b.start(); b.state(1, on('x')); await sleep(60); await b.idle(); shows(q6, 'x');
  b.state(1, off); await sleep(60); await b.idle();
  assert.deepEqual(q6.look(), before);
});
test('after a crash the next start restores the normal lights', async () => {
  const { q6, kept, worker } = rig(), before = q6.look();
  const a = worker(); a.state(1, on('k')); await a.idle();
  const b = worker(); b.start(); await sleep(60); await b.idle();
  assert.deepEqual(q6.look(), before); assert.equal(kept.normal, undefined);
});
test('a start with nothing to restore sends nothing', async () => {
  const { q6, worker } = rig(), w = worker();
  w.start(); await sleep(60); await w.idle(); assert.deepEqual(q6.sent, []);
});
test('a restarted keyboard gets its colors again at the next tick', async () => {
  const { q6, worker } = rig(), w = worker(), before = q6.look();
  w.state(1, on('k')); await w.idle(); q6.powerOn();
  w.tick(); await w.idle(); shows(q6, 'k');
  w.state(1, off); await sleep(60); await w.idle(); assert.deepEqual(q6.look(), before);
});
test('pulling the cable moves to the receiver at the next tick', async () => {
  const cable = new FakeQ6({ productId: 0x1260 }), radio = new FakeQ6();
  const { worker } = rig(cable, radio), w = worker();
  w.state(1, on('k')); await w.idle(); shows(cable, 'k');
  cable.mode = 'gone'; w.state(1, on('x')); await w.idle();
  w.tick(); await w.idle(); shows(radio, 'x');
});
test('no keyboard is no error, and it lights up when it appears', async () => {
  const { q6, worker } = rig(), w = worker(); q6.mode = 'gone';
  w.state(1, on('k')); await w.idle(); assert.deepEqual(q6.sent, []);
  q6.mode = 'ok'; w.tick(); await w.idle(); shows(q6, 'k');
});
test('a restore that fails is tried again at the next tick', async () => {
  const { q6, kept, worker } = rig(), w = worker(), before = q6.look();
  w.state(1, on('k')); await w.idle();
  q6.mode = 'refuse'; w.gone(1); await w.idle(); assert.ok(kept.normal);
  q6.mode = 'ok'; w.tick(); await w.idle();
  assert.deepEqual(q6.look(), before); assert.equal(kept.normal, undefined);
});
test('new normal lights chosen while away are shown over, then put back', async () => {
  const { q6, worker } = rig(), w = worker();
  q6.colors = q6.colors.map(() => [85, 255, 255]); q6.zones = q6.zones.map(() => 1); // much like mARScom's own
  w.state(1, on('k')); await w.idle(); w.state(1, off); await sleep(60); await w.idle();
  q6.colors = q6.colors.map(() => [170, 255, 255]); q6.zones = q6.zones.map(() => 0);
  const chosen = q6.look();
  w.state(1, on('k')); await w.idle(); shows(q6, 'k'); assert.deepEqual(q6.colors[69], [85, 255, 255]);
  w.state(1, off); await sleep(60); await w.idle(); assert.deepEqual(q6.look(), chosen);
});
test('a tick with the lights as they should be changes nothing', async () => {
  const { q6, worker } = rig(), w = worker();
  w.state(1, on('k')); await w.idle(); q6.sent.length = 0;
  w.tick(); await w.idle();
  assert.ok(q6.sent.length > 0 && q6.sent.every((p) => p[0] === 0x08 || (p[0] === 0xa8 && p[1] === 0x0e)));
});
