// CHROMIUM=/path/to/chrome node dev/browser.js: the whole add-on in a real Chromium, on the stand-in page,
// with a fake Q6 in place of the keyboard. Not part of `node --test`, because it needs a Chromium.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { serve } from './standin/server.js';

const server = await serve(0), port = server.address().port;
const profile = await mkdtemp(join(tmpdir(), 'hmi-'));
const addon = new URL('../keychron-q6', import.meta.url).pathname;
const chrome = spawn(process.env.CHROMIUM ?? 'chromium', ['--headless=new', '--no-sandbox', '--no-first-run', '--disable-gpu', '--password-store=basic', `--user-data-dir=${profile}`,
  `--load-extension=${addon}`, `--host-resolver-rules=MAP 127.0.0.1:4101 127.0.0.1:${port}`, '--remote-debugging-pipe', 'about:blank'],
{ stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });

let n = 0, buffer = ''; const waiting = new Map(), contexts = [];
chrome.stdio[4].on('data', (d) => {
  buffer += d;
  for (let i; (i = buffer.indexOf('\0')) >= 0; buffer = buffer.slice(i + 1)) {
    const m = JSON.parse(buffer.slice(0, i));
    if (m.method === 'Runtime.executionContextCreated') contexts.push({ ...m.params.context, session: m.sessionId });
    waiting.get(m.id)?.(m);
  }
});
const call = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
  const id = ++n, timer = setTimeout(() => reject(new Error(`no answer: ${method}`)), 10000);
  waiting.set(id, (m) => { clearTimeout(timer); waiting.delete(id); m.error ? reject(new Error(m.error.message)) : resolve(m.result); });
  chrome.stdio[3].write(`${JSON.stringify({ id, method, params, sessionId })}\0`);
});
const run = async (session, expression, extra) => {
  const r = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, ...extra }, session);
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result.value;
};
const until = async (what, f) => { for (let i = 0; i < 100; i++) { const v = await f(); if (v) return v; await sleep(50); } throw new Error(`never: ${what}`); };
const attach = async (targetId) => (await call('Target.attachToTarget', { targetId, flatten: true })).sessionId;

try {
  const open = async (hash) => attach((await call('Target.createTarget', { url: `http://127.0.0.1:4101/#${hash}` })).targetId);
  const target = async (type) => (await call('Target.getTargets')).targetInfos.find((t) => t.type === type && t.url.includes('worker.js'));
  const page = await open('main/en');
  const worker = await attach((await until('the worker', () => target('service_worker'))).targetId);
  const fake = (await readFile(new URL('fake-q6.js', import.meta.url), 'utf8')).replace('export class', 'globalThis.FakeQ6 = class');
  await run(worker, `${fake}; globalThis.q6 = new FakeQ6(); q6.normal = JSON.stringify(q6.look()); navigator.hid.getDevices = async () => [q6]; 1`);
  await call('Runtime.enable', {}, page);
  const beside = await until('page.js', () => contexts.findLast((c) => c.session === page && c.origin.startsWith('chrome-extension://')));
  console.log('add-on ID', beside.origin.slice(19));

  const lit = () => run(worker, `q6.effect === 24 ? Object.fromEntries(q6.zones.flatMap((z, i) => z ? [] : [[i, q6.colors[i][0] + (q6.colors[i][1] ? '' : 'w')]])) : null`);
  const on = (color, ...lights) => Object.fromEntries(lights.map((l) => [l, color]));
  const expect = {
    main: { ...on('28', 1, 2, 3, 5, 11), ...on('85', 78, 79, 85, 88, 89) },
    inbox: { ...on('28', 1, 2, 5, 10, 11), ...on('85', 0, 44, 45, 69, 73, 78, 80, 89, 90, 103) }, // 90 and 103 are arrows
    question: { ...on('85', 0, 84), 47: '0' },
  };
  const same = async (want) => { try { assert.deepEqual(await lit(), want); return true; } catch { return false; } };
  const normal = () => run(worker, 'JSON.stringify(q6.look()) === q6.normal');
  const states = {};
  for (const lang of ['en', 'ste']) {
    for (const name of ['main', 'inbox', 'compose', 'question', 'empty']) {
      await run(page, `location.hash = '${name}/${lang}'`);
      if (expect[name]) await until(`${name}/${lang} lights`, () => same(expect[name]));
      else if (name === 'empty') await until('normal lights for an empty list', normal);
      else await until('typing lights', async () => { const l = await lit(); return l?.[69] === '0w' && l[85] === '0w' && l[73] === '85' && l[0] === '85' && l[96] === '85' && l[1] === '28'; });
      const state = await run(page, 'read()', { contextId: beside.id });
      if (lang === 'en') states[name] = state; else assert.deepEqual(state, states[name], `${name} differs between languages`);
      console.log('ok', `${name}/${lang}`, JSON.stringify(state));
    }
  }
  await run(page, `location.hash = 'word/en'`);
  await until('the typing keys of a typed question', async () => { const l = await lit(); return l?.[69] === '0w' && l[47] === '0w' && l[73] === '85' && l[0] === '85'; });
  await run(page, `document.querySelector('[data-testid="confirm-typed"]').setAttribute('data-done', 'true');
    for (const e of document.querySelectorAll('[data-key]')) e.setAttribute('data-key-ready', String(['y', 'n', 'Escape'].includes(e.dataset.key)));`);
  await until('y and n once the word is typed', () => same(expect.question));
  console.log('ok a typed question shows the typing keys, then y and n');
  await run(page, `location.hash = 'question/en'`);
  await run(worker, 'q6.powerOn(); 1');
  await until('lights after a keyboard restart', async () => (await lit())?.[47] === '0');
  console.log('ok a restarted keyboard gets its lights back');
  await run(page, 'location.reload()').catch(() => {});
  await until('lights after a reload', async () => (await lit())?.[47] === '0');
  console.log('ok a reload keeps working');
  await call('Page.navigate', { url: 'about:blank' }, page);
  await until('the normal lights', normal);
  console.log('ok leaving the page restores the normal lights');
} finally {
  chrome.kill(); server.close(); await sleep(300);
  await rm(profile, { recursive: true, force: true, maxRetries: 5 });
}
