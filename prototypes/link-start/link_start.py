#!/usr/bin/env python3
"""
Link Start — Cardinal Lite text prototype for SAO 100 Floors.

ROADMAP Phase 1:「產出第一批基於本倉庫數據的 AI 互動文字/語音探索原型（驗證資料結構是否真的『活起來』）」

Design: the ENGINE owns the world state (clock, light phase, temperature,
weather, world flags, NPC routines and gates) and computes it deterministically
from the floor package. The LLM only narrates the slice of data that the
current scene needs, and its output is checked (no magic, flags whitelist).

  python prototypes/link-start/link_start.py --audit                 # 全樓層「活起來」覆蓋率報告
  python prototypes/link-start/link_start.py --floor 20 --dry-run    # 印出第一回合送給模型的內容
  python prototypes/link-start/link_start.py --floor 20 \
      --base-url http://localhost:11434/v1 --model qwen3:30b         # 實際遊玩（任何 OpenAI 相容端點）

Requires PyYAML. Code: MIT (see LICENSE-CODE).
"""

from __future__ import annotations

import argparse
import difflib
import json
import os
import random
import re
import sys
import urllib.request
from dataclasses import dataclass, field
from pathlib import Path

try:
    import yaml
except ImportError:  # pragma: no cover
    sys.exit("Link Start 需要 PyYAML：pip install pyyaml")

ROOT = Path(__file__).resolve().parents[2]
FLOORS_DIR = ROOT / "floors"
PROGRESSION_FILE = ROOT / "systems" / "progression-curve.yaml"

FRONT_RE = re.compile(r"\A---\s*\n(.*?)\n---\s*\n", re.S)
YAML_BLOCK_RE = re.compile(r"```yaml\s*\n(.*?)\n```", re.S)
FLAG_RE = re.compile(r"flag_[a-z0-9_]+")
SET_FLAG_RE = re.compile(r"<<\s*SET\s+(flag_[a-z0-9_]+)\s*>>")
GATE_HINT_RE = re.compile(r"只在|僅在|只有在|才會|only (?:when|if)", re.I)
MAGIC_RE = re.compile(r"魔法|法術|施法|咒語|火球|治癒術|治療術|\bspells?\b|\bmagic\b", re.I)
NEGATION_RE = re.compile(r"(無|沒有|不是|並非|不存在|不用|不靠|禁止|no |not |without )$", re.I)
THINK_RE = re.compile(r"<think>.*?</think>", re.S)
GENERIC_ROUTINE_KEYS = {
    "morning": ["morning", "dawn"],
    "noon": ["noon", "afternoon", "day", "midday"],
    "evening": ["evening", "dusk"],
    "night": ["night"],
}
WEATHER_SLOT_MIN = 30

SYSTEM_PROMPT = """你是《SAO 100 Floors》艾恩葛朗特的文字潛行 GM（Cardinal Lite）。
世界規則（摘自 lore/world-charter.md，不可違反）：
1. 無魔法：不存在火球術、治療魔法或純精神施法。戰鬥只靠冷兵器、劍技（Sword Skills）、結晶道具與戰術配合。
2. 五感優先：每段敘事都要寫到溫度、腳下觸感與聲音、空氣裡的氣味。
3. 時間、光照、氣溫、天氣與任務旗標由「引擎狀態」決定。照引擎狀態描寫，不得自行推進時間、改天氣或宣稱旗標已成立。
4. NPC 只說 knowledge_scope 內的事，嚴守 boundaries；不得替玩家做決定，不得編造與樓層資料矛盾的設定。
5. 當玩家的行動確實達成某個任務旗標時，在回覆最後獨立一行輸出 <<SET flag_名稱>>，只能使用「可用旗標」清單裡的名稱。
回覆用繁體中文、第二人稱，150–350 字；結尾用一行列出 2–3 個玩家此刻能做的事。"""


STRUCTURED_RULES = """全部使用繁體中文。輸出格式由引擎以 JSON schema 鎖定：
- narration：環境與動作敘述（第二人稱，150–300 字，必須寫到溫度、觸感／聲音、氣味）
- dialogue：NPC 台詞，speaker 只能從清單中選；沒有 NPC 開口就給空陣列
- choices：2–3 個玩家此刻能做的事
- set_flags：對照【本層任務】的前置條件與劇情，只有玩家這回合的行動確實滿足時才填；口頭宣告或條件未齊不算，否則空陣列"""

PLANNER_PROMPT = """你是 GM 的劇情規劃者。根據引擎狀態與玩家行動，先決定這一回合要發生什麼，不寫敘事。
原則：回應玩家的具體行動；讓場面往前走（新資訊、新人物、新阻礙或代價），不要原地重複；
只安排「可登場 NPC」清單中的人物；不替玩家做決定；遵守無魔法世界觀與引擎狀態。"""


# --------------------------------------------------------------------------- data

@dataclass
class Doc:
    path: Path
    meta: dict
    body: str
    blocks: list[dict]


@dataclass
class Npc:
    doc: Doc
    persona: dict

    @property
    def name(self) -> str:
        return self.doc.meta.get("name_zh") or self.doc.path.stem

    @property
    def role(self) -> str:
        return self.doc.meta.get("role", "")


@dataclass
class Phase:
    id: str
    name: str
    minutes: int
    temp_range: tuple[float, float] | None
    kelvin: tuple[float, float] | None
    note: str
    extra: dict


@dataclass
class Floor:
    number: int
    path: Path
    readme: Doc | None
    env: dict | None
    env_error: str | None
    npcs: list[Npc]
    quests: list[Doc]
    boss: Doc | None
    errors: list[str] = field(default_factory=list)

    @property
    def name(self) -> str:
        if self.readme and self.readme.meta.get("name_zh"):
            return str(self.readme.meta["name_zh"])
        return f"第 {self.number} 層"


def read_doc(path: Path, errors: list[str]) -> Doc:
    text = path.read_text(encoding="utf-8")
    meta: dict = {}
    body = text
    m = FRONT_RE.match(text)
    if m:
        try:
            meta = yaml.safe_load(m.group(1)) or {}
        except yaml.YAMLError as e:
            errors.append(f"{path.relative_to(ROOT)}: frontmatter 無法解析（{_short(e)}）")
        body = text[m.end():]
    blocks = []
    for raw in YAML_BLOCK_RE.findall(body):
        try:
            data = yaml.safe_load(raw)
        except yaml.YAMLError as e:
            errors.append(f"{path.relative_to(ROOT)}: yaml 區塊無法解析（{_short(e)}）")
            continue
        if isinstance(data, dict):
            blocks.append(data)
    return Doc(path, meta if isinstance(meta, dict) else {}, body, blocks)


def _short(e: Exception) -> str:
    return " ".join(str(e).split())[:120]


def load_floor(number: int) -> Floor:
    path = FLOORS_DIR / f"floor-{number:03d}"
    if not path.is_dir():
        raise SystemExit(f"找不到 {path.relative_to(ROOT)}")
    errors: list[str] = []
    readme = read_doc(path / "README.md", errors) if (path / "README.md").exists() else None
    env, env_error = None, None
    if (path / "environment.yaml").exists():
        try:
            env = yaml.safe_load((path / "environment.yaml").read_text(encoding="utf-8"))
            if not isinstance(env, dict):
                env, env_error = None, "environment.yaml 不是 mapping"
        except yaml.YAMLError as e:
            env_error = f"environment.yaml 無法解析（{_short(e)}）"
    npcs = []
    for p in sorted((path / "npcs").glob("*.md")) if (path / "npcs").is_dir() else []:
        doc = read_doc(p, errors)
        persona = {}
        for b in doc.blocks:
            cand = b.get("persona", b)
            if isinstance(cand, dict) and ({"knowledge_scope", "boundaries", "daily_routine"} & cand.keys()):
                persona = cand
                break
        npcs.append(Npc(doc, persona))
    quests = [read_doc(p, errors) for p in sorted((path / "quests").glob("*.md"))] if (path / "quests").is_dir() else []
    boss = read_doc(path / "boss.md", errors) if (path / "boss.md").exists() else None
    if env_error:
        errors.append(f"{path.relative_to(ROOT)}/{env_error}")
    return Floor(number, path, readme, env, env_error, npcs, quests, boss, errors)


def list_floor_numbers() -> list[int]:
    return sorted(int(p.name[6:]) for p in FLOORS_DIR.glob("floor-[0-9][0-9][0-9]") if p.is_dir())


def load_strata_band(number: int) -> dict:
    try:
        data = yaml.safe_load(PROGRESSION_FILE.read_text(encoding="utf-8")) or {}
    except (OSError, yaml.YAMLError):
        return {}
    for band in data.get("strata_bands") or []:
        lo, hi = band.get("floors", [0, 0])
        if lo <= number <= hi:
            return band
    return {}


# --------------------------------------------------------------------------- clock & weather

def _pair(v) -> tuple[float, float] | None:
    if isinstance(v, (list, tuple)) and len(v) == 2 and all(isinstance(x, (int, float)) for x in v):
        return float(v[0]), float(v[1])
    return None


def build_phases(env: dict | None) -> tuple[list[Phase], str]:
    """Use a floor-specific light cycle if one exists, else a 24h day built from base_temp_c."""
    env = env or {}
    lighting = env.get("lighting") or {}
    if isinstance(lighting, dict):
        for key, val in lighting.items():
            if (isinstance(val, list) and val and all(isinstance(x, dict) for x in val)
                    and all("duration_min" in x and "phase" in x for x in val)):
                phases = [Phase(str(x["phase"]), str(x.get("name_zh") or x["phase"]), int(x["duration_min"]),
                                _pair(x.get("temp_c_range")), _pair(x.get("kelvin_range")),
                                str(x.get("note", "")),
                                {k: v for k, v in x.items() if k not in
                                 {"phase", "name_zh", "duration_min", "temp_c_range", "kelvin_range", "note"}})
                          for x in val]
                return phases, f"lighting.{key}"
    temps = (env.get("climate") or {}).get("base_temp_c") or {}
    day = float(temps.get("day", 20.0)) if isinstance(temps, dict) else 20.0
    night = float(temps.get("night", 12.0)) if isinstance(temps, dict) else 12.0
    k_noon = (env.get("lighting") or {}).get("sunlight_kelvin_noon") if isinstance(lighting, dict) else None
    k_set = (env.get("lighting") or {}).get("sunset_kelvin") if isinstance(lighting, dict) else None
    kn = float(k_noon) if isinstance(k_noon, (int, float)) else None
    ks = float(k_set) if isinstance(k_set, (int, float)) else None
    return [
        Phase("morning", "清晨", 180, (night, day), (ks, kn) if kn and ks else None, "", {}),
        Phase("noon", "白晝", 480, (day, day), (kn, kn) if kn else None, "", {}),
        Phase("evening", "黃昏", 180, (day, night), (kn, ks) if kn and ks else None, "", {}),
        Phase("night", "夜晚", 600, (night, night), None,
              str((env.get("lighting") or {}).get("night_ambient_source", "")) if isinstance(lighting, dict) else "", {}),
    ], "default-24h"


def weather_for_slot(env: dict | None, seed: int, slot: int) -> str:
    cycle = ((env or {}).get("climate") or {}).get("weather_cycle") or []
    states = [(str(x.get("state")), float(x.get("probability", 0))) for x in cycle
              if isinstance(x, dict) and x.get("state")]
    if not states:
        return "clear"
    rng = random.Random(f"{seed}:{slot}")  # path-independent: same slot -> same weather
    total = sum(p for _, p in states) or 1.0
    r = rng.random() * total
    for state, p in states:
        r -= p
        if r <= 0:
            return state
    return states[-1][0]


SKIP_CYCLE_ROOTS = {"boss_arena_states", "arena_spec", "lighting"}


def discover_cycles(env: dict | None) -> list[tuple[str, list[Phase]]]:
    """Floor-defined cycles besides light, e.g. tide_system.phases (duration_hours) on floor 15."""
    found: list[tuple[str, list[Phase]]] = []

    def walk(obj, path):
        if isinstance(obj, dict):
            for k, v in obj.items():
                if not path and k in SKIP_CYCLE_ROOTS:
                    continue
                walk(v, path + [str(k)])
        elif isinstance(obj, list) and obj and all(isinstance(x, dict) for x in obj):
            phases = []
            for x in obj:
                ident = x.get("phase") or x.get("state") or x.get("id")
                if "duration_min" in x:
                    minutes = float(x["duration_min"])
                elif "duration_hours" in x:
                    minutes = float(x["duration_hours"]) * 60
                else:
                    return
                if not ident or minutes <= 0:
                    return
                phases.append(Phase(str(ident), str(x.get("name_zh") or ident), int(minutes), None, None,
                                    str(x.get("note", "")),
                                    {k: v for k, v in x.items() if k not in {"phase", "state", "id", "name_zh", "note"}}))
            found.append((".".join(path), phases))

    walk(env or {}, [])
    return found


def phase_at(phases: list[Phase], minute: int) -> tuple[Phase, int, int]:
    total = sum(p.minutes for p in phases) or 1
    cycle, t = divmod(minute, total)
    for p in phases:
        if t < p.minutes:
            return p, t, cycle
        t -= p.minutes
    return phases[-1], 0, cycle


class World:
    def __init__(self, floor: Floor, seed: int = 0, start_minute: int = 0):
        self.floor = floor
        self.seed = seed
        self.minute = start_minute
        self.flags: set[str] = set()
        self.phases, self.cycle_source = build_phases(floor.env)
        self.cycle_len = sum(p.minutes for p in self.phases) or 1
        self.extra_cycles = discover_cycles(floor.env)
        self.places = extract_places(floor.readme.body) if floor.readme else {}
        self.last_reply = ""
        self.allowed_flags = collect_flags(floor)
        self.exclusive = exclusive_groups(floor)

    # clock -------------------------------------------------------------
    def phase(self) -> tuple[Phase, int, int]:
        return phase_at(self.phases, self.minute)

    def active_phases(self) -> list[Phase]:
        return [self.phase()[0]] + [phase_at(ph, self.minute)[0] for _, ph in self.extra_cycles]

    def extra_cycle_state(self) -> dict:
        out = {}
        for src, ph in self.extra_cycles:
            p, t, _ = phase_at(ph, self.minute)
            out[src] = {"階段": p.id, "已進行_分": t, "時長_分": p.minutes, "說明": p.note or None, **p.extra}
        return out

    def temperature(self) -> float | None:
        p, t, _ = self.phase()
        if not p.temp_range:
            return None
        a, b = p.temp_range
        return round(a + (b - a) * (t / max(p.minutes, 1)), 1)

    def kelvin(self) -> int | None:
        p, t, _ = self.phase()
        if not p.kelvin:
            return None
        a, b = p.kelvin
        return int(a + (b - a) * (t / max(p.minutes, 1)))

    def weather(self) -> str:
        return weather_for_slot(self.floor.env, self.seed, self.minute // WEATHER_SLOT_MIN)

    def advance(self, minutes: int) -> None:
        self.minute += max(0, int(minutes))

    def clock_text(self) -> str:
        p, t, cycle = self.phase()
        return f"第 {cycle + 1} 輪光照循環・{p.name}（{p.id}）第 {t} 分／共 {p.minutes} 分"

    # flags -------------------------------------------------------------
    def settable_flags(self) -> set[str]:
        blocked = {f for g in self.exclusive if g & self.flags for f in g}
        return self.allowed_flags - self.flags - blocked

    def apply_flags(self, text: str) -> tuple[list[str], list[str]]:
        accepted, rejected = [], []
        for flag in SET_FLAG_RE.findall(text):
            if flag in self.settable_flags() and not accepted:  # at most one flag per turn
                self.flags.add(flag)
                accepted.append(flag)
            elif flag not in self.flags:
                rejected.append(flag)
        return accepted, rejected


def exclusive_groups(floor: Floor) -> list[set[str]]:
    """Within one quest, flags that differ only in the last segment (…_side_dark / …_side_forest) are alternatives."""
    groups: list[set[str]] = []
    for q in floor.quests:
        names = [f for item in q.meta.get("world_flags_set") or [] for f in FLAG_RE.findall(str(item))]
        stems: dict[str, set[str]] = {}
        for f in names:
            stems.setdefault(f.rsplit("_", 1)[0], set()).add(f)
        groups += [g for g in stems.values() if len(g) > 1]
    return groups


def collect_flags(floor: Floor) -> set[str]:
    flags: set[str] = set()
    for q in floor.quests:
        for f in q.meta.get("world_flags_set") or []:
            flags.update(FLAG_RE.findall(str(f)))
    if floor.env:
        flags.update(FLAG_RE.findall(json.dumps(floor.env.get("world_flag_hooks", ""), ensure_ascii=False)))
    for npc in floor.npcs:
        flags.update(FLAG_RE.findall(json.dumps(npc.persona.get("boundaries", ""), ensure_ascii=False)))
    return flags


# --------------------------------------------------------------------------- NPC logic

def routine_now(npc: Npc, phases: Phase | list[Phase]) -> str | None:
    """Match routine keys against every active cycle phase (light, tide, ...)."""
    routine = npc.persona.get("daily_routine")
    if not isinstance(routine, dict):
        return None
    phases = [phases] if isinstance(phases, Phase) else phases
    for phase in phases:
        if phase.id in routine:
            return str(routine[phase.id])
        for key, val in routine.items():  # e.g. low_tide_4h -> low_tide
            if str(key).startswith(phase.id + "_"):
                return str(val)
    for phase in phases:
        for key in GENERIC_ROUTINE_KEYS.get(phase.id, []):
            if key in routine:
                return str(routine[key])
        for key, val in routine.items():  # morning_shadow <-> morning
            if str(key).split("_")[0] == phase.id.split("_")[0]:
                return str(val)
    return None


def npc_gates(npc: Npc, flags: set[str]) -> list[str]:
    """Boundaries such as「只在玩家選擇黑暗精靈陣營（flag_x）時作為友方出現」become hard engine rules."""
    out = []
    for line in npc.persona.get("boundaries") or []:
        line = str(line)
        if not GATE_HINT_RE.search(line):
            continue
        missing = [f for f in FLAG_RE.findall(line) if f not in flags]
        if missing:
            out.append(f"條件未成立（缺 {', '.join(missing)}）：{line}")
    return out


# --------------------------------------------------------------------------- prompt

def _first_blockquote(body: str) -> str:
    for line in body.splitlines():
        if line.startswith(">"):
            return line.lstrip("> ").strip()
    return ""


MAP_SECTION_RE = re.compile(r"空間|地圖|地形|拓撲|Map|Layout|Spatial", re.I)
PLACE_RE = re.compile(r"^(\s*)[-*]\s+\*\*([^*]+)\*\*")


def extract_places(body: str) -> dict[str, str]:
    """README bullets like `- **子午營（Meridian Camp）**` + their indented sub-lines -> {name: text}."""
    places: dict[str, str] = {}
    lines = body.splitlines()
    in_map = False
    for i, line in enumerate(lines):
        if line.startswith("## "):
            in_map = bool(MAP_SECTION_RE.search(line))
            continue
        m = PLACE_RE.match(line)
        if not m or not in_map:
            continue
        indent = len(m.group(1))
        block = [line.strip()]
        for nxt in lines[i + 1:]:
            if not nxt.strip() or len(nxt) - len(nxt.lstrip()) <= indent:
                break
            block.append(nxt.strip())
        label = m.group(2).split("：")[-1].strip()
        for name in re.split(r"[（(／/]", label)[:1] + re.findall(r"[：:]\s*([^（(]+)", m.group(2)):
            name = name.strip(" ）)")
            if len(name) >= 2:
                places.setdefault(name, "\n".join(block)[:900])
    return places


def relevant_places(world: "World", text: str, limit: int = 3) -> list[str]:
    if not world.floor.readme:
        return []
    hits = [desc for name, desc in world.places.items() if name in text]
    seen, out = set(), []
    for d in hits:
        if d not in seen:
            seen.add(d)
            out.append(d)
    return out[:limit]


def _pick(items: list, k: int, offset: int) -> list:
    if not items:
        return []
    return [items[(offset + i) % len(items)] for i in range(min(k, len(items)))]


def scene_state(world: World) -> dict:
    floor, env = world.floor, world.floor.env or {}
    phase, _, _ = world.phase()
    climate = env.get("climate") or {}
    wind = climate.get("wind") or {}
    lighting = env.get("lighting") or {}
    sensory = env.get("sensory_details") or {}
    rot = world.minute // WEATHER_SLOT_MIN
    band = load_strata_band(floor.number)
    meta = floor.readme.meta if floor.readme else {}
    state = {
        "樓層": floor.name,
        "生態": meta.get("biome"),
        "建議等級": meta.get("recommended_level"),
        "時間": world.clock_text(),
        "光照時段說明": phase.note or None,
        "氣溫_c": world.temperature(),
        "濕度_%": climate.get("humidity_percent"),
        "風": {"方向": wind.get("dominant_direction"), "風速_m_s": wind.get("speed_m_s_range"),
              "特徵": wind.get("gust_character")} if isinstance(wind, dict) else None,
        "天氣": world.weather(),
        "色溫_K": world.kelvin(),
        "鋼鐵可見度": lighting.get("steel_castle_visibility") if isinstance(lighting, dict) else None,
        "時段額外參數": phase.extra or None,
        "其他環境週期": world.extra_cycle_state() or None,
        "氣味": [f"{s.get('source')}：{s.get('note')}" for s in _pick(sensory.get("olfactory_scents") or [], 2, rot)],
        "觸感": [f"{s.get('material')}：{s.get('footstep_feedback') or s.get('temperature_feel')}"
               for s in _pick(sensory.get("tactile_surfaces") or [], 2, rot)],
        "聲景": None,
        "經濟與裝備帶": {"幕": band.get("name"), "金屬等級": band.get("metal_tier"),
                    "可用結晶": band.get("crystals_available"), "旅店一晚_Col": band.get("base_inn_night_col")} if band else None,
        "已成立旗標": sorted(world.flags),
    }
    sound = sensory.get("soundscape_layers") or {}
    if isinstance(sound, dict):
        mids = sound.get("midground_events") or []
        state["聲景"] = [x for x in [sound.get("ambient_bed")] + _pick(mids, 1, rot) if x]
    return {k: v for k, v in state.items() if v not in (None, [], {}, "")}


def npc_roster(world: World) -> list[dict]:
    phases = world.active_phases()
    roster = []
    for npc in world.floor.npcs:
        p = npc.persona
        entry = {
            "名字": npc.name, "身分": npc.role,
            "此刻行程": routine_now(npc, phases),
            "說話風格": p.get("speech_style"),
            "知識範圍": (p.get("knowledge_scope") or [])[:5],
            "邊界": p.get("boundaries") or [],
            "知識邊界": p.get("knowledge_boundary"),
        }
        gates = npc_gates(npc, world.flags)
        if gates:
            entry["引擎限制"] = gates + ["→ 條件未成立前，不得以友方身分登場或提供相關協助"]
        roster.append({k: v for k, v in entry.items() if v not in (None, [], "")})
    return roster


def quest_board(world: World) -> list[dict]:
    out = []
    for q in world.floor.quests:
        out.append({
            "任務": q.meta.get("title_zh") or q.path.stem,
            "前置": (q.meta.get("prerequisites") or [])[:3],
            "簡介": _first_blockquote(q.body) or None,
            "可設旗標": q.meta.get("world_flags_set") or [],
        })
    return [{k: v for k, v in x.items() if v not in (None, [], "")} for x in out]


def build_turn_message(world: World, player_input: str, opening: bool) -> str:
    parts = ["【引擎狀態】", json.dumps(scene_state(world), ensure_ascii=False, indent=1),
             "【在場與可遇見的 NPC】", json.dumps(npc_roster(world), ensure_ascii=False, indent=1),
             "【本層任務】", json.dumps(quest_board(world), ensure_ascii=False, indent=1),
             "【可用旗標】", ", ".join(sorted(world.allowed_flags)) or "（無）"]
    if opening and world.floor.readme:
        parts += ["【開場（層主撰寫）】", _first_blockquote(world.floor.readme.body)]
    if world.places:
        parts += ["【本層地點】", "、".join(world.places)]
        detail = relevant_places(world, player_input + world.last_reply)
        if detail:
            parts += ["【相關地點（層主設定，描寫不得與此矛盾）】"] + detail
    if world.floor.boss:
        title = next((ln.lstrip("# ").strip() for ln in world.floor.boss.body.splitlines() if ln.startswith("# ")), "")
        if title:
            parts += ["【守層 Boss（僅供背景，迷宮區外不得直接登場）】", title]
    parts += ["【玩家行動】", player_input]
    return "\n".join(parts)


# --------------------------------------------------------------------------- output checks

SENTENCE_NEG_RE = re.compile(r"沒有|沒|無|不|並非|禁止|失敗|no |not |without ", re.I)


def magic_violations(text: str) -> list[str]:
    """Magic words count only in sentences that do not negate them (「這裡沒有火球術」 is fine)."""
    hits = []
    for sentence in re.split(r"[。！？!?\n]", text):
        for m in MAGIC_RE.finditer(sentence):
            before = sentence[max(0, m.start() - 4):m.start()]
            if NEGATION_RE.search(before) or SENTENCE_NEG_RE.search(sentence):
                continue
            hits.append(sentence[max(0, m.start() - 8):m.end() + 8].strip())
    return hits


def speakable_npcs(world: "World") -> list[str]:
    """NPCs whose gate conditions hold. Gated NPCs are left out of the speaker enum entirely."""
    return [n.name for n in world.floor.npcs if not npc_gates(n, world.flags)]


def turn_schema(world: "World") -> dict:
    props: dict = {
        "narration": {"type": "string"},
        "choices": {"type": "array", "minItems": 2, "maxItems": 3, "items": {"type": "string"}},
    }
    required = ["narration", "choices"]
    speakers = speakable_npcs(world)
    if speakers:
        props["dialogue"] = {"type": "array", "maxItems": 6, "items": {
            "type": "object", "additionalProperties": False, "required": ["speaker", "line"],
            "properties": {"speaker": {"type": "string", "enum": speakers}, "line": {"type": "string"}}}}
        required.insert(1, "dialogue")
    flags = sorted(world.settable_flags())
    if flags:
        props["set_flags"] = {"type": "array", "maxItems": 1, "items": {"type": "string", "enum": flags}}
        required.append("set_flags")
    return {"type": "object", "additionalProperties": False, "required": required, "properties": props}


def plan_schema(world: "World") -> dict:
    props: dict = {
        "player_intent": {"type": "string"},
        "beat": {"type": "string"},
        "progress": {"type": "string", "enum": ["推進劇情", "揭露資訊", "引入阻礙或代價", "日常互動"]},
    }
    speakers = speakable_npcs(world)
    if speakers:
        props["on_stage"] = {"type": "array", "maxItems": 3, "items": {"type": "string", "enum": speakers}}
    return {"type": "object", "additionalProperties": False, "required": list(props), "properties": props}


SCHEMA_LEAK_RE = re.compile(r"^\W*(narration|dialogue|choices|set_flags|speaker|line)\b|:\s*\[", re.I)


def clean_choices(choices: list) -> list[str]:
    """Drop schema-field leakage such as `set_flags` or `dialogue:[],` that some models put in strings."""
    parts = [x for c in choices for x in re.split(r"[／/]", str(c))]
    kept = [x.strip() for x in parts if x.strip() and not SCHEMA_LEAK_RE.search(x)]
    return kept[:3]  # some grammar backends ignore maxItems


def render_turn(obj: dict) -> str:
    parts = [str(obj.get("narration", "")).strip()]
    for d in obj.get("dialogue") or []:
        parts.append(f"{d['speaker']}：「{str(d['line']).strip().strip('「」')}」")
    choices = clean_choices(obj.get("choices") or [])
    if choices:
        parts.append("你可以：" + "／".join(str(c).strip() for c in choices))
    return "\n\n".join(p for p in parts if p)


def too_similar(a: str, b: str, threshold: float = 0.75) -> bool:
    return bool(a and b) and difflib.SequenceMatcher(None, a, b).ratio() >= threshold


# --------------------------------------------------------------------------- LLM

class LLM:
    def __init__(self, base_url: str, model: str, api_key: str | None = None,
                 temperature: float = 0.8, max_tokens: int = 1200, extra: dict | None = None, timeout: int = 600):
        self.url = base_url.rstrip("/") + "/chat/completions"
        self.model, self.api_key = model, api_key
        self.temperature, self.max_tokens, self.extra, self.timeout = temperature, max_tokens, extra or {}, timeout

    def chat(self, messages: list[dict]) -> str:
        body = {"model": self.model, "messages": messages, "temperature": self.temperature,
                "max_tokens": self.max_tokens, **self.extra}
        headers = {"Content-Type": "application/json"}
        if self.api_key:
            headers["Authorization"] = f"Bearer {self.api_key}"
        req = urllib.request.Request(self.url, data=json.dumps(body).encode(), headers=headers, method="POST")
        with urllib.request.urlopen(req, timeout=self.timeout) as resp:
            data = json.load(resp)
        text = data["choices"][0]["message"].get("content") or ""
        return THINK_RE.sub("", text).strip()

    def chat_json(self, messages: list[dict], schema: dict, name: str, temperature: float | None = None) -> dict:
        """Schema-constrained call (llama.cpp grammar / OpenAI-style structured outputs)."""
        saved = (self.extra, self.temperature)
        self.extra = {**self.extra, "response_format": {
            "type": "json_schema", "json_schema": {"name": name, "strict": True, "schema": schema}}}
        if temperature is not None:
            self.temperature = temperature
        try:
            text = self.chat(messages)
        finally:
            self.extra, self.temperature = saved
        text = text.strip().removeprefix("```json").removeprefix("```").removesuffix("```").strip()
        return json.loads(text)


class Session:
    def __init__(self, world: World, llm: LLM | None, minutes_per_turn: int = 5, history_turns: int = 6,
                 structured: bool = False, plan: bool = True):
        self.world, self.llm = world, llm
        self.structured, self.plan = structured, plan
        self.last_plan: dict | None = None
        self.minutes_per_turn, self.history_turns = minutes_per_turn, history_turns
        self.history: list[dict] = []
        self.turn = 0

    def messages_for(self, player_input: str) -> list[dict]:
        system = SYSTEM_PROMPT
        if self.structured:
            system = SYSTEM_PROMPT.split("5. ")[0] + STRUCTURED_RULES
        msgs = [{"role": "system", "content": system}]
        msgs += self.history[-2 * self.history_turns:]
        msgs.append({"role": "user", "content": build_turn_message(self.world, player_input, self.turn == 0)})
        return msgs

    def act(self, player_input: str, advance: bool = True) -> str:
        if self.llm is None:
            raise RuntimeError("需要 --base-url 與 --model 才能遊玩；只想看送出的內容請用 --dry-run")
        if self.structured:
            return self._act_structured(player_input, advance)
        msgs = self.messages_for(player_input)
        reply = self.llm.chat(msgs)
        notes = []
        hits = magic_violations(reply)
        if hits:  # one corrective retry, then report
            msgs += [{"role": "assistant", "content": reply},
                     {"role": "user", "content": "【引擎】上一段出現了魔法描寫（" + "；".join(hits[:3]) +
                      "），違反無魔法憲章。請改用劍技、結晶道具或物理機關重寫同一段。"}]
            reply = self.llm.chat(msgs)
            if magic_violations(reply):
                notes.append("⚠️ 重寫後仍有魔法字眼")
            else:
                notes.append("（引擎已退回一次魔法描寫並重寫）")
        prev = self.history[-1]["content"] if self.history else ""
        if too_similar(SET_FLAG_RE.sub("", reply).strip(), prev):
            msgs += [{"role": "assistant", "content": reply},
                     {"role": "user", "content": "【引擎】這段和上一回合幾乎相同。請根據玩家這次的行動寫出新的進展，"
                      "不要替玩家做決定，並在結尾列出 2–3 個可行動作。"}]
            reply = self.llm.chat(msgs)
            notes.append("（引擎偵測到重複敘述並要求重寫）")
        accepted, rejected = self.world.apply_flags(reply)
        if accepted:
            notes.append("✅ 旗標成立：" + ", ".join(accepted))
        if rejected:
            notes.append("⛔ 拒絕未定義旗標：" + ", ".join(rejected))
        self.world.last_reply = reply[-600:]
        self.history += [{"role": "user", "content": player_input},
                         {"role": "assistant", "content": SET_FLAG_RE.sub("", reply).strip()}]
        self.turn += 1
        if advance:
            self.world.advance(self.minutes_per_turn)
        return SET_FLAG_RE.sub("", reply).strip() + ("\n\n" + "\n".join(notes) if notes else "")


    def _enforce_plan(self, obj: dict, notes: list[str]) -> dict:
        """Only NPCs the planner put on stage may speak this turn."""
        stage = set((self.last_plan or {}).get("on_stage") or []) if self.plan else None
        if stage is None or not obj.get("dialogue"):
            return obj
        kept = [d for d in obj["dialogue"] if d.get("speaker") in stage]
        dropped = sorted({d.get("speaker") for d in obj["dialogue"]} - stage)
        if dropped:
            notes.append("（引擎移除了未在本回合規劃中登場的 NPC 台詞：" + "、".join(map(str, dropped)) + "）")
        return {**obj, "dialogue": kept}

    def _act_structured(self, player_input: str, advance: bool) -> str:
        notes: list[str] = []
        msgs = self.messages_for(player_input)
        if self.plan:
            plan_msgs = [{"role": "system", "content": PLANNER_PROMPT}] + msgs[1:]
            self.last_plan = self.llm.chat_json(plan_msgs, plan_schema(self.world), "turn_plan", temperature=0.3)
            msgs[-1] = {"role": "user", "content": msgs[-1]["content"] + "\n【本回合規劃（照此撰寫）】\n"
                        + json.dumps(self.last_plan, ensure_ascii=False)}
        schema = turn_schema(self.world)
        obj = self._enforce_plan(self.llm.chat_json(msgs, schema, "turn"), notes)
        text = render_turn(obj)
        prev = self.history[-1]["content"] if self.history else ""
        problem = None
        hits = magic_violations(text)
        if hits:
            problem = "上一段出現了魔法描寫（" + "；".join(hits[:3]) + "），違反無魔法憲章。請改用劍技、結晶道具或物理機關重寫。"
            notes.append("（引擎已退回一次魔法描寫並重寫）")
        elif too_similar(text, prev):
            problem = "這段和上一回合幾乎相同。請根據玩家這次的行動寫出新的進展。"
            notes.append("（引擎偵測到重複敘述並要求重寫）")
        if problem:
            msgs += [{"role": "assistant", "content": json.dumps(obj, ensure_ascii=False)},
                     {"role": "user", "content": "【引擎】" + problem}]
            obj = self._enforce_plan(self.llm.chat_json(msgs, schema, "turn"), notes)
            text = render_turn(obj)
            if magic_violations(text):
                notes.append("⚠️ 重寫後仍有魔法字眼")
        accepted = []
        for flag in obj.get("set_flags") or []:
            if flag in self.world.settable_flags() and not accepted:  # at most one per turn, exclusivity
                self.world.flags.add(flag)
                accepted.append(flag)
        if accepted:
            notes.append("✅ 旗標成立：" + ", ".join(accepted))
        self.world.last_reply = text[-600:]
        self.history += [{"role": "user", "content": player_input}, {"role": "assistant", "content": text}]
        self.turn += 1
        if advance:
            self.world.advance(self.minutes_per_turn)
        return text + ("\n\n" + "\n".join(notes) if notes else "")


# --------------------------------------------------------------------------- audit

def audit_floor(floor: Floor) -> list[tuple[str, bool, str]]:
    env = floor.env or {}
    climate = env.get("climate") or {}
    sensory = env.get("sensory_details") or {}
    checks: list[tuple[str, bool, str]] = []
    checks.append(("environment.yaml 可解析", floor.env is not None, floor.env_error or ("缺檔" if floor.env is None else "")))
    temps = climate.get("base_temp_c")
    checks.append(("日夜氣溫", isinstance(temps, dict) and {"day", "night"} <= temps.keys(), ""))
    cycle = climate.get("weather_cycle") or []
    total = sum(float(x.get("probability", 0)) for x in cycle if isinstance(x, dict))
    checks.append(("天氣機率表", bool(cycle) and abs(total - 1.0) < 0.02, f"機率合計 {total:.2f}" if cycle else "缺"))
    phases, source = build_phases(floor.env)
    extra = discover_cycles(floor.env)
    checks.append(("專屬光照循環（選填）", source != "default-24h", source))
    checks.append(("其他環境週期（選填）", bool(extra), "、".join(s for s, _ in extra)))
    for key, label in (("olfactory_scents", "氣味"), ("tactile_surfaces", "觸感"), ("soundscape_layers", "聲景")):
        checks.append((label, bool(sensory.get(key)), ""))
    cards = [n for n in floor.npcs if n.persona]
    checks.append(("NPC 人格卡", bool(cards), f"{len(cards)}/{len(floor.npcs)} 有 persona 區塊"))
    if cards:
        bad = [n.name for n in cards if "knowledge_scope" not in n.persona]
        checks.append(("NPC 知識範圍", not bad, "缺：" + "、".join(bad) if bad else ""))
        nob = [n.name for n in cards if not ({"boundaries", "knowledge_boundary"} & n.persona.keys())]
        checks.append(("NPC 邊界（選填，範本未列）", not nob, f"{len(cards) - len(nob)}/{len(cards)} 有"))
        all_phases = phases + [p for _, ph in extra for p in ph]
        miss = [n.name for n in cards if routine_now(n, all_phases) is None]
        checks.append(("NPC 作息對得上時段", not miss, "對不上：" + "、".join(miss) if miss else ""))
    flags = [q for q in floor.quests if q.meta.get("world_flags_set")]
    checks.append(("任務旗標 world_flags_set", bool(flags), f"{len(flags)}/{len(floor.quests)} 個任務"))
    checks.append(("boss.md", floor.boss is not None, ""))
    if floor.errors:
        checks.append(("解析錯誤", False, "；".join(floor.errors)[:300]))
    return checks


def render_audit(numbers: list[int]) -> str:
    lines = ["# Link Start 樓層「活起來」覆蓋率報告", "",
             "引擎實際會讀的欄位；✗ 代表這一層在原型裡會少掉那部分的互動。", "",
             "| 樓層 | 通過 | 缺少或問題 |", "| :---: | :---: | :--- |"]
    for n in numbers:
        floor = load_floor(n)
        checks = audit_floor(floor)
        scored = [c for c in checks if "選填" not in c[0]]
        ok = sum(1 for c in scored if c[1])
        issues = "；".join(f"{name}{('（' + note + '）') if note else ''}" for name, passed, note in scored if not passed)
        lines.append(f"| {n:03d} | {ok}/{len(scored)} | {issues or '—'} |")
    return "\n".join(lines)


# --------------------------------------------------------------------------- CLI

HELP = """指令：/look 環顧（不耗時）  /wait 分鐘  /time  /flags  /npcs  /quests  /set 旗標（除錯）  /help  /quit
其他輸入都當成你的行動，每回合推進 {m} 分鐘。"""


def handle_command(session: Session, line: str) -> str | None:
    w = session.world
    cmd, _, arg = line.partition(" ")
    if cmd == "/time":
        t = w.temperature()
        return f"{w.clock_text()}｜天氣 {w.weather()}" + (f"｜{t}°C" if t is not None else "")
    if cmd == "/wait":
        w.advance(int(arg or 30))
        return f"……時間流逝。{w.clock_text()}｜天氣 {w.weather()}"
    if cmd == "/flags":
        return "已成立：" + (", ".join(sorted(w.flags)) or "（無）") + "\n可用：" + ", ".join(sorted(w.allowed_flags))
    if cmd == "/set":  # debug: force a declared flag, e.g. to test NPC gates
        if arg in w.allowed_flags:
            w.flags.add(arg)
            return f"（除錯）旗標成立：{arg}"
        return f"（除錯）{arg or '（空白）'} 不在本層可用旗標清單"
    if cmd == "/npcs":
        p = w.active_phases()
        return "\n".join(f"- {n.name}（{n.role}）：{routine_now(n, p) or '行程未定義'}" for n in w.floor.npcs) or "（本層沒有 NPC 卡）"
    if cmd == "/quests":
        return "\n".join(f"- {q['任務']}" for q in quest_board(w)) or "（本層沒有任務檔）"
    if cmd == "/help":
        return HELP.format(m=session.minutes_per_turn)
    return None


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Link Start — Cardinal Lite 文字潛行原型")
    ap.add_argument("--floor", type=int, help="樓層編號（遊玩預設 20；--audit 未指定時掃全部）")
    ap.add_argument("--audit", action="store_true", help="輸出覆蓋率報告（不需模型）")
    ap.add_argument("--dry-run", action="store_true", help="只印出第一回合送給模型的訊息")
    ap.add_argument("--script", type=Path, help="從檔案逐行讀入行動（非互動，用於示範與測試）")
    ap.add_argument("--base-url", default=os.environ.get("LINK_START_BASE_URL"))
    ap.add_argument("--model", default=os.environ.get("LINK_START_MODEL"))
    ap.add_argument("--api-key", default=os.environ.get("LINK_START_API_KEY") or os.environ.get("OPENAI_API_KEY"))
    ap.add_argument("--extra-body", default="{}", help='額外請求參數 JSON，例如 \'{"top_p":0.9}\'')
    ap.add_argument("--temperature", type=float, default=0.8)
    ap.add_argument("--seed", type=int, default=0, help="天氣序列種子")
    ap.add_argument("--start-minute", type=int, default=0)
    ap.add_argument("--minutes-per-turn", type=int, default=5)
    ap.add_argument("--free-text", action="store_true",
                    help="不用 JSON schema（端點不支援 structured outputs 時使用；改以文字標記與正則檢查）")
    ap.add_argument("--no-plan", action="store_true", help="結構化模式下略過『先規劃再撰寫』的規劃步驟")
    args = ap.parse_args(argv)

    if args.audit:
        print(render_audit([args.floor] if args.floor else list_floor_numbers()))
        return 0

    floor = load_floor(args.floor or 20)
    for err in floor.errors:
        print(f"⚠️ {err}", file=sys.stderr)
    world = World(floor, seed=args.seed, start_minute=args.start_minute)
    llm = LLM(args.base_url, args.model, args.api_key, args.temperature,
              extra=json.loads(args.extra_body)) if args.base_url and args.model else None
    session = Session(world, llm, args.minutes_per_turn, structured=not args.free_text, plan=not args.no_plan)
    first = "Link Start！我剛從轉移門走出來，先看看四周。"

    if args.dry_run:
        for m in session.messages_for(first):
            print(f"===== {m['role']} =====\n{m['content']}\n")
        if session.structured:
            print("===== response_format: turn =====\n" + json.dumps(turn_schema(world), ensure_ascii=False, indent=1))
        return 0

    print(f"⚡ Link Start — {floor.name}\n{HELP.format(m=args.minutes_per_turn)}\n")
    lines = args.script.read_text(encoding="utf-8").splitlines() if args.script else None
    pending = [first]
    while True:
        if pending:
            line = pending.pop(0)
        elif lines is not None:
            if not lines:
                break
            line = lines.pop(0).strip()
            if not line:
                continue
        else:
            try:
                line = input("\n> ").strip()
            except EOFError:
                break
        if lines is not None or line == first:
            print(f"\n> {line}")
        if line in ("/quit", "/exit"):
            break
        if line == "/look":  # looking around costs no game time
            print("\n" + session.act("我停下來，仔細觀察周圍的環境。", advance=False))
            continue
        out = handle_command(session, line) if line.startswith("/") else None
        print(out if out is not None else "\n" + session.act(line))
    return 0


if __name__ == "__main__":
    sys.exit(main())
