// SPDX-License-Identifier: GPL-3.0-or-later
// Which light sits under which key on the Keychron Q6 Ultra 8K (ANSI).
// Key names are the browser's, as mARScom's key list writes them: k, K, F3, Escape, Ctrl+Enter.

const LIGHT = new Map([
  ['Escape', 0], ['Esc', 0], ['Backspace', 33], ['Home', 35], ['PageUp', 36], ['Tab', 41], ['Delete', 55],
  ['End', 56], ['PageDown', 57], ['Enter', 73], ['ArrowUp', 90], [' ', 97], ['Space', 97],
  ['ArrowLeft', 102], ['ArrowDown', 103], ['ArrowRight', 104],
]);
const row = (keys, first) => [...keys].forEach((k, i) => LIGHT.set(k, first + i));
for (let i = 1; i <= 12; i++) LIGHT.set(`F${i}`, i);
row('`1234567890-=', 20);
row('qwertyuiop[]\\', 42);
row("asdfghjkl;'", 62);
row('zxcvbnm,./', 79);

const SHIFTED = new Map([...'~!@#$%^&*()_+{}|:"<>?'].map((c, i) => [c, "`1234567890-=[]\\;',./"[i]]));
const MODS = new Map([['Shift', [78, 89]], ['Ctrl', [94, 101]], ['Alt', [96, 98]]]);

/** Lights that type a character, or edit it: white while the operator is in a text box. */
export const TYPING = new Set([...MODS.get('Shift'), LIGHT.get('Backspace'), LIGHT.get(' '),
  ...[...LIGHT].filter(([name]) => name.length === 1).map(([, light]) => light)]);

export const CTRL_ALT = new Set([...MODS.get('Ctrl'), ...MODS.get('Alt')]);

/** The lights of one key name: its own, and those of the modifiers it needs. null for a name it does not know. */
export function lights(name) {
  if (typeof name !== 'string' || name === '') return null;
  const range = /^(\d)-(\d)$/.exec(name);
  if (range) {
    const main = [];
    for (let d = Number(range[1]); d <= Number(range[2]); d++) main.push(LIGHT.get(String(d)));
    return { main, mods: [] };
  }
  const mods = new Set();
  let key = name;
  for (let m; (m = /^(Shift|Ctrl|Alt)\+(.+)$/.exec(key)); key = m[2]) MODS.get(m[1]).forEach((l) => mods.add(l));
  if (/^[A-Z]$/.test(key) || SHIFTED.has(key)) MODS.get('Shift').forEach((l) => mods.add(l));
  const light = LIGHT.get(SHIFTED.get(key) ?? (key.length === 1 ? key.toLowerCase() : key));
  return light === undefined ? null : { main: [light], mods: [...mods] };
}
