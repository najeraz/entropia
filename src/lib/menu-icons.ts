// SPDX-License-Identifier: GPL-3.0-only
/** Line icons shared by the toolbar menu (plain DOM) and the panel's "⋯" menus (Preact). */
const PATHS = {
  panel: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M14 4v16"/>',
  go: '<path d="M8 16 17 7M9 7h8v8"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.1.9-1.1 1.8M12 16.8v.1"/>',
  export: '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>',
  import: '<path d="M12 16V5M7 9.5l5-5 5 5M5 20h14"/>',
  saved: '<path d="M10.5 20H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v3.5M8 7.5h5M8 11.5h3.5M17 12.5V21M13.5 17.5 17 21l3.5-3.5"/>',
  folderAdd: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM12 10.5v5M9.5 13h5"/>',
  folderRemove: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM9.5 13h5"/>',
  rename: '<path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/>',
  trash: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  file: '<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/>',
} as const;

export type MenuIcon = keyof typeof PATHS;

export const menuIconSvg = (icon: MenuIcon): string =>
  `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[icon]}</svg>`;
