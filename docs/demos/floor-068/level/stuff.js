// What the city is made of: one row per layer of the shared surface atlas · MIT · AI-assisted · @5000user5000

const f1 = '../floor-001/textures/pbr/', f90 = '../floor-090/textures/', f15 = '../floor-015/assets/textures/pbr/floor15_';

// `size` is metres per repeat. `grain` turns the picture along the longer side of a beam.
// `draw` layers are painted on load. The rest are surfaces other floors already ship, read in place.
// What is known of their rights is in floors/floor-068/assets.md.
export const stuff = {
  ashlar: { size: 4, draw: 'ashlar', from: { diff: f90 + 'stone_detail_2k_diff.webp', nor: f90 + 'stone_detail_2k_nor.webp' } },
  brick: { size: 3.1, from: { diff: f90 + 'pbr_2k/fortress_stone_diff.webp', nor: f1 + 'castle_stone_nor.webp', rough: f1 + 'castle_stone_rough.webp' } },
  cobble: { size: 3.2, from: { diff: f1 + 'cobble_diff.webp', nor: f1 + 'cobble_nor.webp', rough: f1 + 'cobble_rough.webp' }, grey: 0.7 },
  slate: { size: 3, from: { diff: f90 + 'pbr_2k/fortress_slate_diff.webp', nor: f1 + 'roof_nor.webp', rough: f1 + 'roof_rough.webp' } },
  timber: { size: 1.7, grain: true, from: { diff: f90 + 'pbr_2k/fortress_timber_diff.webp', nor: f1 + 'oak_wood_nor.webp', rough: f1 + 'oak_wood_rough.webp' } },
  plank: { size: 2.6, grain: true, from: { diff: f15 + 'resin_timber_albedo.webp', nor: f15 + 'resin_timber_normal.webp', rough: f15 + 'resin_timber_roughness.webp' } },
  plaster: { size: 3, draw: 'plaster', from: { diff: f90 + 'pbr_2k/fortress_plaster_diff.webp', nor: f1 + 'plaster_nor.webp', rough: f1 + 'plaster_rough.webp' } },
  metal: { size: 1.6, metal: 1, draw: 'metal' },
  ash: { size: 4.5, from: { diff: f90 + 'snow_2k_diff.webp', nor: f90 + 'snow_2k_nor.webp', hra: f90 + 'snow_2k_hra.webp' } },
  cliff: { size: 11, from: { diff: f15 + 'basalt_cliff_albedo.webp', nor: f15 + 'basalt_cliff_normal.webp', rough: f15 + 'basalt_cliff_roughness.webp' } },
  flag: { size: 5, draw: 'flag', from: { diff: f90 + 'stone_detail_2k_diff.webp', nor: f90 + 'stone_detail_2k_nor.webp' } },
  marble: { size: 4, draw: 'marble' },
  cloth: { size: 1.1, draw: 'cloth' },
  bone: { size: 2.2, draw: 'bone' },
  glass: { size: 1 },
};
Object.keys(stuff).forEach((name, i) => { stuff[name].layer = i; stuff[name].name = name; });
export const layerCount = Object.keys(stuff).length;

// Dolvarren's colours. Moonlight makes the stone blue, so the stone itself stays warm and pale.
export const tone = {
  bone: 0xe9e0d2, lime: 0xcfc7ba, ash: 0xb9b6b4, grey: 0x9a9aa0, soot: 0x6c6a70, night: 0x4a4c58, black: 0x2c2b31,
  oak: 0x9a7f66, wood: 0x7d6450, dark: 0x54443a, pitch: 0x37302c,
  brass: 0xc79a55, bronze: 0x8a6a48, iron: 0x54575f, verdigris: 0x5f7f74, rust: 0x7a4a34, gold: 0xe2b45f,
  wine: 0x6b2230, blue: 0x27406e, indigo: 0x232a4c, cream: 0xd9ccb2, moss: 0x6f735c,
};
