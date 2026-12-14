---
rfc_id: "RFC-0001"
title: "避免 Cardinal System 被 AI 控制"
author: "@BlackShadowLimit"
status: "Draft" # Draft | Under Review | Accepted | Rejected | Superseded
created: "2026-12-13"
ai_assisted: true
ai_role: "協助撰寫範例程式與第 4、5 節，經作者人工審校"
human_curator: "@BlackShadowLimit"
affects:
  - "systems/cardinal/README.md"
---

# RFC-0001：避免 Cardinal System 被 AI 控制

## 1. 動機與背景（Motivation）
當前 Cardinal System 第 2 節第 3 點 NPC 自主日常有提到 AI Agent Readiness，因此假設最終 Cardinal System 會引入 AI，為了達到全自主運轉，需要避免 AI 產生的答案模糊，造成世界崩潰

## 2. 具體方案（Proposal）
我提議在建立 Cardinal System 的時候就先預留 AI 會介入的可能，以及 AI 只能發送調整指令，不能隨意調動參數。
範例 Code:

以野豬和「每日狩獵上限」為例（只用 Python 標準函式庫，可直接執行）：

```python
def rule_brain(world):
    """Rule-based decision maker. An AI would take the same input and output."""
    if world["boar"] < 70:
        return world["hunt_limit"] - 5
    if world["boar"] > 110:
        return world["hunt_limit"] + 5
    return world["hunt_limit"]


def greedy_ai(world):
    return 9999  # keeps asking for unlimited hunting


def broken_ai(world):
    raise TimeoutError("no reply")


def gatekeeper(world, request):
    """The only place allowed to change the hunt limit."""
    old = world["hunt_limit"]
    new = max(old - 5, min(old + 5, request))  # at most 5 per change
    new = max(0, min(20, new))                 # allowed range
    if new != old and world["cooldown"] == 0:
        world["hunt_limit"], world["cooldown"] = new, 5


def simulate(brain, red_line=40, days=100):
    world = {"boar": 100, "hunt_limit": 10, "cooldown": 0}
    lowest = world["boar"]
    for _ in range(days):
        world["cooldown"] = max(0, world["cooldown"] - 1)
        try:
            request = brain(dict(world))  # a copy: the AI cannot edit the world
        except Exception:
            request = rule_brain(dict(world))  # fall back to rules
        gatekeeper(world, request)

        boar = world["boar"]
        births = int(boar * 0.08 * max(0, 1 - boar / 200))
        hunted = 0 if boar < red_line else min(world["hunt_limit"], boar)  # red line
        world["boar"] = boar + births - hunted
        lowest = min(lowest, world["boar"])
    return lowest


print("rules       ", simulate(rule_brain))
print("greedy AI   ", simulate(greedy_ai))
print("no red line ", simulate(greedy_ai, red_line=0))
print("broken AI   ", simulate(broken_ai))
```

程式裡有兩道不同的防線：

- **守門人 `gatekeeper()`：限制 AI 能怎麼改。** 上限一次最多改 5、只能在 0 到 20 之間，改完要等 5 天。例如目前是 10，AI 要求 9999，這次只會變成 15。
- **紅線（註解 `# red line` 那行）：限制不管怎樣都不能發生的事。** 野豬少於 40 隻時，不論上限是多少，當天都不能打獵。

需要兩道的原因：守門人只能讓 AI 改得慢，多次合法的小改動加起來仍然會出事。上面的 40、5、20 是示範用的數字，實際數值有待討論。

100 天內野豬的最低數量（起始 100）：

| 情況 | 最低數量 |
|---|---|
| 判斷式 | 56 |
| 貪婪的 AI | 22 |
| 貪婪的 AI，拿掉紅線 | 0（滅絕） |
| AI 當掉，改用判斷式 | 56 |

## 3. 影響範圍（Impact）
目前 Cardinal System 只有規格文件，還沒有程式。這份提案應該會影響樓層的 NPC 行動，交易系統，及任務觸發。

## 4. 替代方案（Alternatives Considered）

- **讓 AI 直接改參數：** 比較簡單，但 AI 答錯一次就可能讓世界崩潰。
- **完全不用 AI，只用判斷式：** 比較穩定，但遇到事先沒寫到的情況無法應對。

## 5. 開放問題（Open Questions）

- 除了物種滅絕，還有哪些事是 AI 絕對不能造成的？
