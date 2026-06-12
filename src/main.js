// ============================================================
// CRAFTED.CC — main conductor
// Preloader → smooth scroll → WebGL journey → scroll choreography
// ============================================================

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { initGL } from './gl/index.js';
import { splitWords, splitPlain } from './ui/text.js';
import { initCursor, initMagnetic, initTilt } from './ui/cursor.js';

gsap.registerPlugin(ScrollTrigger);

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const DEBUG = new URLSearchParams(location.search).has('debug');
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));

if (reduced) document.body.classList.add('reduced');

// ------------------------------------------------------------
// WebGL — boot immediately so shaders compile behind the preloader
// ------------------------------------------------------------
const gl = initGL($('#gl'));
if (DEBUG) { window.__gl = gl; window.__gsap = gsap; window.__ST = ScrollTrigger; }

// ------------------------------------------------------------
// Smooth scroll
// ------------------------------------------------------------
let lenis = null;
let progress = 0;
let updateRail = () => {}; // assigned once the rail is built

function onProgress(p) {
  progress = p;
  gl.setProgress(p);
  updateHUD(p);
  updateAccent(p);
  updateRail(p);
}

if (!reduced) {
  lenis = new Lenis({ lerp: 0.09 });
  lenis.on('scroll', (e) => {
    ScrollTrigger.update();
    onProgress(e.limit > 0 ? e.scroll / e.limit : 0);
  });
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  window.__lenis = lenis;
} else {
  const onScroll = () => {
    const limit = document.documentElement.scrollHeight - window.innerHeight;
    onProgress(limit > 0 ? window.scrollY / limit : 0);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

function scrollTo(target) {
  if (lenis) lenis.scrollTo(target, { duration: 1.8, easing: (t) => 1 - Math.pow(1 - t, 4) });
  else (typeof target === 'number' ? window.scrollTo(0, target) : target.scrollIntoView());
}

// anchor nav + descend
$$('a[href^="#"]').forEach((a) => {
  a.addEventListener('click', (e) => {
    const target = $(a.getAttribute('href'));
    if (!target) return;
    e.preventDefault();
    scrollTo(target === $('#top') ? 0 : target);
  });
});
$('#descend')?.addEventListener('click', () => scrollTo(0));

// ------------------------------------------------------------
// HUD — altitude, phase, mission clock, accent color
// ------------------------------------------------------------
const hudAlt = $('#hud-alt');
const hudPhase = $('#hud-phase');
const hudClock = $('#hud-clock');

const PHASES = [
  [0.16, 'UNDERSTORY'],
  [0.3, 'CANOPY'],
  [0.46, 'TROPOSPHERE'],
  [0.62, 'STRATOSPHERE'],
  [0.78, 'THERMOSPHERE'],
  [Infinity, 'LOW EARTH ORBIT']
];
let currentPhase = 'UNDERSTORY';

function updateHUD(p) {
  // 120 m → 408 km, exponential pacing
  hudAlt.textContent = formatAlt(altFor(p));

  const phase = PHASES.find(([limit]) => p < limit)[1];
  if (phase !== currentPhase) {
    currentPhase = phase;
    document.body.dataset.phase = phase.toLowerCase().replace(/\s+/g, '-');
    hudPhase.textContent = phase;
  }
}

function altFor(p) {
  return 120 * Math.pow(408000 / 120, Math.pow(Math.min(Math.max(p, 0), 1), 1.55));
}
function formatAlt(alt) {
  return alt < 1000 ? `${Math.round(alt)} M` : `${(alt / 1000).toFixed(alt < 100000 ? 1 : 0)} KM`;
}

const bootTime = Date.now();
setInterval(() => {
  const s = Math.floor((Date.now() - bootTime) / 1000);
  const hh = String(Math.floor(s / 3600)).padStart(2, '0');
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  if (hudClock) hudClock.textContent = `T+${hh}:${mm}:${ss}`;
}, 1000);

// accent: moss → cyan as you climb
const MOSS = [141, 255, 176];
const CYAN = [111, 227, 255];
function updateAccent(p) {
  const k = Math.min(1, Math.max(0, (p - 0.25) / 0.45));
  const c = MOSS.map((v, i) => Math.round(v + (CYAN[i] - v) * k));
  const root = document.documentElement.style;
  root.setProperty('--accent', `rgb(${c[0]}, ${c[1]}, ${c[2]})`);
  root.setProperty('--accent-soft', `rgba(${c[0]}, ${c[1]}, ${c[2]}, 0.14)`);
}

// ------------------------------------------------------------
// Reveals
// ------------------------------------------------------------
const heroWordSets = [];

$$('[data-reveal-words]').forEach((el) => {
  const words = splitWords(el);
  const inHero = !!el.closest('.hero');
  if (reduced) return;
  gsap.set(words, { yPercent: 115 });
  if (inHero) {
    heroWordSets.push({ el, words });
    return; // animated by the intro timeline
  }
  ScrollTrigger.create({
    trigger: el,
    start: 'top 88%',
    once: true,
    onEnter: () => gsap.to(words, {
      yPercent: 0, duration: 1.15, ease: 'expo.out', stagger: 0.05
    })
  });
});

$$('[data-reveal-fade]').forEach((el) => {
  if (reduced) return;
  const inHero = !!el.closest('.hero');
  gsap.set(el, { opacity: 0, y: 30 });
  if (inHero) return;
  ScrollTrigger.create({
    trigger: el,
    start: 'top 90%',
    once: true,
    onEnter: () => gsap.to(el, { opacity: 1, y: 0, duration: 1.2, ease: 'power3.out' })
  });
});

// ------------------------------------------------------------
// Mission — pinned word-by-word scrub + quote
// ------------------------------------------------------------
(() => {
  const statement = $('#mission-statement');
  const quote = $('.mission-quote');
  if (!statement) return;
  const words = splitPlain(statement, 'mw');
  if (reduced) return;
  gsap.set(quote, { opacity: 0, y: 40 });
  gsap.timeline({
    scrollTrigger: {
      trigger: '.mission',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.4
    }
  })
    .to(words, { opacity: 1, stagger: 0.5, ease: 'none', duration: 4 })
    .to(quote, { opacity: 1, y: 0, ease: 'none', duration: 6 }, '>-2');
})();

// ------------------------------------------------------------
// Stat counters
// ------------------------------------------------------------
$$('.stat-num').forEach((el) => {
  const target = parseFloat(el.dataset.count);
  const suffix = el.dataset.suffix || '';
  if (reduced) { el.textContent = target + suffix; return; }
  const obj = { v: 0 };
  ScrollTrigger.create({
    trigger: el,
    start: 'top 90%',
    once: true,
    onEnter: () => gsap.to(obj, {
      v: target, duration: 1.8, ease: 'power3.out',
      onUpdate: () => { el.textContent = Math.round(obj.v) + suffix; }
    })
  });
});

// ------------------------------------------------------------
// Labs — pinned horizontal flight (desktop only)
// ------------------------------------------------------------
const mm = gsap.matchMedia();
mm.add('(min-width: 900px) and (prefers-reduced-motion: no-preference)', () => {
  const track = $('#labs-track');
  const pinEl = $('.labs-pin');
  const dist = () => {
    const pad = parseFloat(getComputedStyle(pinEl).paddingLeft) || 0;
    return Math.max(0, track.scrollWidth + pad * 2 - window.innerWidth);
  };
  const tween = gsap.to(track, {
    x: () => -dist(),
    ease: 'none',
    scrollTrigger: {
      trigger: '.labs',
      start: 'top top',
      end: () => '+=' + dist(),
      scrub: 0.6,
      pin: true,
      anticipatePin: 1,
      invalidateOnRefresh: true
    }
  });
  return () => tween.scrollTrigger?.kill();
});

// ------------------------------------------------------------
// Route — draw the line, drop the waypoints
// ------------------------------------------------------------
(() => {
  const path = $('#route-path');
  if (!path) return;
  const len = path.getTotalLength();
  if (reduced) return;
  gsap.set(path, { strokeDasharray: len, strokeDashoffset: len });
  const points = $$('.route-point');
  const labels = $$('.route-label');
  const stops = [0, 0.18, 0.5, 0.68, 0.83, 0.99];
  const tl = gsap.timeline({
    scrollTrigger: {
      trigger: '.route-chart',
      start: 'top 78%',
      end: 'bottom 40%',
      scrub: 0.5
    }
  });
  tl.to(path, { strokeDashoffset: 0, ease: 'none', duration: 1 }, 0);
  points.forEach((pt, i) => tl.from(pt, { scale: 0, transformOrigin: 'center', duration: 0.05 }, stops[i]));
  labels.forEach((lb, i) => tl.from(lb, { opacity: 0, y: 12, duration: 0.07 }, stops[i]));
})();

// ------------------------------------------------------------
// Signals — constellation cards
// ------------------------------------------------------------
$$('.signal-card').forEach((card, i) => {
  if (reduced) { card.classList.add('in-view'); return; }
  gsap.set(card, { opacity: 0, y: 44 });
  ScrollTrigger.create({
    trigger: card,
    start: 'top 88%',
    once: true,
    onEnter: () => {
      gsap.to(card, { opacity: 1, y: 0, duration: 1.1, ease: 'power3.out', delay: i * 0.12 });
      setTimeout(() => card.classList.add('in-view'), 350 + i * 120);
    }
  });
});

// ------------------------------------------------------------
// Preloader → hero intro
// ------------------------------------------------------------
(() => {
  const pre = $('#preloader');
  const fill = $('#preloader-fill');
  const pct = $('#preloader-pct');

  const finish = () => {
    $('#gl').classList.add('is-live');
    const tl = gsap.timeline();
    tl.to(pre, {
      clipPath: 'inset(0% 0% 100% 0%)',
      duration: DEBUG ? 0.1 : 1.05,
      ease: 'expo.inOut',
      onComplete: () => { pre.classList.add('is-done'); pre.style.display = 'none'; }
    });
    if (reduced) return;
    // hero intro
    heroWordSets.forEach(({ words }, i) => {
      tl.to(words, { yPercent: 0, duration: 1.3, ease: 'expo.out', stagger: 0.06 }, 0.55 + i * 0.12);
    });
    tl.to($$('.hero [data-reveal-fade]'), {
      opacity: 1, y: 0, duration: 1.2, ease: 'power3.out', stagger: 0.12
    }, 1.1);
  };

  if (reduced) {
    pre.style.display = 'none';
    $('#gl').classList.add('is-live');
    return;
  }

  gsap.set(pre, { clipPath: 'inset(0% 0% 0% 0%)' });

  const counter = { v: 0 };
  gsap.to(counter, {
    v: 100,
    duration: DEBUG ? 0.1 : 1.6,
    ease: 'power2.inOut',
    onUpdate: () => {
      const v = Math.round(counter.v);
      fill.style.width = v + '%';
      pct.textContent = String(v).padStart(3, '0');
    },
    onComplete: finish
  });
})();

// ------------------------------------------------------------
// Stations — the journey as a navigable space, not a corridor.
// One source of truth feeds the altitude rail, the system map,
// and the arrow-key flight controls.
// ------------------------------------------------------------
const STATIONS = [
  { sel: '#hero', title: 'Forest floor', sub: 'Field station — start of the ascent' },
  { sel: '#mission', title: 'Mission brief', sub: 'Spec. Prototype. Decision.' },
  { sel: '#work', title: 'Groundwork', sub: 'Poly Studio at HP · Apple' },
  { sel: '#labs', title: 'Expeditions', sub: 'Piton · Outlo · Athena' },
  { sel: '#route', title: 'The route', sub: 'Fifteen years, one line' },
  { sel: '#signals', title: 'Signals', sub: 'Three patents on record' },
  { sel: '#contact', title: 'Make contact', sub: 'Low Earth orbit — say hello' }
];

const scrollMax = () => Math.max(1, document.documentElement.scrollHeight - innerHeight);

function computeStations() {
  const max = scrollMax();
  for (const s of STATIONS) {
    const el = $(s.sel);
    if (!el) { s.frac = 0; continue; }
    let top = 0;
    for (let n = el; n && n !== document.body; n = n.offsetParent) top += n.offsetTop;
    s.frac = Math.min(1, Math.max(0, top / max));
  }
  STATIONS[0].frac = 0;
}

function flyTo(station) {
  const el = $(station.sel);
  if (!el) return;
  scrollTo(station.frac === 0 ? 0 : el);
}

function currentStationIndex() {
  let idx = 0;
  STATIONS.forEach((s, i) => { if (progress >= s.frac - 0.02) idx = i; });
  return idx;
}

// ---- altitude rail ----
(() => {
  const rail = $('#rail');
  const track = $('#rail-track');
  const needle = $('#rail-needle');
  if (!rail || !track) return;

  const ticks = STATIONS.map((s) => {
    const b = document.createElement('button');
    b.className = 'rail-tick';
    b.setAttribute('aria-label', s.title);
    const label = document.createElement('span');
    label.className = 'rail-label';
    b.appendChild(label);
    track.appendChild(b);
    return { b, label, s };
  });

  function layout() {
    computeStations();
    ticks.forEach(({ b, label, s }) => {
      b.style.top = s.frac * 100 + '%';
      label.textContent = `${s.title} — ${formatAlt(altFor(s.frac))}`;
    });
  }
  layout();
  ScrollTrigger.addEventListener('refresh', layout);

  let activeIdx = -1;
  updateRail = (p) => {
    needle.style.top = Math.min(100, Math.max(0, p * 100)) + '%';
    const idx = currentStationIndex();
    if (idx !== activeIdx) {
      activeIdx = idx;
      ticks.forEach(({ b }, i) => b.classList.toggle('is-active', i === idx));
    }
  };

  // drag = scrub the whole journey; still click = fly to a station
  let dragging = false;
  let movedPastSlop = false;
  let startY = 0;

  const scrub = (clientY) => {
    const r = track.getBoundingClientRect();
    const frac = Math.min(1, Math.max(0, (clientY - r.top) / r.height));
    const target = frac * scrollMax();
    if (lenis) lenis.scrollTo(target, { immediate: true });
    else window.scrollTo(0, target);
  };

  rail.addEventListener('pointerdown', (e) => {
    dragging = true;
    movedPastSlop = false;
    startY = e.clientY;
    rail.setPointerCapture(e.pointerId);
    document.body.style.userSelect = 'none';
  });
  rail.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    if (!movedPastSlop && Math.abs(e.clientY - startY) > 4) {
      movedPastSlop = true;
      rail.classList.add('is-dragging');
    }
    if (movedPastSlop) scrub(e.clientY);
  });
  rail.addEventListener('pointerup', (e) => {
    if (!dragging) return;
    dragging = false;
    rail.classList.remove('is-dragging');
    document.body.style.userSelect = '';
    if (movedPastSlop) return; // drag finished — stay put
    const tick = e.target.closest('.rail-tick');
    if (tick) {
      const hit = ticks.find(({ b }) => b === tick);
      if (hit) flyTo(hit.s);
    } else {
      const r = track.getBoundingClientRect();
      const frac = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
      if (lenis) lenis.scrollTo(frac * scrollMax(), { duration: 1.2 });
      else window.scrollTo(0, frac * scrollMax());
    }
  });
})();

// ---- system map ----
const mapEl = $('#map');
const mapToggle = $('#map-toggle');

function mapOpen() { return mapEl.classList.contains('is-open'); }

function openMap() {
  computeStations();
  const idx = currentStationIndex();
  $$('.map-row', mapEl).forEach((row, i) => {
    row.classList.toggle('is-current', i === idx);
    row.querySelector('.map-row-alt').textContent = formatAlt(altFor(STATIONS[i].frac));
  });
  mapEl.classList.add('is-open');
  mapToggle.setAttribute('aria-expanded', 'true');
  if (!reduced) {
    gsap.fromTo($$('.map-row', mapEl),
      { opacity: 0, y: 18 },
      { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out', stagger: 0.05, overwrite: 'auto' });
  }
  $('.map-row', mapEl)?.focus({ preventScroll: true });
}

function closeMap() {
  if (!mapOpen()) return;
  mapEl.classList.remove('is-open');
  mapToggle.setAttribute('aria-expanded', 'false');
  mapToggle.focus({ preventScroll: true });
}

(() => {
  if (!mapEl) return;
  const list = $('#map-list');
  STATIONS.forEach((s) => {
    const li = document.createElement('li');
    const row = document.createElement('button');
    row.className = 'map-row';
    row.setAttribute('data-cursor', '');
    row.innerHTML = `
      <span class="map-row-alt"></span>
      <span class="map-row-title">${s.title}</span>
      <span class="map-row-go">FLY →</span>
      <span class="map-row-sub">${s.sub}</span>`;
    row.addEventListener('click', () => { closeMap(); flyTo(s); });
    li.appendChild(row);
    list.appendChild(li);
  });

  mapToggle?.addEventListener('click', () => (mapOpen() ? closeMap() : openMap()));
  $('#map-close')?.addEventListener('click', closeMap);
  mapEl.addEventListener('click', (e) => { if (e.target === mapEl) closeMap(); });
})();

// ---- flight controls ----
window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'm' || e.key === 'M') { e.preventDefault(); mapOpen() ? closeMap() : openMap(); return; }
  if (e.key === 'Escape') { closeMap(); return; }
  if (mapOpen()) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    computeStations();
    const idx = currentStationIndex();
    const next = e.key === 'ArrowDown' ? Math.min(STATIONS.length - 1, idx + 1) : Math.max(0, idx - 1);
    flyTo(STATIONS[next]);
  }
});

// ---- pointer depth — DOM counter-drifts against the GL world ----
if (!reduced && matchMedia('(hover: hover) and (pointer: fine)').matches) {
  window.addEventListener('pointermove', (e) => {
    const root = document.documentElement.style;
    root.setProperty('--plx-x', ((e.clientX / innerWidth) * 2 - 1).toFixed(3));
    root.setProperty('--plx-y', ((e.clientY / innerHeight) * 2 - 1).toFixed(3));
  }, { passive: true });
}

// ------------------------------------------------------------
// Pointer furniture
// ------------------------------------------------------------
if (!reduced) {
  initCursor();
  initMagnetic();
  initTilt();
}

// keep measurements honest once webfonts land
document.fonts?.ready.then(() => ScrollTrigger.refresh());

// ------------------------------------------------------------
// DEBUG helpers (?debug) — capture-safe section preview for
// throttled/hidden tabs where scrolling can't be screenshotted.
// ------------------------------------------------------------
if (DEBUG) {
  window.__finishReveals = () => {
    gsap.set('.wi', { yPercent: 0 });
    $$('[data-reveal-fade]').forEach((el) => gsap.set(el, { opacity: 1, y: 0 }));
    gsap.set('.mission-statement .mw', { opacity: 1 });
    gsap.set('.mission-quote', { opacity: 1, y: 0 });
    $$('.stat-num').forEach((el) => { el.textContent = el.dataset.count + (el.dataset.suffix || ''); });
    const path = $('#route-path');
    if (path) gsap.set(path, { strokeDashoffset: 0 });
    $$('.route-point').forEach((el) => gsap.set(el, { scale: 1 }));
    $$('.route-label').forEach((el) => gsap.set(el, { opacity: 1, y: 0 }));
    $$('.signal-card').forEach((el) => { gsap.set(el, { opacity: 1, y: 0 }); el.classList.add('in-view'); });
    return 'reveals-finished';
  };
  window.__viewEl = (sel, frac, topPct = 0.12) => {
    const el = $(sel);
    if (!el) return 'not-found';
    let y = -innerHeight * topPct;
    for (let n = el; n && n !== document.body; n = n.offsetParent) y += n.offsetTop;
    gsap.set('main', { y: -y });
    gl.setProgress(frac);
    gl.renderSteps(260, 1 / 50);
    updateHUD(frac);
    updateAccent(frac);
    return { y, frac };
  };
  window.__trackX = (x) => { gsap.set('#labs-track', { x }); return x; };
}
