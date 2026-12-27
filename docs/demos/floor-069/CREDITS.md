---
floor: 69
ai_assisted: true
ai_role: "Claude 依層主指示寫程式與 Blender 腳本、整理來源與授權；已由層主審校（2026-12-27）"
human_curator: "@luckystar7810"
human_reviewed: true
---

# 第 69 層試走版：素材來源與授權

程式碼採 MIT，素材採 CC BY-SA 4.0，與本專案相同。three.js r170 從 jsDelivr 載入。

| 內容 | 檔案 | 來源 |
| :--- | :--- | :--- |
| 爐心塔、大廳、爐心石 | `models/f069_arch_hearth_*`、`models/f069_prop_hearth_heart.glb` | 原創，@luckystar7810 指示，Claude 寫 Blender 腳本產生。外觀參考本機 ComfyUI（FLUX.1 dev）產生的概念圖；模型和貼圖不含概念圖的像素，概念圖沒有放進這個 repo |
| 其他建築、圍牆、轉移門、座檯巨石、迷宮石碑與石像、狼洞 | 其餘 `models/f069_arch_*`、`models/f069_prop_*` | 原創，@luckystar7810 指示，Claude 寫腳本產生 |
| 四十把兵器、冰柱 | `models/f069_prop_weapons.glb`、`models/weapons_*`、`models/burst_*`、`models/trim_*` | 原創，同上 |
| 地形、雪地、石板、松樹 | `ground/`、`pines/` | 原創，腳本產生 |
| 轉移門的紋章與光柱 | `f069_town_fx.js` | 改自第 1 層 `docs/demos/floor-001/town-world.js` |
| 招牌字型 | 已轉成模型 | Cinzel，SIL OFL 1.1 |
| 霜鈴 | `models/f069_char_sorin.glb` | 原創造型；設定圖由本機 ComfyUI 依層主指示產生（Z-Image Turbo 畫初稿，Qwen-Image-Edit-2511 和 Lightning 加速模型改色、畫建模用設定圖），模型和貼圖由腳本產生，設定圖沒有放進這個 repo。姿勢換算自 Quaternius 通用動作庫（CC0）；走路參考 CMU 動作捕捉資料庫（mocap.cs.cmu.edu）的平均曲線 |
| 霜鬃狼 | `models/f069_monster_wolf.glb` | 改作自 `docs/shared/models/monsters/monster_wasteland_dire_wolf.glb`，CC BY-SA 4.0；減面、重做骨架與動作 |
| 遊蕩兵鎧 | `models/f069_monster_armor.glb` | 改作自 `docs/shared/models/monsters/monster_living_heavy_knight.glb`，CC BY-SA 4.0；減面、重做骨架與動作 |
| 冰原熊 | `models/f069_monster_bear.glb` | 參考圖由本機 ComfyUI（Z-Image Turbo）產生，TRELLIS.2 轉成 3D，再減面、加骨架與動作 |

## 生成模型的授權

2026-12-27 對照各模型公開的授權核對。這裡只使用模型的產出，沒有散布模型本身。

| 模型 | 用在哪裡 | 授權 | 結論 |
| :--- | :--- | :--- | :--- |
| [Z-Image Turbo](https://huggingface.co/Tongyi-MAI/Z-Image-Turbo) | 霜鈴設定圖、冰原熊參考圖 | Apache 2.0 | 可以用 CC BY-SA 4.0 釋出 |
| [Qwen-Image-Edit-2511](https://huggingface.co/Qwen/Qwen-Image-Edit-2511)、[Lightning](https://huggingface.co/lightx2v/Qwen-Image-Edit-2511-Lightning) | 霜鈴設定圖 | Apache 2.0 | 同上 |
| [TRELLIS.2](https://huggingface.co/microsoft/TRELLIS.2-4B) | 冰原熊的 3D 外形和貼圖 | MIT | 同上 |
| [BiRefNet](https://github.com/ZhengPeng7/BiRefNet)、[DRTK](https://github.com/facebookresearch/DRTK)、[CuMesh](https://github.com/JeffreyXiang/CuMesh) | TRELLIS.2 流程中的去背、貼圖烘焙、網格處理 | MIT | 同上 |
| [DINOv3](https://github.com/facebookresearch/dinov3/blob/main/LICENSE.md) | TRELLIS.2 流程中的圖片特徵 | DINOv3 License | 條款規範模型本身，沒有看到限制公開產出的條文 |
| [FLUX.1 dev](https://github.com/black-forest-labs/flux/blob/main/model_licenses/LICENSE-FLUX1-dev)、[ControlNet Union Pro 2.0](https://huggingface.co/Shakker-Labs/FLUX.1-dev-ControlNet-Union-Pro-2.0) | 只用在爐心的概念圖 | FLUX.1 [dev] Non-Commercial License | 模型限非商用，本專案不營利；成品不含它產生的圖 |

本機的 TRELLIS.2 節點用 DRTK 烘焙貼圖，沒有使用官方版的 nvdiffrast（限非商用）。

## 待核對

霜鬃狼和遊蕩兵鎧的共用底模標示 CC BY-SA 4.0，但[生物清冊](../../creature-library/registry/registry.json)記載原作者不明，要等管理員查提交 `6945e27b` 的製作紀錄。
