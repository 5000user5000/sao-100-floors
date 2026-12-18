# SAO 100 Floors — アインクラッド全100層オープンソース共創プロジェクト

> **「本当に空へ浮かぶ、鋼鉄の城でなければならない。」**
> 真のフルダイブ五感没入ハードウェアが誕生するその日までに、世界中のプレイヤーと AI の力でアインクラッド全100層のシナリオ、AI NPC、ボス仕様、魔法なし剣技、空間トポロジー、五感環境パラメータ（`environment.yaml`）、オリジナル音楽を構築する非営利オープンソース企画です。

- 公式観測塔（日本語版）：https://waterdolphinkiller.github.io/sao-100-floors/ja/
- 繁体字中国語版（Primary）：https://waterdolphinkiller.github.io/sao-100-floors/
- 英語版（English）：https://waterdolphinkiller.github.io/sao-100-floors/en/
- GitHub リポジトリ：https://github.com/waterdolphinkiller/sao-100-floors
- 基盤エンジン（The Seed）：https://github.com/waterdolphinkiller/the-seed
- デュアルライセンス：創作コンテンツは **CC BY-SA 4.0**、プログラム・スキーマは **MIT License**。

## 現在の開発状況

- **構築済み階層フォルダ**：62 / 100 層
- **ブラウザ即プレイ可能階層**：28 階層（26の WebGL / WebGPU 3D ワールド＋2つのデータ駆動 2D 原型）
- **全層共用アセット**：共用 3D モデル 61 種（拡張フルカラー／アニメ PBR 40種含む）、71モーション Avatar Lab v2.0.0、Sky Lab v0.2、共用システムメニュー＆タッチ HUD。

## 8大モジュール

1. シナリオ＆クエスト（`templates/quest-template.md`）
2. キャラクター＆AI NPC ペルソナ（`systems/characters/`）
3. フロアボス＆生態系（`systems/bosses/`, `systems/creatures/`）
4. 魔法なし剣技＆生活スキル（`systems/skills/`）
5. 空間スケール＆建築設計（`floors/INDEX.md`）
6. 五感物理環境仕様（`environment.yaml`）
7. オリジナル楽曲＆音響（`audio/`）
8. The Seed 基盤＆共用 3D ラボ（`shared/models/`, `shared/avatar/`, `demos/sky-lab/`）

## 4段階の設定改定・衝突裁定ルール

- **Tier 1（クリーン修正）**：誤字・整形・翻訳はメンテナー確認後すぐマージ＆原著者へ通知。
- **Tier 2（互換拡張）**：サブクエ・NPC交流は層主へメンション（7日間無応答保護あり）。
- **Tier 3（根幹改変）**：原著者の拒否権を尊重し、別案は酒場の異聞録 `rumors/` へ並行収録。
- **Tier 4（憲章・計画改定）**：`rfcs/` にて72時間の公開議論・合意決定。
