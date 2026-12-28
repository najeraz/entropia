// SPDX-License-Identifier: GPL-3.0-only
/** Line icons shared by the toolbar menu (plain DOM) and the panel's "⋯" menu (Preact). */
const PATHS = {
  panel: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M14 4v16"/>',
  go: '<path d="M8 16 17 7M9 7h8v8"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.1.9-1.1 1.8M12 16.8v.1"/>',
  export: '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>',
  import: '<path d="M12 16V5M7 9.5l5-5 5 5M5 20h14"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
} as const;

export type MenuIcon = keyof typeof PATHS;

export const menuIconSvg = (icon: MenuIcon): string =>
  `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[icon]}</svg>`;
