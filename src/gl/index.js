// ============================================================
// CRAFTED.CC — WebGL scene
// A fixed full-screen canvas. One master shader paints the
// journey; 3D particle systems float above it for true depth:
// fireflies + dust (forest), starfield + ascent streaks (climb),
// and a Keplerian orbital system (low Earth orbit finale).
// ============================================================

import * as THREE from 'three';
import {
  bgVertex, bgFragment,
  driftVertex, fireflyFragment, dustFragment,
  starVertex, starFragment,
  glowVertex, glowFragment
} from './shaders.js';

const isMobile = matchMedia('(max-width: 720px), (pointer: coarse)').matches;

export function initGL(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true
  });
  renderer.setClearColor(0x060a08, 1);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 60);
  camera.position.set(0, 0, 8);

  const root = new THREE.Group(); // mouse-parallax rig for all particles
  scene.add(root);

  // ---------- state ----------
  let progress = 0;        // smoothed
  let progressTarget = 0;
  const mouse = new THREE.Vector2(0, 0);
  const mouseTarget = new THREE.Vector2(0, 0);

  // ---------- master backdrop ----------
  const bgUniforms = {
    uTime: { value: 0 },
    uProgress: { value: 0 },
    uRes: { value: new THREE.Vector2(1, 1) },
    uMouse: { value: mouse }
  };
  const bg = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      vertexShader: bgVertex,
      fragmentShader: bgFragment,
      uniforms: bgUniforms,
      depthTest: false,
      depthWrite: false
    })
  );
  bg.frustumCulled = false;
  bg.renderOrder = -10;
  scene.add(bg);

  // ---------- helpers ----------
  function makePoints({ count, spread, vertexShader, fragmentShader, uniforms }) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    const scale = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3 + 0] = (Math.random() - 0.5) * spread.x;
      pos[i * 3 + 1] = (Math.random() - 0.5) * spread.y;
      pos[i * 3 + 2] = (Math.random() - 0.5) * spread.z - spread.zOff;
      seed[i] = Math.random();
      scale[i] = 0.4 + Math.random() * 0.9;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    geo.setAttribute('aScale', new THREE.BufferAttribute(scale, 1));
    const mat = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    return pts;
  }

  // ---------- fireflies (forest) ----------
  const fireflyUniforms = {
    uTime: { value: 0 },
    uSize: { value: isMobile ? 1.6 : 2.1 },
    uDrift: { value: 0.35 },
    uOpacity: { value: 0 }
  };
  const fireflies = makePoints({
    count: isMobile ? 50 : 100,
    spread: { x: 16, y: 8, z: 7, zOff: 1 },
    vertexShader: driftVertex,
    fragmentShader: fireflyFragment,
    uniforms: fireflyUniforms
  });
  root.add(fireflies);

  // ---------- dust motes (forest) ----------
  const dustUniforms = {
    uTime: { value: 0 },
    uSize: { value: 0.4 },
    uDrift: { value: 0.12 },
    uOpacity: { value: 0 }
  };
  const dust = makePoints({
    count: isMobile ? 120 : 280,
    spread: { x: 18, y: 10, z: 8, zOff: 0 },
    vertexShader: driftVertex,
    fragmentShader: dustFragment,
    uniforms: dustUniforms
  });
  root.add(dust);

  // ---------- 3D starfield (climb + space) ----------
  const starUniforms = {
    uTime: { value: 0 },
    uSize: { value: isMobile ? 0.5 : 0.6 },
    uOpacity: { value: 0 }
  };
  const starCount = isMobile ? 700 : 1500;
  const starGeo = new THREE.BufferGeometry();
  {
    const pos = new Float32Array(starCount * 3);
    const seed = new Float32Array(starCount);
    const scale = new Float32Array(starCount);
    for (let i = 0; i < starCount; i++) {
      // hollow shell so stars never sit right on the camera
      const r = 10 + Math.random() * 18;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      pos[i * 3 + 0] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.7;
      pos[i * 3 + 2] = r * Math.cos(phi) - 6;
      seed[i] = Math.random();
      scale[i] = 0.3 + Math.random() * 1.1;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    starGeo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    starGeo.setAttribute('aScale', new THREE.BufferAttribute(scale, 1));
  }
  const starMat = new THREE.ShaderMaterial({
    vertexShader: starVertex,
    fragmentShader: starFragment,
    uniforms: starUniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const starfield = new THREE.Points(starGeo, starMat);
  starfield.frustumCulled = false;
  root.add(starfield);

  // ---------- ascent streaks (transition) ----------
  const streakCount = isMobile ? 22 : 42;
  const streakGeo = new THREE.BufferGeometry();
  const streakPos = new Float32Array(streakCount * 2 * 3);
  const streakVel = new Float32Array(streakCount);
  for (let i = 0; i < streakCount; i++) {
    const x = (Math.random() - 0.5) * 18;
    const y = (Math.random() - 0.5) * 14;
    const z = -2 - Math.random() * 6;
    const len = 0.5 + Math.random() * 1.3;
    streakPos.set([x, y, z, x, y + len, z], i * 6);
    streakVel[i] = 6 + Math.random() * 10;
  }
  streakGeo.setAttribute('position', new THREE.BufferAttribute(streakPos, 3));
  const streakMat = new THREE.LineBasicMaterial({
    color: 0xbfe8d8,
    transparent: true,
    opacity: 0,
    depthTest: false,
    blending: THREE.AdditiveBlending
  });
  const streaks = new THREE.LineSegments(streakGeo, streakMat);
  streaks.frustumCulled = false;
  root.add(streaks);

  // ---------- orbital system (finale) ----------
  const orbital = new THREE.Group();
  orbital.position.set(2.1, 0.6, -3);
  orbital.rotation.set(-0.5, 0.15, 0.18);
  root.add(orbital);

  const orbitalMats = []; // [material, baseOpacity]
  function trackMat(mat, base) { orbitalMats.push([mat, base]); return mat; }

  function makeGlow(size, color, baseOpacity) {
    const mat = new THREE.ShaderMaterial({
      vertexShader: glowVertex,
      fragmentShader: glowFragment,
      uniforms: {
        uColor: { value: new THREE.Color(color) },
        uOpacity: { value: 0 }
      },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });
    trackMat(mat, baseOpacity);
    return new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
  }

  const sun = makeGlow(2.6, 0x9adcff, 1.0);
  orbital.add(sun);

  const ORBITS = [
    { a: 1.55, b: 1.15, speed: 0.42, phase: 0.0, tilt: 0.0, color: 0x8dffb0, size: 0.34 },
    { a: 2.45, b: 1.85, speed: 0.26, phase: 2.4, tilt: 0.22, color: 0xffd27d, size: 0.30 },
    { a: 3.40, b: 2.55, speed: 0.17, phase: 4.4, tilt: -0.18, color: 0x6fe3ff, size: 0.38 }
  ];

  const bodies = [];
  for (const o of ORBITS) {
    // ring
    const curve = new THREE.EllipseCurve(0, 0, o.a, o.b, 0, Math.PI * 2);
    const ringPts = curve.getPoints(160);
    const ringGeo = new THREE.BufferGeometry().setFromPoints(ringPts);
    const ringMat = trackMat(new THREE.LineBasicMaterial({
      color: 0xbfd8cf,
      transparent: true,
      opacity: 0,
      depthTest: false
    }), 0.16);
    const ring = new THREE.LineLoop(ringGeo, ringMat);
    ring.rotation.x = o.tilt;
    orbital.add(ring);

    // body
    const body = makeGlow(o.size, o.color, 0.95);
    orbital.add(body);

    // trail — deterministic: points at receding orbital angles
    const TRAIL = 26;
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL * 3), 3));
    const fade = new Float32Array(TRAIL);
    const tseed = new Float32Array(TRAIL);
    for (let j = 0; j < TRAIL; j++) { fade[j] = 1 - j / TRAIL; tseed[j] = Math.random(); }
    trailGeo.setAttribute('aScale', new THREE.BufferAttribute(fade, 1));
    trailGeo.setAttribute('aSeed', new THREE.BufferAttribute(tseed, 1));
    const trailMat = new THREE.ShaderMaterial({
      vertexShader: starVertex,
      fragmentShader: starFragment,
      uniforms: {
        uTime: { value: 0 },
        uSize: { value: 0.55 },
        uOpacity: { value: 0 }
      },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const trail = new THREE.Points(trailGeo, trailMat);
    trail.frustumCulled = false;
    orbital.add(trail);

    bodies.push({ o, body, trail, trailMat, TRAIL });
  }

  // ---------- sizing ----------
  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.3 : 1.75);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    bgUniforms.uRes.value.set(w * dpr, h * dpr);
  }
  window.addEventListener('resize', resize);
  resize();

  window.addEventListener('pointermove', (e) => {
    mouseTarget.set(
      (e.clientX / window.innerWidth) * 2 - 1,
      (e.clientY / window.innerHeight) * 2 - 1
    );
  });

  // ---------- loop ----------
  const clock = new THREE.Clock();
  let time = 0;

  function tick() {
    step(Math.min(clock.getDelta(), 0.05));
    requestAnimationFrame(tick);
  }

  function step(dt) {
    time += dt;
    const t = time;

    progress += (progressTarget - progress) * Math.min(1, dt * 5.5);
    mouse.x += (mouseTarget.x - mouse.x) * Math.min(1, dt * 3.5);
    mouse.y += (mouseTarget.y - mouse.y) * Math.min(1, dt * 3.5);

    const p = progress;
    bgUniforms.uTime.value = t;
    bgUniforms.uProgress.value = p;

    // parallax rig
    root.rotation.y = mouse.x * 0.045;
    root.rotation.x = -mouse.y * 0.035;

    // forest particles sink away as we rise
    const forestFade = 1 - smooth(0.14, 0.34, p);
    fireflies.position.y = -p * 26;
    dust.position.y = -p * 18;
    fireflyUniforms.uTime.value = t;
    fireflyUniforms.uOpacity.value = forestFade * 0.85;
    dustUniforms.uTime.value = t;
    dustUniforms.uOpacity.value = forestFade * 0.4;
    fireflies.visible = forestFade > 0.01;
    dust.visible = forestFade > 0.01;

    // stars
    const starVis = smooth(0.3, 0.55, p);
    starUniforms.uTime.value = t;
    starUniforms.uOpacity.value = starVis;
    starfield.visible = starVis > 0.01;
    starfield.rotation.y = t * 0.004 + p * 0.3;
    starfield.position.y = -2 + p * 3;

    // ascent streaks — peak mid-transition
    const streakVis = smooth(0.3, 0.42, p) * (1 - smooth(0.55, 0.68, p));
    streakMat.opacity = streakVis * 0.5;
    streaks.visible = streakVis > 0.01;
    if (streaks.visible) {
      const arr = streakGeo.attributes.position.array;
      for (let i = 0; i < streakCount; i++) {
        const vy = streakVel[i] * dt * streakVis;
        arr[i * 6 + 1] -= vy;
        arr[i * 6 + 4] -= vy;
        if (arr[i * 6 + 1] < -8) {
          const ny = 8 + Math.random() * 3;
          const len = arr[i * 6 + 4] - arr[i * 6 + 1];
          arr[i * 6 + 1] = ny;
          arr[i * 6 + 4] = ny + len;
        }
      }
      streakGeo.attributes.position.needsUpdate = true;
    }

    // orbital system
    const orbitVis = smooth(0.62, 0.8, p);
    orbital.visible = orbitVis > 0.01;
    if (orbital.visible) {
      orbital.rotation.z = 0.18 + t * 0.015;
      orbital.scale.setScalar(0.7 + orbitVis * 0.3);
      for (const [mat, base] of orbitalMats) {
        if (mat.uniforms && mat.uniforms.uOpacity) mat.uniforms.uOpacity.value = base * orbitVis;
        else mat.opacity = base * orbitVis;
      }
      for (const { o, body, trail, trailMat, TRAIL } of bodies) {
        const th = t * o.speed + o.phase;
        const place = (angle, target, idx) => {
          const x = Math.cos(angle) * o.a;
          const y = Math.sin(angle) * o.b;
          // match ring tilt (rotation about x)
          const ty = y * Math.cos(o.tilt);
          const tz = y * Math.sin(o.tilt);
          if (target) target.set(x, ty, tz);
          else {
            const arr = trail.geometry.attributes.position.array;
            arr[idx * 3 + 0] = x; arr[idx * 3 + 1] = ty; arr[idx * 3 + 2] = tz;
          }
        };
        place(th, body.position);
        for (let j = 0; j < TRAIL; j++) place(th - (j + 1) * 0.085, null, j);
        trail.geometry.attributes.position.needsUpdate = true;
        trailMat.uniforms.uOpacity.value = 0.6 * orbitVis;
        trailMat.uniforms.uTime.value = t;
        body.lookAt(camera.position);
      }
      sun.lookAt(camera.position);
    }

    renderer.render(scene, camera);
  }
  requestAnimationFrame(tick);

  function smooth(a, b, x) {
    const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return k * k * (3 - 2 * k);
  }

  return {
    setProgress(p) { progressTarget = p; },
    get progress() { return progress; },
    renderSteps(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) step(dt); }
  };
}
