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
 * table: mARScom's key list, action tag to key name.
 */
export function look(state, table) {
  if (!state.front) return null;
  const colors = new Map();
  if (state.typing) for (const light of TYPING) colors.set(light, WHITE);
  for (const tag of state.keys) {
    const key = Object.hasOwn(table, tag) ? table[tag] : null;
    const at = lights(key);
    if (!at) continue;
    if (state.typing) {
      const acts = at.mods.some((l) => CTRL_ALT.has(l)) || !at.main.some((l) => TYPING.has(l));
      if (!acts) continue;
    }
    for (const light of [...at.main, ...at.mods]) {
      if (state.typing && TYPING.has(light)) continue;
      colors.set(light, state.question && key === 'y' ? RED : isFKey(light) ? AMBER : GREEN);
    }
  }
  return colors;
}
