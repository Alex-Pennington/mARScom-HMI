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
test('the policy names this add-on, and only the Q6 and its receiver', async () => {
  const { createHash } = await import('node:crypto');
  const hex = createHash('sha256').update(Buffer.from(manifest().key, 'base64')).digest('hex').slice(0, 32);
  const id = [...hex].map((c) => String.fromCharCode(97 + parseInt(c, 16))).join('');
  const policy = JSON.parse(readFileSync(new URL('../policy/marscom-hmi.json', import.meta.url), 'utf8'));
  assert.deepEqual(policy, { WebHidAllowDevicesForUrls: [{
    devices: [{ vendor_id: 0x3434, product_id: 0x1260 }, { vendor_id: 0x3434, product_id: 0xd028 }], urls: [`chrome-extension://${id}`] }] });
});
