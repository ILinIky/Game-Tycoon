import { describe, expect, it } from "vitest";
import { initialState } from "../initial";
import { groupStats } from "../market/holdings";
import { tick } from "../simulation/tick";
import { validateSave } from "../persistence/saves";
import { MAX_VALUE_HISTORY, recordValue } from "./valueHistory";

const studio = () => {
  const s = initialState();
  s.company.founded = true;
  return s;
};

describe("Firmenwertverlauf", () => {
  it("erfasst Studio und Group wie die Rangliste und aktualisiert denselben Tag", () => {
    const s = studio();
    recordValue(s);
    const old = s.valueHistory![0];
    s.company.cash += 100_000;
    s.subsidiaries = [{ name: "Test", since: 0, income: 5000, strength: 4 }];
    recordValue(s);
    const value = groupStats(s);
    expect(s.valueHistory).toEqual([
      { day: s.day, studio: value.studio, group: value.value },
    ]);
    expect(old.studio).toBeLessThan(value.studio);
    expect(value.value).toBeGreaterThan(value.studio);
  });
  it("erfasst Tagesabschlüsse ohne den vorherigen Spielstand zu ändern", () => {
    const s = studio();
    const next = tick(s);
    expect(s.valueHistory).toBeUndefined();
    expect(next.valueHistory?.map((x) => x.day)).toEqual([0, 1]);
    expect(next.valueHistory?.at(-1)?.studio).toBe(groupStats(next).studio);
  });
  it("bewahrt Startwert und jüngste Tage beim Verdichten", () => {
    const s = studio();
    for (let day = 0; day <= MAX_VALUE_HISTORY; day++) {
      s.day = day;
      recordValue(s);
    }
    expect(s.valueHistory!.length).toBeLessThanOrEqual(MAX_VALUE_HISTORY);
    expect(s.valueHistory![0].day).toBe(0);
    expect(s.valueHistory!.at(-1)!.day).toBe(MAX_VALUE_HISTORY);
    expect(s.valueHistory!.slice(-100).map((x) => x.day)).toEqual(
      Array.from({ length: 100 }, (_, i) => MAX_VALUE_HISTORY - 99 + i),
    );
  });
  it("startet alte Spielstände am aktuellen Tag und erhält gespeicherte Historie", () => {
    const s = studio();
    s.day = 90;
    const loaded = validateSave(s);
    expect(loaded.valueHistory?.map((x) => x.day)).toEqual([90]);
    const next = tick(loaded);
    expect(validateSave(next).valueHistory).toEqual(next.valueHistory);
  });
  it("weist ungültige Werte und doppelte oder zukünftige Tage zurück", () => {
    for (const history of [
      [{ day: 1, studio: 1, group: 1 }],
      [{ day: 0, studio: -1, group: 1 }],
      [{ day: 0, studio: Infinity, group: 1 }],
      [
        { day: 0, studio: 1, group: 1 },
        { day: 0, studio: 1, group: 1 },
      ],
    ]) {
      const s = studio();
      s.valueHistory = history;
      expect(() => validateSave(s)).toThrow(/Firmenwertverlauf/);
    }
  });
});
