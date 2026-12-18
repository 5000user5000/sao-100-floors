// node docs/shared/audio/synth/cli.mjs check <檔案或目錄>...
// node docs/shared/audio/synth/cli.mjs render --out <輸出目錄> <檔案或目錄>...
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { check, encodeWav, render } from "./synth.mjs";

async function collect(paths) {
  const files = [];
  for (const path of paths) {
    if ((await stat(path)).isDirectory()) {
      for (const name of (await readdir(path)).sort()) if (name.endsWith(".json")) files.push(join(path, name));
    } else files.push(path);
  }
  return files;
}

const [command, ...rest] = process.argv.slice(2);
let out = null;
const paths = [];
for (let i = 0; i < rest.length; i++) {
  if (rest[i] === "--out") out = rest[++i];
  else paths.push(rest[i]);
}
if (!["check", "render"].includes(command) || paths.length === 0 || (command === "render" && !out)) {
  console.error("用法：cli.mjs check <路徑>... ｜ cli.mjs render --out <目錄> <路徑>...");
  process.exit(2);
}

const files = await collect(paths);
let failed = 0;
if (out) await mkdir(out, { recursive: true });
for (const file of files) {
  let data;
  try { data = JSON.parse(await readFile(file, "utf8")); }
  catch (error) { console.error(`✗ ${file}: JSON 解析失敗：${error.message}`); failed++; continue; }
  const errors = check(data);
  if (errors.length) {
    failed++;
    console.error(`✗ ${file}`);
    for (const e of errors) console.error(`  - ${e}`);
    continue;
  }
  if (command === "check") { console.log(`✓ ${basename(file)}`); continue; }
  const { samples, duration, sampleRate } = render(data);
  const wav = encodeWav(samples, sampleRate);
  await writeFile(join(out, `${data.id}.wav`), wav);
  console.log(`${data.id}.wav  ${duration.toFixed(3)} 秒  ${wav.length.toLocaleString()} bytes`);
}
if (files.length === 0) { console.error("找不到任何 JSON"); failed++; }
if (failed) { console.error(`${failed} 個檔案未通過`); process.exitCode = 1; }
