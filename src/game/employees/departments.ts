import type { Department, GameProject, GameState } from "../types";
import { clamp, uid } from "../utils";

export const DEPARTMENT_FOCUS = {
  systems: "Spielsysteme",
  technology: "Technik",
  atmosphere: "Atmosphäre",
};
export function saveDepartment(
  s: GameState,
  input: Pick<Department, "name" | "focus" | "leader">,
  id?: string,
) {
  const name = input.name.trim();
  if (!name || name.length > 32)
    throw new Error("Teamnamen brauchen 1–32 Zeichen.");
  if (!(input.focus in DEPARTMENT_FOCUS))
    throw new Error("Ungültige Spezialisierung.");
  s.departments ??= [];
  const existing = s.departments.find((d) => d.id === id);
  if (id && !existing) throw new Error("Team nicht gefunden.");
  if (
    s.departments.some(
      (d) => d.id !== id && d.name.toLowerCase() === name.toLowerCase(),
    )
  )
    throw new Error("Dieser Teamname ist bereits vergeben.");
  if (input.leader && !existing?.members.includes(input.leader))
    throw new Error("Die Leitung muss zum Team gehören.");
  if (existing) {
    if (existing.focus !== input.focus || existing.leader !== input.leader)
      existing.unsettledUntil = s.day + 14;
    Object.assign(existing, { ...input, name });
  } else {
    if (s.departments.length >= 20) throw new Error("Maximal 20 feste Teams.");
    s.departments.push({
      ...input,
      name,
      id: uid(s, "team"),
      members: [],
      cohesion: 0,
      unsettledUntil: s.day,
    });
  }
}
export function assignDepartment(s: GameState, ids: string[], target?: string) {
  const selected = [...new Set(ids)];
  if (
    !selected.length ||
    selected.some((id) => !s.employees.some((e) => e.id === id))
  )
    throw new Error("Wähle vorhandene Mitarbeiter aus.");
  if (target && !s.departments?.some((d) => d.id === target))
    throw new Error("Team nicht gefunden.");
  for (const d of s.departments ?? []) {
    const before = d.members.join(",");
    d.members = d.members.filter(
      (id) => !selected.includes(id) || d.id === target,
    );
    if (d.id === target) d.members = [...new Set([...d.members, ...selected])];
    if (d.members.join(",") !== before) {
      d.cohesion = Math.max(0, d.cohesion - 25);
      d.unsettledUntil = s.day + 14;
      if (d.leader && !d.members.includes(d.leader)) delete d.leader;
    }
  }
}
export function departmentEffects(
  s: GameState,
  p: Pick<GameProject, "team" | "departmentId" | "designFocus">,
) {
  const d = s.departments?.find((d) => d.id === p.departmentId);
  if (!d || !d.members.length || !p.team.length)
    return { speed: 1, quality: 0 };
  const together = p.team.filter((id) => d.members.includes(id));
  const coverage = together.length / Math.max(d.members.length, p.team.length);
  if (coverage < 0.6) return { speed: 1, quality: 0 };
  const leader =
    d.leader && together.includes(d.leader)
      ? s.employees.find((e) => e.id === d.leader)
      : undefined;
  const settled = s.day >= d.unsettledUntil;
  return {
    speed:
      (settled ? 1 : 0.85) *
      (1 + d.cohesion / 1000 + (leader ? leader.skills.management / 2000 : 0)),
    quality:
      settled && d.focus === (p.designFocus ?? "systems")
        ? ((3 * d.cohesion) / 100) * coverage
        : 0,
  };
}
export function departmentsTick(s: GameState) {
  for (const d of s.departments ?? []) {
    const remaining = d.members.filter((id) =>
      s.employees.some((e) => e.id === id),
    );
    if (remaining.length !== d.members.length) {
      d.members = remaining;
      d.cohesion = Math.max(0, d.cohesion - 25);
      d.unsettledUntil = s.day + 14;
    }
    if (d.leader && !d.members.includes(d.leader)) delete d.leader;
    if (
      d.members.length >= 2 &&
      s.projects.some(
        (p) =>
          p.progress < 100 &&
          p.departmentId === d.id &&
          d.members.filter((id) => p.team.includes(id)).length >=
            Math.ceil(d.members.length * 0.6),
      )
    )
      d.cohesion = clamp(d.cohesion + 0.4);
  }
}
