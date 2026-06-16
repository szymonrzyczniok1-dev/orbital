import * as THREE from 'three';

/**
 * The Earth sphere. A custom ShaderMaterial blends a day and a night texture
 * across the terminator using the real Sun direction, adds a specular sun-glint
 * on the oceans, normal-mapped surface relief and a thin day-side atmosphere rim.
 */

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPosition;

  void main() {
    vUv = uv;
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPosition.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;

  uniform sampler2D dayTexture;
  uniform sampler2D nightTexture;
  uniform sampler2D specularMap;
  uniform sampler2D normalMap;
  uniform vec3 sunDirection;   // world space, normalized
  uniform float normalScale;
  uniform float nightIntensity;
  uniform float twilightStrength;

  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPosition;

  const float RAD = 57.2957795; // degrees per radian

  // Normal mapping without precomputed tangents (Schüler / "perturbNormal2Arb").
  vec3 perturbNormal(vec3 worldPos, vec3 surfNormal, vec2 uv, vec3 mapN) {
    vec3 q0 = dFdx(worldPos);
    vec3 q1 = dFdy(worldPos);
    vec2 st0 = dFdx(uv);
    vec2 st1 = dFdy(uv);
    vec3 N = surfNormal;
    vec3 T = normalize(q0 * st1.t - q1 * st0.t);
    vec3 B = -normalize(cross(N, T));
    mat3 tsn = mat3(T, B, N);
    return normalize(tsn * mapN);
  }

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 L = normalize(sunDirection);
    vec3 V = normalize(cameraPosition - vWorldPosition);

    // Perturbed normal for relief in the specular / fine shading only.
    vec3 mapN = texture2D(normalMap, vUv).xyz * 2.0 - 1.0;
    mapN.xy *= normalScale;
    vec3 Np = perturbNormal(vWorldPosition, N, vUv, mapN);

    // --- Sun elevation at this point (drives everything below) -----------
    // dot(N, L) = sin(elevation); convert to degrees so the real twilight
    // thresholds (-6 civil, -12 nautical, -18 astronomical) apply directly.
    float lambert = dot(N, L);
    float elev = asin(clamp(lambert, -1.0, 1.0)) * RAD;

    vec3 dayColor = texture2D(dayTexture, vUv).rgb;
    vec3 nightColor = texture2D(nightTexture, vUv).rgb;

    // Subtle surface relief: bounded local deviation of the bumped normal.
    float bump = clamp(dot(Np, L) - lambert, -0.3, 0.3);
    dayColor *= 1.0 + bump * 0.5;

    // Directly-lit surface: fades out right around the horizon (no direct
    // sunlight below it — the twilight glow takes over from there).
    float dayMix = smoothstep(-1.0, 3.0, elev);
    vec3 color = dayColor * dayMix;

    // Faint earthshine so the unlit surface isn't pure black.
    color += nightColor * 0.015 * (1.0 - dayMix);

    // --- City lights: present at night, fading out smoothly toward day ---
    float nightMask = 1.0 - smoothstep(-10.0, -3.0, elev);
    vec3 lights = nightColor * nightIntensity * nightMask;
    color += lights * vec3(1.0, 0.92, 0.78);

    // --- Twilight: a thin band just inside the night side ----------------
    // Presence fades in right below the horizon and is gone by mid-twilight,
    // so it stays a narrow ribbon, not a wedge. Colour and brightness shift
    // from a toned-down warm at the day line, through muted violet, to navy
    // before reaching the black of deep night.
    float tw = smoothstep(0.0, -2.0, elev) * (1.0 - smoothstep(-3.0, -11.0, elev));
    vec3 warm = vec3(0.78, 0.45, 0.28);
    vec3 violet = vec3(0.24, 0.18, 0.38);
    vec3 navy = vec3(0.04, 0.06, 0.16);
    float wWarm = smoothstep(-4.0, -0.5, elev);  // warm vs. violet
    float wMid = smoothstep(-11.0, -4.0, elev);  // (warm/violet) vs. navy
    vec3 twColor = mix(navy, mix(violet, warm, wWarm), wMid);
    color += twColor * tw * twilightStrength;

    // --- Ocean specular sun-glint (day side only) ------------------------
    float ocean = texture2D(specularMap, vUv).r; // white over water
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(Np, H), 0.0), 120.0) * ocean * dayMix;
    color += vec3(0.7, 0.8, 1.0) * spec * 0.4;

    // --- Day-side atmospheric rim (Rayleigh-ish scatter) ----------------
    // Confined to the clearly-lit side so it doesn't add a limb glow across the
    // terminator (which read as bright "horns" near the poles).
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);
    float rim = fresnel * smoothstep(0.08, 0.45, lambert);
    color += vec3(0.30, 0.52, 0.95) * rim * 0.5;

    gl_FragColor = vec4(color, 1.0);
  }
`;

export class Earth {
  constructor(textures, radius = 1) {
    const geometry = new THREE.SphereGeometry(radius, 96, 64);

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        dayTexture: { value: textures.day },
        nightTexture: { value: textures.night },
        specularMap: { value: textures.specular },
        normalMap: { value: textures.normal },
        sunDirection: { value: new THREE.Vector3(1, 0, 0) },
        normalScale: { value: 0.85 },
        nightIntensity: { value: 1.2 },
        twilightStrength: { value: 0.3 },
      },
      vertexShader,
      fragmentShader,
    });

    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.name = 'earth';
  }

  /** @param {THREE.Vector3} dir normalized world-space direction toward the Sun */
  setSunDirection(dir) {
    this.material.uniforms.sunDirection.value.copy(dir);
  }
}
