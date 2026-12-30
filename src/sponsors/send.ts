import { serverAddress } from "../data/sponsor-server";
import type { Still } from "./stills";
import type { Draft } from "./store";

export type Receipt = { number: string; date: string };
export type Choice = { shirt: { id: string; tone: string; width: number; height: number }[]; web: string[]; social: string[] };
export class SendProblem extends Error { constructor(readonly code: string, readonly field = "") { super(code); } }

async function ask(url: string, init: RequestInit): Promise<Response> {
  let answer: Response;
  try { answer = await fetch(serverAddress + "api/" + url, { ...init, credentials: "omit", signal: AbortSignal.timeout(30_000) }); }
  catch { throw new SendProblem("offline"); }
  if (answer.ok) return answer;
  const { error = "server", field } = (await answer.json().catch(() => ({}))) as { error?: string; field?: string };
  throw new SendProblem(error, field);
}

/** "1.500,50 €" and "1500" alike; whole euros. */
export function euros(text: string): number | null | undefined {
  const clean = text.replace(/[\s€]|eur(a|o)?/gi, "");
  if (!clean) return null;
  if (!/^\d{1,3}(?:[.,]\d{3})+$|^\d+(?:[.,]\d{1,2})?$|^\d{1,3}(?:[.,]\d{3})+[.,]\d{1,2}$/.test(clean)) return undefined;
  const whole = Math.round(Number(clean.replace(/[.,](\d{1,2})$/, "|$1").replace(/[.,]/g, "").replace("|", ".")));
  return whole > 0 && whole <= 1_000_000 ? whole : undefined;
}

/**
 * The offer first, then its pictures one by one. The same key is used until an offer gets through, so trying again
 * after a dropped line never makes a second offer.
 */
export async function sendOffer(key: string, draft: Draft, choice: Choice, language: string, pictures: Omit<Still, "url">[], trap: string, person: string, onStep: (done: number, all: number) => void): Promise<Receipt & { missing: number }> {
  const { form } = draft;
  const answer = await ask("offers", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...form, amount: euros(form.amount) ?? null, language, choice, key, website: trap, person_check: person }) });
  const { id, number, date } = (await answer.json()) as Receipt & { id: string };
  let missing = 0, done = 0;
  onStep(done, pictures.length);
  for (const { kind, blob } of pictures) {
    const bytes = await blob.arrayBuffer();
    const put = () => ask(`offers/${id}/images/${kind}`, { method: "PUT", headers: { "x-offer-key": key, "content-type": blob.type }, body: bytes });
    // The offer is safe already; a picture that fails twice is not worth losing it.
    await put().catch(put).catch(() => { missing++; });
    onStep(++done, pictures.length);
  }
  return { number, date, missing };
}
