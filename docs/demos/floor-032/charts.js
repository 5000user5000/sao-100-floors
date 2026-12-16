// Local map in metres. The long route is shown with lateral exaggeration.
import { t } from './i18n.js';
import { stops } from './state.js';
const xy = (x, y) => [98 + 8 * x, 385 - (y + 39) * 1.8];
export function chart(s) {
  const p = s.local032,
    [x, y] = xy(p.x, p.y);
  const dots = stops
    .map(([id, , a, b]) => {
      const [u, v] = xy(a, b),
        seen = s.world_flags[id],
        left = id === 'flower';
      const ty = v + (left ? 23 : id === 'pear' ? -4 : id === 'gate' ? 3 : 4),
        tx = left ? 6 : 157;
      return (
        '<g fill="' +
        (seen ? '#885315' : '#41586a') +
        '"><path d="M' +
        u +
        ' ' +
        v +
        ' L' +
        (left ? 59 : 151) +
        ' ' +
        (ty - 4) +
        '" stroke="currentColor" stroke-width=".8"/><circle cx="' +
        u +
        '" cy="' +
        v +
        '" r="4" fill="' +
        (seen ? '#ef9e21' : 'white') +
        '" stroke="#865b1a"/><text x="' +
        tx +
        '" y="' +
        ty +
        '">' +
        t('stop_' + id) +
        '</text></g>'
      );
    })
    .join('');
  const blocks = [];
  for (const sign of [-1, 1])
    for (const offset of [-25, -13, 1, 12, 23]) {
      const [u, v] = xy(5 * sign, offset);
      blocks.push(
        '<rect x="' +
          (u - 8) +
          '" y="' +
          (v - 6) +
          '" width="16" height="12" rx="1" fill="#b39771" stroke="#937655"/>',
      );
    }
  const trees = Array.from(
    { length: 38 },
    (_, j) =>
      '<circle cx="' +
      (98 + (j % 2 ? 1 : -1) * (30 + 12 * Math.sin(j * 4))) +
      '" cy="' +
      (17 + j * 2.25) +
      '" r="' +
      (5 + (j % 4)) +
      '" fill="' +
      (j % 3 ? '#87ae91' : '#699884') +
      '"/>',
  ).join('');
  return `<svg class="route" viewBox="0 0 270 406" role="img" aria-label="${t('route')}">
 <rect width="270" height="406" rx="6" fill="#e0e8e2"/>
 <rect y="124" width="270" height="133" fill="#a9cdda"/>
 <path d="M0 143 Q55 112 130 148T265 139 M0 216 Q48 189 129 223T265 212" stroke="#d9ecf3" fill="none"/>
 ${trees}${blocks.join('')}
 <path d="M98 22V124 M98 256V383" stroke="#f9f3e5" stroke-width="27"/>
 <rect x="79" y="122" width="38" height="137" fill="#c7b99e" stroke="#9f8a65"/>
 <rect x="63" y="181" width="70" height="18" rx="7" fill="#dacdb4" stroke="#9f8a65"/>
 <path d="M98 24V380" stroke="#958975" stroke-dasharray="4 3" fill="none"/>
 <text x="16" y="24">↑ ${t('compass')}</text><text x="9" y="164" fill="#486f89">${t('falls')}</text>${dots}
 <g transform="translate(${x},${y}) rotate(${(p.yaw * 180) / Math.PI})"><circle r="11" fill="#2489ac" opacity=".3"/><path d="M0 -10L7 7L0 4L-7 7Z" fill="#097c9c" stroke="white" stroke-width="1.5"/></g></svg>`;
}
export function radarBase(x, y) {
  const svg = (name, attr) => '<' + name + ' ' + attr + '/>';
  const Y = (a) => 50 + 2.2 * (y - a),
    X = (a) => 50 + 2.2 * (a - x);
  const rect = (a, b, w, d, c) =>
    svg(
      'rect',
      'x="' +
        X(a) +
        '" y="' +
        Y(b) +
        '" width="' +
        2.2 * w +
        '" height="' +
        2.2 * d +
        '" fill="' +
        c +
        '"',
    );
  let body =
    rect(-40, 106, 80, 74, '#509abd') +
    rect(-2.51, 170, 5.02, 64, '#c5dbbd') +
    rect(-3.85, 106, 7.7, 74, '#e7e3ce') +
    rect(-6, 73, 12, 8, '#e7e3ce') +
    rect(-5.2, 32, 10.4, 75, '#ded7c2');
  for (const a of [-5.2, 3.4])
    for (const b of [-24, -13, 1, 12, 23]) body += rect(a, b + 2, 1.8, 4, '#ba8446');
  return body;
}
