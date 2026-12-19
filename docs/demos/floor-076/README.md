# 第 76 層「弧光之層」3D Demo

瀏覽器灰盒 Demo（Three.js，程序化幾何、無二進位資產）：爐心市與遠征隊名冊牆、守冊機・零號、避弧銅柱安全路、雲緣草甸、鰭片林、繫風營、拾晶棚、導光迷宮塔，以及繞爐心市漂流的失控遠征旗艦（守層 Boss）。

- 弧流週期 90 分鐘在 Demo 中加速為 90 秒（靜弧 30／漲弧 20／滿弧 15／退弧 25 秒），光帶即時掃移全層
- 積電機制：滿弧在光帶內累積、銅柱旁洩電，五層滿載減速並震屏
- 主線《歸還人數》可玩：與伊恩・維爾對話、收集蒼穹風晶、在名冊牆三選一記名、踏入競技場迎戰遠征旗艦（紅圈俯衝、半血後藍圈落雷）
- 進度自動保存（localStorage）：重新整理不歸零；URL 加 `?reset=1` 清除存檔重開
- 操作：WASD／虛擬搖桿移動、拖曳視角、Shift 奔跑、E 互動、空白鍵跳躍；右下可跳轉弧流時段
- URL 參數：`?autostart=1&phase=2&view=tower`（view: town/roster/tower/fin/camp/sheds/gate/aerial）

本機預覽：在 repo 根目錄執行 `python3 -m http.server --directory docs`，開啟 `http://localhost:8000/demos/floor-076/`。
內容為非營利原創同人創作，CC BY-SA 4.0；程式碼 MIT。
