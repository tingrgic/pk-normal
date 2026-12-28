import { numbers, point, radii, ring } from "../components/boardGeometry";
import { useLanguage } from "../i18n/Language";

/**
 * Three times 167 is 501: a perfect leg takes nine darts, and the team has nine players.
 * Each turn is treble 20, treble 19, bull; `tail` fans the three darts that share a bed.
 */
const turn = [
  { bed: "T20", points: 60, radius: 103, angle: 0, tail: 0 },
  { bed: "T19", points: 57, radius: 103, angle: 198, tail: 198 },
  { bed: "Bull", points: 50, radius: 3.4, angle: 90, tail: 85 },
];
export const LEG = Array.from({ length: 9 }, (_, i) => {
  const { bed, points, radius, angle, tail } = turn[i % 3];
  const side = [0, -1, 1][Math.floor(i / 3)];
  return { bed, points, at: point(radius, angle + side * (radius > 50 ? 6 : 90)), tail: tail + side * 34 };
});

/** `thrown` is the player under the pointer: their dart lands, the later ones are still in the hand. */
export default function NineDarts({ thrown }: { thrown: number | null }) {
  const { t } = useLanguage();
  const left = 501 - LEG.slice(0, (thrown ?? -1) + 1).reduce((sum, dart) => sum + dart.points, 0);
  return (
    <figure className="nine">
      <svg viewBox="-200 -200 400 400" aria-hidden="true">
        <circle className="nine-board" r="200" />
        {numbers.map((number, i) => i % 2 === 1 && <path key={number} className="nine-field" d={ring(15.9, 170, i * 18 - 9, i * 18 + 9)} />)}
        <path className="nine-bed" d={ring(99, 107, -9, 9)} /><path className="nine-bed" d={ring(99, 107, 189, 207)} />
        <circle className="nine-bed" r="6.35" />
        <g className="nine-wires">
          {radii.map((radius) => <circle key={radius} r={radius} />)}
          {numbers.map((number, i) => <path key={number} d={`M${point(15.9, i * 18 + 9)}L${point(170, i * 18 + 9)}`} />)}
        </g>
        {numbers.map((number, i) => {
          const [x, y] = point(185, i * 18).split(" ");
          return <text key={number} x={x} y={y} textAnchor="middle" dominantBaseline="central">{number}</text>;
        })}
        {LEG.map((dart, i) => (
          <g key={i} transform={`translate(${dart.at}) rotate(${dart.tail}) scale(0.88)`}>
            <g className={"nine-dart" + (thrown === null || i < thrown ? "" : i === thrown ? " is-thrown" : " is-waiting")}>
              <path d="M-.7 0L-1.2-12H1.2L.7 0Z M-3.8-15L-2.4-12H2.4L3.8-15V-34L2.2-38H-2.2L-3.8-34Z M-1.7-38H1.7V-72H-1.7Z M-1.7-48L-10-56V-74L-6.5-78L-1.7-73Z M1.7-48L10-56V-74L6.5-78L1.7-73Z" />
              <path className="nine-grip" d="M-3.8-19H3.8M-3.8-23H3.8M-3.8-27H3.8M-3.8-31H3.8" />
            </g>
          </g>
        ))}
      </svg>
      <figcaption>
        <p className="nine-score" aria-hidden="true">
          <b>{left}</b><span>{thrown === null ? t("u devet strelica") : `${t("ostaje nakon")} ${LEG[thrown].bed}`}</span>
        </p>
        <p>{t("Devet igrača, devet strelica. Toliko ih treba za savršen leg.")}</p>
      </figcaption>
    </figure>
  );
}
