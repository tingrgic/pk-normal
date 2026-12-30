import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";
import { club } from "../../data/club";
import type { Choice } from "./send";
import regularUrl from "./pdf/barlow-regular.ttf?url";
import strongUrl from "./pdf/barlow-semibold.ttf?url";
import displayUrl from "./pdf/barlowcondensed-bold.ttf?url";
import { words } from "../../../worker/words";

export type Paper = {
  number: string | null; date: Date;
  company: string; person: string; email: string; phone: string; message: string;
  duration: string; support: string[]; amount: number | null; choice: Choice;
  /** Name of the picture as on the server, and its bytes (JPEG or PNG). */
  pictures: { kind: string; bytes: ArrayBuffer; type: string }[];
};
type Translate = (text: string, values?: Record<string, string | number>) => string;

const INK = rgb(0.07, 0.07, 0.06), QUIET = rgb(0.33, 0.32, 0.29), LINE = rgb(0.75, 0.73, 0.68), RED = rgb(0.93, 0.22, 0.17);
const [WIDE, TALL] = [595.28, 841.89], EDGE = 48, INNER = WIDE - 2 * EDGE;

/** The offer on paper: real text, Croatian letters, the pictures of everything chosen. */
export async function makePdf(paper: Paper, translate: Translate, locale: string): Promise<Blob> {
  const t: Translate = (text, values) => translate(text, values).replace(/\u00a0/g, " ");
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const [regular, strong, display] = await Promise.all([regularUrl, strongUrl, displayUrl].map(async (url) => {
    const answer = await fetch(url);
    if (!answer.ok) throw Error("The PDF fonts did not load");
    return pdf.embedFont(await answer.arrayBuffer(), { subset: true });
  })) as [PDFFont, PDFFont, PDFFont];
  const known = new Set(regular.getCharacterSet());
  /** Letters the font lacks would stop the whole document. */
  const plain = (text: string) => [...text.normalize("NFC")].map((letter) => (letter === "\n" || known.has(letter.codePointAt(0)!) ? letter : "?")).join("");
  const title = paper.number ? t("Ponuda {number}", { number: paper.number }) : t("Nacrt ponude");
  pdf.setTitle(`${title}, ${paper.company}`);
  pdf.setAuthor("PK Normal"); pdf.setLanguage(locale); pdf.setCreationDate(paper.date); pdf.setModificationDate(paper.date);
  pdf.setProducer("PK Normal"); pdf.setCreator("PK Normal");

  let page!: PDFPage, y = 0;
  const pages: PDFPage[] = [];
  const turn = () => { page = pdf.addPage([WIDE, TALL]); pages.push(page); y = TALL - EDGE; };
  const need = (height: number) => { if (y - height < EDGE + 28) turn(); };
  const split = (text: string, font: PDFFont, size: number, width: number) => plain(text).split("\n").flatMap((part) => {
    const lines: string[] = []; let line = "";
    for (let word of part.split(" ")) {
      while (font.widthOfTextAtSize(word, size) > width) {
        let fits = word.length;
        while (fits > 1 && font.widthOfTextAtSize(word.slice(0, fits), size) > width) fits--;
        if (line) { lines.push(line); line = ""; }
        lines.push(word.slice(0, fits)); word = word.slice(fits);
      }
      const longer = line ? line + " " + word : word;
      if (font.widthOfTextAtSize(longer, size) > width) { lines.push(line); line = word; } else line = longer;
    }
    return [...lines, line];
  });
  const text = (value: string, { font = regular, size = 10.5, color = INK, x = EDGE, width = INNER, gap = 1.42 } = {}) => {
    for (const line of split(value, font, size, width)) { need(size * gap); y -= size * gap; page.drawText(line, { x, y: y + size * 0.28, size, font, color }); }
  };
  const rule = () => page.drawLine({ start: { x: EDGE, y }, end: { x: WIDE - EDGE, y }, thickness: 0.6, color: LINE });
  const row = (label: string, value: string) => {
    if (!value) return;
    const lines = split(value, regular, 10.5, INNER - 140);
    need(lines.length * 15 + 12); rule(); y -= 6;
    const top = y;
    page.drawText(plain(label), { x: EDGE, y: top - 11.5, size: 10.5, font: strong, color: QUIET });
    for (const line of lines) { need(15); y -= 15; page.drawText(line, { x: EDGE + 140, y: y + 3.5, size: 10.5, font: regular, color: INK }); }
    y -= 6;
  };
  const heading = (value: string) => { need(70); y -= 22; text(value, { font: display, size: 20, gap: 1.25 }); y -= 4; };

  turn();
  for (const [radius, width] of [[11, 1.5], [5.8, 1.5]] as const) page.drawCircle({ x: EDGE + 12, y: y - 12, size: radius, borderColor: INK, borderWidth: width });
  page.drawCircle({ x: EDGE + 12, y: y - 12, size: 2.7, color: RED });
  page.drawText("PK Normal", { x: EDGE + 32, y: y - 18, size: 18, font: display, color: INK });
  y -= 52;
  text(title, { font: display, size: 38, gap: 1.08 });
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "Europe/Zagreb" }).format(paper.date);
  text(paper.number ? date : `${date}. ${t("Još nije poslana klubu, zato nema broj.")}`.replace("..", "."), { color: QUIET });
  y -= 14;
  row(t("Tvrtka"), paper.company); row(t("Osoba"), paper.person); row("E-mail", paper.email); row(t("Telefon"), paper.phone);
  row(t("Trajanje"), t(words[paper.duration]!));
  row(t("Podrška"), paper.support.map((id) => t(words[id]!)).join(", "));
  row(t("Iznos"), paper.amount ? new Intl.NumberFormat(locale, { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(paper.amount) : t("Po dogovoru"));
  row(t("Poruka"), paper.message);
  rule();
  heading(t("Odabrano"));
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  row(t("Dres"), paper.choice.shirt.map(({ id, tone, width, height }) => `${t(words[id]!)}: ${t("oko {width} × {height} cm", { width: number.format(width), height: number.format(height) })}, ${t(words[tone]!).toLocaleLowerCase(locale)}`).join("\n"));
  row(t("Stranica kluba"), paper.choice.web.map((id) => t(words[id]!)).join("\n"));
  row("Instagram", paper.choice.social.map((id) => t(words[id]!)).join("\n"));
  rule();
  heading(t("Uvjeti"));
  for (const line of ["Ova ponuda nije ugovor i nikoga ne obvezuje. Klub se javlja radi dogovora.", "Mjesta za logo su prijedlog, a mjere na dresu okvirne. Slike pokazuju kako bi moglo izgledati."]) { text(t(line)); y -= 4; }
  text(`${t("Klub:")} ${club.email}, Instagram ${club.instagram}`);

  // ---- the pictures, two in a row, each under its name
  const pictures: { name: string; image: PDFImage }[] = [];
  const views: Record<string, string> = { front: "Dres sprijeda", back: "Dres straga", left: "Lijevi rukav", right: "Desni rukav", logo: "Logo" };
  for (const { kind, bytes, type } of paper.pictures) {
    if (kind === "logo") continue;
    // On the club's list the bytes come from a stranger; one bad picture must not cost the whole document.
    const image = await (type === "image/png" ? pdf.embedPng(bytes) : pdf.embedJpg(bytes)).catch(() => null);
    if (image) pictures.push({ name: t(views[kind] ?? words[kind.replace(/^(web|social)-/, "")] ?? kind), image });
  }
  if (pictures.length) {
    turn();
    text(t("Kako bi izgledalo"), { font: display, size: 26, gap: 1.2 });
    const half = (INNER - 20) / 2;
    const rows: (typeof pictures)[] = [];
    for (const one of pictures) {
      const flat = one.image.width > one.image.height, last = rows.at(-1);
      if (!flat && last?.length === 1 && last[0]!.image.width <= last[0]!.image.height) last.push(one); else rows.push([one]);
    }
    for (const items of rows) {
      const height = Math.max(...items.map(({ image }) => (image.width > image.height ? INNER : half) * (image.height / image.width)));
      need(height + 40);
      y -= 24;
      items.forEach(({ name, image }, i) => {
        const width = image.width > image.height ? INNER : half, x = EDGE + i * (half + 20);
        page.drawText(plain(name), { x, y, size: 10.5, font: strong, color: INK });
        const tall = width * (image.height / image.width);
        page.drawImage(image, { x, y: y - 8 - tall, width, height: tall });
      });
      y -= height + 12;
    }
  }
  pages.forEach((one, i) => {
    const foot = `${paper.number ?? t("Nacrt ponude")}, ${t("stranica {page} od {pages}", { page: i + 1, pages: pages.length })}`;
    one.drawText(plain(foot), { x: EDGE, y: 30, size: 9, font: regular, color: QUIET });
  });
  return new Blob([(await pdf.save()) as Uint8Array<ArrayBuffer>], { type: "application/pdf" });
}
