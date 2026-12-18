import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Prefs } from '../types'
import { Sim, bakeColors, frameSvg, fromHex, lint, listColors, smilSvg, toHex } from './engine'

const PANE = 'lottie-lab'
const MAC_CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const DEFAULTS: Prefs = {
  dir: '.',
  path: '',
  bg: '#ffffff',
  themeId: '',
  preset: 'none',
  colorMap: {},
  exportDir: '',
  size: 512,
}
// Đổi nhãn khi các trường đổi: giá trị cũ bị bỏ thay vì đọc sai
const prefs = atom({ plugin: 'lottie-lab', key: 'prefs' } as const, DEFAULTS, { shape: 'prefs-1' })

type Any = any
const PLATFORMS = ['web', 'ios', 'android'] as const

// Trạng thái chạy của phiên (mất khi nạp lại module, nạp lại từ prefs)
const R: Any = {
  loadedPath: '', loading: false, error: '', msg: '',
  anim: null, sm: null, manifest: null, themes: {}, animId: '', smId: '', kind: '',
  files: [] as string[], filesDir: '',
  sim: null, mode: 'free', marker: '', loopOn: false,
  playing: true, pausedFrame: null, partialFrom: null, startedAt: 0, timer: null,
  check: { running: false, lines: [] as string[], results: {} as Any, snaps: {} as Any, dir: '' },
  cache: { key: '', svg: '' },
  ui: { paths: false, colors: false, warns: false, save: false } as Any,
  caps: null as Any, capsBusy: false,
}

const dirname = (p: string) => (p.includes('/') ? p.slice(0, p.lastIndexOf('/')) || '/' : '.')
const basename = (p: string) => p.slice(p.lastIndexOf('/') + 1)
const stem = (p: string) => basename(p).replace(/\.(lottie|json)$/i, '')
const fr = () => (R.anim && R.anim.fr) || 60
const sec = (f: number) => (f / fr()).toFixed(2) + ' s'

// ---------- khả năng của máy (macOS, Linux, cloud): nút nào không chạy được thì ẩn ----------
async function detectCaps($: Any) {
  const sh = async (argv: string[]) => { try { return await $.process.run(argv, { timeoutMs: 8000 }) } catch { return { exitCode: 1, stdout: '', stderr: '' } } }
  const has = async (cmd: string) => { const r = await sh(['which', cmd]); return r.exitCode === 0 ? String(r.stdout).trim() : '' }
  const os = String((await sh(['uname', '-s'])).stdout).trim()
  let chrome = ''
  if (os === 'Darwin' && (await $.fs.exists(MAC_CHROME).catch(() => false))) chrome = MAC_CHROME
  for (const c of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']) { if (chrome) break; chrome = await has(c) }
  R.caps = {
    os, chrome,
    zip: !!(await has('zip')), unzip: !!(await has('unzip')),
    osascript: os === 'Darwin' && !!(await has('osascript')),
    check: os === 'Darwin' && (await $.fs.exists('/tmp/lottie-test/work').catch(() => false)),
  }
  R.capsBusy = false
  $.ui.invalidate('ui.render')
}
const caps = () => R.caps || { os: '', chrome: '', zip: false, unzip: false, osascript: false, check: false }

// ---------- nạp file ----------
async function loadFile($: Any, path: string) {
  R.loading = true
  R.error = ''
  R.msg = ''
  $.ui.invalidate('ui.render')
  try {
    const now = await $.clock.now()
    let anim: Any, sm: Any = null, manifest: Any = null
    const themes: Any = {}
    let animId = stem(path), smId = ''
    if (/\.json$/i.test(path)) {
      anim = JSON.parse(await $.fs.read(path))
      R.kind = 'json'
    } else {
      if (!caps().unzip) throw new Error('máy này không có lệnh unzip để đọc .lottie (dùng file .json)')
      const sh = (argv: string[]) => $.process.run(argv, { timeoutMs: 20000 })
      const names: string[] = (await sh(['unzip', '-Z1', path])).stdout.split('\n').filter(Boolean)
      const rd = async (n: string) => (await sh(['unzip', '-p', path, n])).stdout
      manifest = JSON.parse(await rd('manifest.json'))
      animId = manifest.initial?.animation || manifest.animations?.[0]?.id
      anim = JSON.parse(await rd('a/' + animId + '.json'))
      smId = manifest.initial?.stateMachine || manifest.stateMachines?.[0]?.id || ''
      if (smId && names.includes('s/' + smId + '.json')) sm = JSON.parse(await rd('s/' + smId + '.json'))
      for (const t of manifest.themes || []) if (names.includes('t/' + t.id + '.json')) themes[t.id] = JSON.parse(await rd('t/' + t.id + '.json'))
      R.kind = 'lottie'
    }
    if (!anim || !Array.isArray(anim.layers)) throw new Error('Không phải file Lottie hợp lệ (thiếu layers)')
    R.anim = anim; R.sm = sm; R.manifest = manifest; R.themes = themes; R.animId = animId; R.smId = smId
    R.sim = sm ? new Sim(anim, sm, now) : null
    R.mode = R.sim ? 'sm' : 'free'
    R.marker = (anim.markers && anim.markers[0] && anim.markers[0].cm) || ''
    R.loopOn = false
    R.playing = true; R.pausedFrame = null; R.partialFrom = null; R.startedAt = now
    R.loadedPath = path
    R.cache.key = ''
    schedule($)
  } catch (err: Any) {
    R.error = 'Lỗi nạp ' + basename(path) + ': ' + (err && err.message ? err.message : String(err))
    R.anim = null
    R.loadedPath = path
  }
  R.loading = false
  $.ui.invalidate('ui.render')
}
async function refreshFiles($: Any, dir: string) {
  R.filesDir = dir
  try {
    const list: Any[] = await $.fs.list(dir)
    R.files = list.filter(x => x.kind === 'file' && /\.(lottie|json)$/i.test(x.name) && !x.name.startsWith('.')).map(x => ({ name: x.name, mtime: x.mtimeMs || 0 })).sort((x: Any, y: Any) => (x.name < y.name ? -1 : 1))
  } catch {
    R.files = []
  }
  $.ui.invalidate('ui.render')
}

// ---------- thêm file bằng hộp thoại chọn file của macOS ----------
async function pickFile($: Any, p: Prefs) {
  R.msg = 'Đang mở hộp thoại chọn file…'
  $.ui.invalidate('ui.render')
  const ask = async (withDefault: boolean) => {
    const def = withDefault && p.dir ? ` default location (POSIX file "${p.dir.replace(/"/g, '')}")` : ''
    return $.process.run(['osascript', '-e', `POSIX path of (choose file with prompt "Chọn file Lottie (.lottie hoặc .json)" of type {"lottie","json"}${def})`], { timeoutMs: 600000 })
  }
  try {
    let r = await ask(true)
    if (r.exitCode !== 0 && !r.stderr.includes('-128')) r = await ask(false)
    const path = String(r.stdout).trim()
    if (r.exitCode === 0 && path) {
      R.msg = ''
      R.autoPicked = true
      await update($, prefs, (q: Prefs) => ({ ...q, path, dir: dirname(path) }))
    } else {
      R.msg = r.stderr.includes('-128') ? 'Đã huỷ chọn file.' : 'Không mở được hộp thoại chọn file: ' + String(r.stderr).slice(0, 140)
    }
  } catch (err: Any) {
    R.msg = 'Không mở được hộp thoại chọn file: ' + (err && err.message ? err.message : String(err))
  }
  $.ui.invalidate('ui.render')
}

// ---------- phát / tạm dừng ----------
function curSeg() {
  if (R.mode === 'sm' && R.sim) return R.sim.seg()
  const m = (R.anim.markers || []).find((x: Any) => x.cm === R.marker)
  if (m) return { t0: m.tm, t1: m.tm + m.dr, loop: R.loopOn, name: m.cm }
  return { t0: R.anim.ip || 0, t1: R.anim.op || 1, loop: R.loopOn, name: '(toàn bộ)' }
}
const isLoop = (g: Any) => !!g.loop || R.loopOn
function curFrame(now: number): number {
  const g = curSeg()
  if (!R.playing) return R.pausedFrame != null ? R.pausedFrame : g.t0
  const from = R.partialFrom != null ? R.partialFrom : g.t0
  let el = ((now - R.startedAt) / 1000) * fr()
  const partial = g.t1 - from
  if (R.partialFrom != null) {
    if (el < partial) return from + el
    el -= partial
  }
  const full = g.t1 - g.t0
  return isLoop(g) ? g.t0 + (el % Math.max(full, 1)) : Math.min(g.t1, g.t0 + el)
}
function cancelTimer() {
  if (R.timer && R.timer.cancel) R.timer.cancel()
  R.timer = null
}
function schedule($: Any) {
  cancelTimer()
  if (!R.anim || !R.playing) return
  const g = curSeg()
  const from = R.partialFrom != null ? R.partialFrom : g.t0
  if (isLoop(g) && R.partialFrom == null) return
  const ms = ((g.t1 - from) / fr()) * 1000
  R.timer = $.clock.after(ms + 40, () => { void onEnd($) })
}
async function onEnd($: Any) {
  if (!R.anim || !R.playing) return
  const now = await $.clock.now()
  const g = curSeg()
  if (R.partialFrom != null && isLoop(g)) {
    R.partialFrom = null; R.startedAt = now
  } else if (R.mode === 'sm' && R.sim && !R.loopOn) {
    const before = R.sim.state
    R.sim.complete(now)
    applyThemeRequest($)
    R.partialFrom = null; R.startedAt = now
    if (R.sim.state === before) { R.playing = false; R.pausedFrame = g.t1 }
  } else {
    R.playing = false; R.pausedFrame = g.t1; R.partialFrom = null
  }
  schedule($)
  $.ui.invalidate('ui.render')
}
function applyThemeRequest($: Any) {
  if (R.sim && R.sim.themeRequest) {
    const id = R.sim.themeRequest
    R.sim.themeRequest = null
    if (R.themes[id]) void update($, prefs, (p: Prefs) => ({ ...p, themeId: id }))
  }
}
async function doPlay($: Any) {
  if (!R.anim || R.playing) return
  const now = await $.clock.now(); const g = curSeg()
  R.playing = true
  R.partialFrom = R.pausedFrame != null && R.pausedFrame < g.t1 ? R.pausedFrame : null
  R.pausedFrame = null; R.startedAt = now
  schedule($); $.ui.invalidate('ui.render')
}
async function doPause($: Any) {
  if (!R.anim || !R.playing) return
  const now = await $.clock.now()
  R.pausedFrame = Math.round(curFrame(now))
  R.playing = false; R.partialFrom = null
  cancelTimer(); $.ui.invalidate('ui.render')
}
async function doRestart($: Any) {
  if (!R.anim) return
  const now = await $.clock.now()
  R.playing = true; R.partialFrom = null; R.pausedFrame = null; R.startedAt = now
  schedule($); $.ui.invalidate('ui.render')
}
async function doStep($: Any, d: number) {
  if (!R.anim) return
  if (R.playing) await doPause($)
  const g = curSeg()
  R.pausedFrame = Math.max(g.t0, Math.min(g.t1, (R.pausedFrame != null ? R.pausedFrame : g.t0) + d))
  $.ui.invalidate('ui.render')
}
async function doControl($: Any, c: Any) {
  if (!R.sim) return
  const now = await $.clock.now()
  const before = R.sim.state
  if (c.kind === 'event') R.sim.fire(c.value, now)
  else R.sim.setString(c.input, c.value, now)
  applyThemeRequest($)
  if (R.sim.state !== before || !R.playing) {
    R.playing = true; R.partialFrom = null; R.pausedFrame = null; R.startedAt = now
    R.cache.key = ''
  }
  schedule($); $.ui.invalidate('ui.render')
}

// ---------- màu / theme ----------
function presetMap(name: string): Record<string, string> {
  if (!R.anim || name === 'none') return {}
  const out: Record<string, string> = {}
  for (const c of listColors(R.anim)) {
    if (name === 'white') out[c.hex] = '#ffffff'
    else if (name === 'black') out[c.hex] = '#1c1c1e'
    else if (name === 'invert') { const v: number[] = fromHex(c.hex); out[c.hex] = toHex(v.map(x => 1 - x)) }
  }
  return out
}
function lookOf(p: Prefs): Any {
  let theme: Any = null
  const t = p.themeId && R.themes[p.themeId]
  if (t) { theme = {}; for (const r of t.rules || []) if (r.type === 'Color') theme[r.id] = r.value }
  return { colorMap: { ...presetMap(p.preset), ...p.colorMap }, theme }
}
const bgOf = (p: Prefs) => (p.bg === 'transparent' ? null : p.bg)

// ---------- lưu PNG / export ----------
async function savePng($: Any, p: Prefs) {
  if (!R.anim) return
  if (!caps().chrome) { R.msg = 'Lưu PNG cần Google Chrome hoặc Chromium trên máy này.'; $.ui.invalidate('ui.render'); return }
  try {
    const now = await $.clock.now()
    const f = Math.round(curFrame(now) * 100) / 100
    const g = curSeg()
    const size = Math.max(16, Math.min(4096, Math.round(p.size) || 512))
    const dir = p.exportDir || dirname(R.loadedPath)
    const tag = (g.name || 'frame').replace(/[^A-Za-z0-9_>.-]+/g, '_')
    const out = `${dir}/${stem(R.loadedPath)}_${tag}_f${Number.isInteger(f) ? f : f.toFixed(1)}.png`
    const tmp = `/tmp/lottie-lab-${now}.svg`
    await $.fs.write(tmp, frameSvg(R.anim, f, lookOf(p), size, bgOf(p)))
    await $.process.run(['mkdir', '-p', dir])
    const h = Math.round((size * R.anim.h) / R.anim.w)
    const flags = caps().os === 'Darwin' ? [] : ['--no-sandbox']
    const r = await $.process.run([caps().chrome, '--headless=new', '--disable-gpu', '--hide-scrollbars', ...flags, '--default-background-color=00000000', `--window-size=${size},${h}`, `--screenshot=${out}`, 'file://' + tmp], { timeoutMs: 30000 })
    await $.process.run(['rm', '-f', tmp])
    R.msg = (await $.fs.exists(out)) ? `Đã lưu PNG ${size}px, frame ${f}${R.playing ? ' (đang chạy: nên Pause trước để lấy đúng frame)' : ''}: ${out}` : `Lưu PNG thất bại: ${r.stderr.slice(0, 160)}`
  } catch (err: Any) {
    R.msg = 'Lưu PNG lỗi: ' + (err && err.message ? err.message : String(err))
  }
  $.ui.invalidate('ui.render')
}
async function exportFile($: Any, p: Prefs, kind: 'json' | 'lottie') {
  if (!R.anim) return
  try {
    const dir = p.exportDir || dirname(R.loadedPath)
    const look = lookOf(p)
    const baked = bakeColors(R.anim, look, kind === 'lottie')
    const base = stem(R.loadedPath) + '_lab'
    if (kind === 'json') {
      const out = `${dir}/${base}.json`
      await $.fs.write(out, JSON.stringify(baked))
      R.msg = 'Đã export JSON: ' + out
    } else {
      const now = await $.clock.now()
      const tmp = `/tmp/lottie-lab-pack-${now}`
      const man = R.manifest ? JSON.parse(JSON.stringify(R.manifest)) : { version: '2', animations: [{ id: R.animId }] }
      man.generator = 'lottie-lab'
      if (p.themeId && man.animations && man.animations[0] && R.themes[p.themeId]) man.animations[0].initialTheme = p.themeId
      await $.fs.write(`${tmp}/manifest.json`, JSON.stringify(man))
      await $.fs.write(`${tmp}/a/${R.animId}.json`, JSON.stringify(baked))
      const parts = ['manifest.json', 'a']
      if (R.sm && R.smId) { await $.fs.write(`${tmp}/s/${R.smId}.json`, JSON.stringify(R.sm)); parts.push('s') }
      const tids = Object.keys(R.themes)
      for (const t of tids) await $.fs.write(`${tmp}/t/${t}.json`, JSON.stringify(R.themes[t]))
      if (tids.length) parts.push('t')
      const out = `${dir}/${base}.lottie`
      await $.process.run(['mkdir', '-p', dir])
      await $.process.run(['rm', '-f', out])
      const z = await $.process.run(['zip', '-X', '-q', '-r', out, ...parts], { cwd: tmp, timeoutMs: 20000 })
      await $.process.run(['rm', '-rf', tmp])
      const st = await $.fs.stat(out).catch(() => null)
      R.msg = st ? `Đã export .lottie (${st.size} byte): ${out}` : 'Export .lottie thất bại: ' + z.stderr.slice(0, 160)
    }
  } catch (err: Any) {
    R.msg = 'Export lỗi: ' + (err && err.message ? err.message : String(err))
  }
  $.ui.invalidate('ui.render')
}

// ---------- kiểm trên player thật (dotlottie-web, dotlottie-ios, dotlottie-android) ----------
async function runCheck($: Any, which: string) {
  if (!R.anim || R.check.running) return
  const root: string = $.plugin.root
  const dir = `/tmp/lottie-lab-check/${stem(R.loadedPath)}`
  R.check = { running: true, lines: ['Bắt đầu kiểm ' + which + '…'], results: {}, snaps: {}, dir }
  $.ui.invalidate('ui.render')
  try {
    const stream = $.process.spawn({ argv: ['bash', `${root}/check/run.sh`, R.loadedPath, which, dir] })
    for await (const chunk of stream) {
      if (!chunk || !chunk.text) continue
      for (const line of String(chunk.text).split('\n')) {
        if (!line.trim()) continue
        R.check.lines.push(line.trim().slice(0, 160))
        if (R.check.lines.length > 14) R.check.lines.shift()
      }
      $.ui.invalidate('ui.render')
    }
  } catch (err: Any) {
    R.check.lines.push('Lỗi: ' + (err && err.message ? err.message : String(err)))
  }
  for (const pl of PLATFORMS) {
    try {
      R.check.results[pl] = JSON.parse(await $.fs.read(`${dir}/${pl}.json`))
    } catch { /* chưa chạy nền tảng này */ }
    try {
      R.check.snaps[pl] = (await $.fs.read(`${dir}/${pl}-snaps.svg`))
    } catch { /* không có ảnh */ }
  }
  R.check.running = false
  $.ui.invalidate('ui.render')
}
function summarize(r: Any): { ok: boolean; text: string } {
  if (!r) return { ok: false, text: 'chưa chạy' }
  if (r.error) return { ok: false, text: 'lỗi: ' + r.error }
  const pairs = r.pairs || {}
  const ok = pairs.total > 0 && pairs.pass === pairs.total && r.loaded !== false
  const ms = r.ms ? ` · ${r.ms.min}–${r.ms.max} ms` : ''
  const mid = r.mid ? ` · bắn nhanh 2 lệnh: ${r.mid.handled ? 'được xử lý' : 'lệnh sau bị bỏ'}` : ''
  return { ok, text: `${pairs.pass}/${pairs.total} cặp${ms}${mid}` }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'lottie-lab', description: 'Mở panel Lottie Lab: xem, đổi state, màu / theme, lưu PNG, export' })
    void $.ui.open({ id: PANE, title: 'Lottie Lab' })
    return next(e)
  })
  on('command.run', { command: 'lottie-lab' }, async ($, e) => {
    await $.ui.open({ id: PANE, title: 'Lottie Lab' })
    const arg = e.args.trim()
    if (arg) {
      await update($, prefs, (p: Prefs) => ({ ...p, path: arg, dir: dirname(arg) }))
      void loadFile($, arg)
    }
    return { text: arg ? 'Lottie Lab: đang nạp ' + arg : 'Lottie Lab đã mở.' }
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const T: Any = $.ui.resolve(e)
    const { Box, Text, Button, Input, Select } = T
    const Svg = T.Svg
    const p: Prefs = await read($, prefs)
    if (!R.caps && !R.capsBusy) { R.capsBusy = true; void detectCaps($) }
    const cp = caps()
    if (R.filesDir !== p.dir) void refreshFiles($, p.dir)
    if (p.path && R.loadedPath !== p.path && !R.loading) void loadFile($, p.path)
    const set = (patch: Partial<Prefs>) => update($, prefs, (q: Prefs) => ({ ...q, ...patch }))
    // chưa chọn file: lấy file .lottie mới nhất trong thư mục (một lần mỗi phiên)
    if (!p.path && !R.autoPicked && R.filesDir === p.dir && R.files.length > 0) {
      R.autoPicked = true
      const lot = [...R.files].filter((f: Any) => /\.lottie$/i.test(f.name)).sort((x: Any, y: Any) => y.mtime - x.mtime)[0] || R.files[0]
      void set({ path: p.dir + '/' + lot.name })
    }

    // ----- thành phần dùng chung -----
    // Nút chọn: đang chọn thì rõ nét kèm ●, không chọn thì mờ. Không dùng nền màu.
    const Chip = (key: string, label: string, isOn: boolean, onPress: () => void) => (
      <Button key={key} label={(isOn ? '● ' : '') + label} dimColor={!isOn} onPress={onPress} />
    )
    const Act = (key: string, label: string, onPress: () => void) => <Button key={key} label={label} onPress={onPress} />
    const Row = (key: string, kids: Any) => <Box key={key} flexDirection="row" flexWrap="wrap" gap={1}>{kids}</Box>
    const Group = (key: string, title: string, kids: Any) => (
      <Box key={key} flexDirection="column" borderStyle="round" borderColor="gray" paddingX={1} gap={0}>
        <Text bold dimColor>{title}</Text>
        {kids}
      </Box>
    )
    const Toggle = (key: string, label: string) => (
      <Button key={'tg:' + key} dimColor label={(R.ui[key] ? '▾ ' : '▸ ') + label} onPress={() => { R.ui[key] = !R.ui[key]; $.ui.invalidate('ui.render') }} />
    )

    // ----- nhóm File -----
    const recent: Any[] = [...R.files].sort((x: Any, y: Any) => y.mtime - x.mtime).slice(0, 10)
    const fileGroup = Group('g-file', 'File', (
      <Box flexDirection="column" gap={0}>
        {Row('file-actions', [...(cp.osascript ? [Act('add', '➕ Thêm file…', () => { void pickFile($, p) })] : []), Act('refresh', '🔄 Làm mới', () => { void refreshFiles($, p.dir) })])}
        {recent.length > 0
          ? Row('file-list', recent.map((f: Any) => Chip('f:' + f.name, f.name, p.path === p.dir + '/' + f.name, () => { void set({ path: p.dir + '/' + f.name }) })))
          : <Text dimColor>{cp.osascript ? 'Chưa thấy file .lottie / .json trong thư mục. Bấm ➕ để chọn.' : 'Chưa thấy file .lottie / .json trong thư mục. Mở "Thư mục / dán đường dẫn" bên dưới.'}</Text>}
        {Toggle('paths', 'Thư mục / dán đường dẫn')}
        {R.ui.paths ? (
          <Box flexDirection="column">
            <Input key="dir" label="Thư mục" value={p.dir} placeholder="/đường/dẫn/thư/mục" onSubmit={(v: string) => { void set({ dir: v.trim() }) }} />
            <Input key="pastepath" label="Đường dẫn file" placeholder="dán rồi Enter" onSubmit={(v: string) => { const t = v.trim(); if (t) void set({ path: t, dir: dirname(t) }) }} />
          </Box>
        ) : null}
        {R.msg && !R.anim ? <Text>{R.msg}</Text> : null}
      </Box>
    ))
    if (R.loading) return <Box flexDirection="column" gap={1}><Text bold>Lottie Lab</Text>{fileGroup}<Text dimColor>Đang nạp…</Text></Box>
    if (!R.anim) {
      return (
        <Box flexDirection="column" gap={1}>
          <Text bold>Lottie Lab</Text>
          {fileGroup}
          {R.error ? <Text color="red">{R.error}</Text> : <Text dimColor>Chọn một file để xem.</Text>}
        </Box>
      )
    }

    const anim = R.anim
    const look = lookOf(p)
    const g = curSeg()
    const now = await $.clock.now()
    const colors = listColors(anim)
    const warns = lint(anim)
    const frameNow = Math.round(curFrame(now))
    const loopNow = isLoop(g)
    // SVG hiển thị: tạm dừng thì frame tĩnh đúng frame đó, đang chạy thì SVG động
    const sig = [R.loadedPath, R.mode, g.name, R.playing, R.pausedFrame, R.partialFrom, R.startedAt, loopNow, p.bg, p.themeId, p.preset, JSON.stringify(p.colorMap)].join('|')
    if (R.cache.key !== sig) {
      R.cache.key = sig
      R.cache.svg = R.playing
        ? smilSvg(anim, R.partialFrom != null ? R.partialFrom : g.t0, g.t1, loopNow, look, 240, bgOf(p))
        : frameSvg(anim, R.pausedFrame != null ? R.pausedFrame : g.t0, look, 240, bgOf(p))
    }

    // ----- nhóm Xem trước -----
    const previewGroup = Group('g-preview', 'Xem trước', (
      <Box flexDirection="column" gap={0}>
        {Svg ? <Svg key="preview" source={R.cache.svg} alt={'Xem trước ' + basename(R.loadedPath)} width={240} /> : <Text dimColor>Bề mặt này không vẽ được SVG.</Text>}
        <Text dimColor>{R.playing ? '▶' : '⏸'} {g.name} · {g.t0}–{g.t1} · {loopNow ? 'lặp' : '1 lần'} · frame {frameNow} ({sec(frameNow)}){R.playing ? ' ≈' : ''}</Text>
        {Row('transport', [
          Chip('play', '▶ Play', R.playing, () => { void doPlay($) }),
          Chip('pause', '⏸ Pause', !R.playing, () => { void doPause($) }),
          Chip('loop', '🔁 Loop', R.loopOn, () => { R.loopOn = !R.loopOn; void doRestart($) }),
          Act('restart', '⏮', () => { void doRestart($) }),
          Act('prev', '◀ −1', () => { void doStep($, -1) }),
          Act('next', '+1 ▶', () => { void doStep($, 1) }),
          ...(cp.chrome ? [Act('png', '💾 PNG', () => { void savePng($, p) })] : []),
        ])}
      </Box>
    ))

    // ----- nhóm State -----
    const controls: Any[] = R.sim ? R.sim.controls() : []
    const stateKids: Any[] = []
    if (R.sim) {
      stateKids.push(Row('mode', [
        Chip('mode-sm', 'State machine', R.mode === 'sm', () => { R.mode = 'sm'; R.cache.key = ''; void doRestart($) }),
        Chip('mode-free', 'Marker', R.mode === 'free', () => { R.mode = 'free'; R.cache.key = ''; void doRestart($) }),
      ]))
    }
    if (R.mode === 'sm' && R.sim) {
      stateKids.push(Row('states', controls.map((c: Any) => Chip('c:' + c.input + ':' + c.value, c.value, R.sim.state === c.value, () => { void doControl($, c) }))))
      stateKids.push(<Text key="hist" dimColor>{R.sim.state.includes('>') ? '⏳ ' : ''}{R.sim.log.slice(-5).join(' → ')}</Text>)
    } else {
      const ms: Any[] = anim.markers || []
      if (ms.length > 0 && ms.length <= 8) {
        stateKids.push(Row('markers', ms.map((m: Any) => Chip('m:' + m.cm, m.cm, R.marker === m.cm, () => { R.marker = m.cm; R.cache.key = ''; void doRestart($) }))))
      } else if (ms.length > 8) {
        stateKids.push(<Select key="marker" label="Marker" options={ms.map((m: Any) => ({ value: m.cm, label: `${m.cm} (${m.tm}–${m.tm + m.dr})` }))} value={R.marker} onSelect={(v: string) => { R.marker = v; R.cache.key = ''; void doRestart($) }} />)
      } else {
        stateKids.push(<Text key="nomarker" dimColor>File không có marker: phát toàn bộ timeline.</Text>)
      }
    }
    const stateGroup = Group('g-state', R.sim ? 'State' : 'Đoạn (marker)', <Box flexDirection="column" gap={0}>{stateKids}</Box>)

    // ----- nhóm Màu / theme -----
    const themeIds = Object.keys(R.themes)
    const colorKids: Any[] = [
      Row('bg', [<Text key="bg-t" dimColor>Nền</Text>,
        Chip('bg:#ffffff', 'Trắng', p.bg === '#ffffff', () => { void set({ bg: '#ffffff' }) }),
        Chip('bg:#1c1c1e', 'Đen', p.bg === '#1c1c1e', () => { void set({ bg: '#1c1c1e' }) }),
        Chip('bg:#808080', 'Xám', p.bg === '#808080', () => { void set({ bg: '#808080' }) }),
        Chip('bg:transparent', 'Trong suốt', p.bg === 'transparent', () => { void set({ bg: 'transparent' }) })]),
      Row('preset', [<Text key="pre-t" dimColor>Màu</Text>,
        Chip('pre:none', 'Gốc', p.preset === 'none', () => { void set({ preset: 'none' }) }),
        Chip('pre:white', 'Trắng', p.preset === 'white', () => { void set({ preset: 'white' }) }),
        Chip('pre:black', 'Đen', p.preset === 'black', () => { void set({ preset: 'black' }) }),
        Chip('pre:invert', 'Đảo', p.preset === 'invert', () => { void set({ preset: 'invert' }) })]),
    ]
    if (themeIds.length > 0) {
      colorKids.push(Row('theme', [<Text key="th-t" dimColor>Theme</Text>,
        Chip('th:', 'Không', p.themeId === '', () => { void set({ themeId: '' }) }),
        ...themeIds.map(t => Chip('th:' + t, t, p.themeId === t, () => { void set({ themeId: t }) }))]))
    }
    colorKids.push(Toggle('colors', `Chỉnh từng màu (${colors.length})`))
    if (R.ui.colors) {
      colors.slice(0, 12).forEach((c: Any) => {
        const eff = (look.colorMap && look.colorMap[c.hex]) || c.hex
        colorKids.push(
          <Box key={'row:' + c.hex} flexDirection="row" gap={1}>
            <Text backgroundColor={eff}>{'    '}</Text>
            <Text dimColor>{c.hex} ×{c.uses}{c.slot ? ' · ' + c.slot : ''}</Text>
            <Input key={'col:' + c.hex} placeholder="#rrggbb" value={p.colorMap[c.hex] || ''} onSubmit={(v: string) => {
              const t = v.trim()
              const next = { ...p.colorMap }
              if (/^#?[0-9a-f]{6}$/i.test(t)) next[c.hex] = ('#' + t.replace('#', '')).toLowerCase()
              else delete next[c.hex]
              void set({ colorMap: next })
            }} />
          </Box>,
        )
      })
    }
    const colorGroup = Group('g-color', 'Màu và nền', <Box flexDirection="column" gap={0}>{colorKids}</Box>)

    // ----- nhóm Kiểm tương thích -----
    const lintGroup = Group('g-lint', 'Tương thích', (
      <Box flexDirection="column" gap={0}>
        {Toggle('warns', warns.length > 0 ? `⚠ ${warns.length} cảnh báo` : '✔ Qua quét Web / Android / iOS')}
        {R.ui.warns ? warns.map((w: string, i: number) => <Text key={'w' + i} dimColor>• {w}</Text>) : null}
      </Box>
    ))

    // ----- nhóm Lưu / Export -----
    const exportGroup = Group('g-export', 'Export', (
      <Box flexDirection="column" gap={0}>
        {Row('export', [Act('ex-json', '⬇ .json', () => { void exportFile($, p, 'json') }), ...(cp.zip ? [Act('ex-lottie', '⬇ .lottie', () => { void exportFile($, p, 'lottie') })] : [])])}
        {Toggle('save', 'Thư mục lưu, cỡ PNG')}
        {R.ui.save ? (
          <Box flexDirection="column">
            <Input key="exdir" label="Thư mục" value={p.exportDir} placeholder={dirname(R.loadedPath)} onSubmit={(v: string) => { void set({ exportDir: v.trim() }) }} />
            <Input key="pngsize" label="Cỡ PNG (px)" value={String(p.size)} onSubmit={(v: string) => { const n = parseInt(v, 10); if (n > 0) void set({ size: Math.min(4096, n) }) }} />
          </Box>
        ) : null}
        {R.msg ? <Text dimColor>{R.msg}</Text> : null}
      </Box>
    ))

    // ----- nhóm Kiểm trên player thật -----
    const checkKids: Any[] = [
      Row('check-actions', [
        Act('chk-all', R.check.running ? '⏳ Đang kiểm…' : '▶ Kiểm cả 3', () => { void runCheck($, 'all') }),
        Act('chk-web', 'web', () => { void runCheck($, 'web') }),
        Act('chk-ios', 'iOS', () => { void runCheck($, 'ios') }),
        Act('chk-android', 'Android', () => { void runCheck($, 'android') }),
      ]),
    ]
    if (!R.sim) checkKids.push(<Text key="nosm" dimColor>Không có state machine: chỉ kiểm nạp và vẽ.</Text>)
    for (const pl of PLATFORMS) {
      const res = R.check.results[pl]
      if (!res) continue
      const sm = summarize(res)
      checkKids.push(
        <Box key={'res:' + pl} flexDirection="column" gap={0}>
          <Text color={sm.ok ? 'green' : 'red'}>{sm.ok ? '✔' : '✘'} {pl === 'web' ? 'web' : pl === 'ios' ? 'iOS' : 'Android'} <Text dimColor>{sm.text}</Text></Text>
          {Svg && R.check.snaps[pl] ? <Svg key={'snap:' + pl} source={R.check.snaps[pl]} alt={'Ảnh các state trên ' + pl} width={330} /> : null}
        </Box>,
      )
    }
    if (R.check.running && R.check.lines.length > 0) checkKids.push(<Text key="chk-log" dimColor>{R.check.lines.slice(-3).join('\n')}</Text>)
    const checkGroup = Group('g-check', 'Kiểm trên player thật (dotlottie)', <Box flexDirection="column" gap={0}>{checkKids}</Box>)

    return (
      <Box flexDirection="column" gap={1}>
        <Box flexDirection="row" gap={1}>
          <Text bold>Lottie Lab</Text>
          <Text dimColor>{basename(R.loadedPath)} · {anim.w}×{anim.h} · {fr()} fps · {(anim.markers || []).length} marker{R.sim ? ' · ' + Object.keys(R.sim.states).length + ' state' : ''}</Text>
        </Box>
        {fileGroup}
        {previewGroup}
        {stateGroup}
        {colorGroup}
        {exportGroup}
        {lintGroup}
        {cp.check ? checkGroup : null}
      </Box>
    )
  })
}
