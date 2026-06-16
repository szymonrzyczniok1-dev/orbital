import * as THREE from 'three';

/**
 * A thin, slowly rotating cloud shell. Clouds are bright on the day side and
 * fade into darkness across the terminator so they respect the same lighting as
 * the surface.
 */

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldNormal;

  void main() {
    vUv = uv;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D cloudTexture;
  uniform vec3 sunDirection;
  uniform float opacity;

  varying vec2 vUv;
  varying vec3 vWorldNormal;

  void main() {
    float density = texture2D(cloudTexture, vUv).r;
    float light = dot(normalize(vWorldNormal), sunDirection);
    float day = smoothstep(-0.15, 0.35, light);

    float shade = 0.05 + 0.95 * day;
    float alpha = density * shade * opacity;
    if (alpha < 0.01) discard;

    gl_FragColor = vec4(vec3(shade), alpha);
  }
`;

export class Clouds {
  constructor(texture, radius = 1) {
    const geometry = new THREE.SphereGeometry(radius * 1.006, 80, 56);
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        cloudTexture: { value: texture },
        sunDirection: { value: new THREE.Vector3(1, 0, 0) },
        opacity: { value: 0.9 },
      },
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.name = 'clouds';
  }

  setSunDirection(dir) {
    this.material.uniforms.sunDirection.value.copy(dir);
  }

  update(dt) {
    // A gentle drift — about one rotation every ~12 minutes.
    this.mesh.rotation.y += dt * 0.0085;
  }
}
