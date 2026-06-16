# Orbital — interaktywny globus 3D

Realistyczna Ziemia w przeglądarce: rzeczywisty terminator z płynnym gradientem
zmierzchu (cywilny / nautyczny / astronomiczny), światła miast po nocnej stronie,
atmosfera, chmury, gwiazdy, strefy czasowe, wyszukiwarka miast, planer spotkań,
przewijanie czasu i planer spotkań. Czysty **Vite + Three.js**, mroczny i minimalistyczny.

![stack](https://img.shields.io/badge/Vite-5-646cff) ![three](https://img.shields.io/badge/Three.js-r161-000)

## Uruchomienie lokalne

Wymagany Node 18+ (testowane na Node 24).

```bash
cd earth-globe
npm install                       # three, tz-lookup, suncalc, luxon, vite
node scripts/build-cities.mjs     # generuje public/data/cities.json (raz)
npm run dev                       # serwer deweloperski → http://localhost:5173
```

> `cities.json` jest już w repo. Skrypt odpalasz tylko, gdy chcesz odświeżyć dane
> miast (wymaga dev-zależności `all-the-cities`).

Build produkcyjny:

```bash
npm run build    # generuje katalog dist/ (statyczny, gotowy do hostowania)
npm run preview  # podgląd builda lokalnie
```

`dist/` to czysto statyczne pliki — wrzucasz je na dowolny hosting (Netlify, Vercel,
GitHub Pages, S3). Dzięki `base: './'` działa też z podkatalogu.

## Sterowanie

- **Przeciągnij** (mysz/dotyk) — obrót globu w dowolną stronę, z bezwładnością.
- **Scroll / pinch** — zoom. Im bliżej, tym więcej szczegółów:
  - daleko → tylko glob i kontynenty,
  - bliżej → granice państw + nazwy krajów,
  - najbliżej → większe miasta.
- **Kliknięcie punktu** — panel z czasem lokalnym (tyka co sekundę), strefą
  czasową, współrzędnymi oraz wschodem/zachodem Słońca i złotą godziną. `Esc` zamyka.

## Funkcje i jak je włączyć

Cały interfejs jest domyślnie ukryty lub ledwo widoczny — ujawnia się na hover/klik.
Trzy dyskretne ikony w prawym górnym rogu (widoczne wyraźniej po najechaniu):

- **🔍 Szukaj** (ikona lupy lub klawisz `/`) — wpisz miasto albo kraj; po wybraniu
  glob płynnie obraca się i przybliża do lokalizacji. Podpowiedzi: kraje i duże
  miasta (nazwy PL) na górze, dalej offline-owy indeks ~24 000 miast (GeoNames).
- **📍 Przypięte** (ikona pinezki) — wysuwany z lewej panel zegarów przypiętych
  miast. Pin dodajesz przyciskiem „Przypnij lokalizację" w panelu. W panelu pinów
  przycisk **„Spotkanie"** włącza planer: cienkie paski dób pokazują wspólne
  „rozsądne godziny" (08–20 lokalnie) dla wszystkich stref + okno nakładania w UTC.
- **☰ Ustawienia** (ikona suwaków) — przełącznik **Auto-obrót** (spokojny dryf globu).
- **Suwak czasu** (dół ekranu, ledwo widoczny) — przewija dobę ±12 h; terminator,
  strefy zmierzchu i światła miast aktualizują się na żywo. Przycisk **„teraz"**
  wraca do czasu rzeczywistego.

## Jak to działa

### Terminator + gradient zmierzchu („teraz" lub przewinięty)
`src/globe/sun.js` liczy **subsolar point** z czasu symulowanego (`src/core/time.js`)
— domyślnie „teraz", a suwak czasu przesuwa go w obie strony. Kierunek do Słońca
trafia do shadera Ziemi (`src/globe/Earth.js`). Shader liczy **elewację Słońca** w
każdym punkcie (`asin(N·L)` w stopniach) i na jej podstawie buduje płynny gradient:
bezpośrednie światło gaśnie przy horyzoncie, a poniżej pojawiają się trzy realne
strefy zmierzchu — **cywilny** (~0…−6°, bursztyn), **nautyczny** (~−6…−12°, magenta)
i **astronomiczny** (~−12…−18°, indygo). **Światła miast** (nocna tekstura) zapalają
się dopiero za zmierzchem cywilnym, są ciepłe i nieprzepalone.

### Warstwy sceny
- **Ziemia** — `ShaderMaterial`: day/night mix, normal mapping (relief), specular
  sun-glint na oceanach, miękki rim dziennej atmosfery.
- **Atmosfera** — osobna powłoka, additive glow z fresnelem, ściemniana po stronie nocnej.
- **Chmury** — cienka, wolno obracająca się warstwa, jasna w dzień, gasnąca w nocy.
- **Gwiazdy** — proceduralny starfield (Points), subtelny, bez ciężkiej tekstury.

### Granice, etykiety, miasta
Granice i nazwy krajów pochodzą z **Natural Earth (1:110m)** — granice są łamane
po wielkim kole, by przylegały do kuli. Etykiety krajów i miast to elementy HTML
(`CSS2DRenderer`) — ostre w każdym zoomie, wygaszane przy krawędzi (limb) i zależnie
od poziomu przybliżenia.

### Strefy czasowe
Po kliknięciu raycaster zamienia trafienie na współrzędne (`src/utils/geo.js`),
`tz-lookup` zwraca strefę IANA dla punktu, a `Intl.DateTimeFormat` formatuje czas
lokalny i datę. Kraj rozpoznawany jest testem punkt-w-wielokącie (`src/utils/pip.js`).

## Struktura plików

```
earth-globe/
├─ index.html              # szkielet, HUD, ikony, panele, suwak czasu, loader
├─ vite.config.js
├─ scripts/build-cities.mjs   # generuje public/data/cities.json z all-the-cities
├─ public/
│  ├─ textures/            # day, night, clouds, normal, specular (2K JPG)
│  └─ data/
│     ├─ countries.geojson
│     └─ cities.json       # ~24 000 miast [nazwa, kraj, lat, lon, pop] (lazy)
└─ src/
   ├─ main.js              # bootstrap, pętla, interakcje, LOD, fly-to, menu
   ├─ style.css            # mroczny, minimalistyczny motyw (Inter)
   ├─ core/
   │  ├─ time.js           # centralny zegar symulowany (suwak czasu)
   │  └─ solar.js          # wschód/zachód/złota godzina (SunCalc + Luxon)
   ├─ globe/
   │  ├─ Earth.js          # shader: gradient zmierzchu + światła miast + relief
   │  ├─ Atmosphere.js     # poświata atmosfery
   │  ├─ Clouds.js         # warstwa chmur
   │  ├─ Starfield.js      # gwiazdy
   │  └─ sun.js            # subsolar point / kierunek Słońca
   ├─ layers/              # Borders, Labels, Cities, cities-data
   ├─ ui/
   │  ├─ InfoPanel.js      # czas lokalny + sunrise/sunset/złota godzina + pin
   │  ├─ Search.js         # wyszukiwarka miast/krajów
   │  ├─ Pins.js           # przypięte zegary + planer spotkań
   │  └─ TimeSlider.js     # suwak przewijania czasu
   └─ utils/
      ├─ geo.js            # lat/lon ↔ wektor 3D
      ├─ pip.js            # punkt-w-wielokącie (kraj)
      └─ cities.js         # lazy-loader + wyszukiwanie miast
```

## Wydajność
- Tekstury 2K, geometria o umiarkowanej gęstości, `pixelRatio` ograniczony do 2.
- Pętla renderowania zatrzymuje się, gdy karta jest w tle (oszczędza GPU).
- Cel: płynne 60 fps na desktopie i mobile.

Aby podbić jakość tekstur, podmień pliki w `public/textures/` na warianty 8K z tego
samego źródła (zalecane tylko na desktop — większe zużycie pamięci).

## Źródła i licencje
- **Tekstury Ziemi (day / night / clouds)** — [Solar System Scope](https://www.solarsystemscope.com/textures/),
  CC BY 4.0. Bazują na danych NASA Visible Earth / Blue Marble.
- **Normal / specular** — tekstury z przykładów Three.js (pochodne NASA Blue Marble, public domain).
- **Granice krajów** — [Natural Earth](https://www.naturalearthdata.com/) (1:110m), public domain.
- **Miasta** — [GeoNames](https://www.geonames.org/) (cities500) przez `all-the-cities`, CC BY 4.0.
- **Strefy czasowe** — [`tz-lookup`](https://www.npmjs.com/package/tz-lookup) + [Luxon](https://moment.github.io/luxon/).
- **Słońce / zmierzch / wschód-zachód** — [SunCalc](https://github.com/mourner/suncalc).
- **Font** — Inter (Google Fonts).
