import { useEffect, useRef, useState } from "react";
import type { DecorKind, OfficeDecoration } from "../../game/types";
import { useGame } from "../../store/gameStore";
import {
  DECOR,
  WALL_COLORS,
  decorBlocker,
  decorFootprint,
  officeLayout,
} from "../../game/office/decor";
import { renderStudio, studioProjection } from "../../scene/studioRenderer";
import { IsometricPainter } from "../../scene/drawing";
import { Button, Card } from "../ui";
import GameSelect from "./GameSelect";
export default function OfficeDesigner() {
  const store = useGame();
  const s = store.game;
  const canvas = useRef<HTMLCanvasElement>(null);
  const [opened, setOpened] = useState(false);
  const [kind, setKind] = useState<DecorKind>("plant");
  const [rotated, setRotated] = useState(false);
  const [selected, setSelected] = useState<string>();
  const [awardIndex, setAwardIndex] = useState(0);
  const [position, setPosition] = useState({ x: 1.5, y: 0.5 });
  const [zoom, setZoom] = useState(1);
  const [feedback, setFeedback] = useState("");
  const current = s.officeDesign?.items.find((d) => d.id === selected);
  const draft: Omit<OfficeDecoration, "id"> = {
    kind,
    rotated,
    ...position,
    awardIndex: kind === "trophy" ? awardIndex : undefined,
  };
  const blocker =
    decorBlocker(s, draft, selected) ??
    (kind === "trophy" && !s.awards[awardIndex]
      ? "Gewinne zuerst eine Auszeichnung."
      : null);
  const { rw, rh } = officeLayout(s.company.office);
  useEffect(() => {
    const el = canvas.current;
    if (!opened || !el) return;
    const render = () => {
      const rect = el.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      el.width = rect.width * dpr;
      el.height = rect.height * dpr;
      const ctx = el.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const cam = { x: 0, y: 0, zoom };
      renderStudio(ctx, rect.width, rect.height, s, 0, cam, null, null, 0);
      const { origin, scale } = studioProjection(
        rect.width,
        rect.height,
        s.company.office,
        cam,
      );
      const painter = new IsometricPainter(ctx, origin, scale);
      const dims = decorFootprint(draft);
      // Small floor markers make valid placement discoverable at every office size.
      for (let x = 1.5; x < rw - 1.2; x += 0.5)
        for (let y = 0.5; y < rh - 0.2; y += 0.5) {
          if (!decorBlocker(s, { ...draft, x, y }, selected))
            painter.ellipse(painter.point(x, y, 1), 2, 2, "#bfe4caaa");
        }
      painter.plane(
        position.x,
        position.y,
        dims.width,
        dims.depth,
        2,
        blocker ? "#d56d6d66" : "#79d7a066",
        blocker ? "#e98888" : "#b0eaca",
      );
    };
    const observer = new ResizeObserver(render);
    observer.observe(el);
    render();
    return () => observer.disconnect();
  }, [
    opened,
    s,
    kind,
    rotated,
    position,
    selected,
    awardIndex,
    blocker,
    rw,
    rh,
    zoom,
  ]);
  const select = (id: string) => {
    setSelected(id || undefined);
    setFeedback("");
    const item = s.officeDesign?.items.find((d) => d.id === id);
    if (item) {
      setKind(item.kind);
      setRotated(item.rotated);
      setPosition({ x: item.x, y: item.y });
      setAwardIndex(item.awardIndex ?? 0);
    }
  };
  return (
    <Card className="office-designer">
      <div className="studio-section-head">
        <div>
          <span className="eyebrow">DEIN STIL</span>
          <h2>Büro individuell gestalten</h2>
        </div>
        <Button secondary onClick={() => setOpened(!opened)}>
          {opened ? "Einrichten beenden" : "Einrichtungsmodus öffnen"}
        </Button>
      </div>
      <p>
        Möbel, Pflanzen, Wandfarben und gewonnene Trophäen. Dekoration ist
        kostenlos und wird im Spielstand gespeichert.
      </p>
      {opened && (
        <>
          <div className="studio-form-row">
            <label>
              Wandfarbe
              <GameSelect
                label="Wandfarbe"
                value={s.officeDesign?.wall ?? "#bdc8b6"}
                onChange={store.wallColor}
                options={Object.entries(WALL_COLORS).map(([value, label]) => ({
                  value,
                  label,
                }))}
              />
            </label>
            <label>
              Dekoration
              <GameSelect
                label="Dekoration wählen"
                value={kind}
                onChange={(v) => {
                  setKind(v as DecorKind);
                  setSelected(undefined);
                  setFeedback("");
                }}
                options={Object.entries(DECOR).map(([value, d]) => ({
                  value,
                  label: d.name,
                  disabled: value === "trophy" && !s.awards.length,
                }))}
              />
            </label>
            <label>
              Vorhandenes Objekt
              <GameSelect
                label="Dekoration verschieben"
                value={current?.id ?? "new"}
                onChange={(id) => select(id === "new" ? "" : id)}
                options={[
                  { value: "new", label: "Neu platzieren" },
                  ...(s.officeDesign?.items ?? []).map((d, i) => ({
                    value: d.id,
                    label: `${DECOR[d.kind].name} ${i + 1}${d.stored ? " · eingelagert" : ""}`,
                    description:
                      d.kind === "trophy"
                        ? s.awards[d.awardIndex ?? 0]?.title
                        : `Position ${d.x} / ${d.y}`,
                  })),
                ]}
              />
            </label>
          </div>
          {kind === "trophy" && (
            <label>
              Auszeichnung
              <GameSelect
                label="Trophäe auswählen"
                value={String(awardIndex)}
                onChange={(v) => setAwardIndex(Number(v))}
                options={s.awards.map((a, i) => ({
                  value: String(i),
                  label: `${a.title} · ${a.year}`,
                  description: a.game,
                  disabled: s.officeDesign?.items.some(
                    (d) =>
                      d.id !== selected &&
                      d.kind === "trophy" &&
                      d.awardIndex === i,
                  ),
                }))}
              />
            </label>
          )}
          <p className="hint">
            Klicke auf einen grünen Bodenpunkt und bestätige die Platzierung.
            Grün bedeutet frei, Rot bedeutet belegt. Wähle vorhandene Objekte
            oben zum Verschieben aus.
          </p>
          <canvas
            ref={canvas}
            className="decor-preview"
            aria-label="Bürovorschau für Dekoration. Alternativ die Positionsfelder unter der Vorschau verwenden."
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const { origin, scale } = studioProjection(
                rect.width,
                rect.height,
                s.company.office,
                { x: 0, y: 0, zoom },
              );
              const a = (e.clientX - rect.left - origin.x) / (58 * scale);
              const b = (e.clientY - rect.top - origin.y) / (29 * scale);
              setPosition({
                x: Math.round((a + b) * 1) / 2,
                y: Math.round((b - a) * 1) / 2,
              });
              setFeedback("");
            }}
          />
          <div className="studio-form-row">
            <label>
              Position X
              <input
                type="number"
                min={1.15}
                max={rw - 1.15}
                step={0.5}
                value={position.x}
                onChange={(e) =>
                  setPosition({ ...position, x: Number(e.target.value) })
                }
              />
            </label>
            <label>
              Position Y
              <input
                type="number"
                min={0.2}
                max={rh - 0.2}
                step={0.5}
                value={position.y}
                onChange={(e) =>
                  setPosition({ ...position, y: Number(e.target.value) })
                }
              />
            </label>
            <label>
              Zoom
              <input
                aria-label="Einrichtungszoom"
                type="range"
                min={0.7}
                max={1.4}
                step={0.1}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
              />
            </label>
          </div>
          <div className="studio-toolbar">
            <Button secondary onClick={() => setRotated(!rotated)}>
              Um 90° drehen
            </Button>
            <Button
              disabled={!!blocker}
              onClick={() => {
                if (store.placeDecor(draft, selected)) {
                  setFeedback(
                    current
                      ? "Dekoration verschoben."
                      : "Dekoration aufgestellt.",
                  );
                  setSelected(undefined);
                }
              }}
            >
              {current ? "Verschieben bestätigen" : "Hier platzieren"}
            </Button>
            {current && (
              <Button
                secondary
                onClick={() => {
                  store.removeDecor(current.id);
                  setSelected(undefined);
                  setFeedback("Dekoration entfernt.");
                }}
              >
                Objekt entfernen
              </Button>
            )}
          </div>
          <p role="status">
            {feedback || blocker || "Diese Position ist frei."}
          </p>
        </>
      )}
    </Card>
  );
}
