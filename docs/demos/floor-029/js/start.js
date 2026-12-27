// 起始畫面：版型和登入是各樓層共用的一套（vendor/link-start），這裡只填第 29 層的內容。
import { NOTE } from './edition.js';
import { mountStartScreen } from '../vendor/link-start/start-screen.js';
const $ = i => document.getElementById(i);
export const screen = mountStartScreen({
  floor: 29, title: '薄冰湖', subtitle: 'THIN ICE LAKE', canvas: $('cv'),
  theme: { gold: '#ffdca0', seal: '#a03a2c', hover: '#ffd083', ink: '#14283c', shade: '8,20,38' },
  corners: [{ id: 'help', label: '操作說明', side: 'left' }, { id: 'settings', label: '設定' }, { id: 'info', label: '版本與授權' }],
  note: NOTE,
  blocked: () => !$('panel').hidden, muted: () => screen.muted?.() ?? false, calm: () => screen.calm?.() ?? false,
});
