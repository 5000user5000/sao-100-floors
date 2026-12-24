#!/usr/bin/env python3
"""把各層 environment.yaml 的 climate.weather_cycle 轉成瀏覽器可以直接載入的資料檔。

瀏覽器讀不了 YAML，所以由這支產生器讀各層的設定，寫出 docs/shared/almanac/floor-weather.js，
資料檔提交進倉庫。層主改了自己樓層的設定之後，資料檔不會自動更新，要重新跑一次。

用法：
  python docs/shared/almanac/tools/build_floor_weather.py                 寫出資料檔；有樓層被跳過就報錯，預設寫入模式不寫檔
  python docs/shared/almanac/tools/build_floor_weather.py --allow-skips   有樓層被跳過也照樣寫檔（被跳過的不放）
  python docs/shared/almanac/tools/build_floor_weather.py --check         只比對，對不上就印出差在哪幾層，結束代碼 1
  --floors <資料夾>   指定樓層資料夾（預設是倉庫的 floors）
  --out <檔案>        指定輸出（預設是曆書資料夾裡的 floor-weather.js）

每一層：
  - 沒有 environment.yaml、沒有 climate、climate 裡沒有 weather_cycle 這個鍵：當成沒有清單，不放進資料檔，不算錯。
  - 明寫的就要寫對，不然整層不合格：根節點、climate 不是對應表或是空值，weather_cycle 是空清單、空值或不是列表。
    真的空檔和只有註解的檔算沒有清單；整份只寫一個空值（null、~）算不合格。
  - 整份檔（不只天氣那幾層）用了下面五種寫法，整層不合格，訊息列出行號和是哪一種，最多列前 5 處：
    明寫的標籤（!!str、!custom ……）、錨點（&a）、別名（*a）、沒加引號的 << 當鍵、複合的鍵（鍵不是純量）。
  - 天氣會用到的四層（根節點、climate、weather_cycle 裡的每一項）同一個對應表裡有重複的鍵，整層不合格，
    不讓後一筆悄悄蓋掉前一筆；鍵沒加引號而解析成不是文字的（空值、數字、布林……）也整層不合格。
    只查這四層，其他地方（例如嗅覺資料）的鍵和值不看。
  - 天氣會讀的三個欄位只看原始寫法：
      state 要是文字（沒加引號而解析成文字，或加了引號），不能只有空白（照 JavaScript 的 trim() 判斷），
        也不能含代理碼位的跳脫寫法（\\uD800 到 \\uDFFF，成對的也不收；這類字請直接寫）；
      probability 只收沒加引號、一般十進位的寫法（例如 0.35、1），最多 32 個字元，十六進位、指數、加引號等都不收；
      kind 沒寫、空值或文字；不認得的文字和其他寫法當成沒寫，印提醒。
    訊息印原始文字，最多 20 個字元，超過的加「…」；重複的鍵名和天氣名稱太長時也只印開頭。
  - 下面任何一條不符合：整層不放，印出是哪一層、哪一項、為什麼；同一層有好幾個問題時全部印出來
    （整份檔有不支援的寫法時，只印那幾條和一句「先改掉這些寫法再跑一次，才會檢查這一層的其他設定」）。
      清單裡每一項的格式要對（是對應表、有文字的 state、probability 是大於 0 的數字）；
      每一項的機率是 0.01 的倍數；
      整層的機率加起來剛好是 1；
      名稱不重複（照原字串比，大小寫和前後空白算不同）。
    後三條和樓層轉換器對 weather_cycle 的規則是同樣三條，但數字的精度上這裡比較嚴：照 YAML 讀進來的數值轉成十進位檢查，
    要求剛好；轉換器容許很小的誤差。建議直接寫兩位小數（例如 0.30、0.70）。
  - 權重是機率 × 100，整層加起來是 100。機率由 YAML 讀成數值之後，再轉成十進位換算。
  - kind 只認 clear、overcast、rain、storm、snow、fog 六個小寫字串，一字不差（說明見 templates/WEATHER_KIND.md）；
    不去空白、不轉大小寫。沒寫是 null；寫了別的值（大小寫不同、前後有空白、mist、不是文字）當成 null 並印提醒，
    不算被跳過，那一項照常留在清單，機率照算。名稱（state）不受影響。

輸出每次都一樣：樓層照編號排、清單照 YAML 裡的順序、固定的縮排、換行是 LF。
結束代碼：
  寫檔模式：0 成功；1 有樓層被跳過（每個原因用「錯誤：」開頭印出，預設寫入模式不寫檔）；
            加 --allow-skips 時被跳過也是 0（原因用「跳過：」開頭印出，照樣寫檔）；
            2 讀不到樓層資料夾或其他無法進行的狀況。
  --check：0 對得上、1 對不上（被跳過的樓層還留在資料檔裡也算對不上）、2 同上。
"""
import argparse
import math
import re
import sys
from decimal import Decimal, InvalidOperation, localcontext
from fractions import Fraction
from pathlib import Path

KINDS = ('clear', 'overcast', 'rain', 'storm', 'snow', 'fog')

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[3]
DEFAULT_FLOORS = REPO / 'floors'
DEFAULT_OUT = HERE.parent / 'floor-weather.js'
REGEN_COMMAND = 'python docs/shared/almanac/tools/build_floor_weather.py'

HEADER = (
    '// 這個檔案是產生的，不要手改。來源：各層 environment.yaml 的 climate.weather_cycle。\n'
    f'// 重新產生：{REGEN_COMMAND}\n'
)


class Result:
    def __init__(self):
        self.floors = {}    # 樓層 -> [(state, weight, kind)]
        self.none = []      # 沒有清單的樓層
        self.skipped = {}   # 樓層 -> [原因]（這一層所有的問題）
        self.notes = []     # 要印的行（'skip' 或 'remind'，文字），照發生順序


def floor_number(name):
    m = re.fullmatch(r'floor-(\d+)', name)  # 這裡只認資料夾名稱，不讀 YAML
    return int(m.group(1)) if m else None


def js_string(text):
    """合法的 JavaScript 單引號字串；非英文字原樣放，換行和行分隔字元寫成跳脫。"""
    out = []
    for ch in text:
        code = ord(ch)
        if ch == '\\':
            out.append('\\\\')
        elif ch == "'":
            out.append("\\'")
        elif ch == '\n':
            out.append('\\n')
        elif ch == '\r':
            out.append('\\r')
        elif ch == '\t':
            out.append('\\t')
        elif code < 0x20 or code == 0x7f or code in (0x2028, 0x2029) or 0xd800 <= code <= 0xdfff:
            out.append('\\u%04x' % code)
        else:
            out.append(ch)
    return "'" + ''.join(out) + "'"


def decimal_of(value):
    """YAML 讀出來的數字 -> Decimal；不是數字（含字串、布林、nan、無限大）回傳 None。"""
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    if isinstance(value, float) and not math.isfinite(value):
        return None
    try:
        return Decimal(str(value))
    except InvalidOperation:
        return None


MISSING = object()  # 沒有清單（缺欄）；和明寫的空值、空清單分開
NOT_A_LIST = object()  # weather_cycle 不是列表（convert_floor 會記成問題）
BROKEN = object()  # 有問題的項目（原因已經記成問題）
STR_TAG = 'tag:yaml.org,2002:str'
NULL_TAG = 'tag:yaml.org,2002:null'
PROBABILITY_FORMAT = re.compile(r'(0|[1-9][0-9]*)(\.[0-9]+)?')
PROBABILITY_MAX_LENGTH = 32  # 機率的原始文字最多這麼長
SHOW_LENGTH = 20  # 訊息裡印原始文字最多這麼長
LIST_LIMIT = 5  # 不支援的寫法最多列這麼多處


# JavaScript 的 trim() 會去掉的字元。資料檔是給 JavaScript 讀的，「名稱只有空白」要照它的算法判斷
JS_WHITESPACE = ('\t\n\x0b\x0c\r \xa0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a'
                 '\u2028\u2029\u202f\u205f\u3000\ufeff')


def is_surrogate(ch):
    return '\ud800' <= ch <= '\udfff'


def clip(text):
    """訊息裡照原樣印的名字（鍵名、天氣名稱）：太長就只印開頭；代理碼位印成跳脫寫法。"""
    shown = text if len(text) <= SHOW_LENGTH else text[:SHOW_LENGTH] + '…'
    return ''.join('\\u%04x' % ord(ch) if is_surrogate(ch) else ch for ch in shown)


def short(text):
    """訊息裡印的原始文字：最多 20 個字元，超過的加「…」。"""
    return repr(text[:SHOW_LENGTH]) + ('…' if len(text) > SHOW_LENGTH else '')


def raw(node, yaml):
    """節點在訊息裡的說法：純量印原始文字（截短），對應表和序列只印種類。"""
    if isinstance(node, yaml.ScalarNode):
        return short(node.value)
    return '（對應表）' if isinstance(node, yaml.MappingNode) else '（序列）'


def unsupported(text, yaml):
    """整份檔裡不支援的寫法，回傳 [(行, 說法)]；YAML 語法錯會丟 YAMLError。

    看的是還沒展開、還沒轉值的原始事件：明寫的標籤、錨點、別名、沒加引號的 << 當鍵、複合的鍵（鍵不是純量）。
    """
    found, stack = [], []  # stack：對應表是 [到目前為止放了幾個子節點]，序列是 None
    for ev in yaml.parse(text, Loader=yaml.SafeLoader):
        if isinstance(ev, (yaml.MappingEndEvent, yaml.SequenceEndEvent)):
            stack.pop()
            continue
        if not isinstance(ev, (yaml.ScalarEvent, yaml.AliasEvent, yaml.MappingStartEvent, yaml.SequenceStartEvent)):
            continue
        parent = stack[-1] if stack else None
        is_key = parent is not None and parent[0] % 2 == 0
        if parent is not None:
            parent[0] += 1
        line = ev.start_mark.line + 1
        if isinstance(ev, yaml.AliasEvent):
            found.append((line, '別名'))
        else:
            if ev.tag is not None:
                found.append((line, '標籤'))
            if ev.anchor is not None:
                found.append((line, '錨點'))
            if is_key and not isinstance(ev, yaml.ScalarEvent):
                found.append((line, '複合的鍵'))
            if is_key and isinstance(ev, yaml.ScalarEvent) and ev.style is None and ev.value == '<<':
                found.append((line, '合併鍵'))
        if isinstance(ev, yaml.MappingStartEvent):
            stack.append([0])
        elif isinstance(ev, yaml.SequenceStartEvent):
            stack.append(None)
    return found


def layer_pairs(node, yaml, loc, prefix, problems):
    """一層對應表裡的 [(鍵文字, 值節點)]，照出現的順序；鍵要是文字，看節點，不轉值。

    解析之後不是文字的鍵（沒加引號的空值、數字、布林……）記成問題，不放進清單；重複的文字鍵也記成問題，每個鍵只記一次。
    loc 是問題裡指這一層的說法，prefix 是重複的問題前面那一段。
    """
    pairs, seen, dup = [], set(), []
    for key_node, value_node in node.value:
        if key_node.tag != STR_TAG:
            problems.append(f'{loc}有一個鍵 {raw(key_node, yaml)} 解析之後不是文字'
                            f'（解析成 {key_node.tag.rsplit(":", 1)[-1]}，第 {key_node.start_mark.line + 1} 行）')
            continue
        key = key_node.value
        if key in seen and key not in dup:
            dup.append(key)
        seen.add(key)
        pairs.append((key, value_node))
    problems.extend(f'{prefix}{clip(key)} 重複' for key in dup)
    return pairs


def last_value(pairs, name):
    """layer_pairs 清單裡最後一個叫 name 的值節點（重複時和 safe_load 留下的那一筆相同）；沒有回 None。"""
    found = None
    for key, value_node in pairs:
        if key == name:
            found = value_node
    return found


def read_cycle(path, n, yaml):
    """回傳 (清單或 MISSING, 這一層結構上的問題)；YAML 讀不進來丟 ValueError。

    MISSING 是缺欄：沒有 climate，或 climate 裡沒有 weather_cycle。
    整份檔先掃一遍，有不支援的寫法就整層不合格（只列前幾處）。
    結構上的問題包括：天氣會用到的四層有重複的鍵或解析後不是文字的鍵；明寫的空值、空清單、型別不對；
    state、probability、kind 的寫法不收。只看天氣會讀的值，其他地方（例如嗅覺資料）的值不看。
    """
    try:
        text = path.read_text(encoding='utf-8')  # 開頭的 BOM 由 PyYAML 自己略過
        bad = unsupported(text, yaml)
        if bad:
            lines = [f'第 {n} 層第 {line} 行用了這個工具不支援的寫法（{what}）' for line, what in bad[:LIST_LIMIT]]
            if len(bad) > LIST_LIMIT:
                lines.append(f'第 {n} 層還有 {len(bad) - LIST_LIMIT} 處不支援的寫法')
            lines.append(f'第 {n} 層先改掉這些寫法再跑一次，才會檢查這一層的其他設定')
            return MISSING, lines
        loader = yaml.SafeLoader(text)
        try:
            return read_nodes(loader, loader.get_single_node(), n, yaml)
        finally:
            loader.dispose()
    except (OSError, UnicodeDecodeError) as e:
        raise ValueError(f'讀不進來（{e}）') from e
    except yaml.YAMLError as e:
        first = str(e).strip().splitlines()[0] if str(e).strip() else type(e).__name__
        raise ValueError(f'YAML 讀不進來（{first}）') from e
    except Exception as e:  # 其他任何例外（例如巢狀太深的 RecursionError）也只是這一層不合格，不列舉種類
        first = str(e).strip().splitlines()[0] if str(e).strip() else ''
        raise ValueError(f'讀不進來（{type(e).__name__}：{first}）') from e


def read_nodes(loader, root, n, yaml):
    problems = []
    if root is None:
        return MISSING, problems  # 真的空檔：沒有任何文件（空白、只有註解）

    def not_a_map(node, where):
        """不是對應表的節點：空值或型別不對，記成問題。"""
        problems.append(f'{where}是空值' if node.tag == NULL_TAG else f'{where}不是對應表（寫了 {raw(node, yaml)}）')

    if not isinstance(root, yaml.MappingNode):
        not_a_map(root, f'第 {n} 層根節點')
        return MISSING, problems
    root_pairs = layer_pairs(root, yaml, f'第 {n} 層根節點', f'第 {n} 層 ', problems)
    climate_node = last_value(root_pairs, 'climate')
    if climate_node is None:
        return MISSING, problems
    if not isinstance(climate_node, yaml.MappingNode):
        not_a_map(climate_node, f'第 {n} 層 climate ')
        return MISSING, problems
    climate_pairs = layer_pairs(climate_node, yaml, f'第 {n} 層 climate ', f'第 {n} 層 climate.', problems)
    cycle_node = last_value(climate_pairs, 'weather_cycle')
    if cycle_node is None:
        return MISSING, problems
    where = f'第 {n} 層 weather_cycle '
    if not isinstance(cycle_node, yaml.SequenceNode):
        if cycle_node.tag == NULL_TAG:
            problems.append(f'{where}是空值')
            return MISSING, problems
        return NOT_A_LIST, problems
    if not cycle_node.value:
        problems.append(f'{where}是空清單')
        return MISSING, problems
    items = []
    for i, item_node in enumerate(cycle_node.value, 1):
        here = f'第 {n} 層第 {i} 項'
        if not isinstance(item_node, yaml.MappingNode):
            items.append(None)  # convert_floor 會記成「不是對應表」
            continue
        pairs = layer_pairs(item_node, yaml, here, here + ' ', problems)
        item, broken = {}, False
        state = last_value(pairs, 'state')
        if state is not None:
            if isinstance(state, yaml.ScalarNode) and state.tag == STR_TAG:
                item['state'] = state.value
            else:
                problems.append(f'{here} state 要是文字（寫了 {raw(state, yaml)}）')
                broken = True
        probability = last_value(pairs, 'probability')
        if probability is not None:
            if (isinstance(probability, yaml.ScalarNode) and probability.style is None
                    and len(probability.value) <= PROBABILITY_MAX_LENGTH and PROBABILITY_FORMAT.fullmatch(probability.value)):
                item['probability'] = loader.construct_object(probability)
            else:
                problems.append(f'{here} probability 只收沒加引號的一般十進位寫法（例如 0.35，最多 {PROBABILITY_MAX_LENGTH} 個字元），'
                                f'寫了 {raw(probability, yaml)}')
                broken = True
        kind = last_value(pairs, 'kind')
        if kind is not None and kind.tag != NULL_TAG:
            if isinstance(kind, yaml.ScalarNode) and kind.tag == STR_TAG:
                item['kind'] = kind.value
            else:
                item['kind_odd'] = raw(kind, yaml)
        items.append(BROKEN if broken else item)
    return items, problems


def convert_floor(n, cycle, result, found=()):
    """檢查並換算一層的清單；有任何一條不符合時整層不放，所有原因都記下來（found 是讀檔時已經找到的問題）。"""
    problems = list(found)
    reminders = []
    parsed = []  # (索引, state, Decimal 機率, kind)
    complete = isinstance(cycle, list)  # 每一項都讀得進來，總和才算得出來
    if not complete:
        problems.append(f'第 {n} 層 weather_cycle 不是列表')
    else:
        for i, item in enumerate(cycle, 1):
            where = f'第 {n} 層第 {i} 項'
            if item is BROKEN:  # 寫法不收：原因已經記了
                complete = False
                continue
            if not isinstance(item, dict):
                problems.append(f'{where}不是對應表')
                complete = False
                continue
            state = item.get('state')
            if not state or not state.strip(JS_WHITESPACE):  # 沒寫，或只有 JavaScript 認定的空白
                problems.append(f'{where} state 缺少或不是文字（{"沒寫" if state is None else "寫了 " + short(state)}）')
                complete = False
                continue
            if any(is_surrogate(ch) for ch in state):  # 寫進資料檔會變成和別的字分不清的名稱
                problems.append(f'{where} state 含代理碼位的跳脫寫法（\\uD800 到 \\uDFFF，成對的也不收），這類字請直接寫（寫了 {short(state)}）')
                complete = False
                continue
            written = item.get('probability')
            prob = decimal_of(written)
            if prob is None or prob <= 0:
                problems.append(f'{where} probability 缺少、不是數字，或不大於 0（{"沒寫" if written is None else "寫了 " + str(written)}）')
                complete = False
                continue
            kind = item.get('kind')
            if 'kind_odd' in item:
                reminders.append(f'第 {n} 層第 {i} 項 kind 寫了 {item["kind_odd"]}，不認得，當成沒寫')
            elif kind is not None and kind not in KINDS:
                reminders.append(f'第 {n} 層第 {i} 項 kind 寫了 {short(kind)}，不認得，當成沒寫')
                kind = None
            scaled = prob.scaleb(2)
            if scaled != scaled.to_integral_value():
                problems.append(f'{where} probability 不是 0.01 的倍數（寫了 {format(prob, "f")}）')
            parsed.append((i, state, prob, kind))

    if complete:
        if sum((Fraction(p) for _, _, p, _ in parsed), Fraction(0)) != 1:
            with localcontext() as ctx:
                ctx.prec = 1000  # 總和要印得精確，不能被預設的 28 位數四捨五入
                total = sum((p for _, _, p, _ in parsed), Decimal(0)).normalize()
                total_text = format(total, 'f')
            problems.append(f'第 {n} 層機率總和是 {total_text}，不是 1')
    seen = {}
    for i, state, _, _ in parsed:
        seen.setdefault(state, []).append(i)
    for state, idx in seen.items():
        if len(idx) > 1:
            problems.append(f'第 {n} 層名稱重複：{clip(state)}（第 {"、".join(map(str, idx))} 項）')

    result.notes.extend(('remind', r) for r in reminders)
    if problems:
        result.notes.extend(('skip', p) for p in problems)
        result.skipped[n] = problems
        return
    result.floors[n] = [(state, int(prob.scaleb(2)), kind) for _, state, prob, kind in parsed]


def build_floor(n, env, result, yaml):
    try:
        cycle, found = read_cycle(env, n, yaml)
    except ValueError as e:
        result.notes.append(('skip', f'第 {n} 層 {e}'))
        result.skipped[n] = [f'第 {n} 層 {e}']
        return
    if cycle is MISSING:
        if found:
            result.notes.extend(('skip', f) for f in found)
            result.skipped[n] = found
        else:
            result.none.append(n)
        return
    convert_floor(n, cycle, result, found)


def build(floors_dir, yaml):
    result = Result()
    numbered = []
    for p in Path(floors_dir).iterdir():
        n = floor_number(p.name)
        if n is not None and n >= 1 and p.is_dir():
            numbered.append((n, p))
    for n, p in sorted(numbered):
        env = p / 'environment.yaml'
        if not env.is_file():
            result.none.append(n)
            continue
        try:
            build_floor(n, env, result, yaml)
        except Exception as e:  # 最後一道：沒料到的例外只讓這一層不合格，不丟堆疊
            problem = f'第 {n} 層 處理時出錯（{type(e).__name__}）'
            result.floors.pop(n, None)
            if n in result.none:
                result.none.remove(n)
            result.notes.append(('skip', problem))
            result.skipped[n] = [problem]
    return result


def render_floor(n, entries):
    lines = [f'  {n}: Object.freeze([']
    for state, weight, kind in entries:
        kind_text = 'null' if kind is None else js_string(kind)
        lines.append(f'    Object.freeze({{ state: {js_string(state)}, weight: {weight}, kind: {kind_text} }}),')
    lines.append('  ]),')
    return '\n'.join(lines) + '\n'


def render(result):
    if not result.floors:
        return HEADER + 'export const FLOOR_WEATHER = Object.freeze({});\n'
    body = ''.join(render_floor(n, result.floors[n]) for n in sorted(result.floors))
    return HEADER + 'export const FLOOR_WEATHER = Object.freeze({\n' + body + '});\n'


def blocks_of(text):
    """從資料檔（自己產生的格式）切出每一層的區塊：樓層 -> 區塊文字。"""
    return {int(m.group(1)): m.group(0) for m in re.finditer(r'^  (\d+): Object\.freeze\(\[\n.*?^  \]\),\n', text, re.S | re.M)}


def check(result, out_path):
    """比對資料檔和現在的 YAML；回傳（對得上, 要印的行）。"""
    wanted = render(result)
    try:
        # 在 Windows 用 autocrlf 結帳時資料檔是 CRLF；比對前換回 LF（產生的檔案永遠是 LF，檔案本身不動）
        current = Path(out_path).read_bytes().decode('utf-8').replace('\r\n', '\n')
    except FileNotFoundError:
        return False, [f'找不到資料檔：{out_path}', f'重新產生：{REGEN_COMMAND}']
    except UnicodeDecodeError:
        return False, ['資料檔不是 UTF-8', f'重新產生：{REGEN_COMMAND}']
    if current == wanted:
        return True, []
    have, want = blocks_of(current), blocks_of(wanted)
    lines = []
    for n in sorted(set(have) | set(want)):
        if n in have and n in want:
            if have[n] != want[n]:
                lines.append(f'第 {n} 層：資料檔和 YAML 現在的清單不同')
        elif n in have:
            lines.append(f'第 {n} 層：資料檔有，YAML 現在沒有（沒有清單、被改壞或樓層資料夾不見了）')
        else:
            lines.append(f'第 {n} 層：YAML 有，資料檔沒有')
    if not lines:
        lines.append('資料檔的內容和產生的不同（不在樓層清單的地方，例如被手改）')
    lines.append(f'重新產生：{REGEN_COMMAND}')
    return False, lines


def summary(result):
    names = {s for entries in result.floors.values() for s, _, _ in entries}
    kinds = sum(1 for entries in result.floors.values() for _, _, k in entries if k is not None)

    def listing(label, numbers):
        text = f'{label}：{len(numbers)} 層'
        return text + (f'（{"、".join(map(str, sorted(numbers)))}）' if numbers else '')

    def skipped_listing():
        text = f'被跳過的樓層：{len(result.skipped)} 層'
        if not result.skipped:
            return text
        each = [f'{n}：' + '；'.join(re.sub(r'^第 \d+ 層\s*', '', r) for r in result.skipped[n]) for n in sorted(result.skipped)]
        return text + f'（{"｜".join(each)}）'

    return [
        '摘要：',
        f'有清單的樓層：{len(result.floors)} 層',
        listing('沒有清單的樓層', result.none),
        skipped_listing(),
        f'天氣名稱：{len(names)} 種',
        f'有 kind 的項目：{kinds} 項',
    ]


def main(argv=None):
    ap = argparse.ArgumentParser(description='把各層的天氣清單轉成曆書的資料檔')
    ap.add_argument('--check', action='store_true', help='只比對資料檔和 YAML，不寫檔')
    ap.add_argument('--allow-skips', action='store_true', help='有樓層被跳過也照樣寫檔（被跳過的樓層不放）')
    ap.add_argument('--floors', default=str(DEFAULT_FLOORS), help='樓層資料夾（預設是倉庫的 floors）')
    ap.add_argument('--out', default=str(DEFAULT_OUT), help='輸出檔案（預設是曆書資料夾裡的 floor-weather.js）')
    args = ap.parse_args(argv)
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(errors='replace')
    try:
        import yaml
    except ImportError:
        print('需要 PyYAML：python -m pip install pyyaml')
        return 2
    floors_dir = Path(args.floors)
    if not floors_dir.is_dir():
        print(f'找不到樓層資料夾：{floors_dir}')
        return 2
    result = build(floors_dir, yaml)
    if args.check:
        for level, text in result.notes:
            if level == 'skip':
                print(f'跳過：{text}')
        ok, lines = check(result, args.out)
        for line in lines:
            print(line)
        if ok:
            print('資料檔和各層的 environment.yaml 對得上')
        return 0 if ok else 1
    refuse = bool(result.skipped) and not args.allow_skips
    for level, text in result.notes:
        print(f'提醒：{text}' if level == 'remind' else f'{"錯誤" if refuse else "跳過"}：{text}')
    for line in summary(result):
        print(line)
    if refuse:
        print('預設寫入模式不寫檔：有樓層被跳過。照上面的原因改設定；要略過它們照樣寫檔，加 --allow-skips')
        return 1
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_bytes(render(result).encode('utf-8'))
    print(f'已寫出：{out}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
