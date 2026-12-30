import { atlasMeta, fixtures, localTime, nextFixture, venueFor, type Fixture } from "../../data/atlas";
import type { SocialPlace } from "../../data/sponsor-places";
import { signOn, type Sign } from "./logo";

/** Posts the club could really publish: its own colours, a real match, and the sponsor's sign. Always in Croatian. */
const BLACK = "#0d0d0c", SISAL = "#e6dfcd", RED = "#ed382b", TEXT = "#f0eee8", MUTED = "#b0aea6", INK = "#12120f";
const W = 1080, EDGE = 64, STRIP = 200;
const display = (size: number) => `700 ${size}px 'Barlow Condensed', 'Arial Narrow', sans-serif`;
const body = (size: number, weight = 600) => `${weight} ${size}px Barlow, 'Segoe UI', sans-serif`;
type Pen = CanvasRenderingContext2D;

const board = (() => {
  let image: Promise<HTMLImageElement> | undefined;
  return () => (image ??= (async () => { const picture = new Image(); picture.src = import.meta.env.BASE_URL + "board.webp"; await picture.decode(); return picture; })());
})();
export const ready = () => Promise.all([board(), document.fonts.load(display(40), "Ltč:"), document.fonts.load(body(40), "Ltč,"), document.fonts.load(body(40, 400), "Ltč,")]);

function write(pen: Pen, text: string, x: number, y: number, font: string, colour: string, align: CanvasTextAlign = "left") {
  pen.font = font; pen.fillStyle = colour; pen.textAlign = align; pen.textBaseline = "alphabetic";
  pen.fillText(text, x, y);
}
/** Letters as large as the width allows. NORMAL ends with the red bull, as on the site. */
function wide(pen: Pen, text: string, x: number, y: number, width: number, most: number, colour: string) {
  const bull = text === "NORMAL";
  pen.font = display(100);
  const size = Math.min(most, width / (pen.measureText(text).width / 100 + (bull ? 0.23 : 0)));
  write(pen, text, x - size * 0.03, y + size * 0.7, display(size), colour);
  if (bull) {
    const end = x - size * 0.03 + pen.measureText(text).width;
    pen.beginPath();
    pen.arc(end + size * 0.135, y + size * 0.7 - size * 0.095, size * 0.095, 0, Math.PI * 2);
    pen.fillStyle = colour === INK ? TEXT : RED;
    pen.fill();
  }
  return size * 0.7;
}
function mark(pen: Pen, x: number, y: number, size: number, line: string, bull: string) {
  const unit = size / 32;
  pen.strokeStyle = line; pen.lineWidth = 2 * unit;
  for (const radius of [14.5, 7.5]) { pen.beginPath(); pen.arc(x + 16 * unit, y + 16 * unit, radius * unit, 0, Math.PI * 2); pen.stroke(); }
  pen.beginPath(); pen.arc(x + 16 * unit, y + 16 * unit, 3.5 * unit, 0, Math.PI * 2); pen.fillStyle = bull; pen.fill();
}
function head(pen: Pen, y: number, colour: string, bull: string) {
  mark(pen, EDGE, y, 72, colour, bull);
  write(pen, "PK Normal", EDGE + 92, y + 54, display(56), colour);
}
function strip(pen: Pen, height: number, ground: "black" | "sisal", sign: Sign) {
  pen.fillStyle = ground === "black" ? BLACK : SISAL;
  pen.fillRect(0, height - STRIP, W, STRIP);
  write(pen, "Uz podršku", EDGE, height - STRIP / 2 + 13, body(36), ground === "black" ? TEXT : INK);
  signOn(ground, pen, sign, W - EDGE - 560, height - STRIP + 40, 560, STRIP - 80);
}

const day = (match: Fixture, long = true) => new Intl.DateTimeFormat("hr-HR", { timeZone: "Europe/Zagreb", ...(long ? { weekday: "long" } : {}), day: "numeric", month: "long" }).format(new Date(match.startsAt));
const stage = (match: Fixture) => (match.kind === "cup" ? "Kup" : atlasMeta.league.replace(" · ", ", ") + `, ${match.round}. kolo`);
const next = () => nextFixture() ?? fixtures[fixtures.length - 1]!;
const latest = () => fixtures.filter(({ result }) => result).sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt))[0];

export const sizes: Record<SocialPlace, [number, number]> = { announcement: [W, 1350], result: [W, 1350], story: [W, 1920], joint: [W, 1350], bio: [W, 1350] };
type Drawn = (pen: Pen, height: number, sign: Sign, picture: HTMLImageElement) => void;
const posts: Record<SocialPlace, Drawn> = {
  announcement(pen, height, sign, picture) {
    const match = next(), venue = venueFor(match);
    pen.fillStyle = BLACK; pen.fillRect(0, 0, W, height);
    pen.drawImage(picture, W - 640, -420, 980, 980);
    head(pen, EDGE, TEXT, RED);
    let y = 560;
    y += wide(pen, match.home, EDGE, y, W - 2 * EDGE, 330, TEXT) + 34;
    y += wide(pen, match.away, EDGE, y, W - 2 * EDGE, Math.min(330, (930 - y) / 0.7), TEXT);
    write(pen, `${day(match)}, ${localTime(match)}`, EDGE, height - STRIP - 122, body(50), TEXT);
    write(pen, [venue?.name, stage(match)].filter(Boolean).join(", "), EDGE, height - STRIP - 58, body(38, 400), MUTED);
    strip(pen, height, "sisal", sign);
  },
  result(pen, height, sign) {
    const match = latest();
    pen.fillStyle = RED; pen.fillRect(0, 0, W, height);
    head(pen, EDGE, INK, INK);
    if (match) {
      const [home, away] = match.result as [number, number];
      const tall = wide(pen, `${home}:${away}`, EDGE, 232, W - 2 * EDGE, 760, INK);
      let y = 232 + tall + 60;
      const room = height - STRIP - 100 - y;
      const each = Math.min(150, (room / 2 - 18) / 0.7);
      y += wide(pen, match.home, EDGE, y, W - 2 * EDGE, each, INK) + 26;
      wide(pen, match.away, EDGE, y, W - 2 * EDGE, each, INK);
      write(pen, `${day(match, false)}, ${stage(match)}`, EDGE, height - STRIP - 48, body(38), INK);
    }
    strip(pen, height, "black", sign);
  },
  story(pen, height, sign, picture) {
    const match = next();
    pen.fillStyle = BLACK; pen.fillRect(0, 0, W, height);
    pen.drawImage(picture, -270, 1150, 1620, 1620);
    head(pen, 210, TEXT, RED);
    wide(pen, "UZ NAS JE", EDGE, 400, W - 2 * EDGE, 360, TEXT);
    pen.fillStyle = SISAL; pen.fillRect(0, 720, W, 400);
    signOn("sisal", pen, sign, 140, 780, W - 280, 280);
    // The mention: the one thing here that is pressed, so the one thing that is round.
    const tag = "@tvoj_profil";
    pen.font = body(46); pen.textAlign = "left";
    const long = pen.measureText(tag).width + 72;
    pen.fillStyle = TEXT; pen.beginPath(); pen.roundRect((W - long) / 2, 1076, long, 92, 20); pen.fill();
    write(pen, tag, W / 2, 1137, body(46), INK, "center");
    pen.fillStyle = BLACK; pen.fillRect(0, 1600, W, 320);
    write(pen, `${match.home} – ${match.away}`, EDGE, 1690, display(64), TEXT);
    write(pen, `${day(match)}, ${localTime(match)}`, EDGE, 1752, body(42, 400), MUTED);
  },
  joint(pen, height, sign) {
    const half = height / 2;
    pen.fillStyle = SISAL; pen.fillRect(0, 0, W, half);
    signOn("sisal", pen, sign, 130, 130, W - 260, half - 260);
    pen.fillStyle = BLACK; pen.fillRect(0, half, W, half);
    wide(pen, "NORMAL", EDGE, half + 92, W - 2 * EDGE, 460, TEXT);
    write(pen, "Igramo uz njihovu podršku.", EDGE, height - EDGE - 6, body(44), TEXT);
  },
  bio(pen, height, sign, picture) {
    pen.fillStyle = "#000"; pen.fillRect(0, 0, W, height);
    write(pen, "pikadonormal", EDGE, 110, body(52), TEXT);
    pen.fillStyle = "#1b1b19"; pen.beginPath(); pen.arc(EDGE + 110, 290, 110, 0, Math.PI * 2); pen.fill();
    mark(pen, EDGE + 40, 220, 140, TEXT, RED);
    write(pen, "Pikado klub Normal", EDGE + 268, 268, body(44), TEXT);
    write(pen, "Pikado klub iz Sesveta, Zagreb", EDGE + 268, 326, body(40, 400), TEXT);
    pen.fillStyle = SISAL; pen.fillRect(0, 460, W, 180);
    write(pen, "tvoja-adresa.hr", EDGE, 565, body(52), INK);
    pen.fillStyle = INK; pen.fillRect(EDGE, 580, pen.measureText("tvoja-adresa.hr").width, 4);
    signOn("sisal", pen, sign, W - EDGE - 440, 492, 440, 116);
    const third = (W - 8) / 3, tall = third * 1.25;
    (["announcement", "result", "joint"] as const).forEach((name, i) => {
      const small = document.createElement("canvas");
      [small.width, small.height] = sizes[name];
      posts[name](small.getContext("2d")!, small.height, sign, picture);
      pen.imageSmoothingQuality = "high";
      pen.drawImage(small, i * (third + 4), 712, third, tall);
    });
  },
};

/** The words under a post, as the club would write them. */
export function caption(place: SocialPlace) {
  if (place === "announcement") { const match = next(), venue = venueFor(match); const on = day(match); return `${match.home} – ${match.away}. ${on[0]!.toUpperCase()}${on.slice(1)}, ${localTime(match)}${venue ? `, ${venue.name}` : ""}.`; }
  if (place === "result") { const match = latest(); return match ? `${match.home} – ${match.away} ${(match.result as [number, number]).join(":")}. ${stage(match)}.` : ""; }
  return place === "joint" ? "Imamo sponzora. Hvala." : "";
}

export async function drawPost(place: SocialPlace, sign: Sign, canvas = document.createElement("canvas")) {
  const [picture] = await ready();
  [canvas.width, canvas.height] = sizes[place];
  posts[place](canvas.getContext("2d")!, canvas.height, sign, picture);
  return canvas;
}
