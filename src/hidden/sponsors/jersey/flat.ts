import type { ShirtSpot } from "../../../data/sponsor-places";
import type { View } from "./scene";
import views from "./views/views.json";
import back from "./views/back.webp";
import front from "./views/front.webp";
import left from "./views/left.webp";
import right from "./views/right.webp";

/** The shirt without WebGL: four finished pictures, with the signs laid over them. */
type Point = [number, number];
const pictures: Record<View, string> = { front, back, left, right };
const loaded = new Map<View, Promise<HTMLImageElement>>();
const picture = (view: View) => {
  if (!loaded.has(view)) loaded.set(view, (async () => { const image = new Image(); image.src = pictures[view]; await image.decode(); return image; })());
  return loaded.get(view)!;
};
const quads = views as unknown as Record<View, Partial<Record<ShirtSpot, Point[]>>>;
/** The side on which a place is seen best. */
export const sideOf: Record<ShirtSpot, View> = { chest: "front", sleeveLeft: "left", sleeveRight: "right", backTop: "back", backMiddle: "back", backBottom: "back" };

const STEPS = 10;
/** Corners: top left, top right, bottom right, bottom left. */
function warp(context: CanvasRenderingContext2D, image: HTMLCanvasElement, quad: Point[]) {
  const [a, b, c, d] = quad as [Point, Point, Point, Point];
  const at = (u: number, v: number): Point => [0, 1].map((i) => (a[i]! * (1 - u) + b[i]! * u) * (1 - v) + (d[i]! * (1 - u) + c[i]! * u) * v) as Point;
  const w = image.width / STEPS, h = image.height / STEPS;
  for (let i = 0; i < STEPS; i++) for (let j = 0; j < STEPS; j++) {
    const p = at(i / STEPS, j / STEPS), q = at((i + 1) / STEPS, j / STEPS), r = at(i / STEPS, (j + 1) / STEPS);
    context.save();
    context.transform((q[0] - p[0]) / w, (q[1] - p[1]) / w, (r[0] - p[0]) / h, (r[1] - p[1]) / h, p[0], p[1]);
    context.drawImage(image, i * w, j * h, w, h, 0, 0, w + 0.6, h + 0.6);
    context.restore();
  }
}

export async function flatShirt(view: View, art: Record<ShirtSpot, HTMLCanvasElement>, width: number, height: number) {
  const image = await picture(view);
  const out = document.createElement("canvas");
  out.width = width; out.height = height;
  const context = out.getContext("2d")!;
  const scale = Math.min(width / image.width, height / image.height);
  const x = (width - image.width * scale) / 2, y = (height - image.height * scale) / 2;
  context.drawImage(image, x, y, image.width * scale, image.height * scale);
  for (const [name, quad] of Object.entries(quads[view]) as [ShirtSpot, Point[]][]) {
    context.globalAlpha = 0.92;
    warp(context, art[name], quad.map(([u, v]) => [x + u * image.width * scale, y + v * image.height * scale]));
  }
  return out;
}

export function flatPick(view: View, px: number, py: number, width: number, height: number): ShirtSpot | null {
  const { size } = views as unknown as { size: Point };
  const scale = Math.min(width / size[0], height / size[1]);
  const u = (px - (width - size[0] * scale) / 2) / (size[0] * scale), v = (py - (height - size[1] * scale) / 2) / (size[1] * scale);
  for (const [name, quad] of Object.entries(quads[view]) as [ShirtSpot, Point[]][]) {
    if (quad.every((p, i) => { const q = quad[(i + 1) % 4]!; return (q[0] - p[0]) * (v - p[1]) - (q[1] - p[1]) * (u - p[0]) > 0; })) return name;
  }
  return null;
}
