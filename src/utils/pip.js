/**
 * Lightweight point-in-polygon country lookup. Built once from the GeoJSON; a
 * click's lat/lon is tested (with a bounding-box pre-filter) against country
 * polygons to resolve which country was hit.
 */

function ringContains(lon, lat, ring) {
  // Ray-casting / even-odd rule in lon/lat space.
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect =
      yi > lat !== yj > lat &&
      lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function polygonContains(lon, lat, rings) {
  // rings[0] is the outer ring; the rest are holes.
  if (!ringContains(lon, lat, rings[0])) return false;
  for (let i = 1; i < rings.length; i++) {
    if (ringContains(lon, lat, rings[i])) return false;
  }
  return true;
}

function computeBBox(polys) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const rings of polys) {
    for (const [x, y] of rings[0]) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  return [minX, minY, maxX, maxY];
}

export class CountryIndex {
  constructor(geojson) {
    this.entries = [];
    for (const feature of geojson.features) {
      const geom = feature.geometry;
      if (!geom) continue;

      let polys; // normalized to an array of polygons, each = array of rings
      if (geom.type === 'Polygon') polys = [geom.coordinates];
      else if (geom.type === 'MultiPolygon') polys = geom.coordinates;
      else continue;

      const p = feature.properties;
      this.entries.push({
        name: p.NAME || p.ADMIN || '—',
        region: p.SUBREGION || p.CONTINENT || p.REGION_UN || '',
        polys,
        bbox: feature.bbox || computeBBox(polys),
      });
    }
  }

  /** @returns {{name:string, region:string} | null} */
  find(lat, lon) {
    for (const e of this.entries) {
      const [minX, minY, maxX, maxY] = e.bbox;
      if (lon < minX || lon > maxX || lat < minY || lat > maxY) continue;
      for (const rings of e.polys) {
        if (polygonContains(lon, lat, rings)) {
          return { name: e.name, region: e.region };
        }
      }
    }
    return null;
  }
}
