// SPDX-License-Identifier: GPL-3.0-or-later
// Runs beside the mARScom page. It reads the page's key list, never the words, and changes nothing.

const GROUP_MS = 16;
const TICK_MS = 2000;
const RETRY_MS = 500;

/** What the page says now, read from its key list. With no list, or an empty one, no keys are known. */
function read() {
  const entries = [...document.querySelectorAll('[data-testid="key-list"] [data-key]')];
  const ready = entries.filter((e) => e.dataset.keyReady === 'true');
  const at = document.activeElement;
  return {
    front: entries.length > 0 && document.visibilityState === 'visible' && document.hasFocus(),
    typing: (!!at && (/^(INPUT|TEXTAREA|SELECT)$/.test(at.tagName) || at.isContentEditable))
      || !!document.querySelector('[data-testid="confirm-typed"][data-done="false"]'),
    keys: ready.map((e) => e.dataset.key),
    yes: ready.some((e) => e.dataset.keyId === 'confirm.yes'),
  };
}

let port = null;
let last = '';
let waiting = false;

function send() {
  waiting = false;
  if (!port) return;
  const state = read();
  const text = JSON.stringify(state);
  if (text === last) return;
  last = text;
  port.postMessage(state);
}

function changed() {
  if (waiting) return;
  waiting = true;
  setTimeout(send, GROUP_MS);
}

function connect() {
  if (!chrome.runtime?.id) return; // the add-on was removed or updated under this page
  port = chrome.runtime.connect();
  port.onDisconnect.addListener(() => { port = null; setTimeout(connect, RETRY_MS); });
  last = '';
  send();
}

new MutationObserver(changed).observe(document, {
  subtree: true, childList: true, attributes: true, attributeFilter: ['data-key-id', 'data-key', 'data-key-ready', 'data-testid', 'data-done'],
});
for (const type of ['focus', 'blur', 'focusin', 'focusout']) addEventListener(type, changed);
document.addEventListener('visibilitychange', changed);
setInterval(() => { send(); port?.postMessage('tick'); }, TICK_MS);
connect();
