/**
 * Where a sponsor can appear. A proposal the club has yet to confirm: change it here and the configurator, the
 * offer and the club's list follow. Names are Croatian; translations are in src/hidden/sponsors/catalog.json.
 */
export type ShirtSpot = "chest" | "sleeveLeft" | "sleeveRight" | "backTop" | "backMiddle" | "backBottom";
/** Widest print in centimetres, measured on the model's pattern: approximate. */
export const shirtPlaces: { id: ShirtSpot; name: string; note: string; width: number; height: number }[] = [
  { id: "chest", name: "Prsa", note: "Desna strana prsa, nasuprot vezu kluba", width: 10, height: 6.5 },
  { id: "sleeveLeft", name: "Lijevi rukav", note: "Sredina lijevog rukava", width: 9.5, height: 7.5 },
  { id: "sleeveRight", name: "Desni rukav", note: "Sredina desnog rukava", width: 9.5, height: 7.5 },
  { id: "backTop", name: "Leđa gore", note: "Između lopatica", width: 28, height: 7.5 },
  { id: "backMiddle", name: "Leđa sredina", note: "Najveće mjesto na dresu", width: 30, height: 18 },
  { id: "backBottom", name: "Leđa dolje", note: "Iznad donjeg ruba", width: 28, height: 8 },
];

export type WebPlace = "matches" | "scorer" | "contact" | "footer";
export const webPlaces: { id: WebPlace; name: string; note: string }[] = [
  { id: "matches", name: "Uz raspored utakmica", note: "Ispod popisa sljedećih utakmica" },
  { id: "scorer", name: "Uz brojač", note: "Uz brojač koji igrači koriste na ploči" },
  { id: "contact", name: "U dijelu Kontakt", note: "Ispod adrese kluba" },
  { id: "footer", name: "U podnožju", note: "Na dnu stranice" },
];

export type SocialPlace = "announcement" | "result" | "story" | "joint" | "bio";
export const socialPlaces: { id: SocialPlace; name: string; note: string }[] = [
  { id: "announcement", name: "Logo na najavi utakmice", note: "Objava prije utakmice" },
  { id: "result", name: "Logo na objavi rezultata", note: "Objava nakon utakmice" },
  { id: "story", name: "Spominjanje u priči", note: "Priča s logom i oznakom tvrtke" },
  { id: "joint", name: "Zajednička objava", note: "Objava koja izlazi na oba profila" },
  { id: "bio", name: "Link u opisu profila", note: "Tvoja adresa uz opis kluba" },
];
