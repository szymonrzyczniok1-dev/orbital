import * as THREE from 'three';

export const DEG2RAD = Math.PI / 180;
export const RAD2DEG = 180 / Math.PI;

/**
 * Convert geographic coordinates to a position on a sphere.
 *
 * The mapping is matched exactly to an equirectangular Earth texture applied to
 * a default THREE.SphereGeometry, so anything we place with this function
 * (borders, labels, cities, the Sun) lines up with the texture, and the inverse
 * function recovers the same coordinates from a clicked point.
 *
 *   u = (lon + 180) / 360   (texture left edge = 180°W, right edge = 180°E)
 *   v = (90 - lat) / 180    (texture top row    = 90°N)
 *
 * @param {number} lat  latitude  in degrees (-90..90)
 * @param {number} lon  longitude in degrees (-180..180)
 * @param {number} radius
 * @param {THREE.Vector3} [target]
 */
export function latLonToVector3(lat, lon, radius = 1, target = new THREE.Vector3()) {
  const phi = (lon + 180) * DEG2RAD; // around Y
  const theta = (90 - lat) * DEG2RAD; // from north pole
  const sinTheta = Math.sin(theta);
  return target.set(
    -radius * Math.cos(phi) * sinTheta,
    radius * Math.cos(theta),
    radius * Math.sin(phi) * sinTheta
  );
}

/**
 * Inverse of {@link latLonToVector3}. Given a point (any radius) returns lat/lon
 * in degrees. Used to turn a raycast hit back into geographic coordinates.
 */
export function vector3ToLatLon(v) {
  const r = v.length() || 1;
  const lat = Math.asin(THREE.MathUtils.clamp(v.y / r, -1, 1)) * RAD2DEG;
  let lon = Math.atan2(v.z, -v.x) * RAD2DEG - 180;
  lon = ((lon + 180) % 360 + 360) % 360 - 180; // normalize to [-180, 180]
  return { lat, lon };
}
