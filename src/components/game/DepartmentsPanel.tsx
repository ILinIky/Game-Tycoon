import { useState } from "react";
import type { Department } from "../../game/types";
import { useGame } from "../../store/gameStore";
import { DEPARTMENT_FOCUS } from "../../game/employees/departments";
import { Button, Card, Progress } from "../ui";
import GameSelect from "./GameSelect";
import TeamPicker from "./TeamPicker";
function DepartmentCard({ team }: { team: Department }) {
  const store = useGame();
  const [name, setName] = useState(team.name);
  const [focus, setFocus] = useState(team.focus);
  const [leader, setLeader] = useState(team.leader ?? "none");
  const [deleting, setDeleting] = useState(false);
  const [feedback, setFeedback] = useState("");
  const s = store.game;
  const currentLeader =
    leader === "none" || team.members.includes(leader) ? leader : "none";
  return (
    <Card className="department-card">
      <div className="studio-section-head">
        <h3>{team.name}</h3>
        <span>
          {team.members.length} Mitglieder · Eingespieltheit{" "}
          {Math.round(team.cohesion)} %
        </span>
      </div>
      <Progress value={team.cohesion} />
      <div className="studio-form-row">
        <label>
          Teamname
          <input
            maxLength={32}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label>
          Spezialisierung
          <GameSelect
            label={`Spezialisierung ${team.name}`}
            value={focus}
            onChange={(v) => setFocus(v as Department["focus"])}
            options={Object.entries(DEPARTMENT_FOCUS).map(([value, label]) => ({
              value,
              label,
            }))}
          />
        </label>
        <label>
          Leitung
          <GameSelect
            label={`Leitung ${team.name}`}
            value={currentLeader}
            onChange={setLeader}
            options={[
              { value: "none", label: "Keine Leitung" },
              ...team.members.flatMap((id) => {
                const e = s.employees.find((e) => e.id === id);
                return e
                  ? [
                      {
                        value: id,
                        label: e.name,
                        description: `Management ${Math.round(e.skills.management)}`,
                      },
                    ]
                  : [];
              }),
            ]}
          />
        </label>
      </div>
      <p className="hint">
        Bis zu +10 % Tempo, +5 % durch Leitung und +3 Qualität beim passenden
        Designschwerpunkt. Umbesetzungen: 14 Tage −15 % Tempo; gemeinsames
        Entwickeln baut Eingespieltheit auf.
      </p>
      {team.unsettledUntil > s.day && (
        <p className="hint">
          Einarbeitung: noch {team.unsettledUntil - s.day} Tage.
        </p>
      )}
      <div className="studio-toolbar">
        <Button
          secondary
          disabled={!name.trim()}
          onClick={() => {
            if (
              store.saveDepartment(
                {
                  name,
                  focus,
                  leader: currentLeader === "none" ? undefined : currentLeader,
                },
                team.id,
              )
            )
              setFeedback("Teameinstellungen gespeichert.");
          }}
        >
          Änderungen speichern
        </Button>
        {deleting ? (
          <>
            <Button secondary onClick={() => store.removeDepartment(team.id)}>
              Team jetzt auflösen
            </Button>
            <Button secondary onClick={() => setDeleting(false)}>
              Abbrechen
            </Button>
          </>
        ) : (
          <Button secondary onClick={() => setDeleting(true)}>
            Team auflösen
          </Button>
        )}
        <span role="status">{feedback}</span>
      </div>
      {deleting && (
        <p className="hint">
          Mitarbeiter bleiben im Studio und arbeiten an ihren laufenden
          Projekten weiter.
        </p>
      )}
    </Card>
  );
}
export default function DepartmentsPanel() {
  const store = useGame();
  const teams = store.game.departments ?? [];
  const [name, setName] = useState("");
  const [target, setTarget] = useState("none");
  const [selected, setSelected] = useState<string[]>([]);
  const [feedback, setFeedback] = useState("");
  const destination = teams.some((d) => d.id === target) ? target : "none";
  return (
    <section className="departments-panel">
      <Card className="departments-workspace">
        <header className="departments-intro">
          <span className="eyebrow">TEAMS & ABTEILUNGEN</span>
          <h2>Ein Team mit einem Klick besetzen.</h2>
          <p>
            Wähle mehrere Mitarbeiter, eine ganze Rolle oder ein vorhandenes
            Team aus. Organisatorische Zuweisungen ändern keine laufenden
            Projektbesetzungen.
          </p>
        </header>
        <div className="studio-form-row department-create">
          <label>
            Neues Team
            <input
              maxLength={32}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="z. B. Team Aurora"
            />
          </label>
          <Button
            secondary
            disabled={!name.trim() || teams.length >= 20}
            onClick={() => {
              if (store.saveDepartment({ name, focus: "systems" })) {
                setName("");
                const d = useGame.getState().game.departments!.at(-1)!;
                setTarget(d.id);
              }
            }}
          >
            Team erstellen
          </Button>
        </div>
        <TeamPicker
          showBestChoice={false}
          availableOnly={false}
          value={selected}
          onChange={setSelected}
        />
        <div className="studio-form-row department-assignment">
          <label>
            Zielteam
            <GameSelect
              label="Ausgewählte Mitarbeiter zuweisen"
              value={destination}
              onChange={setTarget}
              options={[
                { value: "none", label: "Aus festem Team entfernen" },
                ...teams.map((d) => ({ value: d.id, label: d.name })),
              ]}
            />
          </label>
          <Button
            disabled={!selected.length}
            onClick={() => {
              if (
                store.assignDepartment(
                  selected,
                  destination === "none" ? undefined : destination,
                )
              ) {
                setFeedback(
                  `${selected.length} Mitarbeiter ${destination === "none" ? "aus ihren Teams entfernt" : "zugewiesen"}.`,
                );
                setSelected([]);
              }
            }}
          >
            Auswahl zuweisen ({selected.length})
          </Button>
        </div>
        {feedback && (
          <p className="department-feedback" role="status">
            {feedback}
          </p>
        )}
      </Card>
      <div className="department-grid">
        {teams.map((team) => (
          <DepartmentCard key={team.id} team={team} />
        ))}
      </div>
    </section>
  );
}
