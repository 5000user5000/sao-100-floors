---
ai_assisted: true
ai_role: "程式、模型、動作、聲音與文字皆由 AI 製作"
human_reviewed: false
---

# 第 1 層的野外（試作）

獨立頁面，不改主城任何檔案。不用登入，也不需要遊戲伺服器。整層分成幾段路，一次載入一段，走到盡頭就換下一段：

| 網址 | 哪一段 | 資料夾 |
|:--|:--|:--|
| `?leg=meadow`（預設） | 西北門到霍倫卡 | `legs/meadow/` |

**怎麼打開**：要從網站打開（http 或 https），直接點兩下檔案不行，瀏覽器會擋。在自己的電腦上：到 `docs/` 裡跑 `python3 -m http.server 8000`，再用瀏覽器開這台電腦的 8000 埠，路徑是 `/demos/floor-001/wilds/`。three.js r170 從 jsDelivr 下載，和主城同一個網址，所以要連得上網路。瀏覽器要 2023 年春天以後的（Safari 16.4、iOS 16.4）。

另外十一段路在下一支 PR。通往它們的出口照樣在，按下去說「這條路還沒開」；網址寫了還沒開的 `?leg=`，會從草原開始。

**走到別段路、重新整理、切出去再回來**：位置、時刻、做過的小事、見過的人、手上提的東西、靜音，還有血、藥水、皮和劍，都寫在網址裡（`play/place-in-address.js`、`play/carry-life.js`）。重新整理、換畫質時，網址會照一般網頁那樣送到放這一頁的網站，除此之外不送到別的地方。瀏覽器裡另外記四樣：學過哪幾課和看過哪些提示、火堆旁哪一天聽過哪幾句、搖桿放哪邊和用過沒有、鏡頭要不要自己看著對手。提著走不遠的東西（籃子、燈、煙籠）換段前會先放下，按鈕上會寫。

**不用登入就能玩**：三堂課、打鬥、火堆、炭車都有。打倒野豬會有一張皮，拿給霍倫卡的羅夫看過，就能換青銅劍（`play/own-bag.js`）。
沒有的：柯爾、背包和其他掉落、在旅店過夜、任務、打字跟居民聊天、別的玩家。這些要接上伺服器才有，畫面上也不會出現它們的按鈕。程式裡的 `host` 是之後接 The Seed 用的，這裡一直是 `null`。

**接到同一層別人做的頁**：站到西北門口，按「進城」，開主城 `../index.html`。位置留在網址上，按上一頁就回到原地；兩邊的進度互不影響。要不要這顆鈕、連到哪裡，寫在 `site.js`。

**要加一段路**：開一個資料夾，寫 `map.js`（地圖，只有數字）和 `scene.js`（有什麼、住著誰），登記在 `legs/current.js`，那條路就開了。引擎的其他檔案都不用動。欄位照 `legs/meadow/` 那兩個檔。

## 從哪裡看起

`boot.js` 先確認裝置畫得動、載入這一段的地圖；出事時的說明在 `play/trouble.js`；`main.js` 只有開場和每一格的順序，從那裡往下讀。`site.js` 是這一份放在哪裡的設定（回報連結、要不要開檢查用的把手）。每個資料夾只管一件事：

| 資料夾 | 管什麼 | 想改什麼時看這裡 |
|:--|:--|:--|
| `legs/` | 每一段路自己的地圖、地點、居民、動物、小事、停點說的話 | 搬動地點、改坡、改安全範圍：那一段的 `map.js`；誰幾點在哪、說什麼：`residents.js`；順手做的小事：`deeds.js`。草原另有泥塘 `mud-pond.js`、路邊看一眼 `glance.js`、驚起的燕子 `flush.js`、坡頂的獨牙 `tusk.js` |
| `terrain/` | 從地圖算出路、高度、地表、哪裡長樹。純資料，不碰畫面 | 改種樹規則：`planting.js` |
| `view/` | 天空、光、地面、草、樹、煙、雨、最後的調色 | 三檔畫質全在 `quality.js`；光暈與接觸陰影 `finish.js`；遠近怎麼過渡看 `fade.js`、`scatter.js`、`tree-photos.js`、`shadows.js`；雜物和衣服的花紋 `stuffs.js`（自己畫的十二種）、牆腳青苔與剝落的灰泥 `weather.js` |
| `places/` | 每一段都用得到的蓋法 | 房子：每個地方用什麼材料和形狀 `house-styles.js`，各種輪廓 `house-forms.js`，一樓做什麼、門口放什麼 `house-trades.js`；記成草圖 `house-sketch.js` 之後，桌機由 `houses.js` 蓋成立體的，輕的裝置由 `facades.js` 用畫的（近處和遠處兩版在 `house-groups.js`）。路邊的小東西 `roadside.js`（哪幾種寫在各段 `map.js` 的 `roadside`，放哪裡照空檔算）；菜田 `plot.js`、`cabbages.js`；桌椅、井、布棚 `fittings.js`；城牆 `city.js`；拖板車 `cart-model.js`；木紋順著零件的長邊走 `grain-axis.js`；近看的樹冠、藤、盆栽和攤子上的菜 `greens.js`；坐的地方跟著家具登記在 `seats.js`，沒有家具的由 `own-seats.js` 擺一張 |
| `people/` | 玩家與居民的身體 | 別的資料夾只用 `person.js`，要換掉人物的模型或走路，改它裡面就好；開場先叫一次 `openPeople`。居民的長相 `looks.js`，照它從衣櫥挑零件 `wardrobe.js`，怎麼動 `kit-body.js`；旅人 `rigged-body.js`，載入後併成一個網格 `one-mesh.js`；檔案怎麼解開 `unpack.js`；姿勢 `poses.js`；手上拿什麼 `held.js`；看得到的武器長什麼樣 `weapons.js`，代號對哪一把 `swords.js`。狗頭人還是自己捏的身體 `person-body.js`、`person-model.js`；坐姿照座面高低算 `sitting.js`；睡覺蓋的被子 `blanket.js` |
| `beasts/` | 野豬、狼、馬、會走路的草、狗和貓 | 四條腿怎麼走、腳怎麼貼著坡 `quadruped.js`；毛 `coat.js`。蜂、蠕蟲、狼群和坡頂的獨牙在 `legs/meadow/`；鳥 `bird.js` |
| `fight/` | 即時打鬥：攻擊、閃避、三招劍技、挨打 | 數字和判定 `moves.js`（快慢、距離、冷卻和第 28 層同一組，測試會對）；一格一格怎麼走 `fight.js`；大招落空露出的破綻 `opening.js`；打得到誰、打不動誰 `foes.js`；劍光、碎片、數字、血條 `effects.js`；按鍵和鈕 `buttons.js`。拿劍的手 `people/sword-arm.js`；打得倒的野獸共用 `beasts/foe.js`（血量、挨打、倒下、過一陣子回來）：野豬怎麼還手在 `beasts/boars.js`，路邊落單的 `beasts/strays.js`，**野外到處都有的 `beasts/roam.js`：放什麼、多密、幾群會過來，照 Cardinal 的表寫在 `beasts/roam-table.js`**（想看數字：`LEG=meadow node tests/roam-walk.mjs`），落單的狼 `beasts/lone-wolves.js`，狼怎麼撲在 `beasts/fighting-wolf.js`，野豬撞上樹和石頭 `beasts/crash.js`。路上的三堂課 `play/lessons.js`，站哪、說什麼和炭車的數字都在 `legs/meadow/loop-table.js` |
| `play/` | 玩家、鏡頭、操作、畫面上的字 | **血、藥水、坐下、火堆、倒下的數字全在 `life-table.js`**（Cardinal 的表），怎麼回 `mending.js`、`player.js`，藥水 `potion.js`，鍵和鈕 `life-buttons.js`，血條上的記號 `life-bar.js`，換一頁怎麼帶著走 `carry-life.js`，火堆旁說的話 `rest-words.js`；火堆在哪 `terrain/campfires.js`、長什麼樣 `places/campfires.js`；小事共用的部分 `deeds.js`；走丟或走到村子裡時說一聲往哪走 `way.js`；路邊小東西順手做的事 `wayside.js`；手機和平板的搖桿與右手的鈕 `thumbs.js`，手指怎麼算、鈕排在哪在 `play/touch/`；好幾顆鈕同時想出來時誰先 `near-actions.js` |
| `sound/` | 風、水、鐘、出招和大部分的聲音是現算的；腳步、叫聲、砍中、破綻的喘氣用了 CC0 錄音，混成四個 `.mp3`，共 225 KB。開始玩以後才下載，載不到就用現算的，或是不出聲 | 每種聲音怎麼發：`voices.js`；腳步 `foley.js`、叫聲 `calls.js`、砍中 `strikes.js`、喘氣 `winded.js`；出處 `sound/CREDITS.md`、`beasts/CREDITS.md` |
| `lib/` | 共用的小工具 | — |

一年只有幾天的事（會開花的樹、好天氣）看真的日曆，日期在 `play/season.js`；網址加 `?bloom`、`?fine` 可以提早看。

`legs/meadow/routine.json` 是作息表：每群動物幾點在哪、做什麼、看得到什麼。3D 和文字版可以共用，讀法在 `beasts/routine.js`。

**座標**：圓盤中心為原點，x 向東、y 向北，公尺。three.js 的 z 等於負的 y。路上的位置用「第幾公尺、往右幾公尺」表示，見 `pointOnRoad`。

## 遠近怎麼過渡

改畫面時守住四條，走路時才不會看到東西冒出來：

1. **位置固定在世界裡。** 草、樹、石頭開場就決定在哪，之後只挑看得到的交給顯示卡。
2. **用距離慢慢變，不換檔。** 草和樹依各自的順位由密到疏、由高到矮縮進地裡，顏色同時併進地面色。
3. **兩個版本交錯。** 立體樹和照片樹、影子貼圖和樹冠遮蔭圖，都用網點交錯，不在某個距離整批切換。
4. **動物和人不換模型。** 每種裝置開場選一個，之後不換。

地面分塊的每塊格數一定要是偶數。

兩個以上的路段都看得到的村子放在 `places/`（現在只有 `horunka.js`）；湖和河的水面在 `water.js`；木板路和碼頭用 `floors.js` 的 `registerDeck` 登記高度。

地點（橋、窯、籬笆……）報自己的高度 `tall`，在畫面上矮於 2 像素才不畫；整個被山擋住的也不畫（`places/hidden-by-hills.js`）。畫布解析度只由 `view/pixel-budget.js` 決定。

## 第一趟的時鐘

還沒遇到狼之前，走到路的幾成，時鐘至少到幾成，太陽也停在日落前。玩家自己調過時刻就放手。
這只適用單人；多人共用一個世界時鐘時要另外設計。

## 居民

每一段的 `residents.js` 一位一段：幾點在哪、在做什麼、第一次說什麼、之後說什麼。寫的時候只問一件事：把玩家拿掉，這個人今天還有沒有事要做、有沒有人要惦記。
順手做的小事（扶欄杆、掛燈、刷靴子、放石子）不列清單，不做也沒有損失；做過的，居民之後會提起。
文字版的同一批人在 `floors/floor-001/areas/`（另一支 PR），兩邊的作息要對得上。

## 直接引用的檔案

沒有改動：`docs/shared/sky` 和主城的 `textures/pbr/`。它們更新時，這裡會跟著變。

## 網址參數與檢查

`?quality=desktop`、`laptop`、`phone` 指定畫質（`?low` 等於 phone），`?perf` 在畫面上顯示效能數字，`?plain` 關掉最後的調色與光暈，`?hour=17` 指定時刻，`?rain` 下雨，`?at=1200` 從第幾公尺開始。
- 測試：`node --test tests/*.test.mjs`。有幾項要裝 three r170，沒裝會略過。這裡只放一部分；腳掌、城牆那幾支和單獨看模型的頁在下一支
- 主控台有 `wilds`：`wilds.go(1200)`、`wilds.time(17)`、`wilds.walk(3300)`、`wilds.hold()`、`wilds.skip(.25)`、`wilds.stats()`、`wilds.heaviest()`

## 來源

| 用了什麼 | 誰做的 | 改了什麼 |
|:--|:--|:--|
| 石、木、屋瓦、灰泥貼圖 | Poly Haven，CC0，直接讀第 1 層主城資料夾的 `textures/pbr/` | 檔案沒有改動，顏色和歲月的痕跡在畫的時候才疊上去；手機用的三張縮成 512 見方，在 `places/surfaces/` |
| 人的身體、臉、一部分頭髮 | VRoid Studio 樣本 [HairSample_Male、HairSample_Female](https://opengameart.org/content/vroid-studio-cc0-models)，pixiv Inc. 的 VRoid Project，CC0 1.0（2026-12-23 查[官方說明](https://vroid.pixiv.help/hc/en-us/articles/4402614652569)與檔案內的授權欄） | 重新減面、改臉、改體型；衣服、帽子、鬍子、披風、裙子、佩劍、配色和大部分髮型是另外做的。存成 `people/figures/`、`people/kit/` |
| 人的站、走、跑 | [Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html) Standard，Quaternius，CC0（2026-12-23 查官方頁與壓縮檔內的 License.txt） | 轉到上面的骨架，扶正上身、收小晃動、改腳步與手臂，存在 `people/kit/people.motion` 和旅人的檔案裡；狗頭人用的在 `people/gait-clips.js` |
| 狼、馬和驢、牛的走與奔跑 | [Ultimate Animated Animals](https://quaternius.com/packs/ultimateanimatedanimals.html) 裡的三隻，Quaternius，CC0。檔案取自 Poly Pizza，每一頁都標 Public Domain（CC0）：狼 [Wolf](https://poly.pizza/m/P1gU3Qkr9r)、馬和驢都用 [Donkey](https://poly.pizza/m/qmX6nhnvp7)、牛 [Cow](https://poly.pizza/m/26zM1outCr)（2026-12-27 逐頁看過，檔案和頁面上的相同） | 只取腳走過的路和脊椎的起伏，存成 `beasts/gait-clips.js` |
| 腳步、叫聲、砍中、喘氣的錄音 | OpenGameArt 和 Freesound 上的十四份，都是 CC0；作者和網址逐一列在 `sound/CREDITS.md`、`beasts/CREDITS.md` | 裁切、變速、濾波，和合成的聲音混成 `sound/` 的四個 `.mp3` |
| 共用天空 | `docs/shared/sky`，提交者 jeffery | 沒有改動 |
| 橡樹的做法、草的配色 | 主城 `town-assets.js`、`town-world.js` | 程式重寫 |
| 依時段換班的作息表 | 第 24 層 `ecology.js`，@YiShan8787 | 只借想法 |
| 高度用純函式，畫面與測試共用 | 第 49 層，@dimon-kee | 只借想法 |
| 多小的東西就不畫、怎麼數卡頓 | [網頁 3D 樓層效能實戰指南](https://github.com/waterdolphinkiller/sao-100-floors/discussions/602)，@jeffery0103 | 只借做法 |

野獸的身體、房子、樹、草、雜物的花紋、光和大部分的聲音都由這裡的程式生成。人的身體和臉從上表的 VRoid 樣本改來，人和動物的步伐取自上表的 Quaternius。
