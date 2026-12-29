import { players } from "./club.ts";
import table from "./legs.json" with { type: "json" };

export const legsChecked = table.checked;
const legs: Record<string, number[]> = table.legs;
const share = ({ slug }: { slug: string }) => {
  const [won, lost] = legs[slug] ?? [0, 0];
  return won / (won + lost) || 0;
};
/** The highest share of league legs won comes first; equal shares keep the order of club.ts. */
export const squad = [...players].sort((a, b) => share(b) - share(a));

/** Between two names on a line, in em. */
const GAP = 0.26;
export const measure = (line: { width: number }[]) => line.reduce((sum, name) => sum + name.width, GAP * (line.length - 1));

/** Breaks names into lines, in their order, as even as they come: whoever leads, the block stays one block. */
export function breakLines<T extends { width: number }>(names: T[], count = Math.round(measure(names) / 13)): T[][] {
  if (count < 2) return [names];
  const uneven = (lines: T[][]) => lines.reduce((sum, line) => sum + measure(line) ** 2, 0);
  return names.slice(0, names.length - count + 1)
    .map((_, i) => [names.slice(0, i + 1), ...breakLines(names.slice(i + 1), count - 1)])
    .reduce((best, lines) => (uneven(lines) < uneven(best) ? lines : best));
}
