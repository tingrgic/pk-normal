# Sponzori

Sponzor na dresu, stranici i Instagramu kluba odabere gdje bi bio njegov logo i to pošalje kao ponudu. Za sada je to
**prototip na testnoj adresi**, a javna stranica ga nema.

- Test: <https://pk-normal-test.tingrgicshop.workers.dev/> → Kontakt → „Složi svoju ponudu”
- Popis ponuda za klub: <https://pk-normal-test.tingrgicshop.workers.dev/ponude/>

## Uključivanje

`pnpm build` ga ne uključuje, a `scripts/check-budgets.mjs` ruši build ako ijedan trag procuri. `pnpm build:sponsors`
gradi stranicu u `dist-sponsors/` i server u `dist-worker/index.js`. Lokalno, s praznom bazom:

```sh
pnpm build:sponsors
ADMIN_PASSWORD=neka-probna node worker/local.mjs dist-sponsors 4175
```

`/sponzori/` i `/ponude/` gradi zaseban Vite (`src/hidden/sponsors/vite.config.ts`), pa se paketi početne ne mijenjaju.

## Gdje se što mijenja

| Što | Gdje |
| --- | --- |
| Mjesta na dresu, webu i Instagramu | `src/data/sponsor-places.ts` (prijedlog, klub ih još nije potvrdio) |
| Engleski i njemački | `src/hidden/sponsors/catalog.json` |
| Objave za Instagram | `src/hidden/sponsors/social.ts`; utakmica dolazi iz `src/data/fixtures-2026.json` |
| Slike naše stranice za ponudu i PDF | `node scripts/sponsor-shots.mjs`, nakon većih promjena stranice |
| PDF | `src/hidden/sponsors/pdf.ts` |
| Server, provjere i ograničenja | `worker/` |

U pregledu weba je prava stranica u okviru. Okvir se zove `pk-normal-okvir`; po tom imenu `src/boot.ts` ne pokreće
uvodno bacanje.

## Dres

Model je naš, složen prema fotografijama vlasnika (fotografije nisu u repozitoriju). Tri koraka u `scripts/jersey/`:

1. `garment.py` je kroj: dijelovi, šavovi, ovratnik, kopčanje.
2. `shirt.py` taj kroj spoji i pusti da padne na tijelo koje se ne vidi. Simulacija tkanine je vlastita (numpy i numba).
3. `bake.py` u Blenderu (`bpy`, Python 3.13) ispeče sjene i izveze model, vez i plohe za sponzore. `gltfpack` ga
   zatim stisne. Slike za preglednike bez WebGL-a radi `node scripts/jersey/views.mjs`.

Python okruženje drži izvan repozitorija. Svako mjesto za sponzora je komad same tkanine s vlastitim UV-om. Na leđima je
otisak malo ispravljen (`FLATTER`), da krug na naborima ostane krug. Mjere u centimetrima su okvirne.

## Server

Jedan Cloudflare Worker `pk-normal-test` služi stranicu i `/api/`, a podaci su u D1 bazi istog imena (EU). Shema je u
`worker/migrations/`. Sve što preglednik provjeri, server provjeri ponovno.

- Slike su PNG ili JPEG, prepoznate po sadržaju, najviše 1,45 MB i 16 po ponudi. SVG se nikad ne šalje.
- Najviše 5 ponuda na sat s iste adrese i 100 dnevno ukupno; najviše 5 prijava u 15 minuta i 60 na sat ukupno.
- Upisi se primaju samo s iste stranice, a skriveno polje hvata jednostavne botove.
- Klub ne dobiva obavijest. Sponzor mu se javi mailom, gumbom nakon slanja.

### Lozinka za popis

Dok lozinka nije postavljena, popis je zaključan. U Cloudflareu: **Workers & Pages → pk-normal-test → Settings →
Variables and Secrets → Add**, vrsta **Secret**, ime `ADMIN_PASSWORD`, vrijednost duga i samo za ovo, pa **Deploy**.
Lozinka ne ide u repozitorij ni u razgovor. Promjena lozinke odjavljuje sve.

### Podaci

Sprema se ono što sponzor upiše, njegov logo i slike odabira. IP adresa se ne sprema, nego njezin otisak za
ograničenja, koji se briše sa sljedećim upisom nakon 24 sata. Ponuda ostaje dok je klub ne obriše na popisu; brisanje
odmah miče i slike. Tko traži brisanje, javi se na mail kluba.

## Objava na test

Ručno, na zahtjev vlasnika. Ništa se ne objavljuje samo, ni s ove grane ni s `main`. Objava ima dva dijela, statičke
datoteke iz `dist-sponsors/` (uz sadržaj `_headers`) i `dist-worker/index.js`, a Worker mora zadržati:

- veze `ASSETS` i `DB` i tajnu `ADMIN_PASSWORD`;
- da `/api/*` ide prvo na Worker; `auto-trailing-slash` i `404-page` za ostalo;
- uključene zapise i praćenje (observability).

Svaka nova datoteka u `worker/migrations/` primjenjuje se na bazu prije objave.

## Prije javne objave

- [ ] Klub potvrdi mjesta na webu i Instagramu, a tiskara mjere na dresu.
- [ ] **Turnstile** na slanju, s provjerom na serveru (`siteverify`). Sadašnja zaštita je dovoljna samo za test.
- [ ] Zasebna baza i Worker za pravu stranicu. Probne ponude ostaju na testu.
- [ ] Odlučiti koliko dugo se ponude čuvaju i to upisati uz slanje.
- [ ] Javna stranica je na GitHub Pagesu, koji nema server: ili se seli na Cloudflare, ili konfigurator dobije svoju
      poddomenu.
- [ ] Maknuti rečenicu da su mjesta prijedlog, pa dodati `SHOW_SPONSORS=1` u build.
