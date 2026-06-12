// ============================================================
// CRAFTED.CC — GLSL
// One master fragment shader paints the whole journey:
// forest floor → canopy → aurora → nebula → low Earth orbit.
// Driven by uProgress (page scroll, smoothed).
// ============================================================

export const bgVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.9999, 1.0);
  }
`;

export const bgFragment = /* glsl */ `
  precision highp float;

  varying vec2 vUv;
  uniform float uTime;
  uniform float uProgress;
  uniform vec2  uRes;
  uniform vec2  uMouse;

  // ---------- noise toolkit ----------
  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 345.45));
    p += dot(p, p + 34.345);
    return fract(p.x * p.y);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * vnoise(p);
      p = p * 2.03 + vec2(13.7, 7.3);
      a *= 0.5;
    }
    return v;
  }

  // ---------- conifer treeline silhouette ----------
  float treeline(float x, float seed) {
    float ridge = fbm(vec2(x * 0.45, seed)) * 0.16;
    float cx = x * 7.5;
    float cell = floor(cx);
    float fx = fract(cx);
    float tri = 1.0 - abs(fx - 0.5) * 2.0;
    float th = hash(vec2(cell, seed));
    float cluster = smoothstep(0.18, 0.72, fbm(vec2(x * 1.1, seed * 3.1)));
    float spikes = pow(tri, 1.7) * (0.06 + 0.30 * th) * cluster;
    return ridge + spikes;
  }

  // ---------- hash starfield ----------
  float stars(vec2 suv, float density, float t, float seed) {
    vec2 g = suv * density;
    vec2 id = floor(g);
    vec2 f = fract(g) - 0.5;
    float h = hash(id + seed);
    float on = step(0.91, h);
    vec2 offs = vec2(hash(id + seed + 1.3), hash(id + seed + 2.7)) - 0.5;
    float d = length(f - offs * 0.8);
    float tw = 0.55 + 0.45 * sin(t * (0.8 + h * 2.6) + h * 43.0);
    return on * smoothstep(0.10 + h * 0.04, 0.0, d) * tw;
  }

  void main() {
    float aspect = uRes.x / uRes.y;
    vec2 uv = vUv;
    vec2 suv = vec2((uv.x - 0.5) * aspect + 0.5, uv.y);
    vec2 muv = uv + uMouse * 0.012;
    float p = uProgress;
    float t = uTime;

    // ---------- phase weights ----------
    float pForest = 1.0 - smoothstep(0.16, 0.42, p);
    float pAurora = smoothstep(0.28, 0.44, p) * (1.0 - smoothstep(0.54, 0.68, p));
    float pSpace  = smoothstep(0.40, 0.64, p);
    float pOrbit  = smoothstep(0.76, 0.93, p);

    // ---------- sky gradient ----------
    vec3 forestBot = vec3(0.024, 0.066, 0.044);
    vec3 forestTop = vec3(0.030, 0.092, 0.110);
    vec3 midBot    = vec3(0.026, 0.052, 0.094);
    vec3 midTop    = vec3(0.012, 0.022, 0.052);
    vec3 spaceBot  = vec3(0.008, 0.012, 0.026);
    vec3 spaceTop  = vec3(0.004, 0.005, 0.012);

    float midW = smoothstep(0.18, 0.45, p) * (1.0 - smoothstep(0.5, 0.75, p));
    vec3 botCol = mix(forestBot, spaceBot, smoothstep(0.2, 0.7, p));
    vec3 topCol = mix(forestTop, spaceTop, smoothstep(0.2, 0.7, p));
    botCol = mix(botCol, midBot, midW);
    topCol = mix(topCol, midTop, midW);
    vec3 col = mix(botCol, topCol, pow(uv.y, 0.85));

    // dusk horizon band during the climb
    float duskBand = exp(-pow((uv.y - 0.22) * 5.5, 2.0));
    col += vec3(0.55, 0.26, 0.12) * duskBand * midW * 0.16;

    // ---------- moon (forest + climb) ----------
    {
      vec2 m = vec2(0.5 + (0.76 - 0.5) * aspect, 0.78);
      m += uMouse * 0.02;
      float md = length(vec2(suv.x, suv.y + p * 0.9) - m);
      float moonFade = 1.0 - smoothstep(0.35, 0.55, p);
      float disc = smoothstep(0.046, 0.041, md);
      float halo = exp(-md * 7.0) * 0.38;
      vec3 moonCol = vec3(0.86, 0.92, 0.90);
      col += moonCol * (disc * 0.85 + halo) * moonFade;
    }

    // ---------- stars (shader layer, far field) ----------
    {
      float starVis = smoothstep(0.10, 0.45, p) * 0.65 + smoothstep(0.5, 0.75, p) * 0.35;
      starVis *= 0.35 + 0.65 * smoothstep(0.25, 0.75, uv.y + p * 0.5);
      vec2 drift = vec2(0.0, p * 0.35);
      float s = stars(suv + drift, 38.0, t, 0.0) * 0.8
              + stars(suv * 1.7 + drift * 1.4 + 3.7, 52.0, t, 11.0) * 0.5;
      col += vec3(0.85, 0.92, 1.0) * s * starVis;
    }

    // ---------- milky way band ----------
    {
      vec2 r = suv - vec2(0.5, 0.5);
      float ca = cos(-0.55); float sa = sin(-0.55);
      vec2 rr = vec2(r.x * ca - r.y * sa, r.x * sa + r.y * ca);
      float band = exp(-pow(rr.y / 0.16, 2.0));
      float wisp = fbm(rr * vec2(2.4, 9.0) + vec2(t * 0.008, 0.0));
      col += vec3(0.62, 0.70, 0.86) * band * wisp * wisp * pSpace * 0.30;
    }

    // ---------- nebula ----------
    {
      vec2 q = suv * 1.6 + vec2(0.0, p * 0.6);
      float warp = fbm(q + t * 0.015);
      float n = fbm(q * 1.4 + warp * 1.5 + 31.7);
      float mask = smoothstep(0.48, 0.85, n);
      vec3 nebA = vec3(0.18, 0.07, 0.30);
      vec3 nebB = vec3(0.04, 0.22, 0.27);
      vec3 neb = mix(nebA, nebB, fbm(q * 0.7 + 9.1));
      col += neb * mask * pSpace * 0.55;
    }

    // ---------- aurora (the green flash between worlds) ----------
    {
      float wave = fbm(vec2(suv.x * 1.8 + t * 0.045, t * 0.02));
      float center = 0.58 + 0.22 * (wave - 0.5);
      float curtain = exp(-pow((uv.y - center) * 5.0, 2.0));
      float fil = fbm(vec2(suv.x * 7.0 - t * 0.05, uv.y * 2.0));
      float a = curtain * (0.35 + 0.65 * fil);
      col += vec3(0.10, 0.85, 0.48) * a * pAurora * 0.34;
      col += vec3(0.30, 0.25, 0.62) * a * a * pAurora * 0.22;
    }

    // ---------- god rays (forest) ----------
    {
      vec2 ro = vec2(0.5 + 0.28 * aspect, 1.12);
      vec2 rd = vec2(suv.x, uv.y) - ro;
      float ang = atan(rd.y, rd.x);
      float beam = pow(max(0.0, sin(ang * 9.0 + 1.4)), 16.0)
                 + pow(max(0.0, sin(ang * 5.0 - 0.7)), 22.0) * 0.7;
      float flicker = 0.55 + 0.45 * vnoise(vec2(ang * 7.0, t * 0.14));
      float fall = exp(-length(rd) * 1.15);
      col += vec3(0.55, 0.75, 0.52) * beam * fall * flicker * pForest * 0.14;
    }

    // ---------- treeline layers, far → near ----------
    for (int i = 4; i >= 0; i--) {
      float fi = float(i);
      float depth = fi / 4.0;                       // 1 far, 0 near
      float seed = 7.0 + fi * 13.37;
      float lift = (1.9 - depth * 1.15);
      float yy = uv.y + p * lift * 1.85;            // ascend: layers slide down
      float px = muv.x * (1.0 + (1.0 - depth) * 0.6) + uMouse.x * 0.02 * (1.0 - depth);
      float h = 0.085 + (1.0 - depth) * 0.16 + treeline(px * (1.1 + depth * 0.5), seed);
      float edge = 0.0035 + depth * 0.004;
      float mask = 1.0 - smoothstep(h - edge, h + edge, yy);
      vec3 treeCol = mix(vec3(0.010, 0.026, 0.020), col, depth * 0.62);
      // faint accent rim along the canopy edge
      float rim = smoothstep(h - 0.02, h, yy) * mask;
      treeCol += vec3(0.10, 0.30, 0.20) * rim * (1.0 - depth) * 0.35;
      col = mix(col, treeCol, mask);
    }

    // ---------- ground mist ----------
    {
      float mist = fbm(vec2(suv.x * 2.1 + t * 0.022, uv.y * 4.5 - t * 0.012));
      float mm = exp(-pow((uv.y - 0.16 + p * 0.8) * 4.6, 2.0));
      col = mix(col, vec3(0.10, 0.16, 0.15), mist * mm * pForest * 0.45);
    }

    // ---------- Earth limb (orbit finale) ----------
    {
      vec2 c = vec2(0.5, -1.42 + (1.0 - pOrbit) * -0.4);
      float d = length(vec2(suv.x - c.x, uv.y - c.y));
      float R = 1.62;
      float rim = exp(-abs(d - R) * 46.0);
      float atmo = exp(-max(d - R, 0.0) * 5.5);
      float body = smoothstep(R + 0.002, R - 0.03, d);
      vec3 limbCol = vec3(0.35, 0.75, 0.95);
      col = mix(col, vec3(0.006, 0.016, 0.030), body * pOrbit * 0.92);
      col += limbCol * rim * pOrbit * 0.85;
      col += vec3(0.10, 0.30, 0.55) * atmo * (1.0 - body) * pOrbit * 0.22;
      // city-light shimmer on the dark side
      float city = stars(vec2(suv.x * 2.0, d * 3.0), 60.0, t * 0.4, 5.0);
      col += vec3(0.95, 0.75, 0.40) * city * body * pOrbit * 0.18;
    }

    // ---------- finishing: vignette + grain ----------
    float vig = smoothstep(1.35, 0.42, length(uv - 0.5) * 1.65);
    col *= mix(0.62, 1.0, vig);
    float grain = (hash(uv * uRes * 0.75 + fract(t) * 113.0) - 0.5) * 0.045;
    col += grain;

    gl_FragColor = vec4(col, 1.0);
  }
`;

// ---------- soft round particle (fireflies / dust) ----------
export const driftVertex = /* glsl */ `
  attribute float aSeed;
  attribute float aScale;
  uniform float uTime;
  uniform float uSize;
  uniform float uDrift;
  varying float vSeed;
  void main() {
    vSeed = aSeed;
    vec3 pos = position;
    float t = uTime * uDrift + aSeed * 43.0;
    pos.x += sin(t * 0.9) * 0.55 + sin(t * 0.37) * 0.3;
    pos.y += sin(t * 0.66 + 1.3) * 0.45;
    pos.z += cos(t * 0.51) * 0.4;
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = uSize * aScale * (190.0 / -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;

export const fireflyFragment = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uOpacity;
  varying float vSeed;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    float a = pow(smoothstep(0.5, 0.0, d), 2.4);
    float pulse = 0.4 + 0.6 * pow(0.5 + 0.5 * sin(uTime * (0.7 + vSeed * 1.8) + vSeed * 50.0), 2.0);
    vec3 col = mix(vec3(1.0, 0.82, 0.42), vec3(0.72, 1.0, 0.55), fract(vSeed * 7.31));
    gl_FragColor = vec4(col, a * pulse * uOpacity);
  }
`;

export const dustFragment = /* glsl */ `
  precision highp float;
  uniform float uOpacity;
  varying float vSeed;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    float a = pow(smoothstep(0.5, 0.0, d), 1.8);
    vec3 col = vec3(0.72, 0.82, 0.80);
    gl_FragColor = vec4(col, a * uOpacity * (0.3 + 0.7 * fract(vSeed * 3.7)));
  }
`;

// ---------- 3D starfield ----------
export const starVertex = /* glsl */ `
  attribute float aSeed;
  attribute float aScale;
  uniform float uSize;
  varying float vSeed;
  void main() {
    vSeed = aSeed;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = uSize * aScale * (190.0 / -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;

export const starFragment = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uOpacity;
  varying float vSeed;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    float a = pow(smoothstep(0.5, 0.0, d), 3.0);
    float tw = 0.55 + 0.45 * sin(uTime * (0.6 + vSeed * 2.4) + vSeed * 80.0);
    vec3 col = mix(vec3(0.80, 0.88, 1.0), vec3(1.0, 0.92, 0.78), step(0.82, fract(vSeed * 5.13)));
    gl_FragColor = vec4(col, a * tw * uOpacity);
  }
`;

// ---------- radial glow sprite (sun / orbiting bodies) ----------
export const glowVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const glowFragment = /* glsl */ `
  precision highp float;
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    vec2 c = vUv - 0.5;
    float d = length(c) * 2.0;
    float core = smoothstep(0.16, 0.0, d);
    float glow = exp(-d * 3.4);
    vec3 col = uColor * glow + vec3(1.0) * core * 0.9;
    gl_FragColor = vec4(col, (glow + core) * uOpacity);
  }
`;
