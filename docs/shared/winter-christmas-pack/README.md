# 聖誕冬日 3D 素材包 v1.0（Winter & Christmas 3D Pack）

> 趁著打磨第 90 層《蒼穹迴廊》（Floor 090 仍在驗收中），先從全城模型庫抽出 **46 件最具聖誕與暖冬氣氛的 3D 資產（合計 `19.77 MB`）** 提前開放至全服共用區，方便第 1～100 層作者直接佈置冬日活動廣場與雪國街景！

- **貢獻者（Contributor）**：`Km`（第 90 層《蒼穹迴廊》層主）
- **授權條款（License）**：**`CC BY-SA 4.0`**（非營利原創同人 3D 資產；改作與轉載請保留原作者署名、AI 協作標註並以相同方式分享）
- **AI 協作標註（AI Collaboration Disclosure）**：概念參考圖與基礎 3D 網格經 **Tripo Studio（H3.5）** AI 輔助生成，並經人工四方向朝向審校、**Blender 5.3** `1e-5` UV 接縫焊接／精準減面、獨立中空碰撞殼（`*_col.glb`）與遠景 `LOD1` 製作、WebP 貼圖封裝及 WebGL（Three.js）實機驗收。
- **格式相容性（Format Compatibility）**：
  - 容器格式：**glTF 2.0 Binary (`.glb`)**，標準 PBR Metallic-Roughness 工作流，內嵌 **`EXT_texture_webp`** 貼圖。
  - 解碼相容：**`0 Draco` / `0 Meshopt`**——原生 `THREE.GLTFLoader`、Blender、Unity、Unreal Engine 5（Datasmith / glTF Importer）、Godot 4 **免裝任何解碼器即可直載**。
  - 體積合規：單檔 **`81.6 KB – 1.79 MB`**，全部 `<= 3.00 MB`（符合倉庫輕量化規範）。
  - *(註：`assets/README.md` 建議可選 `EXT_meshopt_compression`；本包為保留最大跨引擎通用性與免 WASM 依賴，刻意保持零壓縮幾何，各樓層如需再壓低下載流量可自行用 `gltf-transform meshopt` 或調整貼圖解析度二次壓縮。)*
- **共用路徑與下載方式**：
  - 倉庫內引用：`docs/shared/winter-christmas-pack/`（各樓層 `docs/demos/floor-XXX/` 請直接以相對路徑 `../../shared/winter-christmas-pack/...` 引用，**嚴禁重複複製 `.glb` 進別層目錄**）
  - 網頁即用下載包：[`f090-winter-christmas-pack-v1-web-ready.zip`](https://github.com/tommykm/sao-100-floors/releases/download/winter-christmas-pack-v1.0/f090-winter-christmas-pack-v1-web-ready.zip)（`19.77 MB` 未壓縮／`16.37 MB` ZIP，46 件）
  - 高畫質原始母檔包：[`f090-winter-christmas-pack-v1-raw-2k-masters.zip`](https://github.com/tommykm/sao-100-floors/releases/download/winter-christmas-pack-v1.0/f090-winter-christmas-pack-v1-raw-2k-masters.zip)（39 件獨立原始 2K 母檔，`186.10 MB` 未壓縮／`175.99 MB` ZIP，供 UE5 / Unity / Godot 或自行壓縮使用；含未轉向高模，請勿直接丟進網頁）
  - Release 總覽：[winter-christmas-pack-v1.0](https://github.com/tommykm/sao-100-floors/releases/tag/winter-christmas-pack-v1.0)

---

## 包含內容總覽（46 件）

- **A. 核心聖誕與節慶裝飾（6 件）**：跨街迎賓暖燈松枝拱門（含中空 `_col.glb`）、花環暖燈柱、紅圍巾木桶帽大雪人、雙人暖毯客運雪橇、原木運貨雪橇
- **B. 覆雪聖誕松林與冬青紅果植物（14 件）**：茂密冷杉、錐形幼松、寬冠雪松、雙叉古松（4 款皆附遠景 `LOD1`）、紅果冬青灌木＋球形／低叢覆雪灌木、冬青長樹籬、木桶松枝紅果花盆、石砌冬青花槽
- **C. 聖誕市集條紋木攤（6 件）**：酒紅、墨綠、深藍 A/B、暖赭 A/B 六款覆雪木攤
- **D. 暖冬歐式街燈、火盆與奶油積雪堆（11 件）**：單頭／彎鉤／雙頭／矮腳 4 款街燈、方形／三腳／圓石 3 款火盆、4 款積雪堆（牆根／街角／低丘／大堆）
- **E. 冬日小鎮節慶擴充件（9 件）**：八角小涼亭（附 `_col.glb`）、遮棚長椅亭（附 `_col.glb`）、扶手長椅、牛奶籃、郵筒、A 字招牌、指路燈牌

---

## 使用建議

1. **統一朝向與比例規範**：
   - 所有物件正面統一朝 **Three.js `+Z`**（Blender `-Y`）；長條樹籬沿 **`X` 軸**；雪橇／貨橇長邊沿 **`Z` 軸**且車頭朝 **`+Z`**。
   - **4 款雪松**與 **6 款市集攤位**為**歸一化高度 `1.0`**，載入後**必須設定 `targetHeight`** 等比縮放（建議：攤位 `2.62–2.65 m`、幼松 `8–12 m`、茂密冷杉 `11.8–13.5 m`、寬冠雪松 `14.5–16.8 m`、雙叉古松 `16–18.5 m`）；其餘物件已校準 `1 Unit = 1 Meter`。
2. **碰撞分離（勿直接拿高模跑三角網格碰撞）**：
   - 跨街拱門、八角小涼亭與遮棚長椅亭請務必掛接隨附的 `colliders/*_col.glb`（無材質中空碰撞殼，可正常步行穿過）。
   - 街燈與松樹建議僅建立極簡細圓柱底座碰撞（燈座 `r = 0.35 m`、樹幹 `r = 0.45 m`），避免樹冠／燈罩卡人。
3. **效能與顯存建議**：
   - 大量重複件請用 **`THREE.InstancedMesh`** 合批（跨度 `> 160 m` 且數量 `>= 16` 再切 `2×2 = 4` 桶），並搭配距離隱藏（`75–145 m`）與雙級 LOD（`80–92 m` 切換 `LOD1`）。
   - 本包完整保留 **`alpine_pine_bushy_lod1`、`alpine_pine_wide_lod1` 之 `2K WebP` 貼圖**（未預先降質）；低配網頁端或手機樓層可自行視顯存預算壓回 `1K WebP`。
   - 若未來遷移至 **UE5 / Unity / Godot**，建議搭配 GitHub Release 中的 `raw-2k-masters` 母檔與硬體貼圖壓縮（BC7）使用。
4. **材質調校**：
   - 小道具建議設 `anisotropy = 4`、大件設 `8`、`envMapIntensity = 1.1`；搭配 HDR Bloom 後製時可微調燈芯與暖窗 `emissiveIntensity`。

---

## 完整實測規格表（46 件）

### A. 核心聖誕與節慶裝飾（6 件）
| 檔名 | 用途 | 大小 | 三角面 | 原始尺寸 `X × Y × Z (m)` | 貼圖 | 備註 |
| :--- | :--- | ---: | ---: | :--- | :--- | :--- |
| `props/f090_festive_arch.glb` | 跨街迎賓暖燈松枝拱門 | `541.8 KB` | `7,500` | `12.47 × 7.43 × 2.63` | 1K WebP | 中空貫穿，配 `_col.glb` |
| `colliders/f090_festive_arch_col.glb` | 跨街拱門貼身碰撞殼 | `115.2 KB` | `3,200` | `12.49 × 7.46 × 2.62` | 無材質 | 0-Draco，中空可步行穿過 |
| `props/f090_garland_pillar.glb` | 節慶松枝花環暖燈柱 | `481.5 KB` | `4,500` | `1.16 × 3.81 × 1.14` | 1K WebP | 街道兩側／廣場入口 |
| `props/f090_snowman.glb` | 紅圍巾木桶帽覆雪大雪人 | `269.4 KB` | `4,499` | `0.84 × 1.68 × 0.85` | 1K WebP | 原生 1:1 人高彩蛋尺寸 |
| `props/f090_horse_sleigh.glb` | 雙人暖毯節慶客運雪橇 | `368.3 KB` | `4,500` | `1.34 × 1.54 × 2.73` | 1K WebP | 長邊沿 `Z`，車頭朝 `+Z` |
| `props/f090_cargo_sled.glb` | 覆雪原木運貨雪橇車 | `378.7 KB` | `4,500` | `0.92 × 1.18 × 2.16` | 1K WebP | 長邊沿 `Z`，車頭朝 `+Z` |

### B. 覆雪聖誕松林與冬青紅果植物（14 件，含 4 對 LOD）
| 檔名 | 用途 | 大小 | 三角面 | 原始尺寸 `X × Y × Z (m)` | 貼圖 | 備註 |
| :--- | :--- | ---: | ---: | :--- | :--- | :--- |
| `props/f090_alpine_pine_bushy.glb` | 茂密高寒覆雪大冷杉（LOD0） | `1,669.6 KB` | `20,000` | 歸一化高 `1.0` | **2K WebP** | 建議 `targetHeight: 11.8–13.5m` |
| `props/f090_alpine_pine_bushy_lod1.glb` | 茂密大冷杉遠景（LOD1） | `965.9 KB` | `4,800` | 歸一化高 `1.01` | **2K WebP** | 保留 2K，建議 `> 85m` 切換 |
| `props/f090_alpine_pine_young.glb` | 錐形幼松／標準聖誕樹型（LOD0） | `1,307.3 KB` | `9,914` | 歸一化高 `1.0` | **2K WebP** | 建議 `targetHeight: 8–12m` |
| `props/f090_alpine_pine_young_lod1.glb` | 錐形幼松遠景（LOD1） | `331.3 KB` | `3,799` | 歸一化高 `1.0` | 1K WebP | 建議 `> 80m` 切換 |
| `props/f090_alpine_pine_wide.glb` | 寬冠雪松（LOD0） | `1,831.2 KB` | `20,000` | 歸一化高 `1.0` | **2K WebP** | 建議 `targetHeight: 14.5–16.8m` |
| `props/f090_alpine_pine_wide_lod1.glb` | 寬冠雪松遠景（LOD1） | `1,077.0 KB` | `4,800` | 歸一化高 `1.0` | **2K WebP** | 保留 2K，建議 `> 85–90m` 切換 |
| `props/f090_alpine_pine_old.glb` | 雙叉古松（LOD0） | `1,374.7 KB` | `9,938` | 歸一化高 `1.0` | **2K WebP** | 建議 `targetHeight: 16–18.5m` |
| `props/f090_alpine_pine_old_lod1.glb` | 雙叉古松遠景（LOD1） | `454.7 KB` | `3,800` | 歸一化高 `0.96` | 1K WebP | 建議 `> 92m` 切換 |
| `props/f090_snow_bush_c.glb` | **紅果冬青覆雪灌木** | `357.0 KB` | `2,197` | `1.52 × 0.97 × 1.48` | 1K WebP | 聖誕紅綠配感最佳 |
| `props/f090_snow_bush_a.glb` | 球形覆雪常綠灌木 | `448.9 KB` | `3,174` | `1.20 × 0.77 × 1.13` | 1K WebP | 牆腳／花壇邊緣 |
| `props/f090_snow_bush_b.glb` | 寬扁覆雪低叢灌木 | `311.2 KB` | `2,200` | `1.81 × 0.70 × 1.67` | 1K WebP | 庭園地被層次 |
| `props/f090_snow_hedge.glb` | 覆雪冬青長條樹籬 | `294.5 KB` | `2,200` | `3.19 × 1.16 × 0.80` | 1K WebP | 長邊沿 `X` 軸 |
| `props/f090_barrel_planter_b.glb` | **木桶松枝紅果花盆** | `391.5 KB` | `4,500` | `1.12 × 0.78 × 0.88` | 1K WebP | 門廊左右對稱擺放 |
| `props/f090_planter_box_a.glb` | 雕刻石砌冬青漿果花槽 | `323.6 KB` | `4,500` | `1.63 × 0.92 × 0.87` | 1K WebP | 廣場與街角裝飾 |

### C. 聖誕市集條紋木攤（6 件，`targetHeight` 建議 `2.62–2.65m`）
| 檔名 | 用途 | 大小 | 三角面 | 貼圖 | 備註 |
| :--- | :--- | ---: | ---: | :--- | :--- |
| `props/f090_stall_red.glb` | 酒紅條紋覆雪木攤 | `280.7 KB` | `4,500` | 1K WebP | 歸一化高 `1.0` |
| `props/f090_stall_green.glb` | 墨綠條紋覆雪木攤 | `307.6 KB` | `4,500` | 1K WebP | 歸一化高 `1.0` |
| `props/f090_stall_blue.glb` | 深藍條紋覆雪木攤 A | `278.5 KB` | `4,500` | 1K WebP | 歸一化高 `1.0` |
| `props/f090_stall_warm.glb` | 暖赭條紋覆雪木攤 A | `335.8 KB` | `4,500` | 1K WebP | 歸一化高 `1.0` |
| `props/f090_stall_blue_b.glb` | 深藍條紋覆雪木攤 B | `336.8 KB` | `4,500` | 1K WebP | 歸一化高 `1.0` |
| `props/f090_stall_warm_b.glb` | 暖赭條紋覆雪木攤 B | `312.4 KB` | `4,500` | 1K WebP | 歸一化高 `1.0` |

### D. 暖冬歐式街燈、火盆與奶油積雪堆（11 件）
| 檔名 | 用途 | 大小 | 三角面 | 原始尺寸 `X × Y × Z (m)` | 貼圖 | 備註 |
| :--- | :--- | ---: | ---: | :--- | :--- | :--- |
| `props/f090_lamp_single_a.glb` | 歐式單頭覆雪鍛鐵街燈 | `298.1 KB` | `2,800` | `1.63 × 4.14 × 1.80` | 1K WebP | 細圓柱底座碰撞 `r=0.35m` |
| `props/f090_lamp_single_b.glb` | 彎鉤捲花吊燈街燈 | `250.5 KB` | `2,800` | `1.86 × 4.15 × 1.16` | 1K WebP | 街巷兩側 |
| `props/f090_lamp_double.glb` | 歐式雙頭覆雪廣場街燈 | `317.0 KB` | `3,000` | `2.71 × 4.35 × 1.50` | 1K WebP | 廣場主燈 |
| `props/f090_lamp_bollard.glb` | 矮腳石座花園暖燈柱 | `278.5 KB` | `2,400` | `0.63 × 1.45 × 0.57` | 1K WebP | 門口引導與步道邊 |
| `props/f090_brazier_square.glb` | 方形石座哥德炭火盆 | `344.4 KB` | `4,500` | `1.73 × 1.67 × 1.73` | 1K WebP | 配暖橘點光或烘焙光池 |
| `props/f090_brazier_tripod.glb` | 三腳鍛鐵暖火盆 | `475.2 KB` | `4,500` | `1.48 × 1.58 × 1.49` | 1K WebP | 入口與攤邊 |
| `props/f090_brazier_stone.glb` | 圓形矮石暖火盆 | `273.2 KB` | `4,500` | `2.17 × 1.21 × 2.17` | 1K WebP | 涼亭／圍爐中央 |
| `props/f090_snowbank_a.glb` | 牆根長條積雪堆 A | `101.9 KB` | `1,400` | `4.20 × 0.52 × 1.65` | 1K WebP | 蓋住牆角硬接縫 |
| `props/f090_snowbank_b.glb` | 街角中厚積雪堆 B | `82.3 KB` | `1,400` | `3.60 × 0.95 × 1.80` | 1K WebP | 轉角堆雪過渡 |
| `props/f090_snowbank_c.glb` | 圓潤低矮積雪丘 C | `88.5 KB` | `1,398` | `2.86 × 0.65 × 2.22` | 1K WebP | 路緣零星點綴 |
| `props/f090_snowbank_d.glb` | 大面積風吹積雪堆 D | `81.6 KB` | `1,400` | `5.11 × 1.16 × 3.79` | 1K WebP | 空地自然起伏 |

### E. 冬日小鎮節慶擴充件（9 件）
| 檔名 | 用途 | 大小 | 三角面 | 原始尺寸 `X × Y × Z (m)` | 貼圖 | 備註 |
| :--- | :--- | ---: | ---: | :--- | :--- | :--- |
| `props/f090_gazebo_small.glb` | 廣場八角木石小涼亭 | `397.8 KB` | `8,500` | `5.89 × 5.60 × 5.26` | 1K WebP | 配 `_col.glb` |
| `colliders/f090_gazebo_small_col.glb` | 八角涼亭貼身碰撞殼 | `32.9 KB` | `2,800` | — | 無材質 | 0-Draco，中空可走進 |
| `props/f090_bench_shelter.glb` | 遮棚木長椅候車亭 | `345.9 KB` | `4,500` | `3.23 × 2.64 × 1.86` | 1K WebP | 配 `_col.glb` |
| `colliders/f090_bench_shelter_col.glb` | 遮棚長椅亭貼身碰撞殼 | `80.5 KB` | `2,000` | — | 無材質 | 0-Draco，中空可坐靠 |
| `props/f090_bench_armrest.glb` | 覆雪扶手木長椅 | `345.7 KB` | `4,500` | `1.99 × 1.04 × 0.85` | 1K WebP | 街道與廣場休憩 |
| `props/f090_milk_crates.glb` | 牛奶瓶木箱籃 | `385.8 KB` | `4,500` | `1.30 × 0.86 × 1.33` | 1K WebP | 門前生活感擺件 |
| `props/f090_mailbox.glb` | 復古街頭郵筒 | `244.1 KB` | `4,500` | `0.83 × 1.52 × 0.83` | 1K WebP | 入口與店鋪旁 |
| `props/f090_aframe_sign.glb` | 商店 A 字木黑板招牌 | `318.0 KB` | `4,500` | `0.84 × 1.28 × 0.81` | 1K WebP | 正面朝 `+Z` |
| `props/f090_signpost_b.glb` | 帶燈木質十字指路牌 | `358.2 KB` | `4,500` | `1.73 × 3.48 × 1.60` | 1K WebP | 路口導覽 |

---

## Three.js 開箱即用載入範例

```js
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader(); // 0 Draco / 0 Meshopt，零額外解碼器

async function loadWinterProp(relPath, { targetHeight = null, sinkY = 0.03, isSmallProp = true } = {}) {
  const gltf = await loader.loadAsync(`../../shared/winter-christmas-pack/${relPath}`);
  const root = gltf.scene;
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const sc = targetHeight && size.y > 1e-4 ? targetHeight / size.y : 1.0;

  root.scale.setScalar(sc);
  root.position.set(-center.x * sc, -box.min.y * sc - sinkY, -center.z * sc);

  root.traverse((o) => {
    if (o.isMesh && o.material) {
      o.material.envMapIntensity = 1.1;
      if (o.material.map) o.material.map.anisotropy = isSmallProp ? 4 : 8;
    }
  });
  return root;
}

const arch = await loadWinterProp('props/f090_festive_arch.glb', { sinkY: 0.04, isSmallProp: false });
const redStall = await loadWinterProp('props/f090_stall_red.glb', { targetHeight: 2.65, sinkY: 0.03 });
const pine = await loadWinterProp('props/f090_alpine_pine_bushy.glb', { targetHeight: 13.0, sinkY: 0.18, isSmallProp: false });
```