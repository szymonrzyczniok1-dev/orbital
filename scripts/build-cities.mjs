/**
 * Build a compact, offline city index for the search box from the `all-the-cities`
 * dataset (GeoNames cities500). Run once at dev time:
 *
 *   node scripts/build-cities.mjs
 *
 * Output: public/data/cities.json — an array of [name, countryISO2, lat, lon, pop]
 * tuples, filtered by population and sorted descending so suggestions favour the
 * largest matches. Kept off the main bundle and fetched lazily on first search.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import all from 'all-the-cities';

const MIN_POP = 15000;

const cities = (all.default || all)
  .filter((c) => c.population >= MIN_POP)
  .sort((a, b) => b.population - a.population)
  .map((c) => [
    c.name,
    c.country,
    Math.round(c.loc.coordinates[1] * 1e4) / 1e4, // lat
    Math.round(c.loc.coordinates[0] * 1e4) / 1e4, // lon
    c.population,
  ]);

const outDir = resolve(dirname(fileURLToPath(import.meta.url)), '../public/data');
mkdirSync(outDir, { recursive: true });
const outPath = resolve(outDir, 'cities.json');
writeFileSync(outPath, JSON.stringify(cities));

console.log(`Wrote ${cities.length} cities to ${outPath}`);
