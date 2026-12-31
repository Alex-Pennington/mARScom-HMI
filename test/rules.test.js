// The promises the add-on makes: it only reads mARScom's page, and talks to nothing but the keyboard.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const dir = new URL('../keychron-q6/', import.meta.url);
const manifest = () => JSON.parse(readFileSync(new URL('manifest.json', dir), 'utf8'));
const scripts = readdirSync(dir).filter((f) => f.endsWith('.js')).map((f) => [f, readFileSync(new URL(f, dir), 'utf8')]);

test('it may only store data, and only sees mARScom', () => {
  const m = manifest();
  assert.deepEqual(m.permissions, ['storage']);
  for (const k of ['host_permissions', 'optional_permissions', 'optional_host_permissions', 'externally_connectable', 'web_accessible_resources']) assert.equal(m[k], undefined, k);
  assert.deepEqual(m.content_scripts.map((c) => c.matches), [['http://127.0.0.1:4101/*']]);
});
test('it never acts on the page, reads its words or uses the network', () => {
  assert.ok(scripts.some(([f]) => f === 'page.js'));
  for (const [f, text] of scripts) {
    for (const bad of ['fetch(', 'WebSocket', 'XMLHttpRequest', 'sendBeacon', 'EventSource', 'dispatchEvent', '.click(', '.focus(', '.submit(', 'setAttribute', 'textContent', 'innerText', 'innerHTML', 'executeScript', 'eval(']) {
      assert.ok(!text.includes(bad), `${f} has ${bad}`);
    }
  }
});
test('its ID is fixed', () => assert.match(manifest().key, /^MII[A-Za-z0-9+/=]+$/));
