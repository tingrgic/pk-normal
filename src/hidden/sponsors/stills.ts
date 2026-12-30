import { shirtPlaces, type ShirtSpot } from "../../data/sponsor-places";
import { sideOf } from "./jersey/flat";
import type { View } from "./jersey/scene";
import { signShape, toBlob, type Sign } from "./logo";
import { drawPost } from "./social";
import type { Camera } from "./Stage";
import type { Draft } from "./store";
import { webStill } from "./web";

/** D1 holds up to 2 MB in a row and the server takes 1.45 MB; pictures stay well below. */
const LARGEST = 1_400_000;

export type Still = { kind: string; blob: Blob; url: string; width: number; height: number };
export const sides: View[] = ["front", "back", "left", "right"];
export const sideNames: Record<View, string> = { front: "Dres sprijeda", back: "Dres straga", left: "Lijevi rukav", right: "Desni rukav" };
export const spotsOn = (draft: Draft, side: View): ShirtSpot[] => shirtPlaces.map(({ id }) => id).filter((id) => draft.shirt[id].on && sideOf[id] === side);

async function jpeg(canvas: HTMLCanvasElement, ground = "#1b1b19", most = 1080): Promise<Omit<Still, "kind" | "url">> {
  const scale = Math.min(1, most / canvas.width);
  const out = document.createElement("canvas");
  out.width = Math.round(canvas.width * scale); out.height = Math.round(canvas.height * scale);
  const context = out.getContext("2d")!;
  context.fillStyle = ground; context.fillRect(0, 0, out.width, out.height);
  context.imageSmoothingQuality = "high";
  context.drawImage(canvas, 0, 0, out.width, out.height);
  for (const quality of [0.88, 0.75, 0.6]) {
    const blob = await toBlob(out, "image/jpeg", quality);
    if (blob.size < LARGEST) return { blob, width: out.width, height: out.height };
  }
  throw Error("The picture stays too large");
}
/** The shirt without the air around it. */
function closer(whole: HTMLCanvasElement) {
  const out = document.createElement("canvas");
  out.width = Math.round(whole.width * 0.86); out.height = Math.round(whole.height * 0.86);
  out.getContext("2d")!.drawImage(whole, -whole.width * 0.07, -whole.height * 0.045);
  return out;
}
/** The logo as the club can use it: PNG, made smaller until it fits. */
export async function logoFile(sign: Sign): Promise<Omit<Still, "url"> | null> {
  if (!sign.logo) return null;
  const source = (sign.cut && sign.logo.cut) || sign.logo.source;
  for (let scale = 1; scale > 0.2; scale *= 0.75) {
    const out = document.createElement("canvas");
    out.width = Math.max(1, Math.round(source.width * scale)); out.height = Math.max(1, Math.round(source.height * scale));
    const context = out.getContext("2d")!;
    context.imageSmoothingQuality = "high";
    context.drawImage(source, 0, 0, out.width, out.height);
    const blob = await toBlob(out);
    if (blob.size < LARGEST) return { kind: "logo", blob, width: out.width, height: out.height };
  }
  return null;
}

/** Pictures of everything chosen, one after another so a phone keeps up. */
export async function* takeStills(draft: Draft, sign: Sign, camera: Camera | null): AsyncGenerator<Omit<Still, "url">> {
  for (const side of sides) {
    if (camera && spotsOn(draft, side).length) yield { kind: side, ...(await jpeg(closer(await camera.still(side, 1256, 1396)))) };
  }
  for (const place of draft.web) yield { kind: "web-" + place, ...(await jpeg(await webStill(place, sign), undefined, 1280)) };
  for (const place of draft.social) yield { kind: "social-" + place, ...(await jpeg(await drawPost(place, sign))) };
}

export function placedShirt(draft: Draft, sign: Sign) {
  return shirtPlaces.filter(({ id }) => draft.shirt[id].on).map(({ id, width, height }) => {
    const { size, tone } = draft.shirt[id];
    const shape = signShape(sign, width * size, height * size);
    const round = (value: number, most: number) => Math.min(most, Math.max(0.1, Math.round(value * 10) / 10));
    return { id, tone, width: round(shape.width, width), height: round(shape.height, height) };
  });
}
