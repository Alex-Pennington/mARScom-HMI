// SPDX-License-Identifier: GPL-3.0-or-later
// What the keyboard shows for what the mARScom page says.
import { TYPING, lights } from './keys.js';

const GREEN = [85, 255];
const AMBER = [28, 255];
const RED = [0, 255];
const WHITE = [0, 0];

const isFKey = (light) => light >= 1 && light <= 12;

/**
 * The color (hue, saturation) of each light that is lit; the rest are dark.
 * null: mARScom is not in front, so the keyboard shows its normal lights.
 * state.keys: the names of the keys that work now. state.yes: y answers yes to a question.
 */
export function look(state) {
  if (!state.front) return null;
  const colors = new Map();
  if (state.typing) for (const light of TYPING) colors.set(light, WHITE);
  for (const key of state.keys) {
    const at = lights(key);
    if (!at) continue;
    for (const light of [...at.main, ...at.mods]) {
      if (state.typing && TYPING.has(light)) continue;
      colors.set(light, state.yes && key === 'y' ? RED : isFKey(light) ? AMBER : GREEN);
    }
  }
  return colors;
}
