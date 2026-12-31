// SPDX-License-Identifier: GPL-3.0-or-later
// The add-on's background part: joins the pages, the keyboard and the browser's storage.
import { Board, choose } from './board.js';
import table from './keys.json' with { type: 'json' };
import { Lights } from './lights.js';

const store = chrome.storage.local;
const lights = new Lights({
  table,
  getBoard: async () => {
    const device = choose(await navigator.hid.getDevices());
    return device && new Board(device);
  },
  storage: {
    get: async () => (await store.get('normal')).normal,
    set: (normal) => store.set({ normal }),
    remove: () => store.remove('normal'),
  },
});

let pages = 0;
chrome.runtime.onConnect.addListener((port) => {
  const id = ++pages;
  port.onMessage.addListener((m) => (m === 'tick' ? lights.tick() : lights.state(id, m)));
  port.onDisconnect.addListener(() => lights.gone(id));
});
lights.start();
