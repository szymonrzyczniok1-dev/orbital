import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { latLonToVector3 } from '../utils/geo.js';
import { CITIES } from './cities-data.js';

/**
 * Major-city markers (a small glowing dot + name). They reveal only at the
 * closest zoom levels and are limb-culled like the country labels.
 */
export class Cities {
  constructor(radius = 1) {
    this.group = new THREE.Group();
    this.group.name = 'cities';
    this.items = [];

    const r = radius * 1.012;
    for (const c of CITIES) {
      const el = document.createElement('div');
      el.className = 'city-label';
      el.textContent = c.name;

      const obj = new CSS2DObject(el);
      obj.position.copy(latLonToVector3(c.lat, c.lon, r));
      this.group.add(obj);

      this.items.push({ el, dir: obj.position.clone().normalize() });
    }
  }

  /** @param {number} zoom 0..1, @param {THREE.Vector3} camDir centre->camera */
  update(zoom, camDir) {
    // Cities only fade in over the upper part of the zoom range.
    const gate = THREE.MathUtils.smoothstep(zoom, 0.72, 0.92);
    for (const it of this.items) {
      const facing = it.dir.dot(camDir);
      const limb = THREE.MathUtils.smoothstep(facing, 0.3, 0.55);
      const o = limb * gate;
      it.el.style.opacity = o.toFixed(3);
      it.el.style.display = o < 0.02 ? 'none' : '';
    }
  }
}
