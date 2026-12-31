// SPDX-License-Identifier: GPL-3.0-or-later
// The lights of a Keychron Q6 Ultra 8K over WebHID, by its cable or its Ultra-Link 8K receiver (firmware 1.06).
//
// The keyboard runs in its zone mode. Zone 0 is the lit keys, each with its own color. Zone 1 is the dark
// keys: its effect lights a key only when it is pressed. An empty zone 1 would not do: those keys keep their
// old color.
//
// Nothing here is saved to the keyboard: switching it off and on brings back its own lights, unless its own
// light keys were pressed meanwhile, because they save whatever is showing. Brightness, speed and base color
// are never written: each write of the brightness lowers it one step.

const VENDOR = 0x3434;
const CABLE = 0x1260;
const RECEIVER = 0xd028;
const USAGE_PAGE = 0xff60;

const LIGHTS = 108;
const REPORT = 32;
const ANSWER_MS = 1000;

const SET = 0x07, GET = 0x08, RGB_MATRIX = 3, EFFECT = 2;
const KC_RGB = 0xa8;
const TYPE_GET = 0x07, TYPE_SET = 0x08, COLOR_GET = 0x09, COLOR_SET = 0x0a, ZONES_INFO = 0x0b,
  ZONES_GET = 0x0c, ZONES_SET = 0x0d, FX_GET = 0x0e, FX_SET = 0x0f;

const PER_KEY = 23, ZONES = 24, ON_PRESS = 18;
const TIME = [0x88, 0x13, 0, 0]; // 5000 ms, low byte first
const LIT_FX = [PER_KEY, 85, 255, 127, ...TIME];
const DARK_FX = [ON_PRESS, 0, 255, 127, ...TIME];
const NO_FX = [0, 0, 0, 0, 0, 0, 0, 0];

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** The Q6 to use among the devices the browser allows: the cable first. null when there is none. */
export function choose(devices) {
  const q6 = devices.filter((d) => d.vendorId === VENDOR && d.collections.some((c) => c.usagePage === USAGE_PAGE));
  return q6.find((d) => d.productId === CABLE) ?? q6.find((d) => d.productId === RECEIVER) ?? null;
}

export class Board {
  /** What the keyboard holds now, as snapshot() gives it. null when not known. */
  #now = null;

  constructor(device) { this.device = device; }

  async open() { if (!this.device.opened) await this.device.open(); }
  async close() { this.#now = null; await this.device.close(); }

  /** Send one command and wait for its answer, which starts with the same two bytes. */
  #ask(...bytes) {
    const { device } = this;
    return new Promise((resolve, reject) => {
      const end = (settle, value) => { clearTimeout(timer); device.removeEventListener('inputreport', heard); settle(value); };
      const heard = ({ data }) => {
        const r = [...new Uint8Array(data.buffer, data.byteOffset, data.byteLength)];
        if (r[0] === 0xff) end(reject, new Error(`keyboard refused ${bytes.slice(0, 3)}`));
        else if (r[0] === bytes[0] && r[1] === bytes[1]) end(resolve, r);
      };
      const timer = setTimeout(() => end(reject, new Error(`no answer to ${bytes.slice(0, 3)}`)), ANSWER_MS);
      device.addEventListener('inputreport', heard);
      const report = new Uint8Array(REPORT);
      report.set(bytes);
      device.sendReport(0, report).catch((e) => end(reject, e));
    });
  }

  async #rgb(...bytes) {
    const r = await this.#ask(KC_RGB, ...bytes);
    if (r[2] !== 0) throw new Error(`keyboard refused ${bytes.slice(0, 2)}`);
    return r.slice(3);
  }

  async #effect() { return (await this.#ask(GET, RGB_MATRIX, EFFECT))[3]; }

  /** Everything show() changes, read from the keyboard, as plain data. */
  async snapshot() {
    const effect = await this.#effect();
    const [type] = await this.#rgb(TYPE_GET);
    const colors = [], zones = [], fx = [];
    for (let i = 0; i < LIGHTS; i += 9) {
      const n = Math.min(9, LIGHTS - i), r = await this.#rgb(COLOR_GET, i, n);
      for (let k = 0; k < n; k++) colors.push(r.slice(k * 3, k * 3 + 3));
    }
    for (let i = 0; i < LIGHTS; i += 27) {
      const n = Math.min(27, LIGHTS - i);
      zones.push(...(await this.#rgb(ZONES_GET, i, n)).slice(0, n));
    }
    const [count, each] = await this.#rgb(ZONES_INFO);
    for (let z = 0; z < count; z++) {
      const list = [];
      for (let i = 0; i < each; i += 3) {
        const n = Math.min(3, each - i), r = await this.#rgb(FX_GET, z, i, n);
        for (let k = 0; k < n; k++) list.push(r.slice(k * 8, k * 8 + 8));
      }
      fx.push(list);
    }
    this.#now = { effect, type, colors, zones, fx };
    return structuredClone(this.#now);
  }

  /** Send what differs between the keyboard and `want`. */
  async #apply(want, effectFirst) {
    const now = this.#now ?? await this.snapshot();
    this.#now = null; // not known until every command has been answered
    const effect = async () => { if (now.effect !== want.effect) await this.#ask(SET, RGB_MATRIX, EFFECT, want.effect); };
    const parts = async (a, b, size, send) => {
      for (let i = 0; i < b.length; i += size) {
        const part = b.slice(i, i + size);
        if (!same(part, a.slice(i, i + size))) await send(i, part);
      }
    };
    if (effectFirst) await effect();
    if (now.type !== want.type) await this.#rgb(TYPE_SET, want.type);
    await parts(now.colors, want.colors, 9, (i, p) => this.#rgb(COLOR_SET, i, p.length, ...p.flat()));
    for (let z = 0; z < want.fx.length; z++) {
      await parts(now.fx[z], want.fx[z], 3, (i, p) => this.#rgb(FX_SET, z, i, p.length, ...p.flat()));
    }
    await parts(now.zones, want.zones, 28, (i, p) => this.#rgb(ZONES_SET, i, p.length, ...p));
    if (!effectFirst) await effect();
    this.#now = structuredClone(want);
  }

  /** Light these keys (light number to [hue, saturation]) and darken the rest. */
  async show(colors) {
    if (!this.#now) await this.snapshot();
    const want = structuredClone(this.#now);
    want.effect = ZONES;
    want.type = 0;
    want.zones = want.zones.map((_, i) => (colors.has(i) ? 0 : 1));
    for (const [i, [hue, sat]] of colors) want.colors[i] = [hue, sat, 255];
    want.fx = want.fx.map((list, z) => list.map((_, i) => (i > 0 ? NO_FX : z === 0 ? LIT_FX : DARK_FX)));
    await this.#apply(want, false);
  }

  /** Put a snapshot back. The effect goes first: Chromium may quit before the rest is sent. */
  async restore(snap) { await this.#apply(snap, true); }

  /** Whether the keyboard still shows show()'s lights: it forgets them when it restarts. */
  async showing() {
    const ours = await this.#effect() === ZONES && same((await this.#rgb(FX_GET, 1, 0, 1)).slice(0, 8), DARK_FX);
    if (!ours) this.#now = null;
    return ours;
  }
}
