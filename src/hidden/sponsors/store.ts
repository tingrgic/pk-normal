import { useCallback, useEffect, useState } from "react";
import { shirtPlaces, type ShirtSpot, type SocialPlace, type WebPlace } from "../../data/sponsor-places";

export type Tone = "own" | "cream";
export type Placed = { on: boolean; size: number; tone: Tone };
export const durations = ["once", "half", "season", "talk"] as const;
export const supports = ["money", "gear", "drinks", "other"] as const;
export type Form = {
  company: string; person: string; email: string; phone: string; message: string;
  duration: (typeof durations)[number]; support: (typeof supports)[number][]; amount: string;
};
export type Draft = {
  version: 1;
  shirt: Record<ShirtSpot, Placed>;
  web: WebPlace[];
  social: SocialPlace[];
  /** The logo itself is in IndexedDB; this says whether its background was taken off. */
  cut: boolean;
  form: Form;
  sent: { number: string; date: string } | null;
};
export const KEY = "pk-normal-sponsor-v1";
/** How small a print may get, as a share of its place. */
export const SMALLEST = 0.4;

export const empty = (): Draft => ({
  version: 1,
  shirt: Object.fromEntries(shirtPlaces.map(({ id }) => [id, { on: false, size: 0.85, tone: "own" }])) as Draft["shirt"],
  web: [], social: [], cut: false,
  form: { company: "", person: "", email: "", phone: "", message: "", duration: "season", support: ["money"], amount: "" },
  sent: null,
});

/** Takes over only what still makes sense, so an old or damaged save never breaks the page. */
export function read(raw: string | null): Draft {
  const draft = empty();
  let saved: Partial<Draft> | null = null;
  try { saved = JSON.parse(raw ?? "null") as Partial<Draft> | null; } catch { /* Damaged: start fresh. */ }
  if (saved?.version !== 1) return draft;
  for (const { id } of shirtPlaces) {
    const old = saved.shirt?.[id];
    if (!old) continue;
    draft.shirt[id] = {
      on: old.on === true,
      size: Number.isFinite(old.size) ? Math.min(1, Math.max(SMALLEST, old.size)) : 0.85,
      tone: old.tone === "cream" ? "cream" : "own",
    };
  }
  const list = <T extends string>(value: unknown, known: readonly T[]) => Array.isArray(value) ? known.filter((id) => value.includes(id)) : [];
  draft.web = list(saved.web, ["matches", "scorer", "contact", "footer"]);
  draft.social = list(saved.social, ["announcement", "result", "story", "joint", "bio"]);
  draft.cut = saved.cut === true;
  const form = saved.form as Partial<Form> | undefined;
  for (const field of ["company", "person", "email", "phone", "message", "amount"] as const) {
    if (typeof form?.[field] === "string") draft.form[field] = form[field].slice(0, 2000);
  }
  if (form?.duration && durations.includes(form.duration)) draft.form.duration = form.duration;
  if (form?.support) draft.form.support = list(form.support, supports);
  if (typeof saved.sent?.number === "string" && typeof saved.sent.date === "string") draft.sent = { number: saved.sent.number, date: saved.sent.date };
  return draft;
}

export type Change = (change: (draft: Draft) => Partial<Draft>) => void;
export function useDraft(): [Draft, Change] {
  const [draft, setDraft] = useState(() => {
    try { return read(localStorage.getItem(KEY)); } catch { return empty(); }
  });
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(draft)); } catch { /* It still works for this visit. */ }
  }, [draft]);
  // What was sent stays sent; any change after that makes it a new offer.
  const change = useCallback<Change>((next) => setDraft((old) => ({ ...old, sent: null, ...next(old) })), []);
  return [draft, change];
}

// ---- the logo, kept in the browser as a picture
function shelf(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("pk-normal-sponsor", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("logo");
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
}
async function onShelf<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  try {
    const db = await shelf();
    return await new Promise((resolve, reject) => {
      const deal = db.transaction("logo", mode);
      const asked = work(deal.objectStore("logo"));
      deal.oncomplete = () => { db.close(); resolve(asked.result); };
      deal.onerror = deal.onabort = () => { db.close(); reject(deal.error); };
    });
  } catch { return undefined; /* Private window: the logo lasts for this visit. */ }
}
// As bytes: some browsers do not keep a Blob.
export type KeptLogo = { name: string; bytes: ArrayBuffer };
export const keepLogo = (logo: KeptLogo) => onShelf("readwrite", (store) => store.put(logo, "logo"));
export const dropLogo = () => onShelf("readwrite", (store) => store.delete("logo"));
export const keptLogo = () => onShelf<KeptLogo | undefined>("readonly", (store) => store.get("logo"));
