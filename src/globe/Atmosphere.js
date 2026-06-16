import * as THREE from 'three';

/**
 * Soft outer atmospheric halo. A slightly larger sphere rendered on its back
 * faces with additive blending; a fresnel falloff concentrates the glow at the
 * limb and the Sun direction keeps the night side dim.
 */

const vertexShader = /* glsl */ `
  varying vec3 vNormalView;
  varying vec3 vWorldNormal;

  void main() {
    vNormalView = normalize(normalMatrix * normal);
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 glowColor;
  uniform vec3 sunDirection;
  uniform float intensity;

  varying vec3 vNormalView;
  varying vec3 vWorldNormal;

  void main() {
    // View-space normal vs. camera axis -> peaks at the limb, regardless of orbit.
    float rim = pow(max(0.0, 0.62 - dot(vNormalView, vec3(0.0, 0.0, 1.0))), 3.2);
    // Glow only on the sunlit limb, fading to near-nothing by the terminator so
    // it never piles up where the terminator meets the limb (the "horns").
    float day = smoothstep(0.0, 0.45, dot(normalize(vWorldNormal), sunDirection));
    float a = rim * intensity * mix(0.04, 1.0, day);
    gl_FragColor = vec4(glowColor * a, a);
  }
`;

export class Atmosphere {
  constructor(radius = 1) {
    const geometry = new THREE.SphereGeometry(radius * 1.18, 64, 48);
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        glowColor: { value: new THREE.Color(0x3a7bff) },
        sunDirection: { value: new THREE.Vector3(1, 0, 0) },
        intensity: { value: 1.0 },
      },
      vertexShader,
      fragmentShader,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.name = 'atmosphere';
  }

  setSunDirection(dir) {
    this.material.uniforms.sunDirection.value.copy(dir);
  }
}
