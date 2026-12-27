"""產生器 build_floor_weather.py 的測試。

用暫存資料夾放假的樓層設定，不碰真的 floors/。
執行：python -m unittest docs/shared/almanac/tools/test_build_floor_weather.py
（或在這個資料夾裡 python -m unittest test_build_floor_weather）
"""
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
SCRIPT = HERE / 'build_floor_weather.py'
ENV = {**os.environ, 'PYTHONUTF8': '1', 'PYTHONIOENCODING': 'utf-8', 'PYTHONDONTWRITEBYTECODE': '1'}


def run(*args):
    """跑一次產生器，回傳（結束代碼, 輸出）。"""
    p = subprocess.run(
        [sys.executable, str(SCRIPT), *args],
        capture_output=True, text=True, encoding='utf-8', env=ENV, timeout=60,
    )
    return p.returncode, p.stdout + p.stderr


def strict_enabled(environ):
    """用真的 floors 比對資料檔的那一項要不要跑：只有 ALMANAC_STRICT_FLOOR_WEATHER 剛好是 1 才跑。"""
    return environ.get('ALMANAC_STRICT_FLOOR_WEATHER') == '1'


def load_generator():
    """把產生器載入成模組（不執行 main），給要在同一個行程裡呼叫它的測試用。"""
    import importlib.util
    spec = importlib.util.spec_from_file_location('build_floor_weather_under_test', SCRIPT)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


REPO_ROOT = HERE.parents[3]
KIND_DOC = REPO_ROOT / 'templates' / 'WEATHER_KIND.md'


def kinds_in_doc():
    """讀說明文件「允許值」那張表的第一欄。讀不到檔或找不到表就讓測試失敗，不略過。"""
    lines = KIND_DOC.read_text(encoding='utf-8').splitlines()
    start = next(i for i, line in enumerate(lines) if line.startswith('## 允許值'))
    values = []
    for line in lines[start + 1:]:
        if line.startswith('## '):
            break
        m = re.match(r'\|\s*`([^`]+)`\s*\|', line)
        if m:
            values.append(m.group(1))
    return values


def cycle(*items):
    """組一份 environment.yaml：items 是 (state, probability) 或 (state, probability, kind)。"""
    lines = ['climate:', '  weather_cycle:']
    for it in items:
        lines.append(f'    - state: "{it[0]}"')
        lines.append(f'      probability: {it[1]}')
        if len(it) > 2:
            lines.append(f'      kind: {it[2]}')
    return '\n'.join(lines) + '\n'


class Base(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix='floor-weather-'))
        self.floors = self.tmp / 'floors'
        self.floors.mkdir()
        self.out = self.tmp / 'out' / 'floor-weather.js'
        self.out.parent.mkdir()

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def floor(self, n, text, name='environment.yaml'):
        d = self.floors / f'floor-{n:03d}'
        d.mkdir(parents=True, exist_ok=True)
        if text is not None:
            (d / name).write_text(text, encoding='utf-8', newline='\n')
        return d

    def build(self, *extra):
        return run('--floors', str(self.floors), '--out', str(self.out), *extra)

    def text(self):
        return self.out.read_bytes().decode('utf-8')

    def data(self):
        """用 node 把產生的檔案載入，轉成 {樓層: [[state, weight, kind]]}。"""
        node = shutil.which('node')
        if not node:
            self.skipTest('找不到 node')
        script = (
            "import(process.argv[1]).then((m) => { const o = {};"
            " for (const [k, v] of Object.entries(m.FLOOR_WEATHER)) o[k] = v.map((e) => [e.state, e.weight, e.kind]);"
            " process.stdout.write(JSON.stringify(o)); });"
        )
        uri = self.out.resolve().as_uri()
        p = subprocess.run([node, '-e', script, uri], capture_output=True, text=True, encoding='utf-8', timeout=60)
        self.assertEqual(p.returncode, 0, p.stderr)
        return json.loads(p.stdout)


class General(Base):
    def test_一般情況_樓層照編號排_清單照檔案順序_權重是整數(self):
        self.floor(10, cycle(('storm_front', 0.1, 'storm'), ('clear_sky', 0.9, 'clear')))
        self.floor(2, cycle(('mist', 0.35), ('clear_sky', 0.65)))
        self.floor(1, cycle(('clear_sky', 0.72), ('passing_clouds', 0.2), ('gentle_shower', 0.08, 'rain')))
        code, out = self.build()
        self.assertEqual(code, 0, out)
        self.assertEqual(list(self.data().keys()), ['1', '2', '10'])
        self.assertEqual(self.data(), {
            '1': [['clear_sky', 72, None], ['passing_clouds', 20, None], ['gentle_shower', 8, 'rain']],
            '2': [['mist', 35, None], ['clear_sky', 65, None]],
            '10': [['storm_front', 10, 'storm'], ['clear_sky', 90, 'clear']],
        })
        for n, entries in self.data().items():
            self.assertEqual(sum(w for _, w, _ in entries), 100, f'第 {n} 層權重加起來是 100')

    def test_檔案開頭有說明_樓層有凍結_換行是_LF_結尾有換行(self):
        self.floor(1, cycle(('clear_sky', 1)))
        self.build()
        raw = self.out.read_bytes()
        self.assertNotIn(b'\r', raw)
        self.assertTrue(raw.endswith(b'\n') and not raw.endswith(b'\n\n'))
        self.assertFalse(raw.startswith(b'\xef\xbb\xbf'))
        text = raw.decode('utf-8')
        self.assertIn('export const FLOOR_WEATHER = Object.freeze({', text)
        self.assertTrue(text.startswith('// 這個檔案是產生的，不要手改'))
        self.assertIn('python docs/shared/almanac/tools/build_floor_weather.py', text.split('export')[0])
        self.assertIn("  1: Object.freeze([", text)
        self.assertIn("    Object.freeze({ state: 'clear_sky', weight: 100, kind: null }),", text)

    def test_整數機率也算數字(self):
        self.floor(1, cycle(('only', 1)))
        self.build()
        self.assertEqual(self.data(), {'1': [['only', 100, None]]})

    def test_不是樓層的資料夾和檔案不理它(self):
        self.floor(1, cycle(('a', 1)))
        (self.floors / 'floor-abc').mkdir()
        (self.floors / 'notes').mkdir()
        (self.floors / 'INDEX.md').write_text('x', encoding='utf-8')
        code, out = self.build()
        self.assertEqual(code, 0, out)
        self.assertEqual(list(self.data().keys()), ['1'])


class Weights(Base):
    def test_權重是機率乘以_100_整層加起來是_100(self):
        self.floor(5, cycle(('rare', 0.01), ('common', 0.99)))
        self.floor(6, cycle(('a', 0.1), ('b', 0.1), ('c', 0.8)))
        self.build()
        self.assertEqual(self.data(), {
            '5': [['rare', 1, None], ['common', 99, None]],
            '6': [['a', 10, None], ['b', 10, None], ['c', 80, None]],
        })

    def test_十進位字串換算_不被浮點數誤差帶偏(self):
        # 0.29 * 100 在浮點數是 28.999999999999996；0.57 * 100 是 56.99999999999999
        self.floor(1, cycle(('a', 0.29), ('b', 0.57), ('c', 0.07), ('d', 0.07)))
        self.build()
        self.assertEqual([w for _, w, _ in self.data()['1']], [29, 57, 7, 7])

    def test_總和剛好是_1_不提醒也不報錯(self):
        self.floor(1, cycle(('a', 0.72), ('b', 0.2), ('c', 0.08)))
        code, out = self.build()
        self.assertEqual(code, 0, out)
        self.assertNotIn('機率總和', out)


class Rules(Base):
    """三條規則：每一項是 0.01 的倍數、整層加起來剛好是 1、名稱不重複。不符合的整層不放。"""

    def bad(self, n, yaml_text):
        """放一層壞的、一層好的，用 --allow-skips 寫檔；回傳輸出。"""
        self.floor(n, yaml_text)
        self.floor(9, cycle(('fine', 1)))
        code, out = self.build('--allow-skips')
        self.assertEqual(code, 0, out)
        self.assertEqual(list(self.data().keys()), ['9'], '壞的那一層整層不放')
        return out

    # ---- 每一項是 0.01 的倍數 ----
    def test_三位小數_不是_0_01_的倍數_整層不放_印出哪一項寫了什麼(self):
        out = self.bad(5, cycle(('rare', 0.005), ('common', 0.995)))
        self.assertIn('跳過：第 5 層第 1 項 probability 不是 0.01 的倍數（寫了 0.005）', out)
        self.assertIn('跳過：第 5 層第 2 項 probability 不是 0.01 的倍數（寫了 0.995）', out)

    def test_0_333_不是_0_01_的倍數(self):
        out = self.bad(5, cycle(('a', 0.333), ('b', 0.333), ('c', 0.334)))
        self.assertEqual(len(re.findall(r'不是 0\.01 的倍數', out.split('摘要')[0])), 3)

    def test_0_1_和_0_10_都是_0_01_的倍數(self):
        self.floor(1, 'climate:\n  weather_cycle:\n    - {state: a, probability: 0.1}\n    - {state: b, probability: 0.10}\n    - {state: c, probability: 0.80}\n')
        self.floor(3, 'climate:\n  weather_cycle:\n    - {state: a, probability: 1.00}\n')
        code, out = self.build()
        self.assertEqual(code, 0, out)
        self.assertEqual(self.data(), {
            '1': [['a', 10, None], ['b', 10, None], ['c', 80, None]],
            '3': [['a', 100, None]],
        })

    def test_1e_負1_指數寫法_不收(self):
        out = self.bad(1, 'climate:\n  weather_cycle:\n    - {state: a, probability: 1e-1}\n    - {state: b, probability: 0.9}\n')
        self.assertRegex(out, r"跳過：第 1 層第 1 項 probability 只收沒加引號的一般十進位寫法.*寫了 '1e-1'")

    def test_極小的機率也不是_0_01_的倍數(self):
        out = self.bad(1, cycle(('a', '0.000000000000000001'), ('b', 0.5)))
        self.assertRegex(out, r'跳過：第 1 層第 1 項 probability 不是 0\.01 的倍數')

    # ---- 整層加起來剛好是 1 ----
    def test_總和不是_1_整層不放_印出總和(self):
        out = self.bad(1, cycle(('a', 0.5), ('b', 0.4)))
        self.assertIn('跳過：第 1 層機率總和是 0.9，不是 1', out)

    def test_總和_0_99_和_1_01_都不收(self):
        out = self.bad(1, cycle(('a', 0.5), ('b', 0.49)))
        self.assertIn('第 1 層機率總和是 0.99，不是 1', out)
        self.floor(2, cycle(('a', 0.5), ('b', 0.51)))
        code, out = self.build('--allow-skips')
        self.assertIn('第 2 層機率總和是 1.01，不是 1', out)
        self.assertEqual(list(self.data().keys()), ['9'])

    def test_總和剛好是_1_但用浮點數加起來不是_1_也收(self):
        self.assertNotEqual(0.06 + 0.57 + 0.37, 1.0)  # 這三個數用浮點數加，結果差一點
        self.floor(1, cycle(('a', 0.06), ('b', 0.57), ('c', 0.37)))
        self.floor(2, cycle(('a', 0.3), ('b', 0.3), ('c', 0.4)))
        code, out = self.build()
        self.assertEqual(code, 0, out)
        self.assertEqual(self.data(), {
            '1': [['a', 6, None], ['b', 57, None], ['c', 37, None]],
            '2': [['a', 30, None], ['b', 30, None], ['c', 40, None]],
        })

    def test_只多一點點的總和也看得出來_不被四捨五入吃掉(self):
        out = self.bad(1, cycle(('a', 0.5), ('b', 0.5), ('c', '0.' + '0' * 29 + '1')))
        self.assertRegex(out, r'第 1 層機率總和是 1\.0+1，不是 1')

    # ---- 名稱不重複 ----
    def test_名稱重複_整層不放_印出名稱和第幾項(self):
        out = self.bad(3, cycle(('clear_sky', 0.4), ('mist', 0.2), ('clear_sky', 0.4)))
        self.assertIn('跳過：第 3 層名稱重複：clear_sky（第 1、3 項）', out)

    def test_三個同名的_列在同一行(self):
        out = self.bad(3, cycle(('a', 0.3), ('a', 0.3), ('a', 0.4)))
        self.assertIn('名稱重複：a（第 1、2、3 項）', out)

    def test_兩個不同的名稱各自重複_各印一行(self):
        out = self.bad(3, cycle(('a', 0.25), ('b', 0.25), ('a', 0.25), ('b', 0.25)))
        self.assertIn('名稱重複：a（第 1、3 項）', out)
        self.assertIn('名稱重複：b（第 2、4 項）', out)

    def test_名稱只差大小寫或前後空白_算不同_照原字串比(self):
        self.floor(1, cycle(('clear', 0.4), ('Clear', 0.3), (' clear ', 0.3)))
        code, out = self.build()
        self.assertEqual(code, 0, out)
        self.assertEqual([s for s, _, _ in self.data()['1']], ['clear', 'Clear', ' clear '])

    # ---- 同一層好幾個問題：全部印出來 ----
    def test_同一層同時犯兩條_兩個原因都印(self):
        out = self.bad(2, cycle(('a', 0.5), ('a', 0.4)))
        self.assertIn('跳過：第 2 層機率總和是 0.9，不是 1', out)
        self.assertIn('跳過：第 2 層名稱重複：a（第 1、2 項）', out)

    def test_同一層三條都犯_每一個原因都印(self):
        out = self.bad(2, cycle(('a', 0.333), ('a', 0.333)))
        self.assertEqual(len(re.findall(r'第 2 層第 \d 項 probability 不是 0\.01 的倍數', out)), 2)
        self.assertIn('第 2 層機率總和是 0.666，不是 1', out)
        self.assertIn('第 2 層名稱重複：a（第 1、2 項）', out)

    def test_格式不合的項目旁邊還有別的問題_也一起印(self):
        out = self.bad(2, 'climate:\n  weather_cycle:\n    - {state: a, probability: 0.005}\n    - {state: b, probability: oops}\n    - {state: a, probability: 0.5}\n')
        self.assertIn('第 2 層第 1 項 probability 不是 0.01 的倍數', out)
        self.assertIn('第 2 層第 2 項 probability', out)
        self.assertIn('第 2 層名稱重複：a（第 1、3 項）', out)
        self.assertNotIn('機率總和', out, '有項目讀不進來時，總和算不出來，不印')

    # ---- 一層不符合不影響別層 ----
    def test_一層不符合_其他層的內容和單獨產生時位元組相同(self):
        self.floor(1, cycle(('clear_sky', 0.72), ('mist', 0.28, 'fog')))
        self.floor(3, cycle(('a', 0.5), ('b', 0.5, 'rain')))
        self.build()
        alone = self.out.read_bytes()
        self.out.unlink()
        self.floor(2, cycle(('x', 0.4), ('x', 0.6)))
        code, out = self.build('--allow-skips')
        self.assertEqual(code, 0, out)
        self.assertEqual(self.out.read_bytes(), alone)

    def test_好幾層都不符合_每一層的原因都印(self):
        self.floor(1, cycle(('a', 0.5), ('b', 0.4)))
        self.floor(2, cycle(('a', 0.5), ('a', 0.5)))
        self.floor(3, cycle(('a', 0.005), ('b', 0.995)))
        self.floor(4, cycle(('ok', 1)))
        code, out = self.build('--allow-skips')
        self.assertEqual(code, 0, out)
        self.assertEqual(list(self.data().keys()), ['4'])
        self.assertIn('第 1 層機率總和', out)
        self.assertIn('第 2 層名稱重複', out)
        self.assertIn('第 3 層第 1 項 probability 不是 0.01 的倍數', out)

    # ---- 寫檔模式的結束代碼 ----
    def test_有樓層被跳過_預設報錯_不寫檔_結束代碼_1(self):
        self.floor(1, cycle(('a', 0.5), ('b', 0.4)))
        self.floor(2, cycle(('ok', 1)))
        code, out = self.build()
        self.assertEqual(code, 1, out)
        self.assertFalse(self.out.exists())
        self.assertIn('錯誤：第 1 層機率總和是 0.9，不是 1', out)
        self.assertNotIn('跳過：', out)
        self.assertNotIn('已寫出', out)

    def test_有樓層被跳過_原本的資料檔內容不變(self):
        self.out.write_bytes('// 舊的內容\n'.encode('utf-8'))
        self.floor(1, cycle(('a', 0.4), ('a', 0.6)))
        code, out = self.build()
        self.assertEqual(code, 1, out)
        self.assertEqual(self.out.read_bytes(), '// 舊的內容\n'.encode('utf-8'))
        self.assertEqual([p.name for p in self.out.parent.iterdir()], ['floor-weather.js'], '也沒有留下暫存檔')

    def test_有樓層被跳過_輸出的資料夾本來不存在也不會被建出來(self):
        self.out = self.tmp / 'not-yet' / 'floor-weather.js'
        self.floor(1, cycle(('a', 0.4), ('a', 0.6)))
        code, out = self.build()
        self.assertEqual(code, 1, out)
        self.assertFalse(self.out.parent.exists())

    def test_每一個原因都用_錯誤_開頭(self):
        self.floor(1, cycle(('a', 0.5), ('a', 0.4)))
        self.floor(2, cycle(('b', 0.005), ('c', 0.995)))
        self.floor(3, 'climate:\n  weather_cycle:\n    - state: a\n      probability: oops\n')
        self.floor(4, 'climate: [unclosed\n')
        code, out = self.build()
        self.assertEqual(code, 1, out)
        reasons = [l for l in out.splitlines() if re.match(r'(錯誤|跳過)：', l)]
        self.assertEqual(len(reasons), 6, out)
        self.assertTrue(all(l.startswith('錯誤：') for l in reasons), out)

    def test_格式不合_原本會跳過的也一樣報錯_不寫檔(self):
        self.floor(1, 'climate:\n  weather_cycle:\n    - state: a\n      probability: 0\n')
        self.floor(2, cycle(('ok', 1)))
        code, out = self.build()
        self.assertEqual(code, 1, out)
        self.assertFalse(self.out.exists())
        self.assertRegex(out, r'錯誤：第 1 層第 1 項 probability')

    def test_提醒仍然是_提醒_開頭_不算被跳過(self):
        self.floor(1, cycle(('a', 0.5, 'hail'), ('b', 0.5)))
        code, out = self.build()
        self.assertEqual(code, 0, out)
        self.assertRegex(out, r'提醒：第 1 層第 1 項 kind')
        self.assertNotIn('錯誤：', out)

    def test_allow_skips_照樣寫檔_結束代碼_0_原因照印_不含被跳過的樓層(self):
        self.floor(1, cycle(('a', 0.5), ('b', 0.4)))
        self.floor(2, cycle(('ok', 1)))
        code, out = self.build('--allow-skips')
        self.assertEqual(code, 0, out)
        self.assertIn('跳過：第 1 層機率總和是 0.9，不是 1', out)
        self.assertNotIn('錯誤：', out)
        self.assertEqual(self.data(), {'2': [['ok', 100, None]]})
        self.assertIn('已寫出', out)

    def test_allow_skips_全部都被跳過_資料檔是空物件(self):
        self.floor(1, cycle(('a', 0.5), ('b', 0.4)))
        code, out = self.build('--allow-skips')
        self.assertEqual(code, 0, out)
        self.assertEqual(self.data(), {})

    def test_沒有樓層被跳過_加不加_allow_skips_結果一樣(self):
        self.floor(1, cycle(('a', 0.5), ('b', 0.5, 'rain')))
        self.floor(2, 'name: x\n')
        code, out = self.build()
        self.assertEqual(code, 0, out)
        plain = self.out.read_bytes()
        self.out.unlink()
        code, out = self.build('--allow-skips')
        self.assertEqual(code, 0, out)
        self.assertEqual(self.out.read_bytes(), plain)

    def test_摘要的被跳過那一行_列出編號和原因(self):
        self.floor(1, cycle(('a', 0.5), ('b', 0.4)))
        self.floor(2, cycle(('a', 0.5), ('a', 0.5)))
        self.floor(3, cycle(('ok', 1)))
        code, out = self.build()
        self.assertEqual(code, 1, out)
        line = [l for l in out.splitlines() if l.startswith('被跳過的樓層')]
        self.assertEqual(len(line), 1, out)
        self.assertIn('2 層', line[0])
        self.assertRegex(line[0], r'1[：:].*機率總和是 0\.9')
        self.assertRegex(line[0], r'2[：:].*名稱重複：a')
        self.assertIn('有清單的樓層：1 層', out)


class Skipped(Base):
    def assertSkipped(self, yaml_text, reason_pattern):
        self.floor(7, yaml_text)
        self.floor(8, cycle(('fine', 1)))
        code, out = self.build('--allow-skips')
        self.assertEqual(code, 0, out)
        self.assertRegex(out, r'跳過：第 7 層.*' + reason_pattern)
        self.assertEqual(list(self.data().keys()), ['8'], '壞的那一層整層不放，旁邊的層不受影響')
        return out

    def test_項目不是對應表(self):
        self.assertSkipped('climate:\n  weather_cycle:\n    - clear_sky\n', '不是對應表')

    def test_沒有_state(self):
        self.assertSkipped('climate:\n  weather_cycle:\n    - probability: 1\n', 'state')

    def test_state_是空字串(self):
        self.assertSkipped('climate:\n  weather_cycle:\n    - state: ""\n      probability: 1\n', 'state')

    def test_state_只有空白(self):
        self.assertSkipped('climate:\n  weather_cycle:\n    - state: "   "\n      probability: 1\n', 'state')

    def test_state_不是文字(self):
        self.assertSkipped('climate:\n  weather_cycle:\n    - state: 12\n      probability: 1\n', 'state')

    def test_probability_是字串(self):
        self.assertSkipped('climate:\n  weather_cycle:\n    - state: a\n      probability: "0.5"\n', 'probability')

    def test_probability_沒寫(self):
        self.assertSkipped('climate:\n  weather_cycle:\n    - state: a\n', 'probability')

    def test_probability_是_0(self):
        self.assertSkipped('climate:\n  weather_cycle:\n    - state: a\n      probability: 0\n', 'probability')

    def test_probability_是負的(self):
        self.assertSkipped('climate:\n  weather_cycle:\n    - state: a\n      probability: -0.1\n', 'probability')

    def test_probability_是_true(self):
        self.assertSkipped('climate:\n  weather_cycle:\n    - state: a\n      probability: true\n', 'probability')

    def test_probability_是_nan_或無限大(self):
        self.assertSkipped('climate:\n  weather_cycle:\n    - state: a\n      probability: .nan\n', 'probability')
        self.assertSkipped('climate:\n  weather_cycle:\n    - state: a\n      probability: .inf\n', 'probability')

    def test_清單不是列表_而是對應表(self):
        self.assertSkipped('climate:\n  weather_cycle:\n    clear_sky: 1\n', '不是列表')

    def test_好的項目後面跟一個壞的_整層不放_訊息指出是第幾項(self):
        out = self.assertSkipped(
            'climate:\n  weather_cycle:\n    - state: a\n      probability: 0.5\n    - state: b\n      probability: oops\n',
            'probability')
        self.assertIn('第 7 層第 2 項', out)

    def test_YAML_本身讀不進來_整層不放(self):
        self.floor(7, 'climate: [unclosed\n')
        self.floor(8, cycle(('fine', 1)))
        code, out = self.build('--allow-skips')
        self.assertEqual(code, 0, out)
        self.assertRegex(out, r'跳過：第 7 層.*YAML')
        self.assertEqual(list(self.data().keys()), ['8'])


class Kinds(Base):
    def test_六種_kind_都認(self):
        self.floor(1, cycle(('a', 0.1, 'clear'), ('b', 0.1, 'overcast'), ('c', 0.1, 'rain'), ('d', 0.1, 'storm'), ('e', 0.1, 'snow'), ('f', 0.5, 'fog')))
        code, out = self.build()
        self.assertEqual(code, 0, out)
        self.assertEqual([k for _, _, k in self.data()['1']], ['clear', 'overcast', 'rain', 'storm', 'snow', 'fog'])
        self.assertNotIn('kind', out.split('摘要')[0])

    def test_kind_寫別的值_當成_null_印出哪一層哪一項寫了什麼(self):
        self.floor(4, cycle(('a', 0.5, 'clear'), ('b', 0.5, 'hail')))
        code, out = self.build()
        self.assertEqual(code, 0, out)
        self.assertEqual([k for _, _, k in self.data()['4']], ['clear', None])
        line = [l for l in out.splitlines() if 'kind' in l and '第 4 層' in l]
        self.assertEqual(len(line), 1, out)
        self.assertIn('第 2 項', line[0])
        self.assertIn('hail', line[0])

    def test_允許的值和說明文件那張表列的六個一樣(self):
        doc = kinds_in_doc()
        self.assertEqual(len(doc), 6, doc)
        self.assertEqual(list(load_generator().KINDS), doc)

    def test_一字不差_寫法不是六個小寫字串之一的_都當成沒寫_項目留著_機率照算_這一層不被拒收(self):
        spellings = [
            ('mist', '"mist"'), ('Rain', '"Rain"'), ('Rain 不加引號', 'Rain'), ('RAIN', '"RAIN"'),
            ('前面有空白', '" rain"'), ('後面有空白', '"rain "'), ('後面有換行', '"rain\\n"'),
            ('全形字', '"ｒａｉｎ"'), ('空字串', '""'),
            ('整數', '5'), ('布林 true', 'true'), ('布林 yes', 'yes'), ('清單', '[rain]'), ('物件', '{kind: rain}'),
        ]
        for label, written in spellings:
            with self.subTest(label):
                shutil.rmtree(self.floors)
                self.floors.mkdir()
                self.floor(4, cycle(('a', 0.6, written), ('b', 0.4, 'clear')))
                code, out = self.build()
                self.assertEqual(code, 0, out)
                self.assertEqual(self.data(), {'4': [['a', 60, None], ['b', 40, 'clear']]})
                self.assertRegex(out, r'提醒：第 4 層第 1 項 kind', out)
                self.assertNotIn('跳過：', out)
                self.assertIn('被跳過的樓層：0 層', out)

    def test_名稱叫_mist_的項目照留_分類寫_fog_才算數(self):
        self.floor(4, cycle(('mist', 0.5, 'fog'), ('clear_sky', 0.5, 'clear')))
        code, out = self.build()
        self.assertEqual(code, 0, out)
        self.assertEqual(self.data(), {'4': [['mist', 50, 'fog'], ['clear_sky', 50, 'clear']]})

    def test_kind_不是文字_當成_null(self):
        self.floor(4, 'climate:\n  weather_cycle:\n    - state: a\n      probability: 1\n      kind: [rain]\n')
        code, out = self.build()
        self.assertEqual(code, 0, out)
        self.assertEqual(self.data(), {'4': [['a', 100, None]]})
        self.assertRegex(out, r'提醒：第 4 層第 1 項 kind')

    def test_kind_寫成空值_當成沒寫_不提醒(self):
        self.floor(4, 'climate:\n  weather_cycle:\n    - state: a\n      probability: 1\n      kind:\n')
        code, out = self.build()
        self.assertEqual(code, 0, out)
        self.assertEqual(self.data(), {'4': [['a', 100, None]]})
        self.assertNotIn('提醒：第 4 層第 1 項 kind', out)


class NoList(Base):
    def test_沒有清單的各種寫法_都不放進資料檔_摘要列出編號(self):
        self.floor(1, None)  # 資料夾在、沒有 environment.yaml
        self.floor(2, 'name: x\n')  # 沒有 climate
        self.floor(3, 'climate:\n  sky: blue\n')  # 沒有 weather_cycle
        self.floor(4, '# 只有註解\n')  # 只有註解
        self.floor(5, '')  # 空檔
        self.floor(9, cycle(('a', 1)))
        code, out = self.build()
        self.assertEqual(code, 0, out)
        self.assertEqual(list(self.data().keys()), ['9'])
        self.assertIn('沒有清單的樓層：5 層（1、2、3、4、5）', out)
        self.assertIn('有清單的樓層：1 層', out)
        self.assertIn('被跳過的樓層：0 層', out)

    def test_全部都沒有清單_資料檔是空物件_仍是合法的(self):
        self.floor(1, 'a: 1\n')
        code, out = self.build()
        self.assertEqual(code, 0, out)
        self.assertEqual(self.data(), {})


class Strict(Base):
    """天氣會用到的四層（根節點、climate、weather_cycle、清單的每一項）不能有重複的鍵；
    明寫的空清單、空值、型別不對要拒寫；缺欄照舊當成沒有清單。"""

    SENTINEL = '// 舊的內容\n'.encode('utf-8')

    def make(self, rows):
        return 'floor: 1\nclimate:\n  base_temp_c: { day: 20 }\n  weather_cycle: ' + rows + '\n'

    def refuse(self, yaml_text, *reasons):
        """第 1 層放這份設定，旁邊一層好的；預設拒寫、原檔不動；--allow-skips 寫出來而且不含第 1 層。"""
        self.out.write_bytes(self.SENTINEL)
        self.floor(1, yaml_text)
        self.floor(2, cycle(('control', 1)))
        code, out = self.build()
        self.assertEqual(code, 1, out)
        self.assertNotIn('Traceback', out)
        self.assertEqual(self.out.read_bytes(), self.SENTINEL, '原本的資料檔一個位元組都不變')
        for r in reasons:
            self.assertIn('錯誤：' + r, out)
        code, out = self.build('--allow-skips')
        self.assertEqual(code, 0, out)
        self.assertNotIn('Traceback', out)
        for r in reasons:
            self.assertIn('跳過：' + r, out)
        self.assertEqual(list(self.data().keys()), ['2'], '這一層不放，旁邊的層不受影響')
        code, out = self.build('--check')
        self.assertEqual(code, 0, out)
        self.assertNotIn('Traceback', out)
        return out

    # ---- 重複的鍵 ----
    def test_根節點重複_climate_後一筆不能悄悄蓋掉前一筆(self):
        text = self.make('[{state: rain, probability: 1.0}]') + 'climate: {base_temp_c: {day: 20}}\n'
        self.refuse(text, '第 1 層 climate 重複')

    def test_根節點重複其他的鍵_也不合格(self):
        self.refuse('floor: 1\nfloor: 2\n' + self.make('[{state: rain, probability: 1.0}]'), '第 1 層 floor 重複')

    def test_climate_裡重複_weather_cycle_雨不會變成雪(self):
        text = ('floor: 1\nclimate:\n  weather_cycle: [{state: rain, probability: 1}]\n'
                '  weather_cycle: [{state: snow, probability: 1}]\n')
        self.refuse(text, '第 1 層 climate.weather_cycle 重複')

    def test_climate_裡重複其他的鍵_也不合格(self):
        text = 'floor: 1\nclimate:\n  zone: a\n  zone: b\n  weather_cycle: [{state: rain, probability: 1}]\n'
        self.refuse(text, '第 1 層 climate.zone 重複')

    def test_項目裡重複_state(self):
        self.refuse(self.make('[{state: rain, state: snow, probability: 1.0}]'), '第 1 層第 1 項 state 重複')

    def test_項目裡重複_probability(self):
        self.refuse(self.make('[{state: rain, probability: 0.001, probability: 1}]'), '第 1 層第 1 項 probability 重複')

    def test_項目裡重複_kind(self):
        self.refuse(self.make('[{state: rain, probability: 1, kind: rain, kind: snow}]'), '第 1 層第 1 項 kind 重複')

    def test_重複出現在第幾項_訊息就寫第幾項(self):
        self.refuse(self.make('[{state: a, probability: 0.5}, {state: b, probability: 0.25, state: c}, {state: d, probability: 0.25}]'),
                    '第 1 層第 2 項 state 重複')

    def test_同一個鍵寫三次_只印一行(self):
        self.floor(1, self.make('[{state: a, state: b, state: c, probability: 1}]'))
        code, out = self.build('--allow-skips')
        self.assertEqual(code, 0, out)
        self.assertEqual(len([l for l in out.splitlines() if re.match(r'(錯誤|跳過)：.*state 重複', l)]), 1, out)

    def test_好幾處重複_每一處都印(self):
        text = ('floor: 1\nfloor: 2\nclimate: {}\nclimate:\n'
                '  weather_cycle: [{state: a, probability: 0.5, probability: 0.5}, {state: b, state: c, probability: 0.5}]\n')
        self.refuse(text, '第 1 層 floor 重複', '第 1 層 climate 重複', '第 1 層第 1 項 probability 重複', '第 1 層第 2 項 state 重複')

    def test_重複的鍵和數字規則的問題一起印(self):
        out = self.refuse(self.make('[{state: a, state: a, probability: 0.5}, {state: b, probability: 0.4}]'),
                          '第 1 層第 1 項 state 重複', '第 1 層機率總和是 0.9，不是 1')
        self.assertNotIn('名稱重複', out)

    def test_用引號寫的鍵也算重複(self):
        self.refuse('floor: 1\nclimate: {weather_cycle: [{state: a, probability: 1}]}\n"climate": {}\n', '第 1 層 climate 重複')

    # ---- 明寫的空值和型別不對 ----
    def test_明寫空清單_拒寫_不再當成沒有清單(self):
        self.refuse(self.make('[]'), '第 1 層 weather_cycle 是空清單')

    def test_明寫_null_或只寫鍵不寫值_拒寫(self):
        self.refuse(self.make('null'), '第 1 層 weather_cycle 是空值')
        self.refuse('floor: 1\nclimate:\n  weather_cycle:\n', '第 1 層 weather_cycle 是空值')
        self.refuse('floor: 1\nclimate:\n  weather_cycle: ~\n', '第 1 層 weather_cycle 是空值')

    def test_weather_cycle_是字串_對應表_數字_拒寫(self):
        self.refuse(self.make('rain'), '第 1 層 weather_cycle 不是列表')
        self.refuse(self.make('{state: sun, probability: 1}'), '第 1 層 weather_cycle 不是列表')
        self.refuse(self.make('5'), '第 1 層 weather_cycle 不是列表')

    def test_climate_是空值_拒寫(self):
        self.refuse('floor: 1\nclimate: null\n', '第 1 層 climate 是空值')
        self.refuse('floor: 1\nclimate:\n', '第 1 層 climate 是空值')

    def test_climate_不是對應表_拒寫(self):
        self.refuse('floor: 1\nclimate: text\n', '第 1 層 climate 不是對應表')
        self.refuse('floor: 1\nclimate: 5\n', '第 1 層 climate 不是對應表')
        self.refuse('floor: 1\nclimate: [weather_cycle]\n', '第 1 層 climate 不是對應表')

    def test_根節點不是對應表_拒寫(self):
        self.refuse('- climate: missing\n', '第 1 層根節點不是對應表')
        self.refuse('just text\n', '第 1 層根節點不是對應表')

    # ---- 根節點：真的空檔和明寫的空值要分開 ----
    def test_明寫根節點是空值_拒寫_原檔不變(self):
        for text in ('null\n', '~\n', 'Null\n', 'NULL\n', '--- ~ # 明寫\n', '\ufeff--- null\r\n...\r\n\n'):
            with self.subTest(text=text):
                self.refuse(text, '第 1 層根節點是空值')

    def test_只有文件開頭記號的空文件_當成明寫的空值_拒寫(self):
        # PyYAML 對 --- 給出一個有根節點、值是空的文件，和 null 一樣；寫了文件記號就是明寫
        self.refuse('---\n', '第 1 層根節點是空值')

    def test_真的空檔_只有註解_只有空白_照舊當成沒有清單(self):
        for i, text in enumerate(('', '# 只有註解\n', ' \n  \n', '\ufeff', '\n\n# a\n# b\n'), 1):
            self.floor(i, text)
        self.floor(9, cycle(('ok', 1)))
        code, out = self.build()
        self.assertEqual(code, 0, out)
        self.assertEqual(list(self.data().keys()), ['9'])
        self.assertIn('沒有清單的樓層：5 層（1、2、3、4、5）', out)
        self.assertNotIn('錯誤', out)

    def test_空的對應表_當成沒有清單_不是空值(self):
        self.floor(1, '{}')
        self.floor(9, cycle(('ok', 1)))
        code, out = self.build()
        self.assertEqual(code, 0, out)
        self.assertIn('沒有清單的樓層：1 層（1）', out)

    def test_根節點是空值_舊的資料檔裡有這一層_檢查模式對不上(self):
        self.floor(1, cycle(('a', 1)))
        self.build()
        self.floor(1, 'null\n')
        code, out = self.build('--check')
        self.assertEqual(code, 1, out)
        self.assertIn('跳過：第 1 層根節點是空值', out)

    # ---- 鍵：取值、查重、定位用同一套解析後的鍵；解析後不是文字的鍵不收 ----
    def test_根節點的鍵不是文字_拒寫(self):
        self.refuse('42: a\nclimate: {weather_cycle: [{state: x, probability: 1}]}\n', "第 1 層根節點有一個鍵 '42' 解析之後不是文字")

    def test_拒寫時最後一行說明是預設寫入模式不寫檔_並指到_allow_skips(self):
        self.out.write_bytes(self.SENTINEL)
        self.floor(1, self.make('[]'))
        self.floor(2, cycle(('control', 1)))
        code, out = self.build()
        self.assertEqual(code, 1, out)
        self.assertIn('預設寫入模式不寫檔：有樓層被跳過。', out)
        self.assertIn('--allow-skips', out)
        self.assertEqual(self.out.read_bytes(), self.SENTINEL)

    def check_table(self, rows):
        for name, text, pattern in rows:
            with self.subTest(case=name):
                self.out.write_bytes(self.SENTINEL)
                self.floor(1, text)
                code, out = self.build()
                self.assertEqual(code, 1, out)
                self.assertEqual(self.out.read_bytes(), self.SENTINEL)
                self.assertRegex(out, '錯誤：.*' + pattern)

    def test_各種寫法的重複_都抓得到(self):
        sun = '[{state: sun, probability: 1}]'
        self.check_table([
            ('引號的鍵', '"climate": {}\nclimate:\n  weather_cycle: ' + sun + '\n', 'climate 重複'),
            ('不相關的根節點鍵', 'other: a\nother: b\nclimate:\n  weather_cycle: ' + sun + '\n', 'other 重複'),
            ('climate 的其他鍵', 'climate:\n  weather_cycle: ' + sun + '\n  shade: gray\n  shade: ash\n', 'climate.shade 重複'),
            ('引號的 state', 'climate:\n  weather_cycle: [{state: sun, "state": rain, probability: 1}]\n', 'state 重複'),
            ('跳脫寫法的鍵', 'climate:\n  weather_cycle: [{state: sun, "st\\u0061te": rain, probability: 1}]\n', 'state 重複'),
            ('其他欄位', 'climate:\n  weather_cycle: [{state: sun, probability: 1, color: a, color: b}]\n', 'color 重複'),
        ])

    def test_各種寫法_合格的照常通過(self):
        sun = '[{state: sun, probability: 1}]'
        rows = [
            ('一般', 'climate:\n  weather_cycle: ' + sun + '\n'),
            ('天氣以外有重複', 'scent: {name: x, name: y}\nclimate:\n  weather_cycle: ' + sun + '\n'),
            ('climate 更深一層的重複', 'climate:\n  weather_cycle: ' + sun + '\n  smell: [{k: a, k: b}]\n'),
            ('kind 寫 null', 'climate:\n  weather_cycle: [{state: sun, probability: 1, kind: null}]\n'),
            ('kind 寫別的值', 'climate:\n  weather_cycle: [{state: sun, probability: 1, kind: sun}]\n'),
            ('引號的鍵', '"climate":\n  "weather_cycle": [{"state": sun, "probability": 1}]\n'),
            ('跳脫寫法的鍵', 'climate:\n  weather_cycle: [{"st\\u0061te": sun, probability: 1}]\n'),
        ]
        rows += [
            ('像標籤、錨點、別名、合併鍵、複合的鍵的文字', 'note: "a !!b &c *d"\nclimate:\n  weather_cycle: [{state: "a !!b &c *d <<", probability: 1}]\n'),
            ('值是 << 和驚嘆號結尾的文字', 'x: <<\nclimate:\n  weather_cycle: [{state: wet!, probability: 1, kind: <<}]\n'),
            ('加了引號的 << 當鍵', 'climate:\n  "<<": 1\n  weather_cycle: ' + sun + '\n'),
        ]
        for name, text in rows:
            with self.subTest(case=name):
                self.floor(1, text)
                code, out = self.build()
                self.assertEqual(code, 0, out)
                self.assertEqual(list(self.data().keys()), ['1'], out)
                self.assertEqual(sum(w for _, w, _ in self.data()['1']), 100)

    def test_很長的文字不受數字長度限制(self):
        long_state = 'a' * 200
        self.floor(1, 'climate:\n  weather_cycle: [{state: "' + long_state + '", probability: 1}]\n')
        code, out = self.build()
        self.assertEqual(code, 0, out)
        self.assertEqual(self.data(), {'1': [[long_state, 100, None]]})

    def test_讀檔時丟出的不是_YAML_錯誤_也當成這一層不合格_不列舉例外種類(self):
        # 巢狀太深會讓 PyYAML 丟 RecursionError，不是 YAMLError
        out = self.refuse('[' * 3000 + ']' * 3000 + '\n')
        self.assertRegex(out, r'跳過：第 1 層 讀不進來（.+）')

    # ---- 鍵：取值、查重、定位用同一套解析後的鍵；解析後不是文字的鍵不收 ----
    def test_空值的鍵_讓重複的_state_漏掉_現在兩個都抓(self):
        text = ('floor: 1\nclimate:\n  weather_cycle: [{state: sun, state: snow, probability: 1}]\n'
                '  ~: []\n')
        out = self.refuse(text, '第 1 層第 1 項 state 重複')
        self.assertIn("第 1 層 climate 有一個鍵 '~' 解析之後不是文字（解析成 null，第 4 行）", out)

    def test_根節點的空值鍵_讓重複的機率漏掉_現在兩個都抓(self):
        text = ('floor: 1\nclimate:\n  weather_cycle: [{state: sun, probability: 0.75, probability: 1}]\n'
                '~: {}\n')
        out = self.refuse(text, '第 1 層第 1 項 probability 重複')
        self.assertIn("第 1 層根節點有一個鍵 '~' 解析之後不是文字（解析成 null，第 4 行）", out)

    def test_鍵是數字或布林_拒寫_訊息有原始寫法和行號(self):
        text = 'floor: 1\nclimate: {weather_cycle: [{state: x, probability: 1}], true: 4, 1: 5}\n'
        self.refuse(text, "第 1 層 climate 有一個鍵 'true' 解析之後不是文字（解析成 bool，第 2 行）",
                    "第 1 層 climate 有一個鍵 '1' 解析之後不是文字（解析成 int，第 2 行）")
        self.refuse('42: a\nclimate: {weather_cycle: [{state: x, probability: 1}]}\n',
                    "第 1 層根節點有一個鍵 '42' 解析之後不是文字（解析成 int，第 1 行）")
        self.refuse(self.make('[{state: a, probability: 0.5}, {state: b, probability: 0.5, 1: x}]'),
                    "第 1 層第 2 項有一個鍵 '1' 解析之後不是文字（解析成 int，第 4 行）")

    def test_天氣以外的地方鍵是什麼都行(self):
        text = ('floor: 1\nclimate:\n  weather_cycle: [{state: sun, probability: 1}]\n'
                '  wind: {1: a, true: b, ~: c}\nsmell: {7: a, ~: b, 7: c}\n')
        self.floor(1, text)
        code, out = self.build()
        self.assertEqual(code, 0, out)
        self.assertEqual(self.data(), {'1': [['sun', 100, None]]})

    # ---- 整份檔先掃一遍：不支援的五種寫法，出現在哪裡都整層不合格 ----
    def test_不支援的寫法_整層不合格_三種模式都一樣_訊息有層號_行號_是哪一種(self):
        sun = '[{state: sun, probability: 1}]'
        rows = [
            ('標籤在值上', 'climate:\n  weather_cycle: [{state: !!str sun, probability: 1}]\n', '標籤', 2),
            ('標籤在鍵上', 'climate:\n  !!str weather_cycle: ' + sun + '\n', '標籤', 2),
            ('自訂標籤', 'climate:\n  !custom x: 1\n  weather_cycle: ' + sun + '\n', '標籤', 2),
            ('單獨一個驚嘆號', 'climate:\n  weather_cycle: [{state: ! sun, probability: 1}]\n', '標籤', 2),
            ('合併標籤的鍵', 'climate:\n  !!merge weather_cycle: ' + sun + '\n', '標籤', 2),
            ('合併標籤的空清單', 'climate:\n  !!merge weather_cycle: []\n', '標籤', 2),
            ('序列當鍵又帶合併標籤', 'climate:\n  ? !!merge [weather_cycle]\n  : []\n', '標籤', 2),
            ('根節點的鍵帶標籤', '!!merge climate:\n  weather_cycle: ' + sun + '\n', '標籤', 1),
            ('標籤在序列上', 'climate:\n  weather_cycle: !!seq ' + sun + '\n', '標籤', 2),
            ('標籤在對應表上', 'climate: !!map {weather_cycle: ' + sun + '}\n', '標籤', 1),
            ('標籤在集合上', 'climate: !!set {a, b}\n', '標籤', 1),
            ('標籤在天氣以外的地方', 'smell: !!set {a}\nclimate:\n  weather_cycle: ' + sun + '\n', '標籤', 1),
            ('標籤在天氣之後的地方', 'climate:\n  weather_cycle: ' + sun + '\nsmell: !!set {a}\n', '標籤', 3),
            ('標籤在整份檔開頭', '--- !!map\nclimate:\n  weather_cycle: ' + sun + '\n', '標籤', 1),
            ('錨點', 'climate:\n  weather_cycle: &w ' + sun + '\n', '錨點', 2),
            ('天氣以外的錨點', 'scent: &a {x: 1}\nclimate:\n  weather_cycle: ' + sun + '\n', '錨點', 1),
            ('別名', 'n: sun\nclimate:\n  weather_cycle: [{state: *n, probability: 1}]\n', '別名', 3),
            ('別名當鍵', 'climate:\n  *k : 1\n  weather_cycle: ' + sun + '\n', '別名', 2),
            ('合併鍵', 'climate:\n  <<: {shade: gray}\n  weather_cycle: ' + sun + '\n', '合併鍵', 2),
            ('項目裡的合併鍵', 'climate:\n  weather_cycle: [{<<: {state: rain}, probability: 1}]\n', '合併鍵', 2),
            ('根節點的合併鍵', '<<: {climate: {}}\n', '合併鍵', 1),
            ('複合的鍵（序列）', 'climate:\n  ? [a, b]\n  : 1\n  weather_cycle: ' + sun + '\n', '複合的鍵', 2),
            ('複合的鍵（對應表）', '? {a: 1}\n: 2\nclimate:\n  weather_cycle: ' + sun + '\n', '複合的鍵', 1),
            ('複合的鍵在天氣以外的地方', 'smell:\n  ? [a]\n  : 1\nclimate:\n  weather_cycle: ' + sun + '\n', '複合的鍵', 2),
        ]
        for name, text, what, line in rows:
            with self.subTest(case=name):
                out = self.refuse(text, f'第 1 層第 {line} 行用了這個工具不支援的寫法（{what}）')

    def test_不支援的寫法_最後說明先改掉再跑一次_同一層其他問題不列_其他層照常檢查(self):
        self.out.write_bytes(self.SENTINEL)
        self.floor(1, 'floor: &a 1\nclimate:\n  weather_cycle: [{state: sun, state: snow, probability: 1}]\n')
        self.floor(2, cycle(('control', 1)))
        self.floor(3, 'floor: 3\nclimate:\n  weather_cycle: []\n')
        code, out = self.build()
        self.assertEqual(code, 1, out)
        self.assertNotIn('Traceback', out)
        self.assertIn('錯誤：第 1 層第 1 行用了這個工具不支援的寫法（錨點）', out)
        self.assertIn('錯誤：第 1 層先改掉這些寫法再跑一次，才會檢查這一層的其他設定', out)
        self.assertNotIn('第 1 層第 1 項 state 重複', out)
        self.assertIn('錯誤：第 3 層 weather_cycle 是空清單', out)
        self.assertEqual(self.out.read_bytes(), self.SENTINEL)
        code, out = self.build('--allow-skips')
        self.assertEqual(code, 0, out)
        self.assertIn('跳過：第 1 層先改掉這些寫法再跑一次，才會檢查這一層的其他設定', out)
        self.assertEqual(list(self.data().keys()), ['2'])

    def test_重複的鍵名和重複的名稱很長時_訊息只印開頭(self):
        long_key = 'k' * 300
        long_state = 's' * 300
        text = ('floor: 1\nclimate:\n  ' + long_key + ': 1\n  ' + long_key + ': 2\n'
                '  weather_cycle: [{state: ' + long_state + ', probability: 0.5}, {state: ' + long_state + ', probability: 0.5}]\n')
        out = self.refuse(text)
        self.assertIn('第 1 層 climate.' + 'k' * 20 + '… 重複', out)
        self.assertIn('第 1 層名稱重複：' + 's' * 20 + '…（第 1、2 項）', out)
        self.assertNotIn('k' * 21, out)
        self.assertNotIn('s' * 21, out)

    def test_重複的鍵名和名稱不長時_訊息照原樣印(self):
        out = self.refuse(self.make('[{state: sun, probability: 0.5}, {state: sun, probability: 0.5, probability: 0.5}]'))
        self.assertIn('第 1 層第 2 項 probability 重複', out)
        self.assertIn('第 1 層名稱重複：sun（第 1、2 項）', out)

    # ---- 天氣名稱的判斷要和讀資料檔的 JavaScript 一致 ----
    def test_名稱只有_JavaScript_認定的空白_整層不合格(self):
        for name in ('"\\uFEFF"', '"\\u00A0"', '"\\u3000"', '"\\u2028"', '"\\u1680\\u2003"', '" \\uFEFF\\t"'):
            with self.subTest(name=name):
                self.refuse(self.make('[{state: ' + name + ', probability: 1}]'), '第 1 層第 1 項 state 缺少或不是文字')

    def test_有內容的名稱_前後的空白和大小寫照原樣保留(self):
        self.floor(1, self.make('[{state: " Sun\\uFEFF", probability: 0.5}, {state: "sun", probability: 0.5}]'))
        code, out = self.build()
        self.assertEqual(code, 0, out)
        self.assertEqual(self.data(), {'1': [[' Sun\ufeff', 50, None], ['sun', 50, None]]})

    def test_名稱含代理碼位的跳脫寫法_整層不合格_成對的也不收_不和真的字合併比較(self):
        out = self.refuse(self.make('[{state: "\U0001F327", probability: 0.5}, {state: "\\uD83C\\uDF27", probability: 0.5}]'),
                          '第 1 層第 2 項 state 含代理碼位的跳脫寫法')
        self.assertNotIn('名稱重複', out)
        self.refuse(self.make('[{state: "rain\\uD800", probability: 1}]'), '第 1 層第 1 項 state 含代理碼位的跳脫寫法')
        self.refuse(self.make('[{state: "\\uD83C\\uDF0C", probability: 1}]'), '第 1 層第 1 項 state 含代理碼位的跳脫寫法')

    def test_重複的鍵名含代理碼位_訊息印成跳脫_不丟堆疊(self):
        text = 'floor: 1\nclimate:\n  "\\uD83C": 1\n  "\\uD83C": 2\n  weather_cycle: [{state: sun, probability: 1}]\n'
        out = self.refuse(text)
        self.assertIn('第 1 層 climate.\\ud83c 重複', out)

    def test_空白的判斷和_Node_的_trim_逐一比對(self):
        node = shutil.which('node')
        if not node:
            self.skipTest('找不到 node')
        module = load_generator()
        script = ("const out = []; for (let c = 0; c <= 0x10ffff; c++) { if (c >= 0xd800 && c <= 0xdfff) continue;"
                  " if (String.fromCodePoint(c).trim() === '') out.push(c); } process.stdout.write(JSON.stringify(out));")
        p = subprocess.run([node, '-e', script], capture_output=True, text=True, encoding='utf-8', timeout=120)
        self.assertEqual(p.returncode, 0, p.stderr)
        self.assertEqual(sorted(ord(c) for c in module.JS_WHITESPACE), json.loads(p.stdout))

    def test_不支援的寫法有很多處_只列前五處_後面寫還有幾處(self):
        text = 'climate:\n  weather_cycle: [{state: sun, probability: 1}]\n' + ''.join(f'a{i}: &x{i} 1\n' for i in range(7))
        out = self.refuse(text, '第 1 層第 3 行用了這個工具不支援的寫法（錨點）', '第 1 層第 7 行用了這個工具不支援的寫法（錨點）',
                          '第 1 層還有 2 處不支援的寫法')
        self.assertNotIn('第 1 層第 8 行用了', out)
        self.assertNotIn('第 1 層第 9 行用了', out)

    def test_同一處寫了標籤又寫了錨點_兩種都列(self):
        out = self.refuse('climate:\n  weather_cycle: &w !!seq [{state: sun, probability: 1}]\n',
                          '第 1 層第 2 行用了這個工具不支援的寫法（標籤）', '第 1 層第 2 行用了這個工具不支援的寫法（錨點）')

    def test_YAML_語法本身錯_照舊的訊息(self):
        out = self.refuse('climate:\n  weather_cycle: [{state: a,\n', '第 1 層 YAML 讀不進來（')

    # ---- 機率只收沒加引號的一般十進位寫法，最多 32 個字元 ----
    PROBABILITY_REASON = '第 1 層第 1 項 probability 只收沒加引號的一般十進位寫法（例如 0.35，最多 32 個字元），寫了 '

    def test_機率不是一般十進位寫法_整層不合格(self):
        rows = [
            ('十六進位', '0x1F'), ('八進位', '010'), ('二進位', '0b1'), ('底線', '1_000'), ('指數', '1e-1'),
            ('指數有小數點', '1.0e-1'), ('省略整數', '.5'), ('省略小數', '5.'), ('正號', '+1'), ('負號', '-0.5'),
            ('無限大', '.inf'), ('不是數字', '.nan'), ('六十進位', '1:30'), ('前導零', '00.5'), ('文字', 'abc'),
            ('空值', '~'), ('布林', 'true'), ('單引號', "'0.5'"), ('雙引號', '"1"'), ('序列', '[0.5]'), ('對應表', '{a: 1}'),
            ('33 個字元', '0.3' + '0' * 30),
        ]
        for name, value in rows:
            with self.subTest(case=name):
                self.refuse('climate:\n  weather_cycle: [{state: a, probability: ' + value + '}]\n', self.PROBABILITY_REASON)

    def test_機率的訊息印原始文字_截短_序列和對應表只印種類(self):
        out = self.refuse('climate:\n  weather_cycle: [{state: a, probability: 0.' + '1' * 40 + '}]\n',
                          self.PROBABILITY_REASON + "'0.111111111111111111'…")
        self.assertNotIn('1' * 25, out)
        self.refuse('climate:\n  weather_cycle: [{state: a, probability: [0.5]}]\n', self.PROBABILITY_REASON + '（序列）')
        self.refuse('climate:\n  weather_cycle: [{state: a, probability: {a: 1}}]\n', self.PROBABILITY_REASON + '（對應表）')

    def test_機率剛好_32_個字元_照常讀_33_個就拒(self):
        fit = '0.3' + '0' * 29
        self.assertEqual(len(fit), 32)
        self.floor(1, 'climate:\n  weather_cycle: [{state: a, probability: ' + fit + '}, {state: b, probability: 0.7}]\n')
        code, out = self.build()
        self.assertEqual(code, 0, out)
        self.assertEqual(self.data(), {'1': [['a', 30, None], ['b', 70, None]]})
        self.refuse('climate:\n  weather_cycle: [{state: a, probability: ' + fit + '0}, {state: b, probability: 0.7}]\n',
                    self.PROBABILITY_REASON)

    def test_一般十進位的機率照常收_數值怎麼算沒有變(self):
        self.floor(1, 'climate:\n  weather_cycle: [{state: a, probability: 0.1}, {state: b, probability: 0.10}, {state: c, probability: 0.8}]\n')
        self.floor(2, 'climate:\n  weather_cycle: [{state: a, probability: 1}]\n')
        self.floor(3, 'climate:\n  weather_cycle: [{state: a, probability: 0.06}, {state: b, probability: 0.57}, {state: c, probability: 0.37}]\n')
        code, out = self.build()
        self.assertEqual(code, 0, out)
        self.assertEqual(self.data(), {'1': [['a', 10, None], ['b', 10, None], ['c', 80, None]], '2': [['a', 100, None]],
                                       '3': [['a', 6, None], ['b', 57, None], ['c', 37, None]]})

    # ---- state、kind：看節點，不看轉換後的值 ----
    def test_state_不是文字_整層不合格_沒加引號的數字_布林_空值_日期_序列(self):
        rows = [('數字', '5'), ('布林', 'true'), ('空值', '~'), ('日期', '2026-02-31'), ('十六進位', '0x1F'),
                ('序列', '[a]'), ('對應表', '{a: b}')]
        for name, value in rows:
            with self.subTest(case=name):
                out = self.refuse('climate:\n  weather_cycle: [{state: ' + value + ', probability: 1}]\n',
                                  '第 1 層第 1 項 state 要是文字（寫了 ')
                self.assertNotIn('probability 缺少', out)

    def test_state_加了引號就是文字(self):
        self.floor(1, 'climate:\n  weather_cycle: [{state: "5", probability: 0.5}, {state: \'true\', probability: 0.3}, {state: "2026-02-31", probability: 0.2}]\n')
        code, out = self.build()
        self.assertEqual(code, 0, out)
        self.assertEqual(self.data(), {'1': [['5', 50, None], ['true', 30, None], ['2026-02-31', 20, None]]})

    def test_state_沒寫或只有空白_照舊的訊息(self):
        self.refuse('climate:\n  weather_cycle: [{probability: 1}]\n', '第 1 層第 1 項 state 缺少或不是文字（沒寫）')
        self.refuse('climate:\n  weather_cycle: [{state: "  ", probability: 1}]\n', "第 1 層第 1 項 state 缺少或不是文字（寫了 '  '）")

    def test_kind_沒寫_空值_文字都收_不認得的文字只提醒(self):
        rows = [('沒寫', '', None, False), ('空值', ', kind: ~', None, False), ('認得的', ', kind: rain', 'rain', False),
                ('加了引號', ', kind: "rain"', 'rain', False), ('不認得的文字', ', kind: weird', None, True)]
        for name, extra, want, remind in rows:
            with self.subTest(case=name):
                self.floor(1, 'climate:\n  weather_cycle: [{state: a, probability: 1' + extra + '}]\n')
                code, out = self.build()
                self.assertEqual(code, 0, out)
                self.assertEqual(self.data(), {'1': [['a', 100, want]]})
                self.assertEqual("提醒：第 1 層第 1 項 kind 寫了 'weird'，不認得，當成沒寫" in out, remind)

    def test_kind_是數字_布林_序列_對應表_當成沒寫並提醒_整層照樣放(self):
        rows = [('數字', '5', '5'), ('布林', 'true', 'true'), ('日期', '2026-02-31', '2026-02-31'), ('序列', '[rain]', '（序列）'),
                ('對應表', '{a: b}', '（對應表）')]
        for name, value, shown in rows:
            with self.subTest(case=name):
                self.floor(1, 'climate:\n  weather_cycle: [{state: a, probability: 1, kind: ' + value + '}]\n')
                code, out = self.build()
                self.assertEqual(code, 0, out)
                self.assertNotIn('Traceback', out)
                self.assertIn(f"提醒：第 1 層第 1 項 kind 寫了 {shown if shown.startswith('（') else repr(shown)}，不認得，當成沒寫", out)
                self.assertEqual(self.data(), {'1': [['a', 100, None]]})

    # ---- 很長的數字（轉成十進位超過 4300 位）：各個位置都不能讓三種模式中斷 ----
    HEX = '0x' + 'f' * 3600
    OCT = '0' + '7' * 5000
    BIN = '0b' + '1' * 14400
    SEXAGESIMAL = '1' + ':01' * 2500

    def check_no_long_run(self, out):
        for run_of in ('f' * 30, '7' * 30, '1' * 30, '01:' * 12):
            self.assertNotIn(run_of, out, '訊息只印開頭，不印整個數字')

    def test_機率寫很長的十六_八_二_六十進位數字_整層不合格(self):
        for name, value in (('十六進位', self.HEX), ('八進位', self.OCT), ('二進位', self.BIN), ('六十進位', self.SEXAGESIMAL)):
            with self.subTest(case=name):
                out = self.refuse('climate:\n  weather_cycle: [{state: a, probability: ' + value + '}]\n', self.PROBABILITY_REASON)
                self.check_no_long_run(out)

    def test_機率寫成序列_裡面是很長的數字_整層不合格(self):
        out = self.refuse('climate:\n  weather_cycle: [{state: a, probability: [' + self.HEX + ']}]\n', self.PROBABILITY_REASON + '（序列）')
        self.check_no_long_run(out)

    def test_state_寫很長的數字_整層不合格(self):
        out = self.refuse('climate:\n  weather_cycle: [{state: ' + self.HEX + ', probability: 1}]\n', '第 1 層第 1 項 state 要是文字（寫了 ')
        self.check_no_long_run(out)

    def test_kind_寫很長的數字_只是提醒_照常寫檔_其他欄位合格(self):
        self.floor(1, 'climate:\n  weather_cycle: [{state: a, probability: 1, kind: ' + self.HEX + '}]\n')
        code, out = self.build()
        self.assertEqual(code, 0, out)
        self.assertNotIn('Traceback', out)
        self.assertIn("提醒：第 1 層第 1 項 kind 寫了 '0xffffffffffffffffff'…，不認得，當成沒寫", out)
        self.check_no_long_run(out)
        self.assertEqual(self.data(), {'1': [['a', 100, None]]})
        code, out = self.build('--check')
        self.assertEqual(code, 0, out)
        self.assertNotIn('Traceback', out)
        code, out = self.build('--allow-skips')
        self.assertEqual(code, 0, out)

    def test_鍵寫成很長的數字_放在_climate_或清單項目_整層不合格(self):
        rows = [
            ('climate', 'climate:\n  ? ' + self.HEX + '\n  : 1\n  weather_cycle: [{state: a, probability: 1}]\n',
             "第 1 層 climate 有一個鍵 '0xffffffffffffffffff'… 解析之後不是文字（解析成 int，第 2 行）"),
            ('清單項目', 'climate:\n  weather_cycle:\n    - state: a\n      probability: 1\n      ? ' + self.HEX + '\n      : 1\n',
             "第 1 層第 1 項有一個鍵 '0xffffffffffffffffff'… 解析之後不是文字（解析成 int，第 5 行）"),
        ]
        for name, text, reason in rows:
            with self.subTest(case=name):
                self.check_no_long_run(self.refuse(text, reason))

    def test_climate_寫成很長的數字_整層不合格(self):
        out = self.refuse('climate: ' + self.HEX + '\n', "第 1 層 climate 不是對應表（寫了 '0xffffffffffffffffff'…）")
        self.check_no_long_run(out)

    # ---- 同一層的問題不能因為某一個問題整批不見 ----
    def test_鍵是很長的數字_和重複的_state_兩個問題都列(self):
        text = ('climate:\n  ? ' + self.HEX + '\n  : 1\n'
                '  weather_cycle: [{state: a, state: b, probability: 1}]\n')
        out = self.refuse(text, '第 1 層第 1 項 state 重複', "第 1 層 climate 有一個鍵 '0xffffffffffffffffff'…")
        self.check_no_long_run(out)

    def test_清單項目的鍵是很長的數字_和重複的機率_兩個問題都列(self):
        text = ('climate:\n  weather_cycle:\n    - state: a\n      probability: 0.5\n      probability: 0.5\n      ? ' + self.HEX + '\n      : 1\n')
        out = self.refuse(text, '第 1 層第 1 項 probability 重複', "第 1 層第 1 項有一個鍵 '0xffffffffffffffffff'…")
        self.check_no_long_run(out)

    def test_兩個不是文字的鍵_都列(self):
        text = 'climate:\n  ? ' + self.HEX + '\n  : 1\n  true: 2\n  weather_cycle: [{state: a, probability: 1}]\n'
        out = self.refuse(text, "第 1 層 climate 有一個鍵 '0xffffffffffffffffff'…", "第 1 層 climate 有一個鍵 'true'")
        self.check_no_long_run(out)

    def test_climate_是很長的數字_和根節點重複的鍵_兩個問題都列(self):
        out = self.refuse('floor: 1\nfloor: 2\nclimate: ' + self.HEX + '\n', '第 1 層 floor 重複',
                          "第 1 層 climate 不是對應表（寫了 '0xffffffffffffffffff'…）")
        self.check_no_long_run(out)

    def test_機率寫法不收_其他問題照樣一起印_不多印一句缺少(self):
        out = self.refuse(self.make('[{state: a, probability: 0x1F}, {state: b, state: c, probability: 1}]'),
                          self.PROBABILITY_REASON + "'0x1F'", '第 1 層第 2 項 state 重複')
        self.assertNotIn('probability 缺少', out)
        self.assertNotIn('機率總和', out, '有項目讀不進來時，總和算不出來，不印')

    def test_天氣以外的地方的值_不看(self):
        text = ('floor: 1\nclimate:\n  weather_cycle: [{state: sun, probability: 1, note: 2026-02-31}]\n'
                '  haze: 2026-02-31\n  big: ' + self.HEX + '\nsmell: [' + self.HEX + ', 0x1F, .inf]\nwhen: 2026-02-31\n')
        self.floor(1, text)
        code, out = self.build()
        self.assertEqual(code, 0, out)
        self.assertEqual(self.data(), {'1': [['sun', 100, None]]})

    def test_檢查模式_資料檔有這一層_YAML_現在機率寫法不收_對不上_不丟堆疊(self):
        self.floor(1, cycle(('clear', 1)))
        self.build()
        self.floor(1, 'floor: 1\nclimate:\n  weather_cycle: [{state: clear, probability: 0x1F}]\n')
        code, out = self.build('--check')
        self.assertEqual(code, 1, out)
        self.assertNotIn('Traceback', out)
        self.assertIn('跳過：' + self.PROBABILITY_REASON, out)
        self.assertRegex(out, r'第 1 層：資料檔有.*YAML 現在沒有')

    # ---- 缺欄照舊 ----
    def test_沒有_climate_或_climate_裡沒有_weather_cycle_照舊當成沒有清單(self):
        self.floor(1, 'floor: 1\n')
        self.floor(2, 'floor: 2\nclimate:\n  base_temp_c: { day: 20 }\n')
        self.floor(3, 'floor: 3\nclimate: {}\n')
        self.floor(4, cycle(('ok', 1)))
        code, out = self.build()
        self.assertEqual(code, 0, out)
        self.assertEqual(list(self.data().keys()), ['4'])
        self.assertIn('沒有清單的樓層：3 層（1、2、3）', out)
        self.assertNotIn('錯誤', out)

    # ---- 天氣以外的地方不管 ----
    def test_天氣以外的地方有重複的鍵_照常通過(self):
        text = ('floor: 76\nclimate:\n  weather_cycle: [{state: a, probability: 0.5}, {state: b, probability: 0.5}]\n'
                'sensory_details:\n  smell:\n    - {intensity: 1, intensity: 2, note: x, note: y}\n'
                '    - {kind: a}\n')
        self.floor(76, text)
        code, out = self.build()
        self.assertEqual(code, 0, out)
        self.assertEqual(self.data(), {'76': [['a', 50, None], ['b', 50, None]]})

    def test_climate_底下更深一層的重複_不管(self):
        text = 'floor: 1\nclimate:\n  base_temp_c: {day: 20, day: 21}\n  weather_cycle: [{state: a, probability: 1}]\n'
        self.floor(1, text)
        code, out = self.build()
        self.assertEqual(code, 0, out)
        self.assertEqual(self.data(), {'1': [['a', 100, None]]})

    def test_清單項目的內容沒有重複的鍵_同名的鍵出現在不同的項目不算重複(self):
        self.floor(1, self.make('[{state: a, probability: 0.5}, {state: b, probability: 0.5}]'))
        code, out = self.build()
        self.assertEqual(code, 0, out)

    # ---- 其他 ----
    def test_檢查模式_資料檔還有這一層_YAML_卻寫了重複的鍵_對不上(self):
        self.floor(1, self.make('[{state: rain, probability: 1.0}]'))
        self.build()
        self.floor(1, self.make('[{state: rain, probability: 1.0}]') + 'climate: {}\n')
        before = self.out.read_bytes()
        code, out = self.build('--check')
        self.assertEqual(code, 1, out)
        self.assertIn('跳過：第 1 層 climate 重複', out)
        self.assertRegex(out, r'第 1 層：資料檔有.*YAML 現在沒有')
        self.assertEqual(self.out.read_bytes(), before)

    def test_重複的鍵_BOM_和_CRLF_也一樣抓得到(self):
        d = self.floor(1, None)
        (d / 'environment.yaml').write_bytes('\ufefffloor: 1\r\nclimate:\r\n  weather_cycle: [{state: a, probability: 1}]\r\nclimate: {}\r\n'.encode('utf-8'))
        self.out.write_bytes(self.SENTINEL)
        code, out = self.build()
        self.assertEqual(code, 1, out)
        self.assertIn('錯誤：第 1 層 climate 重複', out)
        self.assertEqual(self.out.read_bytes(), self.SENTINEL, '原本的資料檔一個位元組都不變')

    def test_用真的_floors_重新產生_和現在的資料檔逐位元組相同(self):
        # 層主改了自己樓層的清單、還沒重新產生資料檔時，這一項會不一樣；和 Node 那邊的測試一樣，預設不擋層主
        if not strict_enabled(os.environ):
            msg = '預設略過：要用真的 floors 逐位元組比對資料檔，設環境變數 ALMANAC_STRICT_FLOOR_WEATHER=1'
            sys.stderr.write(msg + '\n')
            self.skipTest(msg)
        repo = HERE.parents[3]
        if not (repo / 'floors').is_dir():
            self.skipTest('找不到 floors')
        code, out = run('--out', str(self.out))
        self.assertEqual(code, 0, out)
        self.assertNotIn('錯誤', out)
        self.assertNotIn('跳過：', out)
        committed = (HERE.parent / 'floor-weather.js').read_bytes().replace(b'\r\n', b'\n')
        self.assertEqual(self.out.read_bytes(), committed)


class OddYaml(Base):
    def test_縮排不同_清單項目不縮排_行內寫法_註解_引號(self):
        self.floor(1, 'climate:\n    weather_cycle:\n    -   state: a\n        probability: 0.6   # 常見\n    -   state: \'b\'\n        probability: 0.4\n')
        self.floor(2, 'climate:\n  weather_cycle:\n  - state: a\n    probability: 0.6\n  - state: b\n    probability: 0.4\n')
        self.floor(3, 'climate:\n  weather_cycle: [{state: a, probability: 0.6}, {state: b, probability: 0.4, kind: rain}]\n')
        self.floor(4, '# 開頭註解\nname: x\nclimate:\n  zone: "temperate"\n  weather_cycle:\n    - {state: "a", probability: 0.6}\n    - {state: "b", probability: 0.4}\n')
        self.floor(5, 'climate: {weather_cycle: [{state: a, probability: 1}]}\n')
        code, out = self.build()
        self.assertEqual(code, 0, out)
        d = self.data()
        self.assertEqual(sorted(d.keys()), ['1', '2', '3', '4', '5'])
        for n in ('1', '2', '4'):
            self.assertEqual(d[n], [['a', 60, None], ['b', 40, None]], n)
        self.assertEqual(d['3'], [['a', 60, None], ['b', 40, 'rain']])
        self.assertEqual(d['5'], [['a', 100, None]])

    def test_檔案有_BOM_和_CRLF_也讀得進來(self):
        d = self.floor(1, None)
        (d / 'environment.yaml').write_bytes('\ufeffclimate:\r\n  weather_cycle:\r\n    - state: a\r\n      probability: 1\r\n'.encode('utf-8'))
        code, out = self.build()
        self.assertEqual(code, 0, out)
        self.assertEqual(self.data(), {'1': [['a', 100, None]]})
        with_bom = self.out.read_bytes()
        (d / 'environment.yaml').write_bytes(b'climate:\n  weather_cycle:\n    - state: a\n      probability: 1\n')
        self.build()
        self.assertEqual(self.out.read_bytes(), with_bom, '有沒有 BOM 和 CRLF，寫出的檔案位元組相同')


class Strings(Base):
    def test_名稱有引號_反斜線_換行_非英文字_仍是合法的_JavaScript_字串(self):
        names = ["it's", 'say "hi"', 'back\\slash', '雲海・晴', '極光 🌌', 'tab\there', 'line\nbreak', 'sep\u2028x', '</script>', '${x}', '`tick`']
        lines = ['climate:', '  weather_cycle:']
        for i, n in enumerate(names):
            # 表情符號這類字直接寫；JSON 那種成對的跳脫寫法（\ud83c\udf0c）產生器不收，另有測試
            lines.append('    - state: ' + json.dumps(n, ensure_ascii=True).replace('\\ud83c\\udf0c', '\U0001F30C'))
            lines.append('      probability: ' + ('0.1' if i == len(names) - 1 else '0.09'))
        self.floor(1, '\n'.join(lines) + '\n')
        code, out = self.build()
        self.assertEqual(code, 0, out)
        self.assertEqual([s for s, _, _ in self.data()['1']], names)
        # 換行和行分隔字元要寫成跳脫，檔案本身每一項仍然只佔一行
        raw = self.text()
        self.assertNotIn('\u2028', raw)
        item_lines = [l for l in raw.split('\n') if l.startswith('    Object.freeze({ state:')]
        self.assertEqual(len(item_lines), len(names))


class Deterministic(Base):
    def test_同樣的輸入_產生位元組完全相同的檔案(self):
        self.floor(3, cycle(('a', 0.5), ('b', 0.5)))
        self.floor(1, cycle(('c', 0.3), ('d', 0.7, 'snow')))
        self.build()
        first = hashlib.sha256(self.out.read_bytes()).hexdigest()
        self.out.unlink()
        self.build()
        self.assertEqual(hashlib.sha256(self.out.read_bytes()).hexdigest(), first)

    def test_建資料夾的先後順序不影響輸出(self):
        self.floor(1, cycle(('c', 1)))
        self.floor(3, cycle(('a', 1)))
        self.floor(2, cycle(('b', 1)))
        self.build()
        one = self.out.read_bytes()
        shutil.rmtree(self.floors)
        self.floors.mkdir()
        for n, s in ((2, 'b'), (3, 'a'), (1, 'c')):
            self.floor(n, cycle((s, 1)))
        self.build()
        self.assertEqual(self.out.read_bytes(), one)


class Summary(Base):
    def test_摘要_有清單_沒有清單_被跳過_名稱種數_有_kind_的項數(self):
        self.floor(1, cycle(('clear_sky', 0.5, 'clear'), ('mist', 0.5, 'fog')))
        self.floor(2, cycle(('clear_sky', 0.5), ('haze', 0.5)))
        self.floor(3, 'a: 1\n')
        self.floor(4, 'climate:\n  weather_cycle:\n    - state: a\n      probability: 0\n')
        code, out = self.build('--allow-skips')
        self.assertEqual(code, 0, out)
        self.assertIn('有清單的樓層：2 層', out)
        self.assertIn('沒有清單的樓層：1 層（3）', out)
        self.assertRegex(out, r'被跳過的樓層：1 層（4[：:].*probability')
        self.assertIn('天氣名稱：3 種', out)
        self.assertIn('有 kind 的項目：2 項', out)


class Check(Base):
    def test_對得上_結束代碼_0_不寫任何檔案(self):
        self.floor(1, cycle(('a', 1)))
        self.build()
        before = self.out.read_bytes()
        mtime = self.out.stat().st_mtime_ns
        code, out = self.build('--check')
        self.assertEqual(code, 0, out)
        self.assertEqual(self.out.read_bytes(), before)
        self.assertEqual(self.out.stat().st_mtime_ns, mtime)

    def test_YAML_改了_結束代碼_1_印出差在哪幾層(self):
        self.floor(1, cycle(('a', 1)))
        self.floor(2, cycle(('b', 1)))
        self.floor(3, cycle(('c', 1)))
        self.build()
        before = self.out.read_bytes()
        self.floor(2, cycle(('b', 0.5), ('b2', 0.5)))
        self.floor(4, cycle(('d', 1)))
        (self.floors / 'floor-003' / 'environment.yaml').unlink()
        code, out = self.build('--check')
        self.assertEqual(code, 1, out)
        self.assertRegex(out, r'第 2 層.*不同')
        self.assertRegex(out, r'第 3 層.*資料檔有.*YAML 現在沒有')
        self.assertRegex(out, r'第 4 層.*YAML 有.*資料檔沒有')
        self.assertNotRegex(out, r'第 1 層')
        self.assertIn('python docs/shared/almanac/tools/build_floor_weather.py', out)
        self.assertEqual(self.out.read_bytes(), before, '--check 不改資料檔')

    def to_crlf(self):
        """模擬在 Windows 用 autocrlf 結帳：資料檔的 LF 全變成 CRLF。"""
        raw = self.out.read_bytes()
        self.assertNotIn(b'\r', raw)
        self.out.write_bytes(raw.replace(b'\n', b'\r\n'))

    def test_資料檔被結帳成_CRLF_對得上的時候結束代碼_0(self):
        self.floor(1, cycle(('a', 0.5), ('b', 0.5)))
        self.floor(2, cycle(('c', 1, 'snow')))
        self.build()
        self.to_crlf()
        code, out = self.build('--check')
        self.assertEqual(code, 0, out)
        self.assertNotRegex(out, r'第 \d+ 層')

    def test_資料檔是_CRLF_又有一層真的不同_只列出那一層(self):
        self.floor(1, cycle(('a', 0.5), ('b', 0.5)))
        self.floor(2, cycle(('c', 1)))
        self.floor(3, cycle(('d', 1)))
        self.build()
        self.floor(2, cycle(('c', 0.5), ('c2', 0.5)))
        self.to_crlf()
        code, out = self.build('--check')
        self.assertEqual(code, 1, out)
        self.assertRegex(out, r'第 2 層.*不同')
        self.assertNotRegex(out, r'第 [13] 層')

    def test_資料檔是_CRLF_檢查不會把檔案改回_LF(self):
        self.floor(1, cycle(('a', 1)))
        self.build()
        self.to_crlf()
        before = self.out.read_bytes()
        self.build('--check')
        self.assertEqual(self.out.read_bytes(), before)

    def test_產生的檔案仍然是_LF_即使原本的資料檔是_CRLF(self):
        self.floor(1, cycle(('a', 1)))
        self.build()
        self.to_crlf()
        self.build()
        self.assertNotIn(b'\r', self.out.read_bytes())

    def test_資料檔被手改_結束代碼_1(self):
        self.floor(1, cycle(('a', 1)))
        self.build()
        self.out.write_text(self.text().replace('weight: 100', 'weight: 99'), encoding='utf-8', newline='\n')
        code, out = self.build('--check')
        self.assertEqual(code, 1, out)
        self.assertRegex(out, r'第 1 層')

    def test_資料檔不存在_結束代碼_1_也不會建出檔案(self):
        self.floor(1, cycle(('a', 1)))
        code, out = self.build('--check')
        self.assertEqual(code, 1, out)
        self.assertFalse(self.out.exists())

    def test_被跳過的樓層還留在資料檔裡_對不上_也印出原因(self):
        self.floor(1, cycle(('a', 0.5), ('b', 0.5)))
        self.floor(2, cycle(('c', 1)))
        self.build()
        self.floor(1, cycle(('a', 0.5), ('a', 0.5)))
        before = self.out.read_bytes()
        code, out = self.build('--check')
        self.assertEqual(code, 1, out)
        self.assertIn('跳過：第 1 層名稱重複：a（第 1、2 項）', out)
        self.assertRegex(out, r'第 1 層：資料檔有.*YAML 現在沒有')
        self.assertNotRegex(out, r'第 2 層')
        self.assertEqual(self.out.read_bytes(), before)

    def test_三條規則各自_被跳過的樓層還留在資料檔裡都對不上(self):
        for n, bad in ((1, cycle(('a', 0.5), ('b', 0.4))), (2, cycle(('a', 0.005), ('b', 0.995))), (3, cycle(('a', 0.5), ('a', 0.5)))):
            with self.subTest(floor=n):
                self.floor(n, cycle(('a', 0.5), ('b', 0.5)))
                self.build()
                self.floor(n, bad)
                code, out = self.build('--check')
                self.assertEqual(code, 1, out)
                self.assertRegex(out, rf'第 {n} 層：資料檔有')
                shutil.rmtree(self.floors)
                self.floors.mkdir()

    def test_被跳過的樓層不在資料檔裡_對得上_原因照印(self):
        self.floor(1, cycle(('a', 0.5), ('b', 0.4)))
        self.floor(2, cycle(('ok', 1)))
        self.assertEqual(self.build('--allow-skips')[0], 0)
        before = self.out.read_bytes()
        code, out = self.build('--check')
        self.assertEqual(code, 0, out)
        self.assertIn('跳過：第 1 層機率總和是 0.9，不是 1', out)
        self.assertIn('對得上', out)
        self.assertEqual(self.out.read_bytes(), before)

    def test_樓層改成壞的而被跳過_也算對不上(self):
        self.floor(1, cycle(('a', 1)))
        self.build()
        self.floor(1, cycle(('a', 0)))
        code, out = self.build('--check')
        self.assertEqual(code, 1, out)
        self.assertRegex(out, r'第 1 層')


class Files(Base):
    def test_不改_floors_不寫別的檔案(self):
        self.floor(1, cycle(('a', 0.5), ('b', 0.5)))
        self.floor(2, None)
        snap = lambda: sorted((str(p.relative_to(self.tmp)), p.read_bytes() if p.is_file() else None) for p in self.tmp.rglob('*'))
        self.build()
        after_first = snap()
        names = [n for n, _ in after_first]
        self.assertEqual([n for n in names if not n.startswith('floors')], ['out', os.path.join('out', 'floor-weather.js')])
        floors_before = [x for x in after_first if x[0].startswith('floors')]
        self.build('--check')
        self.build()
        self.assertEqual([x for x in snap() if x[0].startswith('floors')], floors_before)

    def test_floors_資料夾不存在_結束代碼_2_不寫資料檔(self):
        code, out = run('--floors', str(self.tmp / 'nope'), '--out', str(self.out))
        self.assertEqual(code, 2, out)
        self.assertFalse(self.out.exists())

    def test_沒指定時預設讀倉庫的_floors_寫曆書資料夾裡的資料檔(self):
        # 只比對預設的路徑，不真的去讀 floors：層主改設定不該讓測試失敗
        module = load_generator()
        self.assertEqual(module.DEFAULT_FLOORS, HERE.parents[3] / 'floors')
        self.assertEqual(module.DEFAULT_OUT, HERE.parent / 'floor-weather.js')


class LastResort(Base):
    """沒料到的例外：這一層不合格，不丟堆疊。要讓例外發生，直接把產生器的函式換成會丟例外的。"""

    def load(self):
        import contextlib
        import io
        self.contextlib, self.io = contextlib, io
        return load_generator()

    def run_main(self, module, *extra):
        buf = self.io.StringIO()
        with self.contextlib.redirect_stdout(buf):
            code = module.main(['--floors', str(self.floors), '--out', str(self.out), *extra])
        return code, buf.getvalue()

    def test_處理一層時冒出沒料到的例外_只有這一層不合格_三種例外都一樣(self):
        self.floor(1, cycle(('a', 1)))
        self.floor(2, cycle(('control', 1)))
        # read_cycle 自己丟的 ValueError 是「讀不進來」的訊號，不算沒料到的，所以那一組不測
        for where, at, excs in (('read_cycle', 1, (RuntimeError, KeyError)),
                                ('convert_floor', 0, (RuntimeError, ValueError, KeyError))):
            for exc in excs:
                with self.subTest(where=where, exc=exc.__name__):
                    module = self.load()
                    real = getattr(module, where)

                    def boom(*args, _real=real, _exc=exc, _at=at, **kwargs):
                        if args[_at] == 1:  # 第 1 層才丟
                            raise _exc('不該印出來的內容')
                        return _real(*args, **kwargs)

                    setattr(module, where, boom)
                    sentinel = '// 舊的內容\n'.encode('utf-8')
                    self.out.write_bytes(sentinel)
                    reason = f'第 1 層 處理時出錯（{exc.__name__}）'
                    code, out = self.run_main(module)
                    self.assertEqual(code, 1, out)
                    self.assertIn('錯誤：' + reason, out)
                    self.assertNotIn('不該印出來的內容', out)
                    self.assertEqual(self.out.read_bytes(), sentinel, '原本的資料檔一個位元組都不變')
                    code, out = self.run_main(module, '--allow-skips')
                    self.assertEqual(code, 0, out)
                    self.assertIn('跳過：' + reason, out)
                    self.assertEqual(self.data(), {'2': [['control', 100, None]]})
                    code, out = self.run_main(module, '--check')
                    self.assertEqual(code, 0, out)


class StrictOptIn(unittest.TestCase):
    """用真的 floors 比對資料檔的那一項是明確啟用才跑的：預設略過，設 ALMANAC_STRICT_FLOOR_WEATHER=1 才跑。"""

    TARGET = 'test_build_floor_weather.Strict.test_用真的_floors_重新產生_和現在的資料檔逐位元組相同'

    def run_target(self, value=None):
        env = {k: v for k, v in ENV.items() if k != 'ALMANAC_STRICT_FLOOR_WEATHER'}
        if value is not None:
            env['ALMANAC_STRICT_FLOOR_WEATHER'] = value
        p = subprocess.run([sys.executable, '-m', 'unittest', '-v', self.TARGET], cwd=HERE,
                           capture_output=True, text=True, encoding='utf-8', env=env, timeout=120)
        return p.returncode, p.stdout + p.stderr

    def test_預設略過_印出怎麼啟用(self):
        code, out = self.run_target()
        self.assertEqual(code, 0, out)
        self.assertRegex(out, r'skipped')
        self.assertIn('ALMANAC_STRICT_FLOOR_WEATHER=1', out)

    def test_只有設成_1_才算啟用(self):
        # 只測啟用的判斷，不在預設的測試裡把真的比對跑起來（那會讀到真的樓層設定）
        self.assertTrue(strict_enabled({'ALMANAC_STRICT_FLOOR_WEATHER': '1'}))
        for environ in ({}, {'ALMANAC_STRICT_FLOOR_WEATHER': '0'}, {'ALMANAC_STRICT_FLOOR_WEATHER': 'true'},
                        {'ALMANAC_STRICT_FLOOR_WEATHER': ''}, {'ALMANAC_STRICT_FLOOR_WEATHER': ' 1'}):
            self.assertFalse(strict_enabled(environ), environ)

    def test_設成別的值_不算啟用_和_Node_的測試一樣只認_1(self):
        for value in ('0', 'true', ''):
            with self.subTest(value=value):
                code, out = self.run_target(value)
                self.assertEqual(code, 0, out)
                self.assertRegex(out, r'skipped')


if __name__ == '__main__':
    unittest.main()
