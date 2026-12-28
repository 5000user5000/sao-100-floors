// 起始畫面：版型和 LINK START 進場動畫是各樓層共用的一套（vendor/link-start/），這裡只填第 52 層的內容
import { mountStartScreen } from '../../floor-029/vendor/link-start/start-screen.js';
const $ = i => document.getElementById(i);
export const screen = mountStartScreen({
  floor: 52, title: '懸穀城', subtitle: 'THE HANGING GRANARIES', canvas: $('cv'),
  theme: { gold: '#f3d598', seal: '#a9752c', hover: '#ffe0a0', ink: '#1b2740', shade: '13,20,34' },
  corners: [{ id: 'help', label: '操作說明', side: 'left' }, { id: 'settings', label: '設定' }, { id: 'info', label: '版本與授權' }],
  note: '非官方同人作品，沒有取得《刀劍神域》原作權利人授權，不收費、不營利。',
  blocked: () => !$('panel').hidden, muted: () => screen.muted?.() ?? false, calm: () => screen.calm?.() ?? false,
});
