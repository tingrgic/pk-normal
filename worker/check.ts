import { shirtPlaces, socialPlaces, webPlaces } from "../src/data/sponsor-places.ts";

/** What an offer may hold. The browser checks the same for comfort; this is the check that counts. */
export const statuses = ["new", "answered", "agreed", "declined"] as const;
const durations = ["once", "half", "season", "talk"];
const supports = ["money", "gear", "drinks", "other"];
export const MAX_IMAGE = 1_450_000; // as base64 this stays under D1's 2 MB for a row
export const MAX_IMAGES = 16;
/** The pictures an offer may carry, by name. */
export const imageKinds = ["logo", "front", "back", "left", "right", ...webPlaces.map(({ id }) => "web-" + id), ...socialPlaces.map(({ id }) => "social-" + id)];

export type Offer = {
  company: string; person: string; email: string; phone: string; message: string;
  duration: string; support: string[]; amount: number | null; language: string;
  choice: { shirt: { id: string; tone: string; width: number; height: number }[]; web: string[]; social: string[] };
};
type Loose = Record<string, unknown>;
const object = (value: unknown): value is Loose => typeof value === "object" && value !== null && !Array.isArray(value);
/** No control characters; line breaks only where a message may have them. */
const tidy = (value: string, lines = false) => value.replace(lines ? /[\u0000-\u0009\u000b-\u001f\u007f\u2028\u2029]/g : /[\u0000-\u001f\u007f\u2028\u2029]/g, " ").trim();

/** Returns the offer, or the name of the first field that is wrong. */
export function checkOffer(raw: unknown): Offer | string {
  if (!object(raw)) return "body";
  const text = (field: string, most: number, needed: boolean, lines = false) => {
    const value = raw[field] ?? "";
    if (typeof value !== "string") return null;
    const clean = tidy(value, lines);
    return clean.length > most || (needed && !clean) ? null : clean;
  };
  const company = text("company", 80, true), person = text("person", 80, true), email = text("email", 120, true);
  const phone = text("phone", 40, false), message = text("message", 2000, false, true);
  if (company === null) return "company";
  if (person === null) return "person";
  if (email === null || !/^[^\s@<>"',;:()]+@[^\s@<>"',;:()]+\.[^\s@<>"',;:().]{2,}$/.test(email)) return "email";
  if (phone === null || !/^[\d\s+()/.-]*$/.test(phone)) return "phone";
  if (message === null) return "message";
  if (typeof raw.duration !== "string" || !durations.includes(raw.duration)) return "duration";
  const list = (value: unknown, known: string[]) =>
    Array.isArray(value) && value.length <= known.length && new Set(value).size === value.length && value.every((id) => known.includes(id as string)) ? (value as string[]) : null;
  const support = list(raw.support, supports);
  if (!support) return "support";
  const amount = raw.amount ?? null;
  if (amount !== null && !(typeof amount === "number" && Number.isInteger(amount) && amount > 0 && amount <= 1_000_000)) return "amount";
  if (raw.language !== "hr" && raw.language !== "en" && raw.language !== "de") return "language";
  const { choice } = raw;
  if (!object(choice) || !Array.isArray(choice.shirt) || choice.shirt.length > shirtPlaces.length) return "choice";
  const shirt: Offer["choice"]["shirt"] = [];
  for (const placed of choice.shirt as unknown[]) {
    if (!object(placed)) return "choice";
    const place = shirtPlaces.find(({ id }) => id === placed.id);
    const fits = (value: unknown, most: number): value is number => typeof value === "number" && value > 0 && value <= most + 0.05;
    if (!place || shirt.some(({ id }) => id === place.id) || (placed.tone !== "own" && placed.tone !== "cream")) return "choice";
    if (!fits(placed.width, place.width) || !fits(placed.height, place.height)) return "choice";
    shirt.push({ id: place.id, tone: placed.tone, width: Math.round(placed.width * 10) / 10, height: Math.round(placed.height * 10) / 10 });
  }
  const web = list(choice.web, webPlaces.map(({ id }) => id)), social = list(choice.social, socialPlaces.map(({ id }) => id));
  if (!web || !social || !(shirt.length + web.length + social.length)) return "choice";
  return { company, person, email, phone, message, duration: raw.duration, support, amount, language: raw.language, choice: { shirt, web, social } };
}

/** The kind of picture by its first bytes. An SVG is text and never passes. */
export function pictureType(bytes: Uint8Array): string | null {
  const is = (at: number, ...values: number[]) => values.every((value, i) => bytes[at + i] === value);
  if (bytes.length < 40) return null;
  if (is(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a) && is(12, 0x49, 0x48, 0x44, 0x52)) return "image/png";
  if (is(0, 0xff, 0xd8, 0xff)) return "image/jpeg";
  return null;
}

/** A cell that Excel shows as text, whatever it starts with. */
export function cell(value: string | number | null) {
  const text = String(value ?? "");
  const safe = typeof value === "string" && /^[\s]*[=+\-@\t\r]/.test(text) ? "'" + text : text;
  return `"${safe.replaceAll('"', '""')}"`;
}
