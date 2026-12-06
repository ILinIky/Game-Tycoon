import { describe, expect, it } from "vitest";
import { founder, initialState } from "../initial";
import {
  assignDepartment,
  departmentEffects,
  saveDepartment,
} from "../employees/departments";
import { dismiss } from "../employees/perks";
import {
  acquireStudio,
  paySubsidiaries,
  releaseRivalGame,
  updateCharts,
} from "../market/rivals";
import { groupStats } from "../market/holdings";
import {
  configureSubsidiary,
  startSubsidiary,
  subsidiariesTick,
  subsidiaryBudget,
} from "../market/subsidiaries";
import { createProject } from "../projects/projects";
import { cloneState } from "../state";
import { tick } from "./tick";
import { DECOR, decorBlocker, officeLayout, placeDecor } from "../office/decor";
import { moveOffice } from "../office/office";
import { packState, unpackState, validateSave } from "../persistence/saves";
import type { GameState, ProjectInput } from "../types";

function studio() {
  const s = initialState();
  s.company.founded = true;
  s.company.cash = 1e8;
  s.employees.push({ ...founder("Mara"), id: "mara", role: "Programmierung" });
  return s;
}
function fixedTeam(s: GameState) {
  saveDepartment(s, { name: "Aurora", focus: "systems" });
  const d = s.departments![0];
  assignDepartment(s, ["founder", "mara"], d.id);
  saveDepartment(s, { name: d.name, focus: d.focus, leader: "founder" }, d.id);
  return d;
}
const input: ProjectInput = {
  name: "Aurora Quest",
  genre: "Strategie",
  theme: "Weltraum",
  platforms: ["pc"],
  audience: "Teen",
  size: "Small",
  team: ["founder", "mara"],
  engine: "basic",
  designFocus: "systems",
};
function subsidiary(s: GameState) {
  s.company.office = 3;
  acquireStudio(s, s.market.competitors[0].name);
  const sub = s.subsidiaries[0];
  configureSubsidiary(s, sub.name, {
    genre: "RPG",
    size: "Small",
    brand: "Moonlight",
    repeat: false,
  });
  return sub;
}

describe("Feste Teams und schnelle Zuweisung", () => {
  it("weist mehrere Mitarbeiter exklusiv zu und entfernt wechselnde Leitungen", () => {
    const s = studio();
    const d = fixedTeam(s);
    saveDepartment(s, { name: "Beacon", focus: "technology" });
    const second = s.departments![1];
    assignDepartment(s, ["founder", "founder"], second.id);
    expect(d.members).toEqual(["mara"]);
    expect(d.leader).toBeUndefined();
    expect(second.members).toEqual(["founder"]);
    expect(() => assignDepartment(s, ["missing"], second.id)).toThrow();
    expect(() =>
      saveDepartment(
        s,
        { name: "Wrong", focus: "systems", leader: "mara" },
        second.id,
      ),
    ).toThrow();
  });
  it("verändert laufende Besetzungen nicht, belohnt gemeinsame Arbeit und bremst Umbesetzung", () => {
    let s = studio();
    const d = fixedTeam(s);
    d.cohesion = 100;
    createProject(s, { ...input, departmentId: d.id });
    const p = s.projects[0];
    expect(departmentEffects(s, p).speed).toBeLessThan(1);
    s.day = d.unsettledUntil;
    expect(departmentEffects(s, p).speed).toBeGreaterThan(1.1);
    expect(departmentEffects(s, p).quality).toBe(3);
    d.cohesion = 10;
    const previous = cloneState(s);
    s = tick(s);
    expect(s.departments![0].cohesion).toBeGreaterThan(10);
    expect(previous.departments![0].cohesion).toBe(10);
    assignDepartment(s, ["mara"]);
    expect(s.projects[0].team).toEqual(input.team);
    expect(departmentEffects(s, s.projects[0])).toEqual({
      speed: 1,
      quality: 0,
    });
  });
  it("bereinigt Teams bei Kündigung und verhindert doppelte Projektmitglieder", () => {
    const s = studio();
    const d = fixedTeam(s);
    dismiss(s, "mara");
    expect(d.members).toEqual(["founder"]);
    expect(validateSave(s).departments![0].members).toEqual(["founder"]);
    expect(() =>
      createProject(s, { ...input, team: ["founder", "founder"] }),
    ).toThrow();
  });
});
describe("Bürogestaltung", () => {
  it("platziert, dreht und verschiebt Objekte und lehnt belegte Stellen ab", () => {
    const s = studio();
    placeDecor(s, { kind: "sofa", x: 1.5, y: 0.5, rotated: false });
    const id = s.officeDesign!.items[0].id;
    expect(() =>
      placeDecor(s, { kind: "plant", x: 1.5, y: 0.5, rotated: false }),
    ).toThrow();
    expect(() =>
      placeDecor(s, { kind: "plant", x: 1.5, y: 1.5, rotated: false }),
    ).toThrow();
    placeDecor(s, { kind: "table", x: 3.5, y: 0.5, rotated: true }, id);
    expect(s.officeDesign!.items).toHaveLength(1);
    expect(s.officeDesign!.items[0].kind).toBe("table");
    expect(() =>
      placeDecor(s, { kind: "plant", x: NaN, y: 0.5, rotated: false }),
    ).toThrow();
  });
  it("zeigt jede gewonnene Trophäe nur einmal und erhält Dekoration beim Umzug", () => {
    const s = studio();
    s.awards.push({
      year: 1990,
      title: "Best Indie",
      game: "Quest",
      kind: "indie",
    });
    placeDecor(s, {
      kind: "trophy",
      x: 1.5,
      y: 0.5,
      rotated: false,
      awardIndex: 0,
    });
    expect(() =>
      placeDecor(s, {
        kind: "trophy",
        x: 2.5,
        y: 0.5,
        rotated: false,
        awardIndex: 0,
      }),
    ).toThrow();
    placeDecor(s, { kind: "table", x: 3.5, y: 4.5, rotated: false });
    const ids = s.officeDesign!.items.map((d) => d.id);
    moveOffice(s);
    expect(s.officeDesign!.items.map((d) => d.id)).toEqual(ids);
    expect(s.officeDesign!.items.some((d) => d.stored)).toBe(true);
    expect(validateSave(s).officeDesign).toEqual(s.officeDesign);
  });
  it("hat in jeder Bürogröße freie Plätze für alle Möbelarten", () => {
    const s = studio();
    for (let level = 0; level < 8; level++) {
      s.company.office = level;
      const { rw, rh } = officeLayout(level);
      for (const kind of Object.keys(DECOR) as (keyof typeof DECOR)[]) {
        let found = false;
        for (let x = 1.5; x < rw && !found; x += 0.5)
          for (let y = 0.5; y < rh && !found; y += 0.5)
            found = !decorBlocker(s, { kind, x, y, rotated: false });
        expect(found, `${kind} im Büro ${level}`).toBe(true);
      }
    }
  });
});
describe("Aktive Tochterstudios", () => {
  it("finanziert einmal, veröffentlicht im gewählten Genre und zahlt Erlöse für die Group", () => {
    const s = studio();
    const sub = subsidiary(s);
    const cash = s.company.cash;
    startSubsidiary(s, sub.name);
    expect(s.company.cash).toBe(cash - subsidiaryBudget(s, "Small"));
    expect(() => startSubsidiary(s, sub.name)).toThrow();
    sub.development!.elapsed = sub.development!.duration - 1;
    s.day++;
    const rep = s.company.reputation;
    subsidiariesTick(s);
    expect(sub.development).toBeUndefined();
    expect(sub.releases).toBe(1);
    const g = s.market.rivalGames![0];
    expect(g.genre).toBe("RPG");
    expect(g.studio).toBe(sub.name);
    expect(g.subsidiary).toBe(true);
    expect(s.company.reputation).not.toBe(rep);
    s.day++;
    const before = s.company.cash;
    subsidiariesTick(s);
    expect(s.company.cash).toBeGreaterThan(before);
    expect(sub.earned).toBeGreaterThan(0);
    const sold = sub.salesRevenue!;
    const paid = paySubsidiaries(s);
    expect(sub.earned).toBe(sold + paid);
    expect(groupStats(s).earned).toBe(sub.earned);
    updateCharts(s);
    expect(s.charts!.entries.find((e) => e.id === g.id)?.group).toBe(true);
    for (let i = 0; i < 75; i++) releaseRivalGame(s, s.market.competitors[1]);
    expect(s.market.rivalGames!.some((x) => x.id === g.id)).toBe(true);
  });
  it("wartet ohne Kapital und startet Folgeprojekte erst mit ausreichendem Budget", () => {
    const s = studio();
    const sub = subsidiary(s);
    sub.mandate!.repeat = true;
    s.company.cash = 0;
    subsidiariesTick(s);
    expect(sub.development).toBeUndefined();
    s.company.cash = subsidiaryBudget(s, "Small");
    subsidiariesTick(s);
    expect(sub.development).toBeDefined();
    expect(s.company.cash).toBe(0);
    sub.mandate!.genre = "Horror";
    expect(sub.development!.genre).toBe("RPG");
    sub.mandate!.repeat = false;
    sub.development!.elapsed = sub.development!.duration - 1;
    subsidiariesTick(s);
    subsidiariesTick(s);
    expect(sub.development).toBeUndefined();
  });
});
describe("Speichern und Abwärtskompatibilität", () => {
  it("lädt alte Spielstände und erhält neue Systeme nach Export/Import", () => {
    const old = studio();
    expect(validateSave(old).departments).toEqual([]);
    const s = studio();
    fixedTeam(s);
    const sub = subsidiary(s);
    startSubsidiary(s, sub.name);
    placeDecor(s, { kind: "plant", x: 1.5, y: 0.5, rotated: false });
    const copy = validateSave(
      JSON.parse(JSON.stringify(unpackState(packState(s)))),
    );
    expect(copy.departments).toEqual(s.departments);
    expect(copy.officeDesign).toEqual(s.officeDesign);
    expect(copy.subsidiaries).toEqual(s.subsidiaries);
    const corrupt = structuredClone(s);
    corrupt.departments![0].members.push("missing");
    expect(() => validateSave(corrupt)).toThrow();
    const badBudget = structuredClone(s);
    badBudget.subsidiaries[0].development!.duration = 0;
    expect(() => validateSave(badBudget)).toThrow();
  });
});
