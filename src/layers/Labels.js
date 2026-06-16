import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { latLonToVector3 } from '../utils/geo.js';

/**
 * Country name labels rendered as HTML (crisp at any zoom). Each label fades by
 * the global zoom factor and is culled as it rotates toward the limb / far side.
 */
export class Labels {
  constructor(geojson, radius = 1) {
    this.group = new THREE.Group();
    this.group.name = 'labels';
    this.items = [];

    const r = radius * 1.01;
    for (const feature of geojson.features) {
      const p = feature.properties;
      const name = p.NAME || p.ADMIN;
      if (!name) continue;

      const lat = p.LABEL_Y ?? p.label_y;
      const lon = p.LABEL_X ?? p.label_x;
      if (lat == null || lon == null) continue;

      const el = document.createElement('div');
      el.className = 'country-label';
      el.textContent = name;

      const obj = new CSS2DObject(el);
      obj.position.copy(latLonToVector3(lat, lon, r));
      this.group.add(obj);

      // Smaller / less important countries appear only when zoomed in further.
      const rank = p.LABELRANK ?? 5;
      this.items.push({ el, dir: obj.position.clone().normalize(), rank });
    }
  }

  /**
   * @param {number} zoom 0 (far) .. 1 (close)
   * @param {THREE.Vector3} camDir normalized direction from globe centre to camera
   */
  update(zoom, camDir) {
    for (const it of this.items) {
      const facing = it.dir.dot(camDir);
      const limb = THREE.MathUtils.smoothstep(facing, 0.12, 0.42);
      // Major countries (low rank) show earlier in the zoom range.
      const start = 0.42 + (it.rank - 1) * 0.06;
      const rankGate = THREE.MathUtils.smoothstep(zoom, start, start + 0.2);
      const o = limb * rankGate;
      it.el.style.opacity = o.toFixed(3);
      it.el.style.display = o < 0.02 ? 'none' : '';
    }
  }
}
