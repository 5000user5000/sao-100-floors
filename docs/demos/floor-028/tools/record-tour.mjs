// 第 28 層導覽錄影器【本計畫原創】
//
// 用法（在裝了 playwright-core 的資料夾執行；需要 Chrome 與 PATH 上的 ffmpeg）：
//   node <repo>/docs/demos/floor-028/tools/record-tour.mjs record  --out <資料夾>   錄兩段畫面（主頁導覽＋Boss 頁）
//   node <repo>/docs/demos/floor-028/tools/record-tour.mjs record --pages intro --out <資料夾>   只補錄片頭的 LINK START，接到既有兩段前面
//   node <repo>/docs/demos/floor-028/tools/record-tour.mjs finish  --out <資料夾>   合併各段、鋪配樂，再做 subs
//   node <repo>/docs/demos/floor-028/tools/record-tour.mjs subs    --out <資料夾>   只重做字幕：SRT、內嵌字幕軌（mp4／mkv）、燒繁中與燒英文兩支
//
// 錄影方式：頁面開 ?record=tour（tour.js 依時間表自己走），本腳本把 performance.now／Date.now／
// requestAnimationFrame／setTimeout 與 CSS 動畫換成「每一步 1/60 秒」的虛擬時間，
// 每一步渲染一幀、截一張 1080p 圖丟給 ffmpeg —— 截圖慢也不會掉幀，輸出固定 60 fps。
// 遊戲本身的音效不會錄進去；finish 依 tour.js 記下的段落，用第 1 層的背景音樂（CC BY-SA，見 CREDITS）鋪配樂。
// 英文對白：record 後把 out/dialog-en.json 裡空著的英文補上，再跑 finish。

import { createRequire } from 'module';
import { spawn, spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DOCS = path.resolve(HERE, '../../..');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const MODE = process.argv[2];
const OUT = path.resolve(arg('out', 'tour-out'));
const W = +arg('w', 1920), H = +arg('h', 1080), FPS = 60;
const CHROME = arg('chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe');
const HOUR = arg('hour', '15');
const FROM = arg('from', '');                     // 除錯：從某段開始（tour.js 的段名）
const PAGES = arg('pages', 'index,boss').split(',');
fs.mkdirSync(OUT, { recursive: true });

// 虛擬時間：on() 之後一切計時都只在 step() 前進
const VT_SHIM = () => {
  const rP = performance.now.bind(performance), rD = Date.now, rRAF = window.requestAnimationFrame.bind(window);
  const rST = window.setTimeout.bind(window), rCT = window.clearTimeout.bind(window), rSI = window.setInterval.bind(window), rCI = window.clearInterval.bind(window);
  let on = false, vt = 0, p0 = 0, d0 = 0, q = [], timers = new Map(), tid = 1e6;
  const anims = new Map();
  performance.now = () => (on ? p0 + vt : rP());
  Date.now = () => (on ? d0 + vt : rD());
  window.requestAnimationFrame = (cb) => { if (on) { q.push(cb); return q.length; } return rRAF(cb); };
  window.setTimeout = (fn, ms = 0, ...a) => { if (!on) return rST(fn, ms, ...a); const id = ++tid; timers.set(id, { at: vt + (+ms || 0), fn, a }); return id; };
  window.clearTimeout = (id) => { if (timers.has(id)) timers.delete(id); else rCT(id); };
  window.setInterval = (fn, ms = 0, ...a) => { if (!on) return rSI(fn, ms, ...a); const id = ++tid; timers.set(id, { at: vt + Math.max(1, +ms || 0), fn, a, every: Math.max(1, +ms || 0) }); return id; };
  window.clearInterval = (id) => { if (timers.has(id)) timers.delete(id); else rCI(id); };
  window.__vt = {
    on() { p0 = rP(); d0 = rD(); vt = 0; on = true; },
    step(ms) {
      vt += ms;
      for (const [id, t] of [...timers]) if (t.at <= vt) { if (t.every) t.at += t.every; else timers.delete(id); try { typeof t.fn === 'function' ? t.fn(...t.a) : 0; } catch (e) { console.error(e); } }
      for (const a of document.getAnimations()) {
        let s = anims.get(a);
        if (!s) { a.pause(); s = { t: +a.currentTime || 0 }; anims.set(a, s); }
        s.t += ms; a.currentTime = s.t;
      }
      const cbs = q; q = [];
      for (const cb of cbs) cb(p0 + vt);
    }
  };
};

async function record() {
  const req = createRequire(path.join(process.cwd(), 'x.js'));
  const { chromium } = req('playwright-core');
  const MIME = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.hdr': 'application/octet-stream' };
  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--headless=new', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const meta = { w: W, h: H, fps: FPS, parts: [] };
  for (const page of PAGES) {
    const p = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    const errs = [];
    p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
    p.on('pageerror', (e) => errs.push('pageerror ' + e.message));
    await p.route('http://127.0.0.1:8028/**', (rt) => {
      const u = new URL(rt.request().url()); const fp = path.join(DOCS, decodeURIComponent(u.pathname));
      if (!fs.existsSync(fp)) { errs.push('404 ' + u.pathname); return rt.fulfill({ status: 404, body: '' }); }
      rt.fulfill({ status: 200, contentType: MIME[path.extname(fp)] || 'application/octet-stream', body: fs.readFileSync(fp) });
    });
    await p.addInitScript(VT_SHIM);
    const intro = page === 'intro';   // 片頭：一般進場的共用 LINK START（docs/shared/link-start-login.js），自動按下 LINK START
    if (intro) {
      await p.goto(`http://127.0.0.1:8028/demos/floor-028/index.html?fresh&h=${HOUR}`, { waitUntil: 'load' });
      await p.waitForSelector('#sao-ls-submit', { timeout: 60000 });
      await p.waitForFunction(() => window.__f028?.player.rig, null, { timeout: 120000 });
      await p.evaluate(() => { document.body.classList.add('rec', 'clean'); document.getElementById('brief').style.visibility = 'hidden'; });
      await p.waitForTimeout(1500);
    } else {
      await p.goto(`http://127.0.0.1:8028/demos/floor-028/${page}.html?record=tour&fresh&h=${HOUR}${FROM ? '&tourFrom=' + FROM : ''}`, { waitUntil: 'load' });
      await p.waitForFunction(() => window.__tour?.ready, null, { timeout: 120000 });
      await p.waitForTimeout(1500);
    }
    const file = path.join(OUT, `part-${page}.mp4`);
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file], { stdio: ['pipe', 'inherit', 'inherit'] });
    const ffDone = new Promise((r) => ff.on('close', r));
    await p.evaluate((intro) => { window.__vt.on(); if (!intro) window.__tour.start(); }, intro);
    const t0 = Date.now(); let n = 0, renderMs = 0;
    for (;;) {
      const a = Date.now();
      const done = intro
        ? await p.evaluate(([ms, n]) => { window.__vt.step(ms); if (n === 84) document.getElementById('sao-ls-submit')?.click(); return !document.querySelector('.sao-ls-skip') || n > 900; }, [1000 / FPS, n])
        : await p.evaluate((ms) => { window.__vt.step(ms); return window.__tour.done; }, 1000 / FPS);
      renderMs += Date.now() - a;
      const buf = await p.screenshot({ type: 'jpeg', quality: 93 });
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
      n++;
      if (n % 600 === 0) console.log(`${page}: ${n} frames (${(n / FPS).toFixed(0)} s video) in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
      if (done) break;
    }
    ff.stdin.end(); await ffDone;
    const T = intro ? { cues: [], music: [], segs: [], dlg: [] } : await p.evaluate(() => ({ cues: window.__tour.cues, music: window.__tour.music, segs: window.__tour.segs, dlg: window.__tour.dlg, total: window.__tour.t }));
    meta.parts.push({ page, file: path.basename(file), frames: n, seconds: n / FPS, wallS: (Date.now() - t0) / 1000, renderMsPerFrame: renderMs / n, errors: errs, ...T });
    console.log(`${page}: ${n} frames, errors ${errs.length}`, errs.slice(0, 3));
    await p.close();
  }
  await browser.close();
  // 只補錄片頭時：接到既有的 tour-meta.json 最前面（取代舊片頭）
  const mfile = path.join(OUT, 'tour-meta.json');
  if (fs.existsSync(mfile) && !PAGES.includes('index')) {
    const old = JSON.parse(fs.readFileSync(mfile, 'utf8'));
    const keep = old.parts.filter((x) => !PAGES.includes(x.page));
    meta.parts = [...meta.parts.filter((x) => x.page === 'intro'), ...keep, ...meta.parts.filter((x) => x.page !== 'intro')];
  }
  fs.writeFileSync(mfile, JSON.stringify(meta, null, 1));
  // 英文對白表：已有的保留，新抽到的句子留空待補
  const dfile = path.join(OUT, 'dialog-en.json');
  const dict = fs.existsSync(dfile) ? JSON.parse(fs.readFileSync(dfile, 'utf8')) : {};
  for (const part of meta.parts) for (const c of part.cues) if (!c.en && !(c.zh in dict)) dict[c.zh] = '';
  fs.writeFileSync(dfile, JSON.stringify(dict, null, 1));
}

const srtTime = (s) => { const ms = Math.max(0, Math.round(s * 1000)); const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, ss = Math.floor(ms / 1000) % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; };
const wrap = (s, n) => { if (s.length <= n) return s; const out = []; let cur = ''; for (const ch of s) { cur += ch; if (cur.length >= n && /[，。、；：！？」）\s]/.test(ch)) { out.push(cur.trim()); cur = ''; } } if (cur.trim()) out.push(cur.trim()); return out.join('\n'); };
const wrapEn = (s, n) => { const w = s.split(' '), out = []; let cur = ''; for (const x of w) { if ((cur + ' ' + x).trim().length > n && cur) { out.push(cur); cur = x; } else cur = (cur + ' ' + x).trim(); } if (cur) out.push(cur); return out.join('\n'); };

/** 兩段的字幕與配樂接成一條時間軸；片頭標題那幾秒不放字幕（開場那段的字幕往後排、平均壓進段內）。 */
function timeline() {
  const meta = JSON.parse(fs.readFileSync(path.join(OUT, 'tour-meta.json'), 'utf8'));
  const dict = JSON.parse(fs.readFileSync(path.join(OUT, 'dialog-en.json'), 'utf8'));
  let off = 0; const cues = [], music = []; let bossFrom = Infinity;
  for (const part of meta.parts) {
    if (part.page === 'boss') bossFrom = off;
    for (const c of part.cues) cues.push({ t0: c.t0 + off, t1: Math.min(c.t1, part.seconds - 0.1) + off, zh: c.zh, en: c.en || dict[c.zh] || '', boss: part.page === 'boss' });
    for (const m of part.music) music.push({ t: m.t + off, name: m.name });
    off += part.seconds;
  }
  cues.sort((a, b) => a.t0 - b.t0);
  let idxOff = 0; for (const p of meta.parts) { if (p.page === 'index') break; idxOff += p.seconds; }
  const first = meta.parts.find((p) => p.page === 'index'), seg0 = first?.segs?.[0];
  if (seg0) {
    const TITLE_END = idxOff + 5.0, end = idxOff + (seg0.t1 ?? 17) - 0.2, inSeg = cues.filter((c) => c.t0 >= idxOff && c.t0 < end);
    if (inSeg.length && inSeg[0].t0 < TITLE_END) {
      const gap = 0.12, durs = inSeg.map((c) => c.t1 - c.t0), k = (end - TITLE_END - gap * (inSeg.length - 1)) / durs.reduce((a, b) => a + b, 0);
      let t = TITLE_END;
      inSeg.forEach((c, i) => { c.t0 = t; c.t1 = t + durs[i] * Math.min(1, k); t = c.t1 + gap; });
    }
  }
  for (let i = 0; i < cues.length - 1; i++) cues[i].t1 = Math.min(cues[i].t1, cues[i + 1].t0 - 0.05);   // 不重疊
  return { meta, cues, music, total: off, bossFrom };
}

function writeSrt(cues) {
  const srt = (lang) => cues.map((c, i) => `${i + 1}\n${srtTime(c.t0)} --> ${srtTime(c.t1)}\n${lang === 'zh' ? wrap(c.zh, 26) : wrapEn(c.en || '…', 52)}\n`).join('\n');
  fs.writeFileSync(path.join(OUT, 'floor-028-tour.zh-TW.srt'), '\ufeff' + srt('zh'));
  fs.writeFileSync(path.join(OUT, 'floor-028-tour.en.srt'), srt('en'));
  const missing = cues.filter((c) => !c.en).length;
  if (missing) console.warn(`英文字幕缺 ${missing} 句（補在 dialog-en.json）`);
}

// 燒字幕用的 ASS：Noto Sans TC（SIL OFL 1.1）粗體、深色描邊＋柔和陰影；Boss 段整排往上抬，避開下方技能列
const FONT = 'Noto Sans TC';
function writeAss(cues, lang) {
  const assTime = (s) => { const cs = Math.max(0, Math.round(s * 100)); return `${Math.floor(cs / 360000)}:${String(Math.floor(cs / 6000) % 60).padStart(2, '0')}:${String(Math.floor(cs / 100) % 60).padStart(2, '0')}.${String(cs % 100).padStart(2, '0')}`; };
  const size = lang === 'zh' ? 50 : 46;
  const style = (name, mv) => `Style: ${name},${FONT},${size},&H00F6F1E6,&H000000FF,&H00140F0A,&H96000000,-1,0,0,0,100,100,${lang === 'zh' ? 2 : 0.5},0,1,3.2,1.6,2,120,120,${mv},1`;
  const body = cues.map((c) => {
    const text = (lang === 'zh' ? wrap(c.zh, 24) : wrapEn(c.en || '…', 58)).replace(/\n/g, '\\N');
    return `Dialogue: 0,${assTime(c.t0)},${assTime(c.t1)},${c.boss ? 'Boss' : 'Main'},,0,0,0,,${text}`;
  }).join('\n');
  const ass = `[Script Info]\nScriptType: v4.00+\nPlayResX: 1920\nPlayResY: 1080\nWrapStyle: 0\nScaledBorderAndShadow: yes\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\n${style('Main', 64)}\n${style('Boss', 178)}\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n${body}\n`;
  const f = `floor-028-tour.${lang === 'zh' ? 'zh-TW' : 'en'}.ass`;
  fs.writeFileSync(path.join(OUT, f), '\ufeff' + ass);
  return f;
}

const run = (args) => { const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { cwd: OUT, stdio: 'inherit' }); if (r.status) throw new Error('ffmpeg failed: ' + args.join(' ')); };

/** 字幕輸出：內嵌字幕軌（mp4＝mov_text、mkv＝SRT；繁中預設）＋燒繁中、燒英文兩支。來源是已混好配樂的 floor-028-tour.mp4。 */
function subs() {
  const { cues } = timeline();
  writeSrt(cues);
  const src = 'floor-028-tour.mp4';
  const tracks = ['-i', src, '-i', 'floor-028-tour.zh-TW.srt', '-i', 'floor-028-tour.en.srt', '-map', '0:v', '-map', '0:a', '-map', '1', '-map', '2', '-c:v', 'copy', '-c:a', 'copy',
    '-metadata:s:s:0', 'language=chi', '-metadata:s:s:0', 'title=繁體中文', '-metadata:s:s:1', 'language=eng', '-metadata:s:s:1', 'title=English',
    '-disposition:s:0', 'default', '-disposition:s:1', '0'];
  run([...tracks, '-c:s', 'mov_text', '-metadata:s:s:0', 'handler_name=繁體中文', '-metadata:s:s:1', 'handler_name=English', '-movflags', '+faststart', 'floor-028-tour.subs.mp4']);   // mp4 的軌道名稱在 handler_name
  run([...tracks, '-c:s', 'srt', 'floor-028-tour.subs.mkv']);
  // 字型資料夾：預設 <out>/fonts（放 Noto Sans TC Bold 靜態字型，例如用 fontTools 從 NotoSansTC-VF.ttf 切出 wght=700）
  const fontsdir = arg('fontsdir', 'fonts').replace(/\\/g, '/').replace(/^([A-Za-z]):/, '$1\\:');
  for (const [lang, out] of [['zh', 'floor-028-tour.zh-TW.v2.mp4'], ['en', 'floor-028-tour.en.mp4']]) {
    const ass = writeAss(cues, lang);
    run(['-i', src, '-vf', `ass=${ass}:fontsdir='${fontsdir}'`, '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', out]);
  }
  console.log(JSON.stringify({ cues: cues.length, firstCue: cues[0] && [cues[0].t0.toFixed(2), cues[0].t1.toFixed(2)] }));
}

function finish() {
  const { meta, cues, music, total } = timeline();
  writeSrt(cues);
  // 配樂：相鄰同曲合併，每段從曲首播、前後淡入淡出
  const TRACKS = { town: 'floor-001-town-beginnings.ogg', plains: 'floor-001-emerald-plains.ogg', combat: 'floor-001-field-combat.ogg', boss: 'floor-001-boss-illfang.ogg' };
  const segs = [];
  for (const m of music) { if (segs.length && segs.at(-1).name === m.name) continue; if (segs.length) segs.at(-1).t1 = m.t; segs.push({ name: m.name, t0: m.t }); }
  segs.at(-1).t1 = total;
  if (segs[0].t0 > 0.01) segs.unshift({ name: null, t0: 0, t1: segs[0].t0 });   // 片頭（LINK START）沒有配樂：補一段靜音
  const ins = [], fl = [];
  segs.forEach((s, i) => {
    const len = s.t1 - s.t0;
    if (!s.name) { ins.push('-f', 'lavfi', '-t', len.toFixed(3), '-i', 'anullsrc=r=48000:cl=stereo'); fl.push(`[${i + 1}:a]asetpts=PTS-STARTPTS[a${i}]`); return; }
    ins.push('-stream_loop', '-1', '-i', path.join(DOCS, 'demos/floor-001/audio', TRACKS[s.name]));
    fl.push(`[${i + 1}:a]atrim=0:${len.toFixed(3)},asetpts=PTS-STARTPTS,aresample=48000,afade=t=in:d=1.2,afade=t=out:st=${Math.max(0, len - 1.4).toFixed(3)}:d=1.4,volume=0.55[a${i}]`);
  });
  fl.push(`${segs.map((_, i) => `[a${i}]`).join('')}concat=n=${segs.length}:v=0:a=1[aout]`);
  // 兩段畫面接起來、鋪配樂
  fs.writeFileSync(path.join(OUT, 'parts.txt'), meta.parts.map((p) => `file '${p.file}'`).join('\n'));
  run(['-f', 'concat', '-safe', '0', '-i', 'parts.txt', '-c', 'copy', 'video-only.mp4']);
  run(['-i', 'video-only.mp4', ...ins, '-filter_complex', fl.join(';'), '-map', '0:v', '-map', '[aout]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', 'floor-028-tour.mp4']);
  fs.rmSync(path.join(OUT, 'video-only.mp4'));
  subs();
  console.log(JSON.stringify({ total: total.toFixed(2), cues: cues.length, music: segs.map((s) => `${s.name} ${s.t0.toFixed(1)}-${s.t1.toFixed(1)}`) }));
}

if (MODE === 'record') await record();
else if (MODE === 'finish') finish();
else if (MODE === 'subs') subs();
else console.log('用法：record-tour.mjs record|finish|subs --out <資料夾>');
