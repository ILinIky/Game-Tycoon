import type { GameState } from "../types";
import { groupStats } from "./holdings";
import { marketIndex } from "./marketCycle";

/** Market valuation including every holding, debt, sentiment and market cycle. */
export function fairMarketCap(
  s: GameState,
  sentiment = s.stock?.sentiment ?? 1,
) {
  return groupStats(s).fundamental * sentiment * marketIndex(s.day);
}

/** Reprice without advancing time, consuming randomness or changing sentiment. */
export function refreshStockPrice(s: GameState) {
  if (s.stock)
    s.stock.price = Math.max(0.01, fairMarketCap(s) / s.stock.shares);
}
