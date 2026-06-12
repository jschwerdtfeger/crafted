// ============================================================
// Text utilities — word-mask splitting
// ============================================================

/**
 * Split an element's text into masked words:
 * <span class="w"><span class="wi">word</span></span>
 * Returns the inner spans (the bits you animate).
 * Honors <br> children.
 */
export function splitWords(el, innerClass = 'wi') {
  const nodes = Array.from(el.childNodes);
  el.textContent = '';
  const inners = [];
  for (const node of nodes) {
    if (node.nodeType === Node.ELEMENT_NODE && node.tagName === 'BR') {
      el.appendChild(document.createElement('br'));
      continue;
    }
    const words = (node.textContent || '').split(/\s+/).filter(Boolean);
    words.forEach((word, i) => {
      const outer = document.createElement('span');
      outer.className = 'w';
      const inner = document.createElement('span');
      inner.className = innerClass;
      inner.textContent = word;
      outer.appendChild(inner);
      el.appendChild(outer);
      el.appendChild(document.createTextNode(' '));
      inners.push(inner);
    });
  }
  return inners;
}

/**
 * Split into plain word spans (no mask) — used for the
 * mission statement opacity scrub.
 */
export function splitPlain(el, cls = 'mw') {
  const text = el.textContent.trim().replace(/\s+/g, ' ');
  el.textContent = '';
  const words = [];
  text.split(' ').forEach((word) => {
    const span = document.createElement('span');
    span.className = cls;
    span.textContent = word;
    el.appendChild(span);
    el.appendChild(document.createTextNode(' '));
    words.push(span);
  });
  return words;
}

