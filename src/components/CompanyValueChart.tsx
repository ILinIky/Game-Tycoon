import { useId, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { TrendingUp } from "lucide-react";
import { useGame } from "../store/gameStore";
import { groupStats } from "../game/market/holdings";
import { dateLabel, money } from "../game/utils";
import { useStudioMotion } from "./game/GameMotion";
import "../company-value.css";

export function CompanyValueChart() {
  const s = useGame((state) => state.game);
  const group = groupStats(s);
  const [scope, setScope] = useState<"studio" | "group">("studio");
  const [range, setRange] = useState(0);
  const key = group.active ? scope : "studio";
  const current = key === "studio" ? group.studio : group.value;
  const samples = [...(s.valueHistory ?? [])];
  const today = { day: s.day, studio: group.studio, group: group.value };
  if (samples.at(-1)?.day === s.day) samples[samples.length - 1] = today;
  else samples.push(today);
  const data = samples.filter((x) => !range || x.day >= s.day - range);
  const first = data[0];
  const delta = current - first[key];
  const percent = first[key] > 0 ? (delta / first[key]) * 100 : null;
  const high = Math.max(...data.map((x) => x[key]));
  const low = Math.min(...data.map((x) => x[key]));
  const padding = Math.max((high - low) * 0.2, high * 0.001, 1);
  const gradient = useId().replace(/:/g, "");
  const animated = useStudioMotion();
  const parts = group.studioParts;
  const breakdown =
    key === "studio"
      ? ([
          ["Kapital nach Schulden", parts.cash],
          ["Ertragswert", parts.earnings],
          ["Markenwert", parts.brand],
          ["Büro & Anlagen", parts.assets],
        ] as const)
      : ([
          ["Studio nach Schulden", group.studioNet],
          ["Tochterstudios", group.subsidiariesValue],
          ["Beteiligungen", group.holdingsValue],
          ["Fundamentaler Wert", group.fundamental],
        ] as const);
  return (
    <section className="company-value" aria-label="Firmenwertverlauf">
      <div className="value-heading">
        <div>
          <span className="eyebrow">WACHSTUM · TAG FÜR TAG</span>
          <h2>
            <TrendingUp size={23} /> Dein Firmenwert
          </h2>
          <p>Verfolge, welchen Wert du mit deinem Studio aufbaust.</p>
        </div>
        {group.active && (
          <div
            className="chart-range"
            role="group"
            aria-label="Bewertung auswählen"
          >
            {(["studio", "group"] as const).map((v) => (
              <button
                key={v}
                aria-pressed={key === v}
                className={key === v ? "selected" : ""}
                onClick={() => setScope(v)}
              >
                {v === "studio" ? "Studio" : "Group"}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="value-metrics">
        <div>
          <span>
            {key === "studio"
              ? "Aktueller Studiowert"
              : group.marketCap !== null
                ? "Aktueller Börsenwert"
                : "Aktueller Groupwert"}
          </span>
          <strong>{money(current)}</strong>
          <small>Stand: {dateLabel(s.day)}</small>
        </div>
        <div className={delta < 0 ? "negative" : "positive"}>
          <span>Entwicklung im Zeitraum</span>
          <strong>
            {delta > 0 ? "+" : ""}
            {money(delta)}
          </strong>
          <small>
            {percent === null
              ? "Prozentwert ab positiver Ausgangsbewertung"
              : `${percent > 0 ? "+" : ""}${percent.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`}{" "}
            · seit {dateLabel(first.day)}
          </small>
        </div>
        <div>
          <span>Höchststand im Zeitraum</span>
          <strong>{money(high)}</strong>
          <small>
            {current >= high
              ? "Dein aktueller Wert ist der Höchststand"
              : `${money(high - current)} unter dem Höchststand`}
          </small>
        </div>
      </div>
      <div className="value-chart-heading">
        <h3>{key === "studio" ? "Studiowert" : "Groupwert"} im Verlauf</h3>
        <div
          className="chart-range"
          role="group"
          aria-label="Firmenwert-Zeitraum"
        >
          {[
            [90, "3 Monate"],
            [365, "1 Jahr"],
            [0, "Alles"],
          ].map(([v, label]) => (
            <button
              key={v}
              className={range === v ? "selected" : ""}
              aria-pressed={range === v}
              onClick={() => setRange(Number(v))}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {data.length > 1 ? (
        <div
          className="value-chart"
          role="img"
          aria-label={`Firmenwert von ${money(first[key])} auf ${money(current)}. Höchststand ${money(high)}.`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={data}
              margin={{ top: 18, right: 16, bottom: 8, left: 12 }}
            >
              <defs>
                <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#d8bb75" stopOpacity={0.38} />
                  <stop offset="100%" stopColor="#d8bb75" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#829e8c22" vertical={false} />
              <XAxis
                dataKey="day"
                type="number"
                allowDecimals={false}
                domain={["dataMin", "dataMax"]}
                tickFormatter={(v) => dateLabel(v)}
                tick={{ fill: "#a6bba9", fontSize: 10 }}
                tickLine={false}
                axisLine={false}
                minTickGap={45}
              />
              <YAxis
                domain={[Math.max(0, low - padding), high + padding]}
                tickFormatter={(v: number) =>
                  new Intl.NumberFormat("de-DE", {
                    style: "currency",
                    currency: "EUR",
                    notation: "compact",
                    maximumFractionDigits: 3,
                  }).format(v)
                }
                tick={{ fill: "#a6bba9", fontSize: 10 }}
                width={88}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                labelFormatter={(v) => dateLabel(Number(v))}
                formatter={(v) => [
                  money(Number(v)),
                  key === "studio" ? "Studiowert" : "Groupwert",
                ]}
                contentStyle={{
                  background: "#182f39",
                  border: "1px solid #829e8c55",
                  borderRadius: 6,
                  color: "#eee1c6",
                }}
              />
              <Area
                type="linear"
                dataKey={key}
                stroke="#d8bb75"
                strokeWidth={2.5}
                fill={`url(#${gradient})`}
                dot={data.length <= 12 ? { r: 3 } : false}
                activeDot={{ r: 5 }}
                isAnimationActive={animated}
                animationDuration={500}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="value-empty">
          <TrendingUp size={28} />
          <strong>Dein erster Wert ist erfasst.</strong>
          <span>Mit dem nächsten Spieltag beginnt die Verlaufskurve.</span>
        </div>
      )}
      <div className="value-breakdown">
        {breakdown.map(([label, value]) => (
          <div key={label}>
            <span>{label}</span>
            <b className={value < 0 ? "negative" : ""}>{money(value)}</b>
          </div>
        ))}
      </div>
      <p className="financial-note">
        {key === "studio"
          ? "Studiowert = Kapital nach Schulden + Ertragswert + Markenwert + Anlagen, mindestens 0 €. Der Ertragswert basiert auf dem jährlichen Betriebsgewinn × 8."
          : group.marketCap !== null
            ? "Der Groupwert entspricht nach dem Börsengang dem Aktienkurs × Aktienanzahl. Der fundamentale Wert zeigt Studio, Tochterstudios und Beteiligungen zusammen."
            : "Der Groupwert umfasst dein Studio, Tochterstudios und Beteiligungen."}{" "}
        Dieselbe Bewertung gilt in der Weltrangliste. Erfasst seit{" "}
        {dateLabel(samples[0].day)}; ältere Spielstände starten ab dem Laden.
        Ältere Zeiträume werden bei langen Spielständen verdichtet.
      </p>
    </section>
  );
}
