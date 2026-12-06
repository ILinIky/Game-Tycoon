import type { GameState, Subsidiary, SubsidiaryMandate } from "../types";
import { GENRES, SIZES } from "../config/balance";
import { clamp, random, uid } from "../utils";
import { scaled } from "../economy/scale";
import { bookGroupIncome } from "../economy/valuation";
import { notify } from "../events/events";
import { rivalWeekly } from "./rivals";

export const subsidiaryBudget = (
  s: GameState,
  size: SubsidiaryMandate["size"],
) => scaled(s, SIZES[size].cost);
export function configureSubsidiary(
  s: GameState,
  name: string,
  mandate: SubsidiaryMandate,
) {
  const sub = s.subsidiaries.find((x) => x.name === name);
  if (!sub) throw new Error("Tochterstudio nicht gefunden.");
  if (
    !GENRES.includes(mandate.genre) ||
    !["Small", "Medium", "AAA"].includes(mandate.size) ||
    typeof mandate.repeat !== "boolean"
  )
    throw new Error("Ungültiger Entwicklungsplan.");
  if (!mandate.brand.trim() || mandate.brand.trim().length > 40)
    throw new Error("Markennamen brauchen 1–40 Zeichen.");
  if (mandate.brandId) {
    const brand = s.games.find((g) => g.id === mandate.brandId && g.score >= 6);
    if (!brand || brand.genre !== mandate.genre)
      throw new Error(
        "Die Marke muss zum Genre passen und mindestens 6,0 erreichen.",
      );
    if (
      s.subsidiaries.some(
        (x) =>
          x !== sub &&
          (x.mandate?.brandId === mandate.brandId ||
            x.development?.brandId === mandate.brandId),
      )
    )
      throw new Error(
        "Diese Marke ist bereits einem anderen Tochterstudio zugewiesen.",
      );
  }
  sub.mandate = { ...mandate, brand: mandate.brand.trim() };
}
export function startSubsidiary(s: GameState, name: string) {
  const sub = s.subsidiaries.find((x) => x.name === name);
  if (!sub?.mandate)
    throw new Error("Lege zuerst einen Entwicklungsplan fest.");
  if (sub.development)
    throw new Error("Das Tochterstudio entwickelt bereits ein Spiel.");
  const m = sub.mandate;
  const budget = subsidiaryBudget(s, m.size);
  if (s.company.cash < budget)
    throw new Error("Für das Tochterprojekt fehlt Kapital.");
  s.company.cash -= budget;
  s.finances.at(-1)!.expenses += budget;
  sub.development = {
    title: `${m.brand} · ${(sub.releases ?? 0) + 1}`,
    genre: m.genre,
    size: m.size,
    budget,
    elapsed: 0,
    duration: Math.round(SIZES[m.size].days * (1.2 - sub.strength * 0.06)),
    brandId: m.brandId,
  };
  notify(
    s,
    "Tochterstudio entwickelt",
    `${sub.name} beginnt ${sub.development.title}.`,
  );
}
function releaseSubsidiary(s: GameState, sub: Subsidiary) {
  const p = sub.development!;
  const brand = p.brandId ? s.games.find((g) => g.id === p.brandId) : undefined;
  const score =
    Math.round(
      clamp(
        4.8 +
          sub.strength * 0.6 +
          (p.size === "AAA" ? 0.4 : 0) +
          (brand ? 0.3 : 0) +
          (random(s) - 0.5) * 2,
        3,
        9.5,
      ) * 10,
    ) / 10;
  const game = {
    id: uid(s, "subsidiary-game"),
    title: p.title,
    studio: sub.name,
    genre: p.genre,
    size: p.size,
    score,
    releasedDay: s.day,
    subsidiary: true,
    revenue: 0,
    units: 0,
  };
  s.market.rivalGames = [
    game,
    ...(s.market.rivalGames ?? []).filter(
      (g) => g.subsidiary && s.day - g.releasedDay <= 400,
    ),
    ...(s.market.rivalGames ?? []).filter((g) => !g.subsidiary).slice(0, 60),
  ];
  sub.releases = (sub.releases ?? 0) + 1;
  sub.lastRelease = { title: p.title, score, day: s.day };
  delete sub.development;
  const rival = s.market.competitors.find((c) => c.name === sub.name);
  if (rival) rival.releases++;
  s.company.reputation = clamp(
    s.company.reputation + (score >= 7.5 ? 2 : score < 6 ? -2 : 0.5),
  );
  s.company.fans += Math.round(Math.max(0, score - 5) * 200 * sub.strength);
  notify(
    s,
    "Release aus deiner Group",
    `${sub.name} veröffentlicht ${p.title}: ${score.toFixed(1)}/10. ${score < 6 ? "Die schwache Wertung schadet dem Ruf der Group." : "Der Release stärkt den Ruf der Group."}`,
    score < 6 ? "warning" : "success",
  );
}
export function subsidiariesTick(s: GameState) {
  for (const sub of s.subsidiaries) {
    if (sub.development) {
      sub.development.elapsed++;
      if (sub.development.elapsed >= sub.development.duration)
        releaseSubsidiary(s, sub);
    } else if (
      sub.mandate?.repeat &&
      s.company.cash >= subsidiaryBudget(s, sub.mandate.size)
    )
      startSubsidiary(s, sub.name);
  }
  for (const g of s.market.rivalGames ?? []) {
    if (!g.subsidiary || g.releasedDay >= s.day) continue;
    const sub = s.subsidiaries.find((x) => x.name === g.studio);
    if (!sub) continue;
    const units = Math.round(
      (rivalWeekly(g, s.day) / 7) * (s.market.popularity[g.genre] / 60),
    );
    const revenue = Math.round(units * SIZES[g.size].price * 0.7);
    g.units = (g.units ?? 0) + units;
    g.revenue = (g.revenue ?? 0) + revenue;
    sub.earned = (sub.earned ?? 0) + revenue;
    sub.salesRevenue = (sub.salesRevenue ?? 0) + revenue;
    s.company.cash += revenue;
    s.finances.at(-1)!.revenue += revenue;
    bookGroupIncome(s, revenue);
    const c = s.market.competitors.find((c) => c.name === sub.name);
    if (c) c.revenue += revenue;
  }
}
