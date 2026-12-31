// SPDX-License-Identifier: GPL-3.0-or-later
// Runs beside the mARScom page. It reads the tags of the keys, never the words, and changes nothing.

const GROUP_MS = 16;
const TICK_MS = 2000;
const RETRY_MS = 500;

/**
 * What the page says now. With a question open, only the question's own keys count, and none of them
 * while it waits for a word to be typed.
 */
function read() {
  const question = document.querySelector('[data-testid="confirm"]');
  const word = !!question?.querySelector('[data-testid="confirm-typed"][data-done="false"]');
  const at = document.activeElement;
  return {
    front: document.visibilityState === 'visible' && document.hasFocus(),
    typing: !question && !!at && (/^(INPUT|TEXTAREA|SELECT)$/.test(at.tagName) || at.isContentEditable),
    question: !!question,
    word,
    keys: word ? [] : [...(question ?? document).querySelectorAll('[data-key-id]:not([aria-disabled="true"])')].map((e) => e.dataset.keyId),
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
  subtree: true, childList: true, attributes: true, attributeFilter: ['data-key-id', 'aria-disabled', 'data-testid', 'data-done'],
});
for (const type of ['focus', 'blur', 'focusin', 'focusout']) addEventListener(type, changed);
document.addEventListener('visibilitychange', changed);
setInterval(() => { send(); port?.postMessage('tick'); }, TICK_MS);
connect();
