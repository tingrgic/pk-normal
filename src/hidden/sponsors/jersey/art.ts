import type { ShirtSpot } from "../../../data/sponsor-places";
import { CREAM, drawSign, type Sign } from "../logo";
import type { Placed } from "../store";
import spots from "./spots.json";

export const spotNames = ["chest", "sleeveLeft", "sleeveRight", "backTop", "backMiddle", "backBottom"] as const satisfies readonly ShirtSpot[];
export type Art = Record<ShirtSpot, HTMLCanvasElement>;

export function createArt(): Art {
  return Object.fromEntries(spotNames.map((name) => {
    const [w, h] = spots[name].size as [number, number];
    const canvas = document.createElement("canvas");
    canvas.width = w > 0.2 ? 1280 : 768;
    canvas.height = Math.round((canvas.width * h) / w);
    return [name, canvas];
  })) as Art;
}

/** Prints one place. `bare` leaves out the marks that only help with choosing. */
export function paint(canvas: HTMLCanvasElement, placed: Placed, sign: Sign, chosen: boolean, bare: boolean) {
  const context = canvas.getContext("2d")!;
  const { width, height } = canvas;
  context.clearRect(0, 0, width, height);
  if (placed.on) {
    const w = width * 0.98 * placed.size, h = height * 0.96 * placed.size;
    drawSign(context, sign, placed.tone === "cream", (width - w) / 2, (height - h) / 2, w, h);
  }
  if (bare || (placed.on && !chosen)) return;
  context.save();
  context.globalAlpha = chosen ? 1 : 0.5;
  context.strokeStyle = CREAM;
  const line = width > 1000 ? 5 : 7, long = height * 0.17, edge = line * 1.5;
  context.lineWidth = line;
  context.beginPath();
  for (const [x, y, sx, sy] of [[edge, edge, 1, 1], [width - edge, edge, -1, 1], [width - edge, height - edge, -1, -1], [edge, height - edge, 1, -1]] as const) {
    context.moveTo(x, y + sy * long);
    context.lineTo(x, y);
    context.lineTo(x + sx * long, y);
  }
  context.stroke();
  if (!placed.on) {
    // Without a logo the empty places say what they are for; with one they show how it would sit.
    context.globalAlpha = 0.32;
    const w = width * 0.62, h = height * 0.4;
    drawSign(context, sign, true, (width - w) / 2, (height - h) / 2, w, h);
  }
  context.restore();
}
