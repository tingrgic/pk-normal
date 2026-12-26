import { useState } from "react";
import { useLanguage } from "../i18n/Language";

const numbers = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
const point = (radius: number, degrees: number) => {
  const angle = (degrees * Math.PI) / 180;
  return (radius * Math.sin(angle)).toFixed(1) + " " + (-radius * Math.cos(angle)).toFixed(1);
};
const ring = (inner: number, outer: number, from: number, to: number) =>
  `M${point(outer, from)}A${outer} ${outer} 0 0 1 ${point(outer, to)}L${point(inner, to)}A${inner} ${inner} 0 0 0 ${point(inner, from)}Z`;
type Field = { label: string; points: number; path?: string; radius?: number; tone: string };
// Official board radii in millimetres: bulls 6.35 / 15.9, treble 99-107, double 162-170.
const fields: Field[] = numbers.flatMap((n, i): Field[] => {
  const from = i * 18 - 9, to = from + 18, dark = i % 2 === 0;
  return [
    { label: "D" + n, points: n * 2, path: ring(162, 170, from, to), tone: dark ? "red" : "green" },
    { label: String(n), points: n, path: ring(107, 162, from, to), tone: dark ? "black" : "sisal" },
    { label: "T" + n, points: n * 3, path: ring(99, 107, from, to), tone: dark ? "red" : "green" },
    { label: String(n), points: n, path: ring(15.9, 99, from, to), tone: dark ? "black" : "sisal" },
  ];
}).concat([
  { label: "25", points: 25, radius: 15.9, tone: "green" },
  { label: "50", points: 50, radius: 6.35, tone: "red" },
]);

type Dart = { x: number; y: number; label: string; points: number };
/**
 * Three darts on a real board. Pointer-only by nature; the full counter beside it
 * offers the same scoring with buttons for keyboards and screen readers.
 */
export default function Board() {
  const { t } = useLanguage();
  const [darts, setDarts] = useState<Dart[]>([]);
  function hit(event: React.MouseEvent<SVGSVGElement>) {
    const matrix = event.currentTarget.getScreenCTM();
    if (!matrix) return;
    const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    const index = (event.target as Element).getAttribute("data-field");
    const field = index === null ? { label: "0", points: 0 } : fields[Number(index)];
    setDarts((thrown) => [...(thrown.length === 3 ? [] : thrown), { x, y, label: field.label, points: field.points }]);
  }
  const total = darts.reduce((sum, dart) => sum + dart.points, 0);
  return (
    <div className="board">
      <svg viewBox="-226 -226 452 452" role="img" aria-label={t("Pikado ploča")} onClick={hit}>
        <circle r="225" className="board-black" />
        {fields.map((field, i) => field.path
          ? <path key={i} data-field={i} d={field.path} className={"board-" + field.tone} />
          : <circle key={i} data-field={i} r={field.radius} className={"board-" + field.tone} />)}
        {numbers.map((n, i) => {
          const [x, y] = point(195, i * 18).split(" ");
          return <text key={n} x={x} y={Number(y) + 9} textAnchor="middle">{n}</text>;
        })}
        {darts.map((dart, i) => <g key={i} className="board-dart" transform={`translate(${dart.x} ${dart.y})`}><circle r="7" /><circle r="2.5" /></g>)}
      </svg>
      <p className="board-score" aria-live="polite">
        {darts.length ? <><span>{darts.map((dart) => dart.label).join(" + ")} = </span><strong>{total}</strong></> : t("Pogodi tri polja, zbroj je tu.")}
      </p>
    </div>
  );
}
