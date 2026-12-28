/* Mały pomocnik do budowania elementów i rysunki używane w całej aplikacji. */

export function h(tag, props, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'style') n.style.cssText = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k in n && typeof v !== 'string') n[k] = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(3)) if (c != null && c !== false) n.append(c);
  return n;
}

export function svg(markup, cls) {
  const t = document.createElement('template');
  t.innerHTML = markup.trim();
  const n = t.content.firstChild;
  if (cls) n.setAttribute('class', cls);
  n.setAttribute('aria-hidden', 'true');
  return n;
}

const ICONS = {
  map: '<path d="M4 6.5 9 4l6 2.5L20 4v13.5L15 20l-6-2.5L4 20z"/><path d="M9 4v13.5M15 6.5V20"/>',
  repeat: '<path d="M4 11a8 8 0 0 1 14-4.5L20 9"/><path d="M20 4v5h-5"/><path d="M20 13a8 8 0 0 1-14 4.5L4 15"/><path d="M4 20v-5h5"/>',
  words: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/><path d="M9 8h6"/>',
  bridge: '<path d="M2 17h20"/><path d="M6 20V7M18 20V7"/><path d="M2 12c2 0 4-2 4-5 0 5 3 7 6 7s6-2 6-7c0 3 2 5 4 5"/>',
  gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
  sound: '<path d="M4 9.5h3.5L12 5.5v13L7.5 14.5H4z"/><path d="M15.5 9.5a4 4 0 0 1 0 5M18 7a8 8 0 0 1 0 10"/>',
  slow: '<path d="M3 16h13a5 5 0 0 0 0-1c0-4-3-7-6.5-7S4 11 4 15"/><path d="M16 14.5h2.5a2.5 2.5 0 1 0-1.5-4.5"/><path d="M6 16v2.5M13 16v2.5"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  star: '<path d="m12 4 2.5 5.2 5.5.7-4 3.9 1 5.6-5-2.7-5 2.7 1-5.6-4-3.9 5.5-.7z"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  cup: '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4c0 3 1 4.5 3.5 4.5M17 6h3c0 3-1 4.5-3.5 4.5M12 14v4M8.5 20h7"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  bulb: '<path d="M9 17c0-2-3-3.5-3-7a6 6 0 0 1 12 0c0 3.5-3 5-3 7z"/><path d="M10 20.5h4"/>',
  fire: '<path d="M12 3c1 4 5 5.5 5 10.5a5 5 0 0 1-10 0c0-2 1-3 2-4 .5 1.5 1.5 2 2 2C11.5 8.5 10.5 6 12 3z"/>',
  skip: '<path d="m5 6 7 6-7 6zM13 6l7 6-7 6z"/>',
  back: '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
};

export function icon(name, cls = 'ic') {
  return svg(`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`, cls);
}

/* Kapibara z pomarańczą na głowie. Trzy miny, ten sam zwierzak. */
export function capy(mood = 'calm', cls = 'capy') {
  const eyes = {
    calm: '<circle cx="42" cy="66" r="4.2"/><circle cx="78" cy="66" r="4.2"/>',
    happy: '<path d="M36 67c2.5-5 9.5-5 12 0M72 67c2.5-5 9.5-5 12 0" fill="none" stroke="#1d120a" stroke-width="3.4" stroke-linecap="round"/>',
    sad: '<path d="M36 64c2.5 4 9.5 4 12 0M72 64c2.5 4 9.5 4 12 0" fill="none" stroke="#1d120a" stroke-width="3.4" stroke-linecap="round"/>',
  }[mood];
  const mouth = mood === 'sad' ? 'M52 100c4-4 12-4 16 0' : 'M51 97c4 4.5 14 4.5 18 0';
  return svg(`<svg viewBox="0 0 120 124">
    <ellipse cx="60" cy="119" rx="38" ry="4" fill="currentColor" opacity=".12"/>
    <circle cx="28" cy="46" r="10" fill="#7d4f2b"/><circle cx="92" cy="46" r="10" fill="#7d4f2b"/>
    <circle cx="28" cy="46" r="5" fill="#5e3a1e"/><circle cx="92" cy="46" r="5" fill="#5e3a1e"/>
    <rect x="21" y="38" width="78" height="80" rx="34" fill="#b5804f"/>
    <rect x="33" y="74" width="54" height="38" rx="19" fill="#8f5d35"/>
    <g fill="#1d120a">${eyes}</g>
    <ellipse cx="51" cy="86" rx="3.2" ry="4.4" fill="#3a2212"/><ellipse cx="69" cy="86" rx="3.2" ry="4.4" fill="#3a2212"/>
    <path d="${mouth}" fill="none" stroke="#3a2212" stroke-width="2.6" stroke-linecap="round"/>
    <circle cx="60" cy="25" r="14" fill="#ff9a2e"/><path d="M52 20c1.5-3 4-4.5 7-5" fill="none" stroke="#ffc88c" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M61 12c3-7 10-8 15-5-2 7-9 9-15 5z" fill="#0b8a5b"/></svg>`, cls);
}
