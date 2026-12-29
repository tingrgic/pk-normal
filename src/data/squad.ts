import { players } from "./club.ts";
import table from "./legs.json" with { type: "json" };

const legs: Record<string, number[]> = table.legs;
const tally = ({ slug }: { slug: string }) => legs[slug] ?? [0, 0];
const share = (player: { slug: string }) => {
  const [won, lost] = tally(player);
  return won / (won + lost) || 0;
};
/** The highest share of league legs won comes first; of equal shares, the one with more legs won. */
export const squad = [...players].sort((a, b) => share(b) - share(a) || tally(b)[0] - tally(a)[0]);

/** Between two names on a line, in em. */
const GAP = 0.26;
export const measure = (line: { width: number }[]) => line.reduce((sum, name) => sum + name.width, GAP * (line.length - 1));

/**
 * Breaks names into lines, in their order. Every line is set to the full width, so the longer the line,
 * the smaller its letters. Lines therefore only get longer: nobody is set larger than the player above.
 * Of all such breaks the one with the largest letters in its last line wins. The first line holds at
 * least 9.5em, which keeps every name well below "Zajedno Normal."
 */
export function breakLines<T extends { width: number }>(names: T[], least = 9.5): T[][] {
  let best = [names];
  for (let i = 1; i < names.length; i++) {
    const first = names.slice(0, i), rest = names.slice(i), width = measure(first);
    if (width < least || measure(rest) < width) continue;
    const lines = [first, ...breakLines(rest, width)];
    if (measure(lines[lines.length - 1]) < measure(best[best.length - 1])) best = lines;
  }
  return best;
}
