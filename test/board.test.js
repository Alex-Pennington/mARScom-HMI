import test from 'node:test';
import assert from 'node:assert/strict';
import { Board, choose } from '../keychron-q6/board.js';
import { FakeQ6 } from '../dev/fake-q6.js';

const G = [85, 255], A = [28, 255];
const board = async (opts) => { const q6 = new FakeQ6(opts); const b = new Board(q6); await b.open(); return { q6, b }; };
const writes = (q6) => q6.sent.filter((p) => p[0] === 0x07 || (p[0] === 0xa8 && [0x02, 0x08, 0x0a, 0x0d, 0x0f].includes(p[1])));

test('the cable wins over the receiver', () => {
  const cable = new FakeQ6({ productId: 0x1260 }), radio = new FakeQ6();
  assert.equal(choose([radio, cable]), cable);
  assert.equal(choose([radio]), radio);
});
test('only the light interface of a Q6 counts', () => {
  assert.equal(choose([new FakeQ6({ usagePage: 1 }), new FakeQ6({ productId: 0x9999 }), new FakeQ6({ vendorId: 1 })]), null);
  assert.equal(choose([]), null);
});
test('lit keys go in zone 0 with their colors, the rest in the dark zone', async () => {
  const { q6, b } = await board();
  const before = q6.look();
  await b.show(new Map([[69, G], [3, A]]));
  assert.deepEqual([q6.colors[69], q6.colors[3]], [[85, 255, 255], [28, 255, 255]]);
  assert.deepEqual(q6.zones.flatMap((z, i) => (z === 0 ? [i] : [])), [3, 69]);
  assert.deepEqual(q6.fx.map((l) => l.map((e) => e[0])), [[23, 0, 0, 0, 0], [18, 0, 0, 0, 0]]);
  assert.deepEqual(q6.fx[1][0].slice(0, 3), [18, 0, 255]);
  assert.equal(q6.effect, 24);
  assert.deepEqual([q6.b, q6.speed, q6.base], [before.b, before.speed, before.base]);
});
test('the zone mode is switched on last', async () => {
  const { q6, b } = await board();
  await b.show(new Map([[69, G]]));
  assert.deepEqual(writes(q6).at(-1).slice(0, 4), [7, 3, 2, 24]);
});
test('the same colors again send nothing', async () => {
  const { q6, b } = await board();
  await b.show(new Map([[69, G]])); q6.sent.length = 0;
  await b.show(new Map([[69, G]]));
  assert.deepEqual(q6.sent, []);
});
test('restore puts every setting back, as often as it is used', async () => {
  const { q6, b } = await board();
  const before = q6.look(), normal = await b.snapshot();
  for (let i = 0; i < 5; i++) { await b.show(new Map([[60 + i, G]])); await b.restore(normal); }
  assert.deepEqual(q6.look(), before);
});
test('restore survives being stored as JSON', async () => {
  const { q6, b } = await board();
  const before = q6.look(), normal = JSON.parse(JSON.stringify(await b.snapshot()));
  await b.show(new Map([[69, G]])); await new Board(q6).restore(normal);
  assert.deepEqual(q6.look(), before);
});
test('restore switches back to the normal effect first', async () => {
  const { q6, b } = await board();
  const normal = await b.snapshot();
  await b.show(new Map([[69, G]])); q6.sent.length = 0;
  await b.restore(normal);
  assert.deepEqual(q6.sent[0].slice(0, 4), [7, 3, 2, 23]);
});
test('it knows when the keyboard has restarted and shows the colors again', async () => {
  const { q6, b } = await board();
  await b.show(new Map([[69, G]])); assert.equal(await b.showing(), true);
  q6.powerOn(); assert.equal(await b.showing(), false);
  await b.show(new Map([[69, G]]));
  assert.equal(q6.effect, 24); assert.equal(q6.zones[69], 0); assert.equal(q6.zones[68], 1);
});
test('a restart is noticed even when the normal lights use zones', async () => {
  const { q6, b } = await board();
  await b.show(new Map([[69, G]]));
  q6.powerOn(); q6.effect = 24;
  assert.equal(await b.showing(), false);
});
test('lights the owner changed in between are seen', async () => {
  const { q6, b } = await board();
  await b.show(new Map([[69, G]])); await b.restore(await new Board(q6).snapshot().then((s) => ({ ...s, effect: 23 })));
  q6.colors = q6.colors.map(() => [170, 255, 255]); q6.zones = q6.zones.map(() => 0);
  await b.snapshot(); await b.show(new Map([[69, G]]));
  assert.deepEqual(q6.colors[69], [85, 255, 255]);
  assert.deepEqual(q6.zones.flatMap((z, i) => (z === 0 ? [i] : [])), [69]);
});
test('a refused command fails', async () => {
  const { q6, b } = await board(); q6.mode = 'refuse';
  await assert.rejects(b.snapshot(), /refused/);
});
test('a silent keyboard fails after a second', async (t) => {
  const { q6, b } = await board(); q6.mode = 'silent';
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const p = assert.rejects(b.snapshot(), /no answer/);
  await new Promise((r) => setImmediate(r)); t.mock.timers.tick(1000); await p;
  assert.equal(q6.listeners.size, 0);
});
test('a failed change is sent in full the next time', async () => {
  const { q6, b } = await board();
  const send = q6.sendReport; let n = 0;
  q6.sendReport = function (...a) { if (a[1][0] === 0xa8 && a[1][1] === 0x0d && n++ === 1) throw new Error('lost'); return send.apply(this, a); };
  await assert.rejects(b.show(new Map([[69, G]])));
  await b.show(new Map([[69, G]]));
  assert.equal(q6.effect, 24);
  assert.deepEqual(q6.zones.flatMap((z, i) => (z === 0 ? [i] : [])), [69]);
});
test('nothing is ever saved, and brightness, speed and base color are never written', async () => {
  const { q6, b } = await board();
  const normal = await b.snapshot();
  await b.show(new Map([[69, G]])); await b.restore(normal);
  for (const p of q6.sent) {
    assert.notEqual(p[0], 0x09); assert.ok(!(p[0] === 0xa8 && p[1] === 0x02));
    if (p[0] === 0x07) assert.deepEqual(p.slice(1, 3), [3, 2]);
  }
});
