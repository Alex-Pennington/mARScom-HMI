// SPDX-License-Identifier: GPL-3.0-or-later
// Decides when the keyboard shows mARScom's lights and when its normal ones.
//
// The normal lights are stored before the first change and deleted only when they are back, so a crash,
// or Chromium stopping the add-on's worker, never loses them.
import { look } from './look.js';

export class Lights {
  #owner = null;   // the page in front
  #want = null;    // the colors to show, or null for the normal lights
  #board = null;
  #dirty = false;
  #check = false;  // ask the keyboard whether it still shows them
  #running = null;
  #away = null;    // timer

  /**
   * getBoard: async, an unopened Board or null. storage: async get, set, remove of the normal lights.
   * table: action tag to key name.
   */
  constructor({ getBoard, storage, table, awayMs = 300, startMs = 1000 }) {
    Object.assign(this, { getBoard, storage, table, awayMs, startMs });
  }

  /** What page `id` says about itself. */
  state(id, state) {
    if (state.front) {
      clearTimeout(this.#away);
      this.#owner = id;
      this.#set(look(state, this.table));
    } else if (this.#owner === id) {
      // Another mARScom window may be about to say that it is in front.
      this.#owner = null;
      clearTimeout(this.#away);
      this.#away = setTimeout(() => this.#set(null), this.awayMs);
    }
  }

  /** Page `id` closed. No wait: Chromium may be quitting. */
  gone(id) {
    if (this.#owner !== id) return;
    this.#owner = null;
    clearTimeout(this.#away);
    this.#set(null);
  }

  /** The worker has started. If no page is in front soon, put back lights that an earlier run left. */
  start() {
    this.#away = setTimeout(() => this.#set(null), this.startMs);
  }

  /** Every 2 seconds while a page is open: repair what a keyboard restart or a failed command left. */
  tick() {
    this.#check = true;
    this.#run();
  }

  /** Resolves when nothing is being sent. */
  async idle() { while (this.#running) await this.#running; }

  #set(want) {
    this.#want = want;
    this.#dirty = true;
    this.#run();
  }

  #run() {
    this.#running ??= (async () => {
      while (this.#dirty || this.#check) {
        const check = this.#check;
        this.#dirty = this.#check = false;
        try {
          await this.#send(check);
        } catch (e) {
          // Asleep, unplugged or switched off: the next tick looks for the keyboard again.
          console.debug('mARScom lights:', e.message);
          const lost = this.#board;
          this.#board = null;
          await lost?.close().catch(() => {});
        }
      }
      this.#running = null;
    })();
  }

  async #send(check) {
    const want = this.#want;
    const normal = await this.storage.get();
    if (!want && !normal) return;
    if (!this.#board) {
      const board = await this.getBoard();
      if (!board) return;
      this.#board = board;
      await board.open();
    }
    if (!want) {
      await this.#board.restore(normal);
      await this.storage.remove();
      return;
    }
    if (!normal) await this.storage.set(await this.#board.snapshot());
    if (check) await this.#board.showing(); // when it does not, show() sends everything again
    await this.#board.show(want);
  }
}
