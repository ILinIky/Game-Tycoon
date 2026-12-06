import { useState } from "react";
import type { Genre, Subsidiary, SubsidiaryMandate } from "../../game/types";
import { GENRES, SIZES } from "../../game/config/balance";
import { subsidiaryBudget } from "../../game/market/subsidiaries";
import { useGame } from "../../store/gameStore";
import { money } from "../../game/utils";
import { Button, Card, Progress } from "../ui";
import GameSelect from "./GameSelect";
function SubsidiaryCard({ sub }: { sub: Subsidiary }) {
  const store = useGame();
  const s = store.game;
  const [plan, setPlan] = useState<SubsidiaryMandate>(
    sub.mandate ?? {
      genre: "Strategie",
      size: "Small",
      brand: sub.name.split(" ")[0],
      repeat: false,
    },
  );
  const [feedback, setFeedback] = useState("");
  const budget = subsidiaryBudget(s, plan.size);
  const brands = s.games.filter(
    (g) => g.score >= 6 && (!g.franchise || g.franchise === g.id),
  );
  const update = (value: Partial<SubsidiaryMandate>) => {
    setPlan({ ...plan, ...value });
    setFeedback("");
  };
  return (
    <Card className="subsidiary-plan">
      <div className="studio-section-head">
        <h3>{sub.name}</h3>
        <span>
          Studiostärke {sub.strength}/5 · {sub.releases ?? 0} Group-Releases
        </span>
      </div>
      <div className="studio-form-row">
        <label>
          Genre
          <GameSelect
            label={`Genre ${sub.name}`}
            value={plan.genre}
            onChange={(v) => update({ genre: v as Genre, brandId: undefined })}
            options={GENRES.map((value) => ({ value, label: value }))}
          />
        </label>
        <label>
          Projektbudget
          <GameSelect
            label={`Budget ${sub.name}`}
            value={plan.size}
            onChange={(v) => update({ size: v as SubsidiaryMandate["size"] })}
            options={(["Small", "Medium", "AAA"] as const).map((value) => ({
              value,
              label: SIZES[value].label,
              description: `${money(subsidiaryBudget(s, value))} pro Projekt`,
            }))}
          />
        </label>
        <label>
          Marke
          <GameSelect
            label={`Marke ${sub.name}`}
            value={plan.brandId ?? "new"}
            onChange={(id) => {
              const g = brands.find((g) => g.id === id);
              update({
                brandId: g?.id,
                brand: g?.name ?? sub.name.split(" ")[0],
                genre: g?.genre ?? plan.genre,
              });
            }}
            options={[
              { value: "new", label: "Eigene Marke des Tochterstudios" },
              ...brands.map((g) => ({
                value: g.id,
                label: g.name,
                description: `${g.genre} · ${g.score.toFixed(1)}/10`,
                disabled: s.subsidiaries.some(
                  (other) =>
                    other.name !== sub.name &&
                    (other.mandate?.brandId === g.id ||
                      other.development?.brandId === g.id),
                ),
              })),
            ]}
          />
        </label>
      </div>
      {!plan.brandId && (
        <label>
          Markenname
          <input
            maxLength={40}
            value={plan.brand}
            onChange={(e) => update({ brand: e.target.value })}
          />
        </label>
      )}
      <label className="studio-checkbox">
        <input
          type="checkbox"
          checked={plan.repeat}
          onChange={(e) => update({ repeat: e.target.checked })}
        />{" "}
        Folgeprojekte automatisch finanzieren
      </label>
      <p className="hint">
        Jeder Start kostet das gewählte Budget. Die Wiederholung wartet bei
        fehlendem Kapital. Änderungen gelten für das nächste Projekt. Verkäufe
        bringen der Group 70 % des Verkaufspreises; starke Releases erhöhen,
        schwache senken den Ruf.
      </p>
      <div className="studio-toolbar">
        <Button
          secondary
          disabled={!plan.brand.trim()}
          onClick={() => {
            if (store.configureSubsidiary(sub.name, plan))
              setFeedback("Entwicklungsplan gespeichert.");
          }}
        >
          Plan speichern
        </Button>
        <Button
          disabled={
            !!sub.development || !plan.brand.trim() || s.company.cash < budget
          }
          detail={money(budget)}
          onClick={() => {
            if (store.configureSubsidiary(sub.name, plan)) {
              store.startSubsidiary(sub.name);
              setFeedback("Projekt gestartet.");
            }
          }}
        >
          Projekt finanzieren
        </Button>
        <span role="status">{feedback}</span>
      </div>
      {sub.development ? (
        <div className="subsidiary-progress">
          <strong>{sub.development.title}</strong>
          <small>
            {sub.development.genre} · finanziert mit{" "}
            {money(sub.development.budget)} · noch{" "}
            {Math.max(0, sub.development.duration - sub.development.elapsed)}{" "}
            Tage
          </small>
          <Progress
            value={(sub.development.elapsed / sub.development.duration) * 100}
          />
        </div>
      ) : (
        <p className="hint">
          {sub.mandate?.repeat
            ? "Automatische Folgeproduktion aktiv"
            : "Bereit für ein neues Projekt"}
          {sub.mandate?.repeat &&
          s.company.cash < subsidiaryBudget(s, sub.mandate.size)
            ? " · wartet auf Kapital"
            : ""}
          .
        </p>
      )}
      {sub.lastRelease && (
        <p>
          Letzter Release: <strong>{sub.lastRelease.title}</strong> ·{" "}
          {sub.lastRelease.score.toFixed(1)}/10
        </p>
      )}
      <small>
        Verkaufserlöse für die Group bisher: {money(sub.salesRevenue ?? 0)} ·
        Betriebsgewinn wird weiterhin monatlich ausgezahlt.
      </small>
    </Card>
  );
}
export default function SubsidiariesPanel() {
  const subsidiaries = useGame((store) => store.game.subsidiaries);
  return (
    <section className="subsidiaries-panel">
      <div className="studio-section-head">
        <div>
          <span className="eyebrow">KREATIVE GROUP</span>
          <h2>Tochterstudios führen</h2>
        </div>
      </div>
      {!subsidiaries.length ? (
        <Card>
          <p>
            Übernimm ab dem Studio-Campus ein Konkurrenzstudio. Hier vergibst du
            anschließend Budgets, Genres und Marken.
          </p>
        </Card>
      ) : (
        subsidiaries.map((sub) => <SubsidiaryCard key={sub.name} sub={sub} />)
      )}
    </section>
  );
}
