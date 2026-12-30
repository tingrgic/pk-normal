import { webPlaces, type WebPlace } from "../../data/sponsor-places";
import { signOn, type Sign } from "./logo";
import shots from "./web/shots.json";
import contact from "./web/contact.webp";
import footer from "./web/footer.webp";
import matches from "./web/matches.webp";
import scorer from "./web/scorer.webp";

/** The four places on the club's own page: where the sign goes in and what it stands on. */
const homes: Record<WebPlace, { inside: string; ground: "black" | "sisal" | "red"; style: string }> = {
  matches: { inside: ".matches-lists > div:first-child", ground: "sisal", style: "margin-top: 40px; padding-top: 20px; border-top: 1px solid #12120f3d;" },
  scorer: { inside: ".scorer-intro > div:first-child", ground: "black", style: "margin-top: 40px;" },
  contact: { inside: ".contact-grid > div:first-child", ground: "red", style: "margin-top: 48px;" },
  footer: { inside: ".footer", ground: "black", style: "grid-column: 1 / -1; padding-top: 24px; border-top: 1px solid #3a3934;" },
};
/** The sign's box on the page, in its own pixels. */
export const SLOT = [260, 84] as const;

/** Adds the sign to the framed page. It goes last inside its parent, where React never reaches past it. */
export function addSigns(page: Document, places: WebPlace[], sign: Sign | null, words: string) {
  page.querySelectorAll("[data-sponsor-place]").forEach((old) => old.remove());
  for (const { id } of webPlaces) {
    if (!places.includes(id)) continue;
    const { inside, ground, style } = homes[id];
    const box = page.createElement("div");
    box.dataset.sponsorPlace = id;
    box.setAttribute("style", style);
    const text = page.createElement("p");
    text.textContent = words;
    text.setAttribute("style", `margin: 0 0 12px; font-weight: 600; font-size: 1rem; color: ${ground === "black" ? "#b0aea6" : "#12120f"}`);
    const canvas = page.createElement("canvas");
    canvas.width = SLOT[0] * 2; canvas.height = SLOT[1] * 2;
    canvas.setAttribute("style", `display: block; width: ${SLOT[0]}px; height: ${SLOT[1]}px;`);
    if (sign) {
      const shown = signOn(ground, page.createElement("canvas").getContext("2d")!, sign, 0, 0, canvas.width, canvas.height);
      // Starts at the left edge, as the text above it does.
      signOn(ground, canvas.getContext("2d")!, sign, (shown.width - canvas.width) / 2, (shown.height - canvas.height) / 2, canvas.width, canvas.height);
      canvas.style.marginBottom = `${(shown.height - canvas.height) / 2}px`;
    }
    box.append(text, canvas);
    page.querySelector(inside)?.append(box);
  }
}

const pictures: Record<WebPlace, string> = { matches, scorer, contact, footer };
/** A photograph of the page from scripts/jersey/web-shots.mjs with the sign laid in, for the offer and the PDF. */
export async function webStill(place: WebPlace, sign: Sign) {
  const image = new Image();
  image.src = pictures[place];
  await image.decode();
  const out = document.createElement("canvas");
  out.width = image.width; out.height = image.height;
  const context = out.getContext("2d")!;
  context.drawImage(image, 0, 0);
  const [x, y, w, h] = shots[place] as [number, number, number, number];
  const probe = signOn(homes[place].ground, document.createElement("canvas").getContext("2d")!, sign, 0, 0, w, h);
  signOn(homes[place].ground, context, sign, x + (probe.width - w) / 2, y + (probe.height - h) / 2, w, h);
  return out;
}
