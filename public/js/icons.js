const PATHS = {
  "target": '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  "zap": '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
  "users": '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  "clock": '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  "log-out": '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
  "arrow-left": '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
  "chevron-right": '<polyline points="9 18 15 12 9 6"/>',
  "crown": '<path d="M2 7l4.5 4L12 4l5.5 7L22 7l-2 11H4L2 7z"/>',
  "copy": '<rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  "trophy": '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
  "rotate": '<polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/>',
  "star": '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
  "smile": '<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/>',
  "minus": '<line x1="5" y1="12" x2="19" y2="12"/>',
  "plus": '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  "flag": '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/>',
  "check": '<polyline points="20 6 9 17 4 12"/>',
  "play": '<polygon points="5 3 19 12 5 21 5 3"/>',
  "user": '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  "lock": '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  "eye": '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
  "eye-off": '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/>',
  "settings": '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
};

export function icon(name, size = 20, cls = "") {
  const body = PATHS[name] || "";
  const klass = cls ? "icon " + cls : "icon";
  return `<svg class="${klass}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

// Solid versions for buttons and tiles that should read as filled shapes.
const SOLID_PATHS = {
  "zap": '<path d="M13.6 1.7 3.7 13.4c-.4.5 0 1.3.7 1.3h5.3l-1.5 6.9c-.1.6.6 1 1 .5l9.9-11.7c.4-.5 0-1.3-.7-1.3h-5.3l1.5-6.9c.1-.6-.6-1-1-.5z"/>',
  "users": '<circle cx="9" cy="7" r="4"/><path d="M9 13c-4.4 0-8 2.3-8 5.2V19c0 .7.6 1.3 1.3 1.3h13.4c.7 0 1.3-.6 1.3-1.3v-.8C17 15.3 13.4 13 9 13z"/><circle cx="17.5" cy="8" r="3"/><path d="M17.5 13c-.9 0-1.8.2-2.6.4 1.8 1.2 3.1 3 3.1 5.3v1.6h3.7c.7 0 1.3-.6 1.3-1.3v-.6c0-2.5-2.5-5.4-5.5-5.4z"/>',
  "target": '<path fill-rule="evenodd" d="M12 1a11 11 0 1 0 0 22 11 11 0 0 0 0-22zm0 3a8 8 0 1 1 0 16 8 8 0 0 1 0-16zM12 6.4a5.6 5.6 0 1 0 0 11.2 5.6 5.6 0 0 0 0-11.2zm0 2.2a3.4 3.4 0 1 1 0 6.8 3.4 3.4 0 0 1 0-6.8zM12 10.1a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8z"/>',
  "play": '<path d="M6.8 5.1v13.8a1 1 0 0 0 1.55.84l10.9-6.9a1 1 0 0 0 0-1.68L8.35 4.26A1 1 0 0 0 6.8 5.1Z"/>',
  "star": '<path d="M12 2.4l2.95 5.98 6.6.96-4.78 4.66 1.13 6.58L12 17.47l-5.9 3.11 1.13-6.58L2.45 9.34l6.6-.96L12 2.4z"/>',
};

export function iconFilled(name, size = 20, cls = "") {
  const solid = SOLID_PATHS[name];
  const body = solid || PATHS[name] || "";
  const paint = solid
    ? 'fill="currentColor" stroke="none"'
    : 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
  const klass = cls ? "icon " + cls : "icon";
  return `<svg class="${klass}" width="${size}" height="${size}" viewBox="0 0 24 24" ${paint} aria-hidden="true">${body}</svg>`;
}

const SWORDS =
  '<polyline points="14.5 17.5 3 6 3 3 6 3 17.5 14.5"/>' +
  '<line x1="13" y1="19" x2="19" y2="13"/>' +
  '<line x1="16" y1="16" x2="20" y2="20"/>' +
  '<line x1="19" y1="21" x2="21" y2="19"/>' +
  '<polyline points="14.5 6.5 18 3 21 3 21 6 17.5 9.5"/>' +
  '<line x1="5" y1="14" x2="9" y2="18"/>' +
  '<line x1="7" y1="17" x2="4" y2="20"/>' +
  '<line x1="3" y1="19" x2="5" y2="21"/>';

export function brandMark(size = 34) {
  const mark = Math.round(size * 0.68);
  return `<span class="brand-mark" style="width:${size}px;height:${size}px" aria-hidden="true"><svg width="${mark}" height="${mark}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${SWORDS}</svg></span>`;
}
