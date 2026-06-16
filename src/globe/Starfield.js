import * as THREE from 'three';

/**
 * A subtle procedural starfield: a few thousand points scattered on a distant
 * shell, mostly dim, with a faint blue/warm colour scatter. No texture download,
 * full control over how loud it is (kept deliberately quiet).
 */
function makeStarSprite() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.5)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class Starfield {
  constructor({ count = 4500, radius = 90 } = {}) {
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);

    const color = new THREE.Color();
    for (let i = 0; i < count; i++) {
      // Even distribution on a sphere.
      const u = Math.random();
      const v = Math.random();
      const theta = 2 * Math.PI * u;
      const phi = Math.acos(2 * v - 1);
      const r = radius * (0.85 + Math.random() * 0.15);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      // Mostly white, a few cool/warm tints, kept low in brightness.
      const t = Math.random();
      const hue = t < 0.12 ? 0.58 : t > 0.92 ? 0.08 : 0.6;
      const sat = t < 0.12 || t > 0.92 ? 0.4 : 0.05;
      const lum = 0.5 + Math.random() * 0.45;
      color.setHSL(hue, sat, lum);
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;

      sizes[i] = Math.random() < 0.04 ? 1.6 + Math.random() * 1.2 : 0.5 + Math.random() * 0.7;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

    const material = new THREE.PointsMaterial({
      size: 0.5,
      map: makeStarSprite(),
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });

    this.points = new THREE.Points(geometry, material);
    this.points.name = 'starfield';
    this.points.matrixAutoUpdate = false; // static, never moves
  }

  update(dt) {
    // Almost imperceptible drift to keep the sky alive.
    this.points.rotation.y += dt * 0.0008;
    this.points.updateMatrix();
  }
}
