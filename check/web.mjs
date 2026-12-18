// web.mjs <anim.lottie> <config.json> <outdir>: kiểm state machine trên dotlottie-web (core wasm) trong Node.
import fs from 'fs'; import http from 'http'; import { createRequire } from 'module';
const T = process.env.LOTTIE_TOOLS || '/tmp/lottie-test';
const require = createRequire(T + '/work/');
const { createCanvas } = require('@napi-rs/canvas');
const [,, file, cfgPath, out] = process.argv;
const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')); fs.mkdirSync(out + '/web-snaps', { recursive: true });
const res = { platform: 'web', version: 'dotlottie-web 0.84.0' };
const done = () => { fs.writeFileSync(out + '/web.json', JSON.stringify(res)); process.exit(0); };
const wasm = T + '/work/node_modules/@lottiefiles/dotlottie-web/dist/dotlottie-player.wasm';
const srv = http.createServer((q, r) => { r.setHeader('content-type', 'application/wasm'); r.end(fs.readFileSync(wasm)); }).listen(0);
try {
  const { DotLottie } = await import(T + '/work/node_modules/@lottiefiles/dotlottie-web/dist/index.js');
  DotLottie.setWasmUrl(`http://127.0.0.1:${srv.address().port}/x.wasm`);
  const canvas = createCanvas(240, 240); const buf = fs.readFileSync(file);
  const p = new DotLottie({ canvas, data: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), autoplay: true, loop: false });
  await new Promise((ok, no) => { p.addEventListener('load', ok); p.addEventListener('loadError', no); setTimeout(() => no(new Error('quá 10 giây chưa nạp xong')), 10000); });
  res.loaded = true;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const stable = cfg.stable || [];
  if (!cfg.smId || stable.length < 2) { res.pairs = { pass: 0, total: 0 }; res.note = 'không có state machine'; done(); }
  res.smLoad = p.stateMachineLoad(cfg.smId) && p.stateMachineStart();
  const log = []; let last = null; const cur = () => { try { return p.stateMachineGetCurrentState(); } catch { return ''; } };
  const iv = setInterval(() => { const s = cur(); if (s !== last) { log.push(s); last = s; } }, 3);
  const fire = n => cfg.mode === 'string' ? p.stateMachineSetStringInput(cfg.input, n) : p.stateMachineFireEvent(n);
  const waitState = async (n, to = 6000) => { const t = Date.now(); while (Date.now() - t < to) { if (cur() === n) return true; await sleep(8); } return false; };
  await waitState(stable[0], 8000); res.initial = [...log];
  let pairs = []; for (const x of stable) for (const y of stable) if (x !== y) pairs.push([x, y]);
  if (pairs.length > (cfg.maxPairs || 30)) { pairs = []; stable.forEach((x, i) => { pairs.push([x, stable[(i + 1) % stable.length]]); pairs.push([x, stable[(i + stable.length - 1) % stable.length]]); }); }
  let pass = 0, total = 0; const fails = [], durs = [];
  for (const [x, y] of pairs) {
    total++;
    if (cur() !== x) { fire(x); if (!await waitState(x)) { fails.push('không về được ' + x); continue; } }
    await sleep(100); const from = log.length, t0 = Date.now(); fire(y);
    const ok = await waitState(y); const ms = Date.now() - t0; await sleep(25); const seq = log.slice(from);
    if (ok && seq.length >= 2 && seq[seq.length - 1] === y) { pass++; durs.push(ms); } else if (fails.length < 6) fails.push(`${x}→${y}: ${JSON.stringify(seq)}`);
  }
  res.pairs = { pass, total, fails };
  if (durs.length) res.ms = { min: Math.min(...durs), max: Math.max(...durs), avg: Math.round(durs.reduce((a, b) => a + b, 0) / durs.length) };
  const [a, b, c] = [stable[0], stable[1], stable[2] || stable[0]];
  if (cur() !== a) { fire(a); await waitState(a); } await sleep(100);
  const from = log.length; fire(b); await sleep(50); const mid = cur(); fire(c); await sleep(2800);
  res.mid = { state: mid, final: cur(), handled: cur() === c && c !== b, seq: log.slice(from) };
  let k = 0; res.snaps = [];
  for (const s of stable) { if (cur() !== s) { fire(s); await waitState(s); await sleep(700); } else await sleep(300);
    const name = `snap_${k++}.png`; fs.writeFileSync(`${out}/web-snaps/${name}`, canvas.toBuffer('image/png')); res.snaps.push(name); }
  clearInterval(iv);
} catch (e) { res.error = String(e && e.message || e); }
srv.close(); done();
