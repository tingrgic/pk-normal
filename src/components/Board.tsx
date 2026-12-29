import { useState } from "react";
import { numbers, ring } from "./boardGeometry";
import { useLanguage } from "../i18n/Language";

type Field = { label: string; points: number; path?: string; radius?: number };
// Official board radii in millimetres: bulls 6.35 / 15.9, treble 99-107, double 162-170.
const fields: Field[] = numbers.flatMap((n, i): Field[] => {
  const from = i * 18 - 9, to = from + 18;
  return [
    { label: "D" + n, points: n * 2, path: ring(162, 170, from, to) },
    { label: String(n), points: n, path: ring(107, 162, from, to) },
    { label: "T" + n, points: n * 3, path: ring(99, 107, from, to) },
    { label: String(n), points: n, path: ring(15.9, 99, from, to) },
  ];
}).concat([
  { label: "25", points: 25, radius: 15.9 },
  { label: "50", points: 50, radius: 6.35 },
]);

const image = (name: string) => import.meta.env.BASE_URL + name + ".webp";
type Dart = { x: number; y: number; label: string; points: number };
/**
 * Three darts on a real board. Pointer-only by nature; the full counter beside it
 * offers the same scoring with buttons for keyboards and screen readers.
 * `onVisit` hears of every third dart.
 */
export default function Board({ onVisit }: { onVisit: () => void }) {
  const { t } = useLanguage();
  const [darts, setDarts] = useState<Dart[]>([]);
  function hit(event: React.MouseEvent<SVGSVGElement>) {
    const matrix = event.currentTarget.getScreenCTM();
    if (!matrix) return;
    const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    const index = (event.target as Element).getAttribute("data-field");
    const field = index === null ? { label: "0", points: 0 } : fields[Number(index)];
    if (darts.length === 2) onVisit();
    setDarts((thrown) => [...(thrown.length === 3 ? [] : thrown), { x, y, label: field.label, points: field.points }]);
  }
  const total = darts.reduce((sum, dart) => sum + dart.points, 0);
  return (
    <div className="board">
      <div className="board-face">
      <img src={image("board-700")} srcSet={`${image("board-700")} 700w, ${image("board")} 1200w`} sizes="(max-width: 760px) 90vw, 640px" width="700" height="700" alt="" loading="lazy" />
      <svg viewBox="-230 -230 460 460" role="img" aria-label={t("Pikado ploča")} onClick={hit}>
        {fields.map((field, i) => field.path
          ? <path key={i} data-field={i} d={field.path} />
          : <circle key={i} data-field={i} r={field.radius} />)}
        {darts.map((dart, i) => <g key={i} className="board-dart" transform={`translate(${dart.x} ${dart.y})`}><circle r="7" /><circle r="2.5" /></g>)}
      </svg>
      </div>
      <p className="board-score" aria-live="polite">
        {darts.length ? <><span>{darts.map((dart) => dart.label).join(" + ")} = </span><strong>{total}</strong></> : t("Pogodi tri polja, zbroj je tu.")}
      </p>
    </div>
  );
}
