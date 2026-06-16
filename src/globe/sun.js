import * as THREE from 'three';
import { latLonToVector3, DEG2RAD } from '../utils/geo.js';

/**
 * Compute the sub-solar point — the latitude/longitude where the Sun is exactly
 * overhead — for a given instant (UTC). The terminator (day/night line) is the
 * great circle 90° away from this point.
 *
 * Uses the low-precision NOAA / Astronomical Almanac formulae (accurate to a few
 * arc-minutes, far more than enough for a visual globe).
 *
 * @param {Date} date
 * @returns {{ lat: number, lon: number }} degrees
 */
export function subsolarPoint(date = new Date()) {
  // Julian day and days since the J2000.0 epoch.
  const jd = date.getTime() / 86400000 + 2440587.5;
  const n = jd - 2451545.0;

  const L = (280.46 + 0.9856474 * n) % 360; // mean longitude of the Sun
  const g = ((357.528 + 0.9856003 * n) % 360) * DEG2RAD; // mean anomaly

  // Ecliptic longitude with the two largest periodic corrections.
  const lambda = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * DEG2RAD;
  const epsilon = (23.439 - 0.0000004 * n) * DEG2RAD; // obliquity of the ecliptic

  // Declination = sub-solar latitude.
  const lat = Math.asin(Math.sin(epsilon) * Math.sin(lambda)) / DEG2RAD;

  // Right ascension and Greenwich Mean Sidereal Time give the sub-solar longitude.
  const alpha =
    Math.atan2(Math.cos(epsilon) * Math.sin(lambda), Math.cos(lambda)) / DEG2RAD;
  const gmst = (280.46061837 + 360.98564736629 * n) % 360;

  let lon = alpha - gmst;
  lon = ((lon + 180) % 360 + 360) % 360 - 180; // normalize to [-180, 180]

  return { lat, lon };
}

/**
 * Unit direction (in scene space) pointing from the Earth's centre toward the Sun
 * for the given time. This is fed to the Earth shader (terminator) and used to
 * position the directional light that shades the clouds.
 */
export function sunDirection(date = new Date(), target = new THREE.Vector3()) {
  const { lat, lon } = subsolarPoint(date);
  return latLonToVector3(lat, lon, 1, target).normalize();
}
