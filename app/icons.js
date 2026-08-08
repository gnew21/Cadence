/* ============================================================
 * CADENCE — icon set
 * Stroked line icons on a 24px grid, 1.8 weight, round caps.
 * They inherit currentColor, so they pick up whatever text
 * colour the surrounding component uses.
 * ============================================================ */

const ICON_PATHS = {
  // navigation
  chat:    '<path d="M20 12a7.5 7.5 0 0 1-10.9 6.7L4 20l1.3-4.3A7.5 7.5 0 1 1 20 12z"/>',
  calendar:'<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3.2v3.4M16 3.2v3.4"/>',
  home:    '<path d="M4 10.5 12 4l8 6.5V19a1.6 1.6 0 0 1-1.6 1.6H5.6A1.6 1.6 0 0 1 4 19z"/>',
  chart:   '<path d="M4 19h16M7.5 16v-4M12 16V7M16.5 16v-6"/>',
  user:    '<circle cx="12" cy="8.5" r="3.3"/><path d="M5 20a7 7 0 0 1 14 0"/>',
  community:'<circle cx="9" cy="8.5" r="3"/><path d="M3 19.5a6 6 0 0 1 12 0"/><path d="M16.2 5.9a3 3 0 0 1 0 5.4M17.5 14.4A5.5 5.5 0 0 1 21 19.5"/>',
  mic:     '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>',
  micoff:  '<path d="M9 5.2A3 3 0 0 1 15 6v4M15 13.4A3 3 0 0 1 9 12V9.5"/><path d="M5.5 11.5a6.5 6.5 0 0 0 10.2 5.3M12 18v3"/><path d="m4 4 16 16"/>',
  screen:  '<rect x="3" y="4.5" width="18" height="12" rx="2.5"/><path d="M8.5 20.5h7M12 16.5v4"/>',
  hangup:  '<path d="M3.5 13.2c4.7-4.3 12.3-4.3 17 0l-1.2 2.6a2 2 0 0 1-2.4 1l-2.5-.8a1.6 1.6 0 0 1-1.1-1.6v-1.3a8.6 8.6 0 0 0-4.6 0v1.3a1.6 1.6 0 0 1-1.1 1.6l-2.5.8a2 2 0 0 1-2.4-1z"/>',
  // training
  lift:    '<path d="M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10"/>',
  run:     '<circle cx="15.5" cy="4.5" r="1.9"/><path d="M12.5 21l1.6-5.2-3.1-2.6.9-4.7 3.1 3.1 3.2.9M8.2 10.3l2.6-1.6M6 17.5l2.6.4 1.8-2.9"/>',
  legs:    '<path d="M8.5 3v7.5L7 21M15.5 3v7.5L17 21M8.5 6h7"/>',
  arm:     '<path d="M4.5 8.5h5.5a4.5 4.5 0 0 1 4.5 4.5 3.5 3.5 0 0 0 3.5 3.5h1.5M4.5 8.5v6a3 3 0 0 0 3 3h3"/>',
  // actions & state
  check:   '<path d="m5 12.5 4.5 4.5L19 7"/>',
  play:    '<path d="M8 5.5v13l10.5-6.5z"/>',
  pause:   '<path d="M9 5v14M15 5v14"/>',
  stop:    '<rect x="6" y="6" width="12" height="12" rx="2"/>',
  flag:    '<path d="M6 21V4M6 4h11l-2.2 3.6L17 11H6"/>',
  swap:    '<path d="M4 8h13l-3-3M20 16H7l3 3"/>',
  plus:    '<path d="M12 5v14M5 12h14"/>',
  close:   '<path d="M6 6l12 12M18 6L6 18"/>',
  chevron: '<path d="m9.5 5.5 6.5 6.5-6.5 6.5"/>',
  back:    '<path d="m14.5 5.5-6.5 6.5 6.5 6.5"/>',
  video:   '<rect x="3" y="6" width="12.5" height="12" rx="3"/><path d="m15.5 12 5.5-3.4v6.8z"/>',
  camera:  '<path d="M3.5 8.8A2 2 0 0 1 5.5 7h1.9l1.3-2h6.6l1.3 2h1.9a2 2 0 0 1 2 1.8V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3.2"/>',
  book:    '<path d="M5 4.5h9a3 3 0 0 1 3 3V20a2.5 2.5 0 0 0-2.5-2.5H5z"/><path d="M5 4.5V20"/><path d="M17 7.5h1.5a1.5 1.5 0 0 1 1.5 1.5v11"/>',
  pin:     '<path d="M12 21s6.5-6.1 6.5-10.5a6.5 6.5 0 1 0-13 0C5.5 14.9 12 21 12 21z"/><circle cx="12" cy="10.5" r="2.4"/>',
  bolt:    '<path d="M13.5 2.5 5 13.5h5.5l-.5 8 8.5-11H13z"/>',
  leaf:    '<path d="M5 19c0-8 5.5-12.5 14-13-.5 8.5-5 14-13 14H5z"/><path d="M9 15c1.5-3 3.5-5 6.5-6.5"/>',
  bulb:    '<path d="M9.2 17h5.6M10 20.5h4"/><path d="M12 3.5a5.5 5.5 0 0 1 3.3 9.9c-.5.4-.8 1-.8 1.6H9.5c0-.6-.3-1.2-.8-1.6A5.5 5.5 0 0 1 12 3.5z"/>',
  heart:   '<path d="M12 20.5S3.5 15.4 3.5 9.6A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8.5 2.6c0 5.8-8.5 10.9-8.5 10.9z"/>',
  medal:   '<circle cx="12" cy="14.5" r="5"/><path d="M9 3.5 12 9.5 15 3.5M9.7 12.9l1.2 1.2 2.6-2.6"/>',
  alert:   '<path d="M12 4.5 21 19.5H3z"/><path d="M12 10v4M12 16.6v.4"/>',
  lock:    '<rect x="4.5" y="10" width="15" height="10.5" rx="3"/><path d="M8 10V7.5a4 4 0 0 1 8 0V10"/>',
  clock:   '<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>',
  watch:   '<rect x="7" y="6.5" width="10" height="11" rx="3"/><path d="M9 6.5 9.5 3h5l.5 3.5M9 17.5l.5 3.5h5l.5-3.5"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.6-5.9M20 4v4.5h-4.5"/>',
  search:  '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
  send:    '<path d="M4.5 12 20 5l-4 14.5-4.2-5.6z"/><path d="m11.8 13.9 8.2-8.9"/>',
  target:  '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.4"/>',
  dumbbell:'<path d="M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10"/>',
};

/** icon('run', 20) → an inline SVG string sized to `size` px. */
function icon(name, size = 20, extra = ''){
  const d = ICON_PATHS[name] || ICON_PATHS.target;
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor"
    stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
    style="display:block;flex-shrink:0;${extra}">${d}</svg>`;
}

/** Filled variant — for the check marks and play buttons that need weight. */
function iconFill(name, size = 20){
  const d = ICON_PATHS[name] || ICON_PATHS.target;
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="currentColor" stroke="none"
    aria-hidden="true" style="display:block;flex-shrink:0">${d}</svg>`;
}
