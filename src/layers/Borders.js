import * as THREE from 'three';
import { latLonToVector3 } from '../utils/geo.js';

/**
 * Country borders as line segments lying just above the surface. Long edges are
 * subdivided and slerped so they follow the sphere instead of cutting through it.
 * Borders behind the globe are hidden naturally by the Earth's depth buffer.
 */
const MAX_STEP_RAD = THREE.MathUtils.degToRad(2); // subdivide edges longer than ~2°

function pushArc(positions, a, b, radius) {
  const angle = a.angleTo(b);
  const steps = Math.max(1, Math.ceil(angle / MAX_STEP_RAD));
  const prev = new THREE.Vector3();
  const cur = new THREE.Vector3();
  for (let i = 0; i < steps; i++) {
    prev.copy(a).lerp(b, i / steps).normalize().multiplyScalar(radius);
    cur.copy(a).lerp(b, (i + 1) / steps).normalize().multiplyScalar(radius);
    positions.push(prev.x, prev.y, prev.z, cur.x, cur.y, cur.z);
  }
}

function addRing(positions, ring, radius) {
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  for (let i = 0; i < ring.length - 1; i++) {
    latLonToVector3(ring[i][1], ring[i][0], radius, a);
    latLonToVector3(ring[i + 1][1], ring[i + 1][0], radius, b);
    pushArc(positions, a.clone(), b.clone(), radius);
  }
}

export class Borders {
  constructor(geojson, radius = 1) {
    const positions = [];
    const r = radius * 1.0015;

    for (const feature of geojson.features) {
      const geom = feature.geometry;
      if (!geom) continue;
      if (geom.type === 'Polygon') {
        for (const ring of geom.coordinates) addRing(positions, ring, r);
      } else if (geom.type === 'MultiPolygon') {
        for (const poly of geom.coordinates) {
          for (const ring of poly) addRing(positions, ring, r);
        }
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(positions, 3)
    );

    this.material = new THREE.LineBasicMaterial({
      color: 0x6fa0d8,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });

    this.lines = new THREE.LineSegments(geometry, this.material);
    this.lines.name = 'borders';
    this.lines.renderOrder = 1;
  }

  setOpacity(o) {
    this.material.opacity = o * 0.5;
    this.lines.visible = o > 0.001;
  }
}
