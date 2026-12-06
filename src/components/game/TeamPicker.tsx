import { useState } from "react";
import { Check } from "lucide-react";
import { useGame } from "../../store/gameStore";
import { isAssigned } from "../../game/employees/assignment";
import { DEPARTMENT_FOCUS } from "../../game/employees/departments";
import { Button } from "../ui";
import GameSelect from "./GameSelect";

/** Shared bulk assignment for production and permanent departments. */
export default function TeamPicker({
  value,
  onChange,
  availableOnly = true,
  departmentId,
  onDepartment,
  minimum = 1,
  maximum = 100,
  skill,
  showBestChoice = true,
}: {
  value: string[];
  onChange: (ids: string[]) => void;
  availableOnly?: boolean;
  departmentId?: string;
  onDepartment?: (id?: string) => void;
  minimum?: number;
  maximum?: number;
  skill?: keyof import("../../game/types").Employee["skills"];
  showBestChoice?: boolean;
}) {
  const s = useGame((store) => store.game);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("all");
  const [teamFilter, setTeamFilter] = useState("all");
  const employees = s.employees.filter(
    (e) =>
      (!availableOnly || !isAssigned(s, e.id)) &&
      (role === "all" || e.role === role) &&
      (teamFilter === "all" ||
        (teamFilter === "none"
          ? !s.departments?.some((d) => d.members.includes(e.id))
          : s.departments
              ?.find((d) => d.id === teamFilter)
              ?.members.includes(e.id))) &&
      `${e.name} ${e.role}`
        .toLocaleLowerCase("de-DE")
        .includes(search.toLocaleLowerCase("de-DE")),
  );
  const choose = (ids: string[]) =>
    onChange([...new Set(ids)].slice(0, maximum));
  return (
    <div className="team-picker">
      {onDepartment && (
        <label>
          Festes Team übernehmen
          <GameSelect
            label="Festes Produktionsteam"
            value={departmentId ?? "custom"}
            options={[
              { value: "custom", label: "Individuelle Zusammenstellung" },
              ...(s.departments ?? []).map((d) => ({
                value: d.id,
                label: d.name,
                description: `${d.members.length} Mitglieder · ${DEPARTMENT_FOCUS[d.focus]} · ${d.members.filter((id) => !isAssigned(s, id)).length} verfügbar`,
                disabled: !d.members.length,
              })),
            ]}
            onChange={(id) => {
              onDepartment(id === "custom" ? undefined : id);
              if (id !== "custom")
                choose(
                  s.departments
                    ?.find((d) => d.id === id)
                    ?.members.filter(
                      (id) => !availableOnly || !isAssigned(s, id),
                    ) ?? [],
                );
            }}
          />
        </label>
      )}
      <div className="studio-form-row">
        <label>
          Suchen
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Name oder Rolle"
          />
        </label>
        <label>
          Rolle
          <GameSelect
            label="Mitarbeiter nach Rolle filtern"
            value={role}
            onChange={setRole}
            options={[
              { value: "all", label: "Alle Rollen" },
              ...[
                "Gründer",
                "Programmierung",
                "Game Design",
                "Art",
                "Audio",
                "QA",
              ].map((value) => ({ value, label: value })),
            ]}
          />
        </label>
        <label>
          Team
          <GameSelect
            label="Mitarbeiter nach Team filtern"
            value={teamFilter}
            onChange={setTeamFilter}
            options={[
              { value: "all", label: "Alle Teams" },
              { value: "none", label: "Ohne festes Team" },
              ...(s.departments ?? []).map((d) => ({
                value: d.id,
                label: d.name,
              })),
            ]}
          />
        </label>
      </div>
      <div className="studio-toolbar">
        <Button
          secondary
          disabled={!employees.length}
          onClick={() => choose([...value, ...employees.map((e) => e.id)])}
        >
          Alle angezeigten auswählen ({employees.length})
        </Button>
        {showBestChoice && (
          <Button
            secondary
            disabled={!employees.length}
            onClick={() =>
              choose(
                [...employees]
                  .sort((a, b) =>
                    skill
                      ? b.skills[skill] - a.skills[skill]
                      : Object.values(b.skills).reduce((n, v) => n + v, 0) -
                        Object.values(a.skills).reduce((n, v) => n + v, 0),
                  )
                  .slice(0, minimum)
                  .map((e) => e.id),
              )
            }
          >
            Beste {minimum} auswählen
          </Button>
        )}
        <Button secondary disabled={!value.length} onClick={() => choose([])}>
          Auswahl leeren
        </Button>
        <span aria-live="polite">
          {value.length} ausgewählt
          {maximum < 100 ? ` · maximal ${maximum}` : ""}
        </span>
      </div>
      <div className="bulk-staff-list">
        {employees.map((e) => (
          <button
            type="button"
            disabled={!value.includes(e.id) && value.length >= maximum}
            aria-pressed={value.includes(e.id)}
            className={`bulk-staff ${value.includes(e.id) ? "selected" : ""}`}
            key={e.id}
            onClick={() =>
              choose(
                value.includes(e.id)
                  ? value.filter((id) => id !== e.id)
                  : [...value, e.id],
              )
            }
          >
            <span className="avatar">
              {e.name
                .split(" ")
                .map((n) => n[0])
                .join("")
                .slice(0, 2)}
            </span>
            <span>
              <strong>{e.name}</strong>
              <small>
                {e.role} ·{" "}
                {s.departments?.find((d) => d.members.includes(e.id))?.name ??
                  "Ohne festes Team"}
              </small>
              <small>
                Code {Math.round(e.skills.programming)} · Design{" "}
                {Math.round(e.skills.design)} · Art {Math.round(e.skills.art)} ·
                Audio {Math.round(e.skills.audio)}
                {isAssigned(s, e.id) ? " · Im Einsatz" : " · Verfügbar"}
              </small>
            </span>
            {value.includes(e.id) && <Check size={18} />}
          </button>
        ))}
      </div>
      {!employees.length && (
        <p className="hint">
          Keine Mitarbeiter passen zu diesem Filter
          {availableOnly ? " oder alle sind bereits im Einsatz" : ""}.
        </p>
      )}
      {availableOnly && departmentId && (
        <p className="hint">
          Belegte Mitglieder werden ausgelassen. Für Teamboni müssen mindestens
          60 % des festen Teams gemeinsam arbeiten.
        </p>
      )}
    </div>
  );
}
