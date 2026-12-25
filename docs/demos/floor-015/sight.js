// S21 變透：鏡頭與主角之間的細物件以網點挖空。這裡放本層共用的一份實例，以及「哪些算細物件」的規則。
// ai_assisted: true · human_reviewed: false
import { createSeeThrough } from '../../shared/camera/see-through.js';

export const sight = createSeeThrough();

/**
 * 零件庫裡會變透的細物件。會踩在上面的（棧道、碼頭、階梯、橋）和房屋不列：
 * 視線管在主角腳邊會碰到地板，列進來腳前的地板會破洞。
 */
export const THIN_PROPS = new Set([
  'lamp_post', 'quay_lamp', 'tide_post', 'ward_post', 'tide_pile', 'line_mast', 'signpost', 'notice_board', 'bell_post', 'route_flag', 'tag_rack',
  'banner', 'banner_blue', 'banner_orange', 'banner_red', 'banner_teal', 'bunting', 'clothesline', 'fish_line', 'lantern', 'lantern_hang',
  'fence', 'fence_wattle', 'rope_post', 'rope_span', 'plank_beam', 'plank_post', 'sail_line',
  'drying_rack', 'shelf_wares', 'scarecrow', 'salt_rake', 'winch_stand', 'winch_wheel', 'crane', 'crane_net', 'planter',
  'stall_bread', 'stall_cloth', 'stall_cloth_sand', 'stall_fish', 'stall_fish_red', 'stall_gear', 'stall_pots', 'stall_produce', 'stall_produce_b', 'stall_salt',
  'canopy', 'canopy_cream', 'awning_wall', 'awning_wall_blue', 'tent', 'well', 'boat_mast', 'boat_sail',
  's_appletree', 's_appletree_b', 's_rotor', 'windmill_sails'
]);

/** 主城批次（world-town.js）裡會變透的種類 */
export const THIN_TOWN = new Set(['tent', 'brazier', 'board', 'shelter', 'stall']);

/** 棧道與候船台：只有欄杆和高過甲板的立柱算細物件，甲板本身保持實心。模組甲板頂面在 y = 0。 */
export const DECK_MODULES = new Set(['boardwalk_stilt_curved', 'trestle_bridge_cave', 'wood_jetty_dock', 'ferry_stage']);
export const isDeckRail = (x, y) => Math.abs(x) > 0.9 && y > 0.06;

/** 逐頂點標記；test(x, y, z) 回傳 true 的頂點可以變透 */
export function markVertices(geometry, test, BufferAttribute) {
  const p = geometry.attributes.position, a = new Uint8Array(p.count);
  for (let i = 0; i < p.count; i++) a[i] = test(p.getX(i), p.getY(i), p.getZ(i)) ? 1 : 0;
  geometry.setAttribute('thin', new BufferAttribute(a, 1));
  return geometry;
}
