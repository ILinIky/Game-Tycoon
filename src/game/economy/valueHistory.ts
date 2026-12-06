import type { GameState } from "../types";
import { groupStats } from "../market/holdings";

export const MAX_VALUE_HISTORY = 2048;

/** Actual daily valuations; actions replace today's closing value. */
export function recordValue(s: GameState) {
  if (!s.company.founded) return;
  const value = groupStats(s);
  const sample = { day: s.day, studio: value.studio, group: value.value };
  const history = [...(s.valueHistory ?? [])];
  if (history.at(-1)?.day === s.day) history[history.length - 1] = sample;
  else history.push(sample);
  // Keep recent days detailed and the original baseline for long campaigns.
  if (history.length > MAX_VALUE_HISTORY) {
    const split = Math.floor(history.length / 2);
    s.valueHistory = history.filter((_, i) => i >= split || i % 2 === 0);
  } else s.valueHistory = history;
}
