// @ts-nocheck: toàn phép tính số, đã kiểm khớp lottie-web trên 340 frame (engine_test.mjs); kiểu chặt chỉ làm ồn
// engine.ts: Lottie (tập tính năng chung) -> SVG tĩnh hoặc SVG động SMIL, mô phỏng state machine dotLottie,
// màu / theme, quét tương thích. Thuần TypeScript, không import, không DOM; chạy được trong Node để kiểm.
// Chỉ dùng cú pháp TS xoá được (không enum, không namespace).

export type Any = any
type Mat = [number, number, number, number, number, number]
type Seg = [number[], number[], number[], number[]] // p0, c1, c2, p1
export type Elem = {
  key: string
  d: string
  fill: string // 'none' hoặc rgb(...)
  fo: number
  stroke: string
  sw: number
  so: number
  lc: string
  lj: string
  op: number
  da: string
  doff: number
  rule: string
}

// ---------- easing + đánh giá thuộc tính ----------
function bez(x1: number, y1: number, x2: number, y2: number, x: number): number {
  if (x <= 0) return 0
  if (x >= 1) return 1
  if (x1 === y1 && x2 === y2) return x
  let lo = 0, hi = 1, t = x
  for (let i = 0; i < 26; i++) {
    t = (lo + hi) / 2
    const cx = 3 * (1 - t) * (1 - t) * t * x1 + 3 * (1 - t) * t * t * x2 + t * t * t
    if (cx < x) lo = t
    else hi = t
  }
  return 3 * (1 - t) * (1 - t) * t * y1 + 3 * (1 - t) * t * t * y2 + t * t * t
}
const isPath = (s: Any) => s && typeof s[0] === 'object' && s[0] !== null && !Array.isArray(s[0]) && 'v' in s[0]
function lerpV(a: number[][], b: number[][], k: number) {
  return a.map((p, i) => [p[0] + (b[i][0] - p[0]) * k, p[1] + (b[i][1] - p[1]) * k])
}
export function evalProp(p: Any, t: number): Any {
  if (!p) return 0
  if (p.a !== 1) return p.k
  const ks = p.k, n = ks.length
  if (t <= ks[0].t) return ks[0].s
  if (t >= ks[n - 1].t) return ks[n - 1].s
  let i = 0
  while (i < n - 1 && t >= ks[i + 1].t) i++
  const A = ks[i], B = ks[i + 1]
  if (A.h === 1) return A.s
  const x = (t - A.t) / (B.t - A.t)
  const sA = A.s, sB = B.s ?? A.e
  const o = A.o || { x: [0], y: [0] }, ii = A.i || { x: [1], y: [1] }
  const ez = (j: number) =>
    bez(o.x[j] ?? o.x[0], o.y[j] ?? o.y[0], ii.x[j] ?? ii.x[0], ii.y[j] ?? ii.y[0], x)
  if (isPath(sA)) {
    const k = ez(0), a = sA[0], b = sB[0]
    if (a.v.length !== b.v.length) return [a]
    return [{ c: a.c, v: lerpV(a.v, b.v, k), i: lerpV(a.i, b.i, k), o: lerpV(a.o, b.o, k) }]
  }
  return sA.map((v: number, j: number) => v + (sB[j] - v) * ez(j))
}
const num = (p: Any, t: number): number => {
  const v = evalProp(p, t)
  return Array.isArray(v) ? v[0] : v
}
const vec = (p: Any, t: number, d: number[]): number[] => {
  if (!p) return d
  const v = evalProp(p, t)
  return Array.isArray(v) ? v : [v, v]
}
const pathAt = (p: Any, t: number): Any => {
  const v = evalProp(p, t)
  return Array.isArray(v) ? v[0] : v
}

// ---------- màu ----------
export const toHex = (c: number[]) =>
  '#' + [0, 1, 2].map(i => Math.round(Math.max(0, Math.min(1, c[i])) * 255).toString(16).padStart(2, '0')).join('')
export const fromHex = (h: string): number[] => {
  const m = /^#?([0-9a-f]{6})$/i.exec(h.trim())
  if (!m) return [0, 0, 0]
  const n = parseInt(m[1], 16)
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}
export type Look = { colorMap?: Record<string, string>; theme?: Record<string, number[]> | null }
function colorAt(p: Any, t: number, look: Look): { hex: string; a: number } {
  let c: number[]
  if (p && p.sid && look.theme && look.theme[p.sid]) c = look.theme[p.sid]
  else c = evalProp(p, t)
  const hex = toHex(c)
  const mapped = look.colorMap && look.colorMap[hex]
  return { hex: mapped || hex, a: c.length > 3 ? c[3] : 1 }
}

// ---------- hình học ----------
const mul = (m: Mat, n: Mat): Mat => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
]
const ID: Mat = [1, 0, 0, 1, 0, 0]
const ap = (m: Mat, p: number[]) => [m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5]]
function trMat(tr: Any, t: number): { m: Mat; o: number } {
  if (!tr) return { m: ID, o: 1 }
  const p = vec(tr.p, t, [0, 0]), a = vec(tr.a, t, [0, 0]), s = vec(tr.s, t, [100, 100])
  const r = ((tr.r ? num(tr.r, t) : 0) * Math.PI) / 180
  const o = tr.o ? num(tr.o, t) / 100 : 1
  const cs = Math.cos(r), sn = Math.sin(r)
  let m: Mat = [1, 0, 0, 1, p[0], p[1]]
  m = mul(m, [cs, sn, -sn, cs, 0, 0])
  m = mul(m, [s[0] / 100, 0, 0, s[1] / 100, 0, 0])
  m = mul(m, [1, 0, 0, 1, -a[0], -a[1]])
  return { m, o }
}
const K = 0.5522847498
function lineSeg(a: number[], b: number[]): Seg {
  return [a, [a[0] + (b[0] - a[0]) / 3, a[1] + (b[1] - a[1]) / 3], [a[0] + ((b[0] - a[0]) * 2) / 3, a[1] + ((b[1] - a[1]) * 2) / 3], b]
}
function rectSegs(cx: number, cy: number, w: number, h: number, r0: number): Seg[] {
  const x0 = cx - w / 2, y0 = cy - h / 2, x1 = cx + w / 2, y1 = cy + h / 2
  const r = Math.max(0, Math.min(r0, w / 2, h / 2)), k = r * K
  return [
    lineSeg([x0 + r, y0], [x1 - r, y0]),
    [[x1 - r, y0], [x1 - r + k, y0], [x1, y0 + r - k], [x1, y0 + r]],
    lineSeg([x1, y0 + r], [x1, y1 - r]),
    [[x1, y1 - r], [x1, y1 - r + k], [x1 - r + k, y1], [x1 - r, y1]],
    lineSeg([x1 - r, y1], [x0 + r, y1]),
    [[x0 + r, y1], [x0 + r - k, y1], [x0, y1 - r + k], [x0, y1 - r]],
    lineSeg([x0, y1 - r], [x0, y0 + r]),
    [[x0, y0 + r], [x0, y0 + r - k], [x0 + r - k, y0], [x0 + r, y0]],
  ]
}
function ellipseSegs(cx: number, cy: number, w: number, h: number): Seg[] {
  const rx = w / 2, ry = h / 2, kx = rx * K, ky = ry * K
  return [
    [[cx, cy - ry], [cx + kx, cy - ry], [cx + rx, cy - ky], [cx + rx, cy]],
    [[cx + rx, cy], [cx + rx, cy + ky], [cx + kx, cy + ry], [cx, cy + ry]],
    [[cx, cy + ry], [cx - kx, cy + ry], [cx - rx, cy + ky], [cx - rx, cy]],
    [[cx - rx, cy], [cx - rx, cy - ky], [cx - kx, cy - ry], [cx, cy - ry]],
  ]
}
function bezierSegs(pa: Any): { segs: Seg[]; closed: boolean } {
  const v: number[][] = pa.v, i: number[][] = pa.i, o: number[][] = pa.o, n = v.length, segs: Seg[] = []
  for (let k = 0; k < n - 1; k++) {
    segs.push([v[k], [v[k][0] + o[k][0], v[k][1] + o[k][1]], [v[k + 1][0] + i[k + 1][0], v[k + 1][1] + i[k + 1][1]], v[k + 1]])
  }
  if (pa.c && n > 1) {
    segs.push([v[n - 1], [v[n - 1][0] + o[n - 1][0], v[n - 1][1] + o[n - 1][1]], [v[0][0] + i[0][0], v[0][1] + i[0][1]], v[0]])
  }
  return { segs, closed: !!pa.c }
}
const f2 = (x: number) => String(Math.round(x * 1000) / 1000)
function dOf(segs: Seg[], closed: boolean): string {
  if (!segs.length) return 'M0 0'
  let d = 'M' + f2(segs[0][0][0]) + ' ' + f2(segs[0][0][1])
  for (const s of segs) d += 'C' + f2(s[1][0]) + ' ' + f2(s[1][1]) + ' ' + f2(s[2][0]) + ' ' + f2(s[2][1]) + ' ' + f2(s[3][0]) + ' ' + f2(s[3][1])
  return closed ? d + 'Z' : d
}
function lengthOf(segs: Seg[]): number {
  let L = 0
  for (const s of segs) {
    let px = s[0][0], py = s[0][1]
    for (let j = 1; j <= 16; j++) {
      const t = j / 16, u = 1 - t
      const x = u * u * u * s[0][0] + 3 * u * u * t * s[1][0] + 3 * u * t * t * s[2][0] + t * t * t * s[3][0]
      const y = u * u * u * s[0][1] + 3 * u * u * t * s[1][1] + 3 * u * t * t * s[2][1] + t * t * t * s[3][1]
      L += Math.hypot(x - px, y - py)
      px = x
      py = y
    }
  }
  return L
}

// ---------- dựng danh sách phần tử của một frame ----------
type Geo = { segs: Seg[]; closed: boolean; idx: number }
const CAP = ['butt', 'butt', 'round', 'square']
const JOIN = ['miter', 'miter', 'round', 'bevel']
function groupElems(items: Any[], t: number, m: Mat, op: number, look: Look, key: string, out: Elem[]) {
  const tr = items.find(x => x.ty === 'tr')
  const T = trMat(tr, t)
  const M = mul(m, T.m), O = op * T.o
  const scale = Math.sqrt(Math.abs(M[0] * M[3] - M[1] * M[2]))
  const geo: Geo[] = []
  const blocks: Elem[][] = []
  items.forEach((it: Any, idx: number) => {
    const k = key + '/' + idx
    if (it.ty === 'rc' || it.ty === 'el' || it.ty === 'sh') {
      let segs: Seg[], closed = true
      if (it.ty === 'rc') {
        const p = vec(it.p, t, [0, 0]), s = vec(it.s, t, [0, 0])
        segs = rectSegs(p[0], p[1], s[0], s[1], it.r ? num(it.r, t) : 0)
      } else if (it.ty === 'el') {
        const p = vec(it.p, t, [0, 0]), s = vec(it.s, t, [0, 0])
        segs = ellipseSegs(p[0], p[1], s[0], s[1])
      } else {
        const b = bezierSegs(pathAt(it.ks, t))
        segs = b.segs
        closed = b.closed
      }
      geo.push({ segs: segs.map(s => s.map(p => ap(M, p)) as Seg), closed, idx })
    } else if (it.ty === 'fl' || it.ty === 'st') {
      const trim = items.slice(0, idx).find((x: Any) => x.ty === 'tm')
      const block: Elem[] = []
      geo.forEach((g, gi) => {
        const c = colorAt(it.c, t, look)
        const rgb = (h: string) => { const v = fromHex(h); return 'rgb(' + Math.round(v[0] * 255) + ',' + Math.round(v[1] * 255) + ',' + Math.round(v[2] * 255) + ')' }
        const base: Elem = { key: k + '/' + gi, d: dOf(g.segs, g.closed), fill: 'none', fo: 1, stroke: 'none', sw: 0, so: 1, lc: 'butt', lj: 'miter', op: 1, da: '', doff: 0, rule: 'nonzero' }
        const lop = it.o ? num(it.o, t) / 100 : 1
        if (it.ty === 'fl') {
          base.fill = rgb(c.hex)
          base.fo = lop * c.a
          base.rule = it.r === 2 ? 'evenodd' : 'nonzero'
          base.op = O
        } else {
          const w = num(it.w, t) * scale
          base.stroke = rgb(c.hex)
          base.so = lop * c.a
          base.sw = Math.max(0, w)
          base.lc = CAP[it.lc || 2]
          base.lj = JOIN[it.lj || 2]
          base.op = O
          if (w <= 0.0001) base.op = 0
          if (trim) {
            const s = num(trim.s, t) / 100, e = num(trim.e, t) / 100, off = (trim.o ? num(trim.o, t) : 0) / 360
            let a = Math.min(s, e) + off, b = Math.max(s, e) + off
            const L = lengthOf(g.segs)
            if (b - a >= 0.9999) { base.da = '' }
            else {
              a = Math.max(0, Math.min(1, a)); b = Math.max(0, Math.min(1, b))
              const vis = (b - a) * L
              if (vis < 0.0005) base.op = 0
              base.da = f2(Math.max(vis, 0.001)) + ' ' + f2(L * 2 + 1)
              base.doff = -a * L
            }
          }
        }
        block.push(base)
      })
      blocks.push(block)
    } else if (it.ty === 'gr') {
      const sub: Elem[] = []
      groupElems(it.it, t, M, O, look, k, sub)
      blocks.push(sub)
    }
  })
  // mục đầu mảng nằm trên cùng: vẽ ngược
  for (let b = blocks.length - 1; b >= 0; b--) for (const e of blocks[b]) out.push(e)
}
export function frameElems(anim: Any, t: number, look: Look): Elem[] {
  const out: Elem[] = []
  const layers: Any[] = anim.layers || []
  for (let li = layers.length - 1; li >= 0; li--) {
    const L = layers[li]
    if (L.ty !== 4) continue
    if (L.ip != null && (t < L.ip || t >= L.op)) continue
    const T = trMat(L.ks, t)
    const lo = L.ks && L.ks.o ? num(L.ks.o, t) / 100 : 1
    const tmp: Elem[] = []
    groupElems([...(L.shapes || []), { ty: 'tr' }], t, T.m, T.o * (L.ks && L.ks.o ? 1 : 1) * 1, look, 'L' + li, tmp)
    // opacity của layer: nhân vào từng phần tử
    for (const e of tmp) { e.op *= L.ks && L.ks.o ? lo : 1; out.push(e) }
  }
  return out
}
const el2 = (e: Elem, over?: Record<string, string>) => {
  const a: Record<string, string> = {
    d: e.d, fill: e.fill, 'fill-opacity': String(f2(e.fo)), stroke: e.stroke, 'stroke-width': String(f2(e.sw)),
    'stroke-opacity': String(f2(e.so)), 'stroke-linecap': e.lc, 'stroke-linejoin': e.lj, opacity: String(f2(e.op)),
    'stroke-dasharray': e.da || 'none', 'stroke-dashoffset': String(f2(e.doff)), 'fill-rule': e.rule,
  }
  return a
}
function head(anim: Any, size: number, bg: string | null) {
  const w = anim.w, h = anim.h, sz = size || 220
  const hh = Math.round((sz * h) / w)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${sz}" height="${hh}">` +
    (bg ? `<rect width="${w}" height="${h}" fill="${bg}"/>` : '')
}
export function frameSvg(anim: Any, t: number, look: Look, size: number, bg: string | null): string {
  let s = head(anim, size, bg)
  for (const e of frameElems(anim, t, look)) {
    const a = el2(e)
    s += '<path ' + Object.keys(a).map(k => k + '="' + a[k] + '"').join(' ') + '/>'
  }
  return s + '</svg>'
}
// SVG động: mỗi frame lấy mẫu, thuộc tính đổi giá trị thành <animate values=...>
export function smilSvg(anim: Any, t0: number, t1: number, loop: boolean, look: Look, size: number, bg: string | null): string {
  const fr = anim.fr || 60
  const frames: number[] = []
  for (let f = Math.ceil(t0); f <= t1; f++) frames.push(f)
  if (frames.length < 2) frames.push(t1 + 0.01)
  const per = frames.map(f => frameElems(anim, f, look))
  const n = per[0].length
  if (per.some(p => p.length !== n)) return frameSvg(anim, t0, look, size, bg)
  const dur = Math.max(0.05, (t1 - t0) / fr)
  const rep = loop ? 'indefinite' : '1'
  let s = head(anim, size, bg)
  for (let i = 0; i < n; i++) {
    const attrs = per.map(p => el2(p[i]))
    let body = ''
    let tagAttrs = ''
    for (const k of Object.keys(attrs[0])) {
      const vals = attrs.map(a => a[k])
      if (vals.every(v => v === vals[0])) { tagAttrs += ' ' + k + '="' + vals[0] + '"'; continue }
      tagAttrs += ' ' + k + '="' + vals[0] + '"'
      let calc = 'linear'
      if (k === 'd' && vals.some(v => (v.match(/C/g) || []).length !== (vals[0].match(/C/g) || []).length)) calc = 'discrete'
      if (k === 'stroke-dasharray' && vals.some(v => v === 'none')) calc = 'discrete'
      body += `<animate attributeName="${k}" dur="${dur}s" begin="0s" repeatCount="${rep}" fill="freeze" calcMode="${calc}" values="${vals.join(';')}"/>`
    }
    s += '<path' + tagAttrs + '>' + body + '</path>'
  }
  return s + '</svg>'
}

// ---------- màu trong file ----------
export type ColorUse = { hex: string; uses: number; slot: string | null }
export function listColors(anim: Any): ColorUse[] {
  const map = new Map<string, ColorUse>()
  const add = (c: number[], slot: string | null) => {
    const hex = toHex(c)
    const u = map.get(hex) || { hex, uses: 0, slot }
    u.uses++
    if (slot) u.slot = slot
    map.set(hex, u)
  }
  const walk = (o: Any) => {
    if (Array.isArray(o)) { o.forEach(walk); return }
    if (o && typeof o === 'object') {
      if ((o.ty === 'fl' || o.ty === 'st') && o.c) {
        const slot = o.c.sid || null
        if (o.c.a === 1) o.c.k.forEach((k: Any) => k.s && add(k.s, slot))
        else add(o.c.k, slot)
      }
      for (const k of Object.keys(o)) walk(o[k])
    }
  }
  walk(anim.layers)
  return [...map.values()].sort((a, b) => b.uses - a.uses)
}
// Ghi màu đã chỉnh (và theme) vào JSON, để export
export function bakeColors(anim: Any, look: Look, keepSlots: boolean): Any {
  const copy = JSON.parse(JSON.stringify(anim))
  const rep = (c: number[], sid: string | null) => {
    let v = c
    if (sid && look.theme && look.theme[sid]) v = look.theme[sid]
    const hex = toHex(v), m = look.colorMap && look.colorMap[hex]
    if (m) { const n = fromHex(m); return [n[0], n[1], n[2], v.length > 3 ? v[3] : 1] }
    return v
  }
  const walk = (o: Any) => {
    if (Array.isArray(o)) { o.forEach(walk); return }
    if (o && typeof o === 'object') {
      if ((o.ty === 'fl' || o.ty === 'st') && o.c) {
        const sid = o.c.sid || null
        if (o.c.a === 1) o.c.k.forEach((k: Any) => { if (k.s) k.s = rep(k.s, sid) })
        else o.c.k = rep(o.c.k, sid)
        if (sid && !keepSlots) delete o.c.sid
      }
      for (const k of Object.keys(o)) walk(o[k])
    }
  }
  walk(copy.layers)
  return copy
}

// ---------- state machine ----------
export type Control = { kind: 'event' | 'string'; input: string; value: string }
export class Sim {
  anim: Any
  sm: Any
  states: Record<string, Any> = {}
  inputs: Record<string, Any> = {}
  events: Set<string> = new Set()
  state = ''
  enteredAt = 0
  log: string[] = []
  themeRequest: string | null = null
  constructor(anim: Any, sm: Any, now: number) {
    this.anim = anim
    this.sm = sm
    for (const s of sm.states || []) this.states[s.name] = s
    for (const i of sm.inputs || []) this.inputs[i.name] = i.type === 'Event' ? null : i.value
    this.enter(sm.initial, now)
  }
  marker(name: string | undefined): { t0: number; t1: number } {
    const m = (this.anim.markers || []).find((x: Any) => x.cm === name)
    if (m) return { t0: m.tm, t1: m.tm + m.dr }
    return { t0: this.anim.ip || 0, t1: this.anim.op || 1 }
  }
  seg() {
    const s = this.states[this.state] || {}
    return { ...this.marker(s.segment), loop: !!s.loop, name: this.state }
  }
  durationMs(): number {
    const g = this.seg()
    return ((g.t1 - g.t0) / (this.anim.fr || 60)) * 1000
  }
  private act(list: Any[] | undefined) {
    for (const a of list || []) {
      if (a.type === 'SetTheme') this.themeRequest = a.value
      if (a.type === 'Fire') this.events.add(a.inputName)
      if (a.type === 'SetString' || a.type === 'SetNumeric' || a.type === 'SetBoolean') this.inputs[a.inputName] = a.value
    }
  }
  private enter(name: string, now: number) {
    const prev = this.states[this.state]
    if (prev) this.act(prev.exitActions)
    this.state = name
    this.enteredAt = now
    this.log.push(name)
    if (this.log.length > 60) this.log.shift()
    this.act((this.states[name] || {}).entryActions)
  }
  private guard(g: Any): boolean {
    if (g.type === 'Event') return this.events.has(g.inputName)
    const v = this.inputs[g.inputName]
    const c = g.compareTo
    switch (g.conditionType) {
      case 'Equal': return v === c
      case 'NotEqual': return v !== c
      case 'GreaterThan': return v > c
      case 'GreaterThanOrEqual': return v >= c
      case 'LessThan': return v < c
      case 'LessThanOrEqual': return v <= c
    }
    return false
  }
  private evaluate(now: number) {
    for (let guard = 0; guard < 8; guard++) {
      const st = this.states[this.state]
      const hit = ((st && st.transitions) || []).find((t: Any) => (t.guards || []).every((g: Any) => this.guard(g)))
      if (!hit) break
      this.enter(hit.toState, now)
    }
    this.events.clear()
  }
  fire(name: string, now: number) {
    this.events.add(name)
    this.evaluate(now)
  }
  setString(key: string, value: string, now: number) {
    this.inputs[key] = value
    this.evaluate(now)
  }
  // gọi khi hết đoạn không lặp: OnComplete
  complete(now: number) {
    const st = this.states[this.state]
    if (!st || st.loop) return
    for (const it of this.sm.interactions || []) {
      if (it.type === 'OnComplete' && it.stateName === this.state) this.act(it.actions)
    }
    this.evaluate(now)
  }
  controls(): Control[] {
    const out: Control[] = []
    const seen = new Set<string>()
    for (const i of this.sm.inputs || []) {
      if (i.type === 'Event' && !String(i.name).startsWith('_')) out.push({ kind: 'event', input: i.name, value: i.name })
    }
    for (const s of this.sm.states || []) for (const t of s.transitions || []) for (const g of t.guards || []) {
      if (g.type === 'String' && g.conditionType === 'Equal' && typeof g.compareTo === 'string') {
        const k = g.inputName + '=' + g.compareTo
        if (!seen.has(k)) { seen.add(k); out.push({ kind: 'string', input: g.inputName, value: g.compareTo }) }
      }
    }
    return out
  }
}

// ---------- quét tương thích (bản rút gọn của compat_lint.py) ----------
export function lint(anim: Any): string[] {
  const w: string[] = []
  if (anim.w % 8 || anim.h % 8) w.push(`Canvas ${anim.w}×${anim.h} không là bội số của 8: lottie-android làm tròn bounds (lệch ~1,6% với 12×12)`)
  const fk = new Set<number>()
  const walk = (o: Any) => {
    if (Array.isArray(o)) { o.forEach(walk); return }
    if (o && typeof o === 'object') {
      if (o.a === 1 && Array.isArray(o.k)) o.k.forEach((k: Any) => k && typeof k.t === 'number' && fk.add(k.t))
      for (const k of Object.keys(o)) walk(o[k])
    }
  }
  walk(anim.layers)
  const on = (anim.markers || []).filter((m: Any) => fk.has(m.tm)).map((m: Any) => m.cm)
  if (on.length) w.push(`${on.length}/${(anim.markers || []).length} marker bắt đầu đúng tại keyframe (lottie-android có thể trống 1 frame): đặt tm = keyframe đầu + 1`)
  const bad = (msg: string) => { if (!w.includes(msg)) w.push(msg) }
  const scan = (items: Any[]) => {
    const types = items.map(x => x.ty)
    for (const it of items) {
      if (it.ty === 'mm') bad('Merge Paths: chỉ Android hỗ trợ')
      if (it.ty === 'rp') bad('Repeater: iOS Main Thread không có')
      if (it.ty === 'rd') bad('Rounded Corners modifier: Core Animation không hỗ trợ')
      if (it.ty === 'tm' && it.m === 2) bad('Trim kiểu Sequential (m:2): iOS Core Animation không có')
      if (it.ty === 'gr') scan(it.it)
    }
    if (types.includes('tm') && types.includes('fl')) bad('Trim trên shape có Fill: Core Animation chỉ trim được nét')
  }
  for (const L of anim.layers || []) {
    if (L.ty === 5) bad('Text layer: iOS không có glyphs; đổi chữ thành path')
    if (L.ty === 2) bad('Image layer: preview này không vẽ ảnh')
    if (L.bm) bad('Blend mode khác 0: ngoài tập chung')
    if (L.ef && L.ef.length) bad('Layer Effects: ngoài tập chung')
    if (L.tt === 3 || L.tt === 4) bad('Luma matte: mobile không có')
    if (L.ty === 4) scan(L.shapes || [])
  }
  return w
}
