/**
 * Lazy access to the offline city index (public/data/cities.json), a compact
 * array of [name, countryISO2, lat, lon, population] tuples sorted by population.
 * Loaded on first search so it never weighs down initial start-up.
 */
let cache = null;
let loading = null;

export function loadCities() {
  if (cache) return Promise.resolve(cache);
  if (!loading) {
    loading = fetch('data/cities.json')
      .then((r) => r.json())
      .then((data) => {
        cache = data;
        return data;
      })
      .catch(() => {
        loading = null;
        return [];
      });
  }
  return loading;
}

/**
 * Prefix-first search. Because the list is population-sorted, the first matches
 * encountered are already the most significant cities.
 */
export function searchCities(list, query, limit = 7) {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];

  const starts = [];
  const contains = [];
  for (let i = 0; i < list.length; i++) {
    const name = list[i][0].toLowerCase();
    if (name.startsWith(q)) {
      starts.push(list[i]);
      if (starts.length >= limit) break;
    } else if (contains.length < limit && name.includes(q)) {
      contains.push(list[i]);
    }
  }
  return starts.concat(contains).slice(0, limit);
}
