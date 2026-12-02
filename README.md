# Skrydis po pasaulį (supaprastinta internetinė versija)

Žaidimas naršyklėje: visa Žemė iš palydovo nuotraukų, tikro reljefo, 3D pastatų ir miškų. Galima vaikščioti
žmogumi, sėsti į lėktuvėlį ir skristi bet kur. Pradžia – Vilniaus Katedros aikštė.

## Kaip paleisti

Dukart spustelėk **`Paleisti.bat`**. Atsidarys juodas langas (mažas serveris tavo kompiuteryje, adresu
`http://localhost:8766`) ir žaidimas naršyklėje. Juodo lango neuždaryk, kol žaidi.

Galima ir tiesiog dukart spustelėti **`index.html`** – viskas veiks, išskyrus YouTube muziką
(YouTube neleidžia groti video puslapyje, atidarytame tiesiai iš failo). Kalbą (lietuvių / anglų) perjungsi viršuje dešinėje esančiu mygtuku arba meniu. Atsidarys naršyklėje (geriausia Chrome arba Edge).
Nieko diegti nereikia, tik interneto ryšio: žemėlapiai kraunami tiesiai iš interneto.

Tuos pačius failus (`index.html`, `style.css`, `game.js`) galima įkelti į bet kokį
nemokamą svetainių talpinimą (GitHub Pages, Netlify, Cloudflare Pages) ir žaisti per nuorodą.

## Muzika

Žaidime groja kūriniai iš YouTube (oficialus YouTube grotuvas), atsitiktine tvarka: vienas baigiasi – prasideda kitas.
Meniu skiltyje „Muzika“: grotuvas (groti / pauzė, ankstesnis, kitas, sumaišyti, garsumas), kūrinių sąrašas
su nuorodomis į YouTube (atsidaro naujame skirtuke) ir varnelė, ar žaidime rodyti mažą vaizdo langelį.
Klavišai: **M** – groti / sustabdyti, **N** – kitas kūrinys; pultelio kryžmė ← / → – ankstesnis / kitas.
Kūrinių sąrašas – `src/music.js` (`TRACKS`).

## Statistika (Umami Cloud, be slapukų)

1. Užsiregistruok https://cloud.umami.is/signup (nemokamas „Hobby“ planas).
2. Pridėk svetainę (pvz., `tavovardas.github.io`) ir nukopijuok jos **Website ID**.
3. `index.html` faile įrašyk jį tarp kabučių: `window.PASAULIS_STATISTIKA = 'tavo-id';`, o `window.PASAULIS_DOMENAS` – svetainės domeną (dabar: `donatasnoreika.github.io`), ir įkelk `index.html` į GitHub.

Statistika siunčiama tik iš nurodyto domeno (ne iš failo, `localhost` ar svetimų žaidimo kopijų). Be lankytojų skaičiaus, šalių ir įrenginių,
siunčiami žaidimo įvykiai: žaidimo pradžia (kalba, pultelis, grafika), kelionė (kur), vietos paieška (be paieškos teksto),
įlipimas į lėktuvą, pakilimas, nusileidimas, avarija, atsitrenkimas į pastatą, kalbos keitimas, prijungtas pultelis,
grojamas kūrinys ir žaidimo laikas (pasiekus 5, 15, 30, 60, 120 min).

## Žemėlapiai (nemokami, be jokių raktų)

- Palydovo nuotraukos: Esri World Imagery
- Reljefas: AWS Terrain Tiles (Mapzen, Terrarium formatas)
- 3D pastatai ir miškai: OpenStreetMap duomenys per OpenFreeMap (be registracijos, be raktų, be užklausų ribų).
  Pastatų aukščiai ir sienų spalvos – iš OpenStreetMap, stogų spalvos – iš palydovo nuotraukos.
- Vietų paieška ir pavadinimai: OpenStreetMap Nominatim

Šios paslaugos nemokamos ir be registracijos, bet jas reikia naudoti protingai, pagal sąžiningo naudojimo taisykles
(asmeniniam žaidimui to visiškai pakanka).

## Valdymas

| Pėsčiomis | |
|---|---|
| W A S D | eiti |
| Shift | bėgti |
| Tarpas | šokti |
| E | sėsti į lėktuvą |
| L | atsikviesti lėktuvą |

| Lėktuvu | |
|---|---|
| W / S (arba + / −) | didinti / mažinti galią |
| ↓ / ↑ | nosis aukštyn / žemyn (meniu galima apversti) |
| ← / → | posvyris (lėktuvas suka) |
| A / D | posūkis vairu; ant žemės – vairavimas |
| Tarpas | stabdžiai ant žemės |
| E | išlipti (kai lėktuvas sustojęs ant žemės) |

| Xbox pultelis | |
|---|---|
| Kairė lazdelė | eiti (iki galo – bėgti); lėktuve: nuo savęs – nosis aukštyn, į save – žemyn, į šonus – posvyris į tą pusę |
| RT / LT | galia + / − (LT, kai galia 0, – stabdžiai) |
| LB / RB | posūkis vairu |
| Dešinė lazdelė | kamera |
| A | šokti |
| B | stabdžiai |
| X | vaizdas iš akių / kabinos |
| Y | sėsti į lėktuvą / išlipti |
| Kryžmė ↑ / ↓ | greičio daugiklis / grąžinti ×1 |
| View / Menu | atstatyti kamerą / meniu ir pauzė |

Pultelį prijunk prieš paleisdamas žaidimą arba paspausk bet kurį jo mygtuką, kai žaidimas atidarytas.

Pastatai ir medžiai rodomi apie 3–4 km aplink tave (grafika „Aukšta“), žemesnėje grafikoje – arčiau.
Pro sienas neprieisi, o lėktuvu atsitrenkus į pastatą bus avarija.

Kilimas: W (arba RT) iki ~100 km/h, tada ↓ (arba kairė lazdelė nuo savęs). Tūpimas: sumažink greitį, leiskis lėtai ir be didelio posvyrio.

| Visada | |
|---|---|
| Pelė (spustelėk ekraną), ratukas | apsidairyti, kameros atstumas |
| V | vaizdas iš akių / iš kabinos |
| C | atstatyti kamerą |
| T | greičio daugiklis ×1, ×5, ×20, ×60 (ilgoms kelionėms) |
| F | visas ekranas |
| P | pauzė (dar kartą P – tęsti) |
| Esc | meniu: vietų paieška, greitos kelionės, grafika (žaidimas tuo metu sustoja) |

## Kodo struktūra

- `Paleisti.bat`, `tools/serveris.ps1` – paleidimas per vietinį serverį
- `index.html`, `style.css` – sąsaja
- `game.js` – sudėtas žaidimas (sugeneruotas iš `src/`, jį ir atidaro naršyklė)
- `src/` – šaltinio kodas:
  - `buildings.js`, `worker.js` – 3D pastatai ir medžiai (kuriami atskiroje gijoje), susidūrimai su pastatais
  - `tiles.js` – plytelių pasaulis (reljefas, nuotraukos, detalumo lygiai, Žemės kreivumas, migla)
  - `plane.js` – lėktuvėlio modelis ir skrydžio fizika
  - `person.js` – žmogaus modelis ir ėjimas
  - `stats.js` – naudojimo statistika (Umami)
  - `music.js` – YouTube muzikos grotuvas ir kūrinių sąrašas
  - `i18n.js` – visi tekstai lietuvių ir anglų kalbomis
  - `sky.js`, `input.js`, `geo.js`, `main.js` – dangus, valdymas, koordinatės, žaidimo ciklas

Pakeitus kodą `src/` aplanke, `game.js` reikia perdaryti:

```
npm install
npm run build
```
