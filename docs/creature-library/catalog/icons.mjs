// UI icons drawn on a 24 unit grid
const glyphs = {
  search: '<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>',
  save: '<path d="M6 3.5h12a1 1 0 0 1 1 1V21l-7-4.4L5 21V4.5a1 1 0 0 1 1-1Z"/>',
  x: '<path d="m6 6 12 12m0-12L6 18"/>',
  sliders:
    '<path d="M3 7h5m5 0h8M3 17h9m5 0h4"/><circle cx="10.5" cy="7" r="2.5"/><circle cx="14.5" cy="17" r="2.5"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  right: '<path d="m9 6 6 6-6 6"/>',
  mountain: '<path d="M2 19 11 4l4.5 7.5L18 8l5 11ZM7 11l3 1 2-2 2 1m1.5.5-3.4 5.6"/>',
  guide: '<path d="M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15"/>',
  cube: '<path d="m12 2 9 5v10l-9 5-9-5V7Zm0 20V12L3 7m9 5 9-5M7.5 4.5l9 5"/>',
  download: '<path d="M4 15v5h16v-5M12 3v12m-5-5 5 5 5-5"/>',
  play: '<path d="M6 4v16l14-8Z"/>',
  leaf: '<path d="M20 3C17 6 8 3 5 9c-3 6 2 11 7 10 7-1 9-9 8-16ZM3 22Q6 16 15 10"/>',
  stack: '<path d="m2 7 10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.3 9a2.8 2.8 0 1 1 4.4 2.3Q12 12.4 12 14m0 3v.1"/>',
}
export function icon(name, size = 18, fill = false) {
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${glyphs[name]}</svg>`
}
export const emblem = `<svg viewBox="0 0 44 44" width="42" height="42" fill="none" aria-hidden="true" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round">
<path d="M22 2 41 13v18L22 42 3 31V13Z"/><path d="M10 13q5 3 12 14 7-11 12-14L22 36Z" fill="currentColor" stroke="none"/><path d="M6 17q7 2 11 8L6 22m32-5q-7 2-11 8l11-3M8 27l9 4 5 6 5-6 9-4M17 16l5-8 5 8-5 6Z"/></svg>`
