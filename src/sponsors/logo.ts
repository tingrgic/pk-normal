/** A sponsor's logo: read, trimmed and looked at in the browser. Nothing leaves it until the offer is sent. */
export const CREAM = "#f0eee8";
const LARGEST_FILE = 12_000_000;
const EDGE = 1200;

export type Logo = {
  name: string;
  /** As uploaded, trimmed. */
  source: HTMLCanvasElement;
  /** With the plain background taken off, when it has one. */
  cut: HTMLCanvasElement | null;
  /** One colour, for black cloth. */
  cream: HTMLCanvasElement;
  background: "none" | "white" | "plain";
  dark: boolean;
  /** Mostly light, so it would be lost on a light ground. */
  pale: boolean;
};
export type LogoError = "type" | "size" | "broken" | "empty";
export class LogoProblem extends Error { constructor(readonly why: LogoError) { super(why); } }

const sheet = (width: number, height: number) => {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
};
const pen = (canvas: HTMLCanvasElement) => canvas.getContext("2d", { willReadFrequently: true })!;

/** By content, not by name. */
async function kindOf(file: Blob): Promise<"png" | "jpeg" | "webp" | "svg" | null> {
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const text = String.fromCharCode(...head);
  if (text.startsWith("\x89PNG\r\n\x1a\n")) return "png";
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return "jpeg";
  if (text.startsWith("RIFF") && text.slice(8, 12) === "WEBP") return "webp";
  const start = await file.slice(0, 4096).text();
  return /<svg[\s>]/i.test(start) || (/^\s*(?:\ufeff)?<\?xml/.test(start) && /<svg[\s>]/i.test(await file.slice(0, 65536).text())) ? "svg" : null;
}

async function picture(file: Blob, kind: string): Promise<HTMLImageElement> {
  let blob = file.slice(0, file.size, kind === "svg" ? "image/svg+xml" : "image/" + kind);
  if (kind === "svg") {
    // An SVG with no size of its own would come out tiny or not at all.
    const root = new DOMParser().parseFromString(await file.text(), "image/svg+xml").documentElement;
    if (root.nodeName.toLowerCase() !== "svg") throw new LogoProblem("broken");
    const box = root.getAttribute("viewBox")?.trim().split(/[\s,]+/).map(Number);
    const [w, h] = box?.length === 4 && box[2]! > 0 && box[3]! > 0 ? [box[2]!, box[3]!] : [parseFloat(root.getAttribute("width") ?? "") || 300, parseFloat(root.getAttribute("height") ?? "") || 150];
    const grow = EDGE / Math.max(w, h);
    if (!box) root.setAttribute("viewBox", `0 0 ${w} ${h}`);
    root.setAttribute("width", String(w * grow));
    root.setAttribute("height", String(h * grow));
    blob = new Blob([new XMLSerializer().serializeToString(root)], { type: "image/svg+xml" });
  }
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (!image.naturalWidth || !image.naturalHeight) throw new LogoProblem("broken");
    return image;
  } catch {
    throw new LogoProblem("broken");
  } finally {
    // Decoded: the picture no longer needs its address.
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
}

function trim(canvas: HTMLCanvasElement): HTMLCanvasElement | null {
  const { width, height } = canvas;
  const { data } = pen(canvas).getImageData(0, 0, width, height);
  let left = width, right = -1, top = height, bottom = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (data[(y * width + x) * 4 + 3]! < 10) continue;
    if (x < left) left = x; if (x > right) right = x;
    if (y < top) top = y; if (y > bottom) bottom = y;
  }
  if (right < 0) return null;
  const out = sheet(right - left + 1, bottom - top + 1);
  pen(out).drawImage(canvas, -left, -top);
  return out;
}

/** Spreads over neighbouring pixels from the given ones, through whatever `through` allows. */
function flood(width: number, height: number, from: number[], through: (pixel: number) => boolean): Uint8Array {
  const seen = new Uint8Array(width * height);
  const next = from.filter((pixel) => !seen[pixel] && through(pixel) && (seen[pixel] = 1));
  while (next.length) {
    const at = next.pop()!, x = at % width;
    for (const to of [x > 0 ? at - 1 : -1, x < width - 1 ? at + 1 : -1, at - width, at + width]) {
      if (to >= 0 && to < seen.length && !seen[to] && through(to)) { seen[to] = 1; next.push(to); }
    }
  }
  return seen;
}
const border = (width: number, height: number) => {
  const pixels: number[] = [];
  for (let x = 0; x < width; x++) pixels.push(x, (height - 1) * width + x);
  for (let y = 1; y < height - 1; y++) pixels.push(y * width, y * width + width - 1);
  return pixels;
};

/** The colour the edge is made of, if it is one opaque colour. */
function backdrop(data: Uint8ClampedArray, width: number, height: number): [number, number, number] | null {
  const pixels = border(width, height);
  const counts = new Map<number, number>();
  for (const p of pixels) {
    if (data[p * 4 + 3]! < 250) continue;
    const key = (data[p * 4]! >> 4) * 256 + (data[p * 4 + 1]! >> 4) * 16 + (data[p * 4 + 2]! >> 4);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const [key] = [...counts].sort((a, b) => b[1] - a[1])[0] ?? [];
  if (key === undefined) return null;
  const sum = [0, 0, 0]; let n = 0;
  for (const p of pixels) {
    if ((data[p * 4]! >> 4) * 256 + (data[p * 4 + 1]! >> 4) * 16 + (data[p * 4 + 2]! >> 4) !== key) continue;
    for (let c = 0; c < 3; c++) sum[c]! += data[p * 4 + c]!;
    n++;
  }
  const colour = sum.map((value) => value / n) as [number, number, number];
  const alike = pixels.filter((p) => data[p * 4 + 3]! > 250 && Math.hypot(...colour.map((value, c) => value - data[p * 4 + c]!)) < 36).length;
  return alike / pixels.length > 0.8 ? colour : null;
}

function withoutBackdrop(source: HTMLCanvasElement, colour: [number, number, number]) {
  const { width, height } = source;
  const image = pen(source).getImageData(0, 0, width, height), { data } = image;
  const away = (p: number) => Math.hypot(data[p * 4]! - colour[0], data[p * 4 + 1]! - colour[1], data[p * 4 + 2]! - colour[2]);
  const outside = flood(width, height, border(width, height), (p) => away(p) < 40);
  // The insides of letters are background too. Larger closed areas are taken for a part of the drawing.
  const looked = new Uint8Array(outside);
  for (let p = 0; p < looked.length; p++) {
    if (looked[p] || away(p) >= 40) continue;
    const area = [p]; looked[p] = 1;
    for (let i = 0; i < area.length; i++) {
      const at = area[i]!;
      for (const to of [at - 1, at + 1, at - width, at + width]) if (!looked[to] && away(to) < 40) { looked[to] = 1; area.push(to); }
    }
    if (area.length < width * height * 0.012) for (const at of area) outside[at] = 1;
  }
  const result = new Uint8ClampedArray(data);
  for (let p = 0; p < outside.length; p++) {
    if (outside[p]) { result[p * 4 + 3] = 0; continue; }
    const x = p % width;
    const touches = (x > 0 && outside[p - 1]) || (x < width - 1 && outside[p + 1]) || outside[p - width] || outside[p + width];
    if (!touches) continue;
    // The soft edge is part logo, part background: take the background's share out of it.
    const share = Math.min(1, Math.max(0.05, away(p) / 200));
    for (let c = 0; c < 3; c++) result[p * 4 + c] = colour[c]! + (data[p * 4 + c]! - colour[c]!) / share;
    result[p * 4 + 3] = data[p * 4 + 3]! * share;
  }
  const out = sheet(width, height);
  pen(out).putImageData(new ImageData(result, width, height), 0, 0);
  return trim(out);
}

const light = (r: number, g: number, b: number) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

/** The shape in one colour. White lettering inside a filled shape stays readable: it is left open. */
function inCream(source: HTMLCanvasElement) {
  const { width, height } = source;
  const image = pen(source).getImageData(0, 0, width, height), { data } = image;
  const at = (p: number) => light(data[p * 4]!, data[p * 4 + 1]!, data[p * 4 + 2]!);
  let sum = 0, weight = 0;
  for (let p = 0; p < width * height; p++) { const a = data[p * 4 + 3]!; sum += at(p) * a; weight += a; }
  const pale = weight > 0 && sum / weight > 0.6;
  const other = (p: number) => pale ? at(p) < 0.35 : at(p) > 0.86;
  const clear: number[] = border(width, height);
  for (let p = 0; p < width * height; p++) if (data[p * 4 + 3]! < 60) clear.push(p);
  // The other shade counts as a hole only when the logo closes around it.
  const open = flood(width, height, clear, (p) => data[p * 4 + 3]! < 60 || other(p));
  for (let p = 0; p < width * height; p++) {
    const value = at(p);
    if (!open[p]) data[p * 4 + 3]! *= pale ? Math.min(1, Math.max(0, (value - 0.25) / 0.3)) : 1 - Math.min(1, Math.max(0, (value - 0.66) / 0.24));
    data[p * 4] = 0xf0; data[p * 4 + 1] = 0xee; data[p * 4 + 2] = 0xe8;
  }
  const out = sheet(width, height);
  pen(out).putImageData(image, 0, 0);
  return out;
}

/** Whether a good part of it would be lost: dark on black, or light on a light ground. */
function lostOn(source: HTMLCanvasElement, ground: "black" | "light") {
  const { data } = pen(source).getImageData(0, 0, source.width, source.height);
  let lost = 0, all = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3]! < 128) continue;
    all++;
    const value = light(data[i]!, data[i + 1]!, data[i + 2]!);
    if (ground === "black" ? value < 0.2 : value > 0.72) lost++;
  }
  return all > 0 && lost / all > 0.12;
}

function study(source: HTMLCanvasElement, name: string): Logo {
  const { width, height } = source;
  const colour = backdrop(pen(source).getImageData(0, 0, width, height).data, width, height);
  const cut = colour && withoutBackdrop(source, colour);
  return {
    name, source, cut: cut || null,
    cream: inCream(cut || source),
    background: !cut ? "none" : light(...colour!) > 0.85 ? "white" : "plain",
    dark: lostOn(cut || source, "black"),
    pale: lostOn(cut || source, "light"),
  };
}

export async function readLogo(file: Blob, name: string): Promise<Logo> {
  if (file.size > LARGEST_FILE) throw new LogoProblem("size");
  const kind = await kindOf(file);
  if (!kind) throw new LogoProblem("type");
  const image = await picture(file, kind);
  const scale = Math.min(1, EDGE / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = sheet(image.naturalWidth * scale, image.naturalHeight * scale);
  const context = pen(canvas);
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const trimmed = trim(canvas);
  if (!trimmed) throw new LogoProblem("empty");
  return study(trimmed, name.slice(0, 120));
}

export const toBlob = (canvas: HTMLCanvasElement, type = "image/png", quality?: number) =>
  new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(Error("No picture"))), type, quality));

/** What goes on a black or a dark ground: the logo, its one-colour version, or the company's name. */
export type Sign = { logo: Logo | null; cut: boolean; text: string };
export function drawSign(context: CanvasRenderingContext2D, sign: Sign, cream: boolean, x: number, y: number, width: number, height: number, ink = CREAM) {
  const { logo } = sign;
  if (logo) {
    const image = cream ? logo.cream : (sign.cut && logo.cut) || logo.source;
    const scale = Math.min(width / image.width, height / image.height);
    context.imageSmoothingQuality = "high";
    context.drawImage(image, x + (width - image.width * scale) / 2, y + (height - image.height * scale) / 2, image.width * scale, image.height * scale);
    return { width: image.width * scale, height: image.height * scale };
  }
  const words = sign.text.split(/\s+/);
  // One line, or two when that lets the letters be larger.
  const layouts = [[sign.text], ...words.slice(1).map((_, i) => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")])];
  let best = { size: 0, lines: layouts[0]!, wide: 0 };
  for (const lines of layouts) {
    context.font = "700 100px 'Barlow Condensed', 'Arial Narrow', sans-serif";
    const wide = Math.max(...lines.map((line) => context.measureText(line).width)) / 100;
    const size = Math.min(width / wide, height / (lines.length * 0.94));
    if (size > best.size * 1.1) best = { size, lines, wide };
  }
  context.save();
  context.font = `700 ${best.size}px 'Barlow Condensed', 'Arial Narrow', sans-serif`;
  context.fillStyle = ink;
  context.textAlign = "center";
  context.textBaseline = "alphabetic";
  const total = best.lines.length * best.size * 0.94;
  best.lines.forEach((line, i) => context.fillText(line, x + width / 2, y + (height - total) / 2 + best.size * (0.94 * i + 0.82)));
  context.restore();
  return { width: best.wide * best.size, height: total };
}
/** The share of its place a sign really covers, for the size in centimetres. */
export function signShape(sign: Sign, width: number, height: number) {
  return drawSign(sheet(1, 1).getContext("2d")!, sign, false, 0, 0, width, height);
}

const INK = "#12120f";
/** The sign as it reads best on one of the club's fields. */
export function signOn(ground: "black" | "sisal" | "red", context: CanvasRenderingContext2D, sign: Sign, x: number, y: number, width: number, height: number) {
  const { logo } = sign;
  const boxed = !!logo?.cut && !sign.cut;
  if (!logo) return drawSign(context, sign, false, x, y, width, height, ground === "black" ? CREAM : INK);
  if (ground === "black") return drawSign(context, sign, logo.dark && !boxed, x, y, width, height);
  if (ground === "sisal" && (!logo.pale || boxed)) return drawSign(context, sign, false, x, y, width, height);
  // One dark colour: a red field takes no other.
  const ink = sheet(logo.cream.width, logo.cream.height), brush = pen(ink);
  brush.drawImage(logo.cream, 0, 0);
  brush.globalCompositeOperation = "source-in";
  brush.fillStyle = INK;
  brush.fillRect(0, 0, ink.width, ink.height);
  return drawSign(context, { ...sign, logo: { ...logo, cream: ink } }, true, x, y, width, height);
}
