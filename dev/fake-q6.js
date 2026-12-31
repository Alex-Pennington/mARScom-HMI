// A stand-in for the Q6's light commands, as an HIDDevice. It answers as the real board did on 2026-12-31,
// including its habit of storing a written brightness one step lower.
export class FakeQ6 {
  constructor({ productId = 0xd028, vendorId = 0x3434, usagePage = 0xff60 } = {}) {
    Object.assign(this, { vendorId, productId, collections: [{ usagePage, usage: 0x61 }], opened: false, sent: [], mode: 'ok', listeners: new Set() });
    this.powerOn();
  }
  powerOn() {
    this.b = 255; this.effect = 23; this.speed = 127; this.base = [8, 255]; this.type = 0;
    this.colors = Array.from({ length: 108 }, (_, i) => [(i * 7) % 256, 200, 255]);
    this.zones = Array.from({ length: 108 }, (_, i) => i % 2);
    this.fx = [0, 1].map((r) => Array.from({ length: 5 }, (_, i) => [i + r + 1, 10, 20, 30, 0x88, 0x13, 0, 0]));
  }
  look() { return structuredClone({ b: this.b, effect: this.effect, speed: this.speed, base: this.base, type: this.type, colors: this.colors, zones: this.zones, fx: this.fx }); }
  async open() { if (this.mode === 'gone') throw new Error('gone'); this.opened = true; }
  async close() { this.opened = false; }
  addEventListener(_, f) { this.listeners.add(f); }
  removeEventListener(_, f) { this.listeners.delete(f); }
  async sendReport(id, data) {
    if (this.mode === 'gone' || !this.opened) throw new Error('gone');
    if (id !== 0 || data.length !== 32) throw new Error('bad report');
    const p = [...data]; this.sent.push(p);
    if (this.mode === 'silent') return;
    const r = this.mode === 'refuse' ? [0xff] : this.answer(p);
    const out = new Uint8Array(32); out.set(r);
    queueMicrotask(() => { for (const f of [...this.listeners]) f({ data: new DataView(out.buffer) }); });
  }
  answer(p) {
    const [cmd, sub, x, y, n] = p;
    if (cmd === 0x08) return [8, 3, x, ...({ 1: [this.b], 2: [this.effect], 3: [this.speed], 4: this.base }[x])];
    if (cmd === 0x07) {
      if (x === 1) this.b = Math.max(0, y - 1);
      if (x === 2) this.effect = y;
      if (x === 3) this.speed = y;
      if (x === 4) this.base = [y, n];
      return p;
    }
    if (cmd !== 0xa8) return [0xff];
    const ok = [0xa8, sub, 0];
    switch (sub) {
      case 0x07: return [...ok, this.type];
      case 0x08: this.type = x; return ok;
      case 0x09: return [...ok, ...this.colors.slice(x, x + y).flat()];
      case 0x0a: for (let i = 0; i < y; i++) this.colors[x + i] = p.slice(4 + i * 3, 7 + i * 3); return ok;
      case 0x0b: return [...ok, 2, 5];
      case 0x0c: return [...ok, ...this.zones.slice(x, x + y)];
      case 0x0d: for (let i = 0; i < y; i++) this.zones[x + i] = p[4 + i]; return ok;
      case 0x0e: return [...ok, ...this.fx[x].slice(y, y + n).flat()];
      case 0x0f: for (let i = 0; i < n; i++) this.fx[x][y + i] = p.slice(5 + i * 8, 13 + i * 8); return ok;
      default: return [0xff];
    }
  }
}
