---
ai_assisted: true
ai_role: "ChatGPT 協助場景、程式與測試，參照朵朵 Kamdet Explore Demo v0.1"
human_curator: "@waqas86812"
human_reviewed: false
---

# Kamdet · 南城門 / South Gate — v0.2.0-alpha.1

原創探索原型，依 Floor 074 設計（先驅 @roblox01011，層主 @waqas86812）。
範圍限南門與城內大道，38 × 50 m。以門中心為局部原點（舊 Demo 的 z=48），
+X 東、-Z 北、+Y 高，單位 m。出生 (0,0,10)，視高 1.64，碑心 (0,0,-28)。
不是全層座標。平地圓形足跡碰撞，無跳躍、戰鬥、交易、傳送或正式存檔。
地標觸發只驗旅程，不代表安全區已套用傷害規則。旅舍為外觀，欄杆是施工邊界。

在倉庫根目錄執行 `python -m http.server 8074 --bind 127.0.0.1 --directory docs`，
開啟 http://127.0.0.1:8074/demos/floor-074/ 。需 HTTP、WebGL 2 及 import map。
Start at the south gate. WASD moves, hold left Shift to run, drag to look.
Walk to the waystone, resume to return or restart. Esc or Ⅱ pauses.
Touch uses a left pad plus drag. Switch languages with EN / 中文 or open ?lang=en.

- S04/S05 使用共用天空、F001 cinema、F041 Three r170，沿用 rAF 時戳並限制 dt ≤ 0.05s。
  固定展示日光、關閉星光閃爍、靜態陰影。F074 天幕 310 m，未註冊共用預設。
- S08 只在原型試用 mountDesktop 的移動與 Esc，直接拖曳處理視角，未改全塔按鍵。
- S13 用 createExploration({storage:null})，重來清空本次探索。不讀寫正式玩家 ID、進度或偏好。
- S12 預設依 Studio v0.1.0 build_kit.py 的門牆規格程序建模。私有測試伺服器可由
  ?studio=1 提供 kit/courtyard-gate.glb、kit/dry-stone-wall.glb；採 F010 GLTFLoader，
  材質只取原始底色合批，並非完整 PBR。模型不納入此目錄，普通伺服器請勿加此參數。
- S22 加 ?dev=1 開啟統計和 window.__demo；tests/views.json 是固定機位驗收設定。
  setView 僅供 QA，不代表實走。測試用臨時瀏覽器設定檔。
- 根目錄執行 node --test docs/demos/floor-074/tests/movement.test.mjs 和
  python scripts/validate_floors.py、python scripts/validate_demos.py、python scripts/validate_integration.py。
- 人工複驗：看向門洞，斜走推柱並沿牆滑行，中央進出；走到碑再返回；檢查暫停、
  失焦 5 秒、恢復、重來、翻譯；三輪離場重入檢查 GPU 記憶體，記錄裝置與 FPS。
