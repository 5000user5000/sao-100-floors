# 新怪挨打，填哪裡？

1. 在 `feel.js` 的 `FEEL.reactions` 加一列，鍵用怪的 `kind`。共用種類但動作不同，像北狼另設 `foe.reaction = 'north'`。身高填 `foe.tall`（公尺），材質填 `foe.surface`（毛皮 fur／硬殼 shell／金屬 metal）。打得倒後移入 `foes.js` 的 `foesIn`，別再列在 `hardOnesIn`。
2. 看灰狼那列。退步秒數 `seconds`；普攻、劍技、撞人反彈各退幾公尺 `basic / skill / bounce`。甩頭、仰頭、挺胸幾弧度 `twist / toss / pitch`；沉身、抬前腳、換腳高度 `sink / rear / step`（模型公尺）。不抬前腳就填 `rear: 0`。沒填的動作看 `beast`。
3. 出招和扣血的時間不要動。`hurtPlayer(…)` 回傳 true（真的打到）才停住、切掉追擊聲、`rebound(player)`；閃掉的照樣衝過去。停的只有樣子，這一招和喘息照原本的秒數走完。人後仰、下沉、退距填 `hurt: { tilt, sink, distance }`。咬人的填 `bites: true`，撲出張嘴、命中合口。聲音填 `sound: { pitch, bite, thud }`（音高倍率、合口聲量、低音聲量，不用的省略）。
4. 四足沿用 `Foe.strike / slideBack`、`Quadruped`。狗頭人和草要在自己的 `body.update` 讀 `body.impact`：用 `side × force` 左右甩，`rears` 時抬腳或根，落地再站穩。末刀會呼叫 `body.update(0, 0, 'stand')`，零秒也要擺出受擊姿勢；`Effects.shatter` 從 `body.mesh` 取樣（單一有頂點的網格，不是 Group）。不用四足時另接自己的腳步和骨架。
5. 會預備的怪，普攻打不打得斷是擲出來的，機率在 `beasts/nerve.js` 的 `NERVE`（鍵和 `reactions` 同名），樣子在同一檔的 `LOOK`。`flinch` 裡：普攻、而且會讓牠重來，才問 `this.holds()`；回傳 true 就把預備從頭走完一次。`isSteady` 的時候普攻不理，劍技照樣打斷。真的出招時 `broken` 歸零，出完把 `isSteady` 收掉。身體怎麼擺寫在各自的 `showNerve`。狗頭人和草不用改身體：在 `brawlers.js` 填 `nerve`、`holdsWith`（聲音），每一招填 `braced`（撐住時的姿勢）。
6. 大招落空、或準備大招時被垂直斬打倒，要露出破綻（`fight/opening.js`）：叫 `this.openUp(幾秒)`，打到人的那一次不叫；開著的時候 `flinch` 只理垂直斬，下一次開始準備時 `this.shut()`。喘氣的聲音、白氣、加痛和火花都會自己有，只剩樣子要做：四足和草在自己的身體加 `spent`，拿木棒的在 `brawlers.js` 那一招填 `isBig: true` 和 `spent`（姿勢名）。`spent` 要和預備、挨打都不像，輪廓要變，手機直拿也看得出來：四足用 `lean`（往前倒、往後坐）和 `slack`（腳滑開，往哪滑寫在 `DESIGN.slack`），身體要記得 `looksTo`（臉轉到哪一邊）。
7. 關血條看：咬撞不穿人、正反手方向相反、劍技退得穩、末刀留身體 0.20 秒才碎。不要另設停頓、改傷害或提早藏模型。
