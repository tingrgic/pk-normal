import { shirtPlaces, socialPlaces, webPlaces } from "../src/data/sponsor-places.ts";
/** Croatian names of everything an offer can hold, for the club's list, its CSV and the PDF. */
export const words: Record<string, string> = {
  new: "nova", answered: "javljeno", agreed: "dogovoreno", declined: "odbijeno",
  once: "Jednokratno", half: "Pola sezone", season: "Cijela sezona", talk: "Po dogovoru",
  money: "Novac", gear: "Oprema", drinks: "Piće", other: "Drugo",
  own: "Izvorne boje", cream: "Jednobojno krem",
  ...Object.fromEntries([...shirtPlaces, ...webPlaces, ...socialPlaces].map(({ id, name }) => [id, name])),
};
