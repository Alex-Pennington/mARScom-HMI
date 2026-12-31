// SPDX-License-Identifier: GPL-3.0-or-later
// What the keyboard shows for what the mARScom page says.
import { CTRL_ALT, TYPING, lights } from './keys.js';

const GREEN = [85, 255];
const AMBER = [28, 255];
const RED = [0, 255];
const WHITE = [0, 0];

const isFKey = (light) => light >= 1 && light <= 12;

/**
 * The color (hue, saturation) of each light that is lit; the rest are dark.
 * null: mARScom is not in front, so the keyboard shows its normal lights.
 * state.word: a question wants a word typed before it takes y or n.
 * table: mARScom's key list, action tag to key name.
 */
export function look(state, table) {
  if (!state.front) return null;
  const colors = new Map();
  const typing = state.typing || state.word;
  if (typing) for (const light of TYPING) colors.set(light, WHITE);
  if (state.word) for (const key of ['Enter', 'Escape']) colors.set(lights(key).main[0], GREEN);
  for (const tag of state.keys) {
    const key = Object.hasOwn(table, tag) ? table[tag] : null;
    const at = lights(key);
    if (!at) continue;
    // In a text box only F-keys, Esc and keys with Ctrl or Alt still act.
    if (typing && !(key === 'Escape' || at.main.some(isFKey) || at.mods.some((l) => CTRL_ALT.has(l)))) continue;
    // A question's N is answered with or without Shift, so Shift is not part of the answer.
    for (const light of state.question ? at.main : [...at.main, ...at.mods]) {
      if (typing && TYPING.has(light)) continue;
      colors.set(light, state.question && key === 'y' ? RED : isFKey(light) ? AMBER : GREEN);
    }
  }
  return colors;
}
