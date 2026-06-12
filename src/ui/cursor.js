// ============================================================
// Pointer furniture — custom cursor, magnetic pulls, card tilt
// Desktop / fine-pointer only.
// ============================================================

import gsap from 'gsap';

export const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

export function initCursor() {
  if (!finePointer) return;
  const dot = document.getElementById('cursor-dot');
  const ring = document.getElementById('cursor-ring');
  if (!dot || !ring) return;

  const dotX = gsap.quickTo(dot, 'x', { duration: 0.08, ease: 'power2.out' });
  const dotY = gsap.quickTo(dot, 'y', { duration: 0.08, ease: 'power2.out' });
  const ringX = gsap.quickTo(ring, 'x', { duration: 0.45, ease: 'power3.out' });
  const ringY = gsap.quickTo(ring, 'y', { duration: 0.45, ease: 'power3.out' });

  gsap.set([dot, ring], { xPercent: -50, yPercent: -50, x: -100, y: -100 });

  window.addEventListener('pointermove', (e) => {
    dotX(e.clientX); dotY(e.clientY);
    ringX(e.clientX); ringY(e.clientY);
  });

  const hoverables = 'a, button, [data-cursor], [data-cursor-card]';
  document.addEventListener('pointerover', (e) => {
    if (e.target.closest(hoverables)) ring.classList.add('is-active');
  });
  document.addEventListener('pointerout', (e) => {
    if (e.target.closest(hoverables)) ring.classList.remove('is-active');
  });
}

export function initMagnetic() {
  if (!finePointer) return;
  document.querySelectorAll('[data-magnetic]').forEach((el) => {
    const toX = gsap.quickTo(el, 'x', { duration: 0.4, ease: 'power3.out' });
    const toY = gsap.quickTo(el, 'y', { duration: 0.4, ease: 'power3.out' });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      toX((e.clientX - (r.left + r.width / 2)) * 0.22);
      toY((e.clientY - (r.top + r.height / 2)) * 0.22);
    });
    el.addEventListener('pointerleave', () => { toX(0); toY(0); });
  });
}

export function initTilt() {
  if (!finePointer) return;
  document.querySelectorAll('[data-tilt]').forEach((el) => {
    const rx = gsap.quickTo(el, 'rotationX', { duration: 0.6, ease: 'power3.out' });
    const ry = gsap.quickTo(el, 'rotationY', { duration: 0.6, ease: 'power3.out' });
    gsap.set(el, { transformPerspective: 1000 });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      rx(-py * 5);
      ry(px * 6);
    });
    el.addEventListener('pointerleave', () => { rx(0); ry(0); });
  });
}
