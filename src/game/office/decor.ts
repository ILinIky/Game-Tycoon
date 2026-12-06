import type { DecorKind, GameState, OfficeDecoration } from "../types";
import { OFFICES } from "../config/balance";
import { uid } from "../utils";
export const WALL_COLORS: Record<string, string> = {
  "#bdc8b6": "Salbei",
  "#b8c5d6": "Nebelblau",
  "#d3b8ab": "Terrakotta",
  "#cec3ab": "Sand",
  "#bdb4cd": "Lavendel",
};
export const DECOR: Record<
  DecorKind,
  { name: string; width: number; depth: number }
> = {
  plant: { name: "Pflanze", width: 0.5, depth: 0.5 },
  sofa: { name: "Sofa", width: 1.5, depth: 0.7 },
  table: { name: "Beistelltisch", width: 0.7, depth: 0.7 },
  shelf: { name: "Bücherregal", width: 0.9, depth: 0.5 },
  trophy: { name: "Trophäensockel", width: 0.5, depth: 0.5 },
};
export function officeLayout(level: number) {
  const cols = [2, 3, 4, 6, 8, 10, 10, 10][level] ?? 10;
  const slots = OFFICES[level].capacity;
  const rows = Math.ceil(slots / cols);
  return {
    cols,
    slots,
    rw: Math.max(7, cols * 2.05 + 1),
    rh: Math.max(5.8, rows * 1.85 + 2),
  };
}
export function decorFootprint(
  item: Pick<OfficeDecoration, "kind" | "rotated">,
) {
  const d = DECOR[item.kind];
  return item.rotated ? { width: d.depth, depth: d.width } : d;
}
export function decorBlocker(
  s: GameState,
  item: Omit<OfficeDecoration, "id">,
  skipId?: string,
) {
  if (!DECOR[item.kind] || !Number.isFinite(item.x) || !Number.isFinite(item.y))
    return "Ungültige Platzierung.";
  const { rw, rh, cols, slots } = officeLayout(s.company.office);
  const { width, depth } = decorFootprint(item);
  if (
    item.x < 1.15 ||
    item.y < 0.2 ||
    item.x + width > rw - 1.15 ||
    item.y + depth > rh - 0.2
  )
    return "Platziere die Dekoration innerhalb der freien Bürofläche.";
  const overlaps = (x: number, y: number, w: number, h: number) =>
    item.x < x + w &&
    item.x + width > x &&
    item.y < y + h &&
    item.y + depth > y;
  for (let i = 0; i < slots; i++)
    if (
      overlaps(
        1.35 + (i % cols) * 2.05,
        1.4 + Math.floor(i / cols) * 1.75,
        1.3,
        1.55,
      )
    )
      return "Hier stehen ein Arbeitsplatz und sein Stuhl.";
  if (overlaps(rw - 2.1, rh - 2.2, 2.1, 2.2)) return "Die Lounge bleibt frei.";
  for (const placed of s.officeDesign?.items ?? []) {
    const dims = decorFootprint(placed);
    if (
      !placed.stored &&
      placed.id !== skipId &&
      overlaps(placed.x, placed.y, dims.width, dims.depth)
    )
      return "Hier steht bereits eine Dekoration.";
  }
  return null;
}
export function placeDecor(
  s: GameState,
  item: Omit<OfficeDecoration, "id">,
  id?: string,
) {
  if (typeof item.rotated !== "boolean")
    throw new Error("Ungültige Ausrichtung.");
  if (
    item.kind === "trophy" &&
    (!Number.isInteger(item.awardIndex) || !s.awards[item.awardIndex!])
  )
    throw new Error("Wähle eine gewonnene Trophäe.");
  const blocker = decorBlocker(s, item, id);
  if (blocker) throw new Error(blocker);
  s.officeDesign ??= { wall: "#bdc8b6", items: [] };
  const existing = s.officeDesign.items.find((d) => d.id === id);
  if (id && !existing) throw new Error("Dekoration nicht gefunden.");
  if (
    item.kind === "trophy" &&
    s.officeDesign.items.some(
      (d) =>
        d.id !== id && d.kind === "trophy" && d.awardIndex === item.awardIndex,
    )
  )
    throw new Error("Diese Trophäe ist bereits aufgestellt.");
  if (existing) {
    Object.assign(existing, item);
    delete existing.stored;
  } else {
    if (s.officeDesign.items.length >= 60)
      throw new Error("Maximal 60 Dekorationen pro Büro.");
    s.officeDesign.items.push({ ...item, id: uid(s, "decor") });
  }
}
