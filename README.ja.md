![SAO 100 Floors — ソードアート・オンライン アインクラッド全100層オープンソース共創プロジェクト](./.github/social-preview.jpg)

# ⚔️ SAO 100 Floors — アインクラッド全100層オープンソース共創プロジェクト

> **「本当に空へ浮かぶ、鋼鉄の城でなければならない。」**
> —— 真のフルダイブ五感没入ハードウェアと物理環境シミュレーターが誕生するその日までに、世界中のプレイヤーと AI の力を結集し、浮遊城《アインクラッド》全 100 層の魂と設計図をすべて創り上げる非営利オープンソース企画です。
>
> 🌱 **Powered by [`The Seed`](https://github.com/waterdolphinkiller/the-seed)** — 本リポジトリは、純粋なオープンソース仮想世界コアエンジン [`waterdolphinkiller/the-seed`](https://github.com/waterdolphinkiller/the-seed)（自律カーネル・クロスワールド移行プロトコル Seed Nexus・Web3D ランタイム）上で稼働する **コミュニティ世界パック #001** です。

[繁體中文](./README.md) | [English](./README.en.md) | **🇯🇵 日本語** | [💬 公式 Discord](https://discord.gg/B5aDevWKFs) | [🏰 100層インタラクティブ観測塔（日本語版）](https://waterdolphinkiller.github.io/sao-100-floors/ja/) | [🎮 第1層《はじまりの街》3D実機デモ](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-001/) | [⚔️ イルファング 3Dボス戦](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-001/boss.html) | [🌬️ 第80層 3Dグレーボックス](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-080/)

<p align="left">
  <a href="https://discord.gg/B5aDevWKFs"><img src="https://img.shields.io/badge/Discord-公式コミュニティに参加（日本語チャンネルあり）-5865F2?style=for-the-badge&logo=discord&logoColor=white" alt="Join Official Discord" /></a>
</p>

> 💡 **日本語での参加・Issue 作成・Pull Request 投稿を大歓迎します！**
> ストーリー、ボス設計、NPC、マップ、BGM、3D モデル、コード——どんな得意分野でも OK。日本語単体でも、AI 翻訳併記でもそのまま受け付けています。

---

## 🎮 設定資料だけじゃない！今すぐ遊べる 28 の実機階層（26の3D＋2つの純2D原型）＆開発者ハブ

本企画は **データ駆動型（Data-Driven）ゲーム設計** を採用しており、各層の YAML/JSON データと連動する **28 のブラウザ実機プレイ可能階層**（**26 の 3D WebGL ワールド／原型**＋**2 つの純 2D インタラクティブ原型**）、**4 つの全層共用開発者ラボ**、そして **テキスト潜行エンジン** がすでに稼働しています：

| 実機 3D ビルド（26の 3D WebGL ワールド／原型） | 内容 | 今すぐプレイ / ソース |
| :--- | :--- | :--- |
| **🏰 第1層《はじまりの街》3Dワールド＆ボス戦** | 黒鉄宮ローズウィンドウ、6棟の欧州街並み、13種のPBR建築・NPC、4× MSAA Contact AO＋HDRI、8万本の翡翠草原、共用アバター動作庫 v2.0.0（71モーション）＆イルファング戦 | **[▶️ 今すぐプレイ](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-001/)** · [ボス戦](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-001/boss.html) · [`docs/demos/floor-001/`](./docs/demos/floor-001/) |
| **🌲 第3層《迷霧の森》3D散策プロトタイプ** | 層主 `@BearTechnician` 制作：記憶する霧、銅鈴と消音鈴、南縁の霧瀑探索 | **[▶️ 今すぐプレイ](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-003/)** · [`docs/demos/floor-003/`](./docs/demos/floor-003/) |
| **🍄 第5層《カルルイン無菌圏と菌毯外環》3D原型（v0.3）** | 層主 `@Dawnowo1101` 制作：乾燥した白石無菌圏、北燻蒸門の動的スチーム＆蛍光菌毯の五感対比、共用スカイ／BGM 統合 | **[▶️ 今すぐプレイ](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-005/)** · [`docs/demos/floor-005/`](./docs/demos/floor-005/) |
| **🏟️ 第7層《常夏カジノとモンスター闘技場》3D＋ボス戦** | 層主 `@kttcat` 制作：サントリーニ街並み、プレイ可能カジノ（ブラックジャック／ダイス）、図鑑 Gallery、動物、昇降闘技場＆ボス戦 | **[▶️ 今すぐプレイ](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-007/)** · [図鑑](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-007/gallery/) · [`docs/demos/floor-007/`](./docs/demos/floor-007/) |
| **🎋 第10層《和風竹林と武士之城》3D／2D メインストーリー** | 層主 `@james941022` 制作：《静と鋒》分岐演出、和風竹林＆武士城散策、ボス戦＆リアルタイム 3D／2D 切替 | **[▶️ 今すぐプレイ](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-010/)** · [`docs/demos/floor-010/`](./docs/demos/floor-010/) |
| **🌊 第15層《潮汐塩峡》3D完全ワールド＆ボス戦** | 層主 `@Lun8211` 制作（1万行超）：塩峡探索・5/5 NPC・ボス戦・モバイル操作＆日英中対応 | **[▶️ 今すぐプレイ](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-015/)** · [ボス戦](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-015/boss.html) · [`docs/demos/floor-015/`](./docs/demos/floor-015/) |
| **🌿 第16層《塩脈湿木と換殻隠者》3D＆ボス庁** | `@roblox01011` × `@isc777` 共創：汲脈鎮・雨林沼沢＆5ゲージボス庁 | **[▶️ 今すぐプレイ](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-016/)** · [ボス庁](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-016/boss.html) · [`docs/demos/floor-016/`](./docs/demos/floor-016/) |
| **☀️ 第20層《太陽平原と古石陣》3D実機版＋2D原型** | 層主 `@SYZBZ` 制作：Three.js 3D実機版（`3d.html`）＆ Canvas 2D 原型、リアルタイム日時計影サイクル・日射熱圧＆守晷者戦 | **[▶️ 3D 実機版](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-020/3d.html)** · [2D 入口](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-020/) · [`docs/demos/floor-020/`](./docs/demos/floor-020/) |
| **🐉 第27層《龍眠渓谷とロンバル》M4 真3D版** | 層主 `@james941022` が 2D 原型から刷新：Three.js r170 3D 渓谷（2D fallback 付）、120/240秒龍眠呼吸フェーズ、振動／熱ゲージ、3分岐＆ボス戦 | **[▶️ 今すぐプレイ](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-027/)** · [`docs/demos/floor-027/`](./docs/demos/floor-027/) |
| **🐺 第28層《狼之原》3D 嗅跡・風向プロトタイプ** | 層主 `@clktease` 制作：草地／砂利／渓流による匂い痕跡増減、風向予報、落雷嵐、狼群追跡 AI＆ボス戦（`boss.html`） | **[▶️ 今すぐプレイ](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-028/)** · [ボス戦](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-028/boss.html) · [`docs/demos/floor-028/`](./docs/demos/floor-028/) |
| **☔ 第30層《三十雨鐘トリカンパナ》3D＆ボス戦** | 層主 `@roblox01011` 制作：雨鐘の宿場町3D探索・サウンドスケープ＆ボス戦 | **[▶️ 今すぐプレイ](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-030/)** · [ボス庁](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-030/boss.html) · [`docs/demos/floor-030/`](./docs/demos/floor-030/) |
| **🌄 第32層《虹瀑群峰と蔵風谷》3D 朝市探索原型** | 層主 `@CyberNovaPixelPulse` 制作：Three.js r187 朝市探索、ハーブ焼き梨クラフト、共用スカイ＆階層間 `.sao.json` セーブ互換 | **[▶️ 今すぐプレイ](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-032/)** · [`docs/demos/floor-032/`](./docs/demos/floor-032/) |
| **🏹 第34層《競猟之森と獣道哨站》3D 哨站タウン** | 層主 `@jacky013579` が 2D 原型から進化：Three.js 3D街区（243棟・3城門・武器戦闘＆生態ルート）、2D生態ボード `board.html` 併設 | **[▶️ 今すぐプレイ](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-034/)** · [2D ボード](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-034/board.html) · [`docs/demos/floor-034/`](./docs/demos/floor-034/) |
| **⛓️ 第40層《監獄都市ジェイレウム》3D探索試作（v1.0.4）** | 層主 `@chiaomao666` 制作：3D探索、502m野外ルート、レベリング、自由飛行、迷宮 HP 同期＆ボス部屋直行 | **[▶️ 今すぐプレイ](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-040/)** · [`docs/demos/floor-040/`](./docs/demos/floor-040/) |
| **🏖️ 第41層《永夏海岸と白猫の街》3D実機散策** | 層主 `@michaelthwan` 制作：シネマ級コンタクトAO、8区画開放、南岸吊り橋＆**帰港獣・澪ソロ試練** | **[▶️ 今すぐプレイ](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-041/)** · [Showcase](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-041/showcase.html) · [`docs/demos/floor-041/`](./docs/demos/floor-041/) |
| **💧 第45層《瑠璃水都と千瀑庭園》3D探索（v0.6.3）** | 層主 `@KuoBoss` 制作：5.6 km 全層探索プロトタイプ、飛行／歩行切替、澄階上城＆水路散策 | **[▶️ 今すぐプレイ](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-045/)** · [`docs/demos/floor-045/`](./docs/demos/floor-045/) |
| **🌸 第47層《思い出の丘と花の街フロリア》3D原型** | 層主 `@jimmy77733` 制作（原案 `@roblox01011`）：全建築入室＆生活ミニゲーム、《プネウマの花》護衛＆オリジナルボス戦 | **[▶️ 今すぐプレイ](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-047/)** · [`docs/demos/floor-047/`](./docs/demos/floor-047/) |
| **🛡️ 第55層《グランザム — 鋼鉄の街》3D原型** | 層主 `@jimmy77733` 制作（原案 `@roblox01011`）：血盟騎士団本部、全建築入室、雪山白竜 X'rphan＆迷宮ボス戦 | **[▶️ 今すぐプレイ](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-055/)** · [`docs/demos/floor-055/`](./docs/demos/floor-055/) |
| **🪨 第56層《パニ村》3D実機ワールド** | 層主 `@jimmy77733` 制作：岩窟村落と全建築入室、巨樹螺旋桟道、子守唄で眠るジオクローラー、13名のNPC＆迷宮ボス戦 | **[▶️ 今すぐプレイ](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-056/)** · [`docs/demos/floor-056/`](./docs/demos/floor-056/) |
| **🌫️ 第58層《瑠璃汐城・霧鎖鏡湖》3D原型** | 層主 `@dominickwan1025` 制作：干潮の鏡湖／満潮濃霧（2.0m）と石橋の横滑り、正午・黄昏・星夜切替＆鐘楼排水バルブ | **[▶️ 今すぐプレイ](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-058/)** · [`docs/demos/floor-058/`](./docs/demos/floor-058/) |
| **🌬️ 第59層《ダナクと風の高原》3D実機ワールド** | 層主 `@andyy0216` 制作：14棟の木骨建築、8基の回転風車、55,000本のGPU草原、4名のボーンNPC＆3天候切替 | **[▶️ 今すぐプレイ](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-059/)** · [`docs/demos/floor-059/`](./docs/demos/floor-059/) |
| **🧱 第60層《築夢之城・街を壊す日》3D建築プロトタイプ** | 層主 `@rg147258` 制作：ストーリー＆街づくりモード＋独自 WebGL 2「3D 試走」街区ウォークスルー（Three.js 非依存） | **[▶️ 今すぐプレイ](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-060/)** · [`docs/demos/floor-060/`](./docs/demos/floor-060/) |
| **🔔 第68層《ドヴァレン》双鐘開橋 3D 原型（v0.2）** | 層主 `@5000user5000` 制作：ステンドグラス広場、地下聖堂＆昇降井碑文、二つの鐘の連動で年祭橋が開くギミック（日英中対応） | **[▶️ 今すぐプレイ](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-068/)** · [`docs/demos/floor-068/`](./docs/demos/floor-068/) |
| **⚡ 第76層《弧光之層 Arcturia》3Dワールド（v3.30）** | 層主 `@STYATSD` 制作（未踏上層初の実機）：90秒弧流光帯、浮島パイプ迷宮、水晶洞、メインクエスト＆ボス戦 | **[▶️ 今すぐプレイ](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-076/)** · [`docs/demos/floor-076/`](./docs/demos/floor-076/) |
| **☁️ 第80層《雲層突破点》3Dシネマ＆生存シミュレーター** | 層主 `@jeffery0103` 制作：写実レンダリング、CC0小道具モデル、低体温／強風サバイバル、高空体積雲＆共用 LINK START 開幕 | **[▶️ 今すぐプレイ](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-080/)** · [`docs/demos/floor-080/`](./docs/demos/floor-080/) |
| **⭐ 第84層《星穹鋼鉄之城》単体 3D アクション RPG** | 層主 `@Angus20030` 制作（Three.js WebGPU/TSL + Rapier3D）：上層アクション RPG、巨大鏡＆均衡井ギミック、一命モード、スイッチ＆4ゲージボス戦 | **[▶️ 今すぐプレイ](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-084/)** · [`docs/demos/floor-084/`](./docs/demos/floor-084/) |

<details>
<summary>🧪 その他 2 つの純 2D データ駆動インタラクティブ原型を展開（第49層ランタン三態・第11層荷重吊橋）</summary>

| 2D 原型 | 内容 | プレイ / ソース |
| :--- | :--- | :--- |
| **🏮 第49層《マイエン丘陵》ランタン三態デモ** | 層主 `@dimon-kee` 制作（`floors/floor-049/` の `boss.md` / `environment.yaml` を実行時直接読込）：180分光サイクルとランタン三態AI・4段階ボス戦（データ封印でボス挙動が変化） | **[▶️ 今すぐプレイ](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-049/)** · [`docs/demos/floor-049/`](./docs/demos/floor-049/) |
| **🌉 第11層《鋼鉄橋谷》荷重吊橋デモ** | `@james941022` 制作：リアルタイム荷重傾斜物理（60%/80%/100%で 3°/6°/9° 傾斜）＆単人点検桟橋シミュレーター | **[▶️ 今すぐプレイ](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-011/)** · [`docs/demos/floor-011/`](./docs/demos/floor-011/) |

</details>

| 開発者ハブ＆全層共用ラボ | 内容 | アクセス / ソース |
| :--- | :--- | :--- |
| **🛠️ 自分の階層を創る＆共用 3D 資産** | 空き階層の立候補（F76–F99 も開放中）・**共用 3D モデル 61 種**（**フルカラー／アニメ対応 PBR 40 種**＋第1層建築・キャラ 21 種）・光影モジュール | **[⚔️ 階層に立候補](https://github.com/waterdolphinkiller/sao-100-floors/issues/new?template=floor-claim.yml)** · **[💬 Discord](https://discord.gg/B5aDevWKFs)** · **[🎨 共用3D資産](./assets/README.md)** · **[🧊 PBR Web図鑑](https://waterdolphinkiller.github.io/sao-100-floors/shared/models/)** · **[📢 開発者案内 #150](https://github.com/waterdolphinkiller/sao-100-floors/discussions/150)** |
| **🌌 Sky Lab · 全塔共用スカイラボ（v0.2）** | JST 現実タワー時計、実太陽・月齢、変換済 BSC5 星表、流星群＆階層別スカイプリセット JSON リアルタイム切替 | **[▶️ Sky Lab を開く](https://waterdolphinkiller.github.io/sao-100-floors/demos/sky-lab/)** · [`docs/shared/sky/`](./docs/shared/sky/README.md) |
| **🗡️ Kirito Multi-Form 3D Avatar Lab（v2.0.0）** | 階層共通 46 ボーン素体＆**71 モーションライブラリ**、共用武器 8 種、左腕パラディンシールド、結晶＆ ACAL／Hitstop 検証 | **[▶️ Avatar Lab を開く](https://waterdolphinkiller.github.io/sao-100-floors/shared/avatar/)** · [`docs/shared/avatar/`](./docs/shared/avatar/README.md) |
| **📱 共用メニュー UI＆タッチ HUD 試験場** | ネイティブシステムメニュー（6 ナビ＋19 SVG アイコン）、RFC-0004 モバイルタッチ HUD（`aincrad-hud`）＆ 3 行導入 `LINK START` ログイン演出 | **[メニュー試用](https://waterdolphinkiller.github.io/sao-100-floors/shared/aincrad-ui/)** · **[タッチ HUD 試験場](https://waterdolphinkiller.github.io/sao-100-floors/shared/aincrad-hud/)** · **[LINK START デモ](https://waterdolphinkiller.github.io/sao-100-floors/shared/link-start-demo.html)** · [`docs/shared/aincrad-ui/`](./docs/shared/aincrad-ui/README.md) |
| **⚡ Link Start テキスト潜行エンジン** | 倉庫内 **62 階層の実装データ**の天候・NPC行動・フラグを決定論的に計算し AI が描写する Python ゲーム原型（`The Seed` Python SDK へ継承） | **[📂 エンジン＆起動ガイド](./prototypes/link-start/README.md)** · [`systems/cardinal/`](./systems/cardinal/README.md) |

---

## 🎬 10秒ボス戦コンセプト映像（Floor 1 → 74 → 75 → 100）

<p align="center">
  <a href="https://github.com/waterdolphinkiller/sao-100-floors/raw/main/.github/sao-100-floors-trailer.mp4">
    <img src="./.github/sao-100-floors-trailer.webp" alt="SAO 100 Floors 10s Boss Battle Trailer" width="100%" />
  </a>
</p>

<p align="center">
  ▶️ <a href="https://github.com/waterdolphinkiller/sao-100-floors/raw/main/.github/sao-100-floors-trailer.mp4"><b>720p 音声付き完全版 MP4 を視聴／ダウンロード（sao-100-floors-trailer.mp4）</b></a>
</p>

---

## 🏰 プロジェクトの理念（Why This Exists）

従来のキーボードや一般的な VR の枠内だけで終わる MMO では、茅場晶彦が空を見上げて追い求めた意味が失われてしまいます。**本物の五感と物理環境シミュレーションがあってこそ、浮遊城アインクラッドです。**

完全なフルダイブ脳機インターフェース（BMI）の実現はまだ先ですが、2026 年の今、AI（LLM・3D 生成・音楽生成・構造化データベース）と Web 3D 技術は驚異的な進化を遂げました。だからこそ、**ハードウェア以外の「世界の魂と仕様」は、今すぐ世界中のファンとエンジニアの手で創り上げることができます**：

| モジュール | 今すぐ共創するコンテンツ | ディレクトリ |
| :--- | :--- | :--- |
| 📜 **シナリオ＆世界観** | メイン攻略戦、サブクエスト、ギルド史、日常イベント、クロスフロア伏線 | [`floors/`](./floors/) / [`lore/`](./lore/) |
| 🧑‍🎨 **キャラクター＆AI NPC** | 攻略組、生産職、情報屋、オリジナル常駐 NPC の構造化ペルソナカード | [`systems/characters/`](./systems/characters/) |
| 👹 **フロアボス＆生態系** | 第 1〜100 層ボスの行動パターン、フェーズ移行、弱点、LA（ラストアタック）報酬 | [`systems/bosses/`](./systems/bosses/) |
| ⚔️ **魔法なし剣技システム** | 原作準拠の「魔法が存在しない世界」におけるソードスキル、硬直、パリィ、スイッチ、生活スキル | [`systems/skills/`](./systems/skills/) |
| 🗺️ **空間スケール＆建築** | 階層ごとの実測直径（第1層 10 km → 第100層 1 km）、主街区、迷宮区トポロジー | [`floors/`](./floors/) |
| 🌦️ **五感環境パラメータ** | **未来のフルダイブ向け核心仕様！** 風速・気温・湿度・香り・床材触感・音響（`environment.yaml`） | [`floors/`](./floors/) |
| 🎵 **オリジナル楽曲＆3D資産** | CC0 PBR テクスチャ・HDRI・Meshopt 圧縮 `.glb`・オリジナル MIDI/OGG 楽曲 | [`assets/`](./assets/) / [`audio/`](./audio/) |

**断片的な二次創作小説を集めるのではなく、「人間が読めて、AI が解析でき、将来のゲームエンジンがそのまま読み込めるオープンソース百層ワールド・データベース」を目指しています。**

---

## 🎮 おすすめライブデモ・ピックアップ（全 28 階層の詳細は上表を参照）

1. **🏰 [100層インタラクティブ観測塔（公式サイト）](https://waterdolphinkiller.github.io/sao-100-floors/)**：リアルタイムで点灯する 100 層マップ、昼夜スカイ切替、建造者ステータスカード一覧。
2. **✨ [第1層《はじまりの街》＆翡翠草原 3D 実機ワールド](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-001/)**：原作第 1 話の純白空間《リンク・スタート》五感キャリブレーション、転移門広場、黒鉄宮と《生命の碑》、Poly Haven CC0 フォトグラメトリ PBR＋HDRI、8 万本の風揺れ草原、さらに右上の天色メニューから **「第1話・紅蓮警告（茅場晶彦降臨）」** も再現！
3. **⚔️ [第1層ボス《コボルドロード・イルファング》3D 戦闘デモ](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-001/boss.html)**：魔法なし純粋冷兵器アクション、ソードスキル光軌、55ms ヒットストップ＆ジャストパリィ、`Q` キーでの相棒《スイッチ！》、HP 25% 以下の第 2 段階《野太刀》抜刀をブラウザ上で実機体験。
4. **🌬️ [第80層《雲層突破点》3D シネマ＆生存デモ](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-080/)**（コミュニティ制作 `@jeffery0103`）：高空強風と寒害ギミック、体積雲・映画的ライティングと共用 LINK START 演出の実証。

---

## 🔥 日本のクリエイター・エンジニアにとっての最大の魅力

- **🌌 第 76 層〜第 99 層は「未踏の空白領域」**：原作本編は第 75 層で幕を閉じたため、**第 76〜99 層は世界中のファンが想像力で紡げる伝説のフロンティア**です。
- **🧱 100 層の統一感を守る「設計聖書」完備**：
  - [`lore/STRATA_BIBLE.md`](./lore/STRATA_BIBLE.md)（全 10 幕の垂直気候・建築・鋼鉄露出度ガイド）
  - [`systems/CORE_MECHANICS_SPEC.md`](./systems/CORE_MECHANICS_SPEC.md)（HP・EXP 曲線、剣技フレーム、鉱石経済）
  - [`ART_DIRECTION_BIBLE.md`](./ART_DIRECTION_BIBLE.md)（日系セミリアル 3D 美術統一ガイド）
  - [`assets/models/manifest.yaml`](./assets/models/manifest.yaml)（全層で即再利用できる共有 `.glb` 56 種＋CC0 PBR／HDRI のカタログ）
- **⚖️ 透明なオープンガバナンス**：
  - **同時認領上限＆公平リレー 3:1 ルール**（[`CONTRIBUTING.md`](./CONTRIBUTING.md)）：特定の一人が全層を独占せず、新規参加者にも常に魅力的な階層が残る仕組み。
  - **原層主の深化アップデート優先**：自分が担当する層の双語化・楽曲・3D デモ化は枠を消費せず優先マージ。
  - **第 100 層《紅玉宮》は全コミュニティ共創マイルストーン**として開放。

---

## 🏅 貢献者への名誉とリワード（黒鉄宮・生命の碑＆SAO ステータスカード）

PR がマージされると、アインクラッド独自のシステム報酬が自動付与されます（詳細：[`docs/REWARDS.md`](./docs/REWARDS.md)）：

- 🗿 **《黒鉄宮・生命の碑》への永久銘刻**：最初の PR マージで [`MONUMENT_OF_BUILDERS.md`](./MONUMENT_OF_BUILDERS.md) および第 1 層 3D 黒鉄宮内の碑文にあなたの ID が刻まれます。
- 🏰 **フロアキーパー（層主）権＆常駐 NPC 化**：階層を創り上げた層主は、自分のオリジナルキャラをその層の主街区に常駐 NPC として配置可能！
- 🏆 **ラストアタック（LA）ボーナス**：ある階層を `🟢 完成` へ導いた決定打 PR には、全層唯一の LA 称号を授与。
- 🪪 **専用 SAO プレイヤーステータスカード（SVG）**：GitHub プロフィール README にそのまま貼れる NerveGear 風ステータスカードを自動生成！

<p align="center">
  <a href="./docs/REWARDS.md">
    <img src="./docs/cards/waterdolphinkiller.svg" alt="SAO 100 Floors Player Card Example" width="520" />
  </a>
</p>

---

## 🚀 5分で参加する方法（日本語 PR・AI 協業 OK！）

1. [`floors/INDEX.md`](./floors/INDEX.md) または [100層インタラクティブ観測塔](https://waterdolphinkiller.github.io/sao-100-floors/) で `⬜ 待認領`（未着手の層）を探すか、既存層へのクエスト／NPC／楽曲／3D 追加を選ぶ。
2. GitHub Issues から **「🏰 認領樓層（Claim a Floor）」** を作成（日本語で書いてまったく問題ありません！）。
3. リポジトリを Fork & Clone し、[`templates/`](./templates/) と [`floors/floor-001/`](./floors/floor-001/) を参考に執筆・制作。
4. 自動バリデーションを実行して Pull Request を送信！

```bash
git clone https://github.com/waterdolphinkiller/sao-100-floors.git
cd sao-100-floors

# ローカルプレビュー（任意、Docker が必要）：http://127.0.0.1:8000/ を開く。Ctrl+C で終了
docker compose up
# 開発時はこちらを使用：保存するとブラウザが自動更新
docker compose up dev

# ローカル形式チェック
python scripts/validate_floors.py
```

---

## ⚖️ 非営利二次創作に関する免責声明（Disclaimer）

本プロジェクトは、**完全非公式・完全非営利のオープンソース二次創作共創企画**です。商業利用・課金・ペイウォール等は一切行いません。

- 『ソードアート・オンライン（Sword Art Online / SAO）』原作および関連商標・公式設定の著作権は、すべて原作者 **川原礫氏**、**株式会社KADOKAWA（アスキー・メディアワークス）**、および **SAO Project** に帰属します。
- 公式ゲームの抽出データ（リッピング資産）、アニメ本編のスクリーンショット・映像、商業サウンドトラック、権利未許諾の有料素材のアップロードを厳禁とします。
- 本リポジトリのすべてのオリジナル設定・スクリプト・3D モデル・楽曲は、ファン同士の創作交流およびオープンソース技術研究のみを目的としています。

---

## 📜 デュアルライセンス（Dual License）

コミュニティの創作物がクローズドな商用サービスに無断利用されるのを防ぎつつ、技術ツールは自由に活用できるよう、デュアルライセンスを採用しています：

- **世界観・シナリオ・キャラ・ボス・環境仕様・アート・音楽**：[**CC BY-SA 4.0**](./LICENSE-CONTENT)（表示 - 継承 4.0 国際）
- **ソースコード・スキーマ・検証スクリプト・3D ローダー**：[**MIT License**](./LICENSE-CODE)

詳細は [`LICENSE`](./LICENSE) をご確認ください。
