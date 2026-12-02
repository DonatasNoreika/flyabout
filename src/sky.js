// Dangus: sodri mėlyna, šviesus horizontas, ryški saulė su švytėjimu ir lėtai plaukiantys kamuoliniai debesys.
import * as THREE from 'three';

export class Sky {
  constructor(scene, sunDir) {
    this.uniforms = {
      zenith: { value: new THREE.Color(0x2a6fd6) },
      mid: { value: new THREE.Color(0x6fa8ea) },
      horizon: { value: new THREE.Color(0xcfe2f3) },
      sunDir: { value: sunDir.clone().normalize() },
      dip: { value: 0 },
      time: { value: 0 },
      camY: { value: 0 },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, side: THREE.BackSide, depthWrite: false, depthTest: false,
      vertexShader: /* glsl */`
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_Position = p.xyww;
        }`,
      fragmentShader: /* glsl */`
        #include <common>
        uniform vec3 zenith, mid, horizon, sunDir;
        uniform float dip, time, camY;
        varying vec3 vDir;
        float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vnoise(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y);
        }
        float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
        void main() {
          vec3 d = normalize(vDir);
          float y = d.y + dip;
          // Spalvų perėjimas: horizontas -> vidurys -> zenitas
          float t = clamp(y, 0.0, 1.0);
          vec3 c = mix(horizon, mid, smoothstep(0.0, 0.18, t));
          c = mix(c, zenith, smoothstep(0.18, 0.75, t));
          // Saulė: diskas, karūna ir šiltas švytėjimas aplink
          float s = max(dot(d, sunDir), 0.0);
          vec3 sunCol = vec3(1.0, 0.93, 0.78);
          c += sunCol * (smoothstep(0.99955, 0.99975, s) * 8.0 + pow(s, 260.0) * 1.2 + pow(s, 18.0) * 0.22 + pow(s, 4.0) * 0.06);
          // Debesys (plokštuma ~2 km aukštyje, juda pavėjui)
          if (y > 0.0) {
            vec2 uv = d.xz / (y + 0.06) * 1.6 + vec2(time * 0.006, time * 0.002);
            float n = fbm(uv);
            float cover = smoothstep(0.52, 0.78, n);
            float edge = smoothstep(0.0, 0.12, y);           // prie horizonto – plonėja
            cover *= edge * (camY > 2600.0 ? 0.35 : 1.0);
            float lit = 0.82 + 0.18 * clamp(dot(normalize(vec3(d.x, 0.3, d.z)), sunDir) * 0.5 + 0.5, 0.0, 1.0);
            vec3 cloud = mix(vec3(0.78, 0.82, 0.9), vec3(1.0), smoothstep(0.55, 0.9, n)) * lit;
            cloud += sunCol * pow(s, 8.0) * 0.35;               // saulės apšviesti kraštai
            c = mix(c, cloud, cover * 0.92);
          }
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 24), mat);
    this.mesh.renderOrder = -10; this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }
  setSun(dir) { this.uniforms.sunDir.value.copy(dir).normalize(); }
  update(camera, alt, dt) {
    this.mesh.position.copy(camera.position);
    this.uniforms.time.value += dt;
    this.uniforms.camY.value = alt;
    // Kylant aukščiau horizontas nusileidžia (Žemės kreivumas)
    this.uniforms.dip.value = Math.acos(Math.min(1, 6371000 / (6371000 + Math.max(0, alt))));
  }
}
