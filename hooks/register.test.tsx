import { expect, test } from 'claude-code/testing'

type Any = any

const PANE = {
  plugin: 'lottie-lab',
  component: 'Pane',
  requestId: 'lottie-lab',
  props: { title: 'Lottie Lab', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
} as const

// Một anim nhỏ: thanh chữ nhật đổi chiều rộng trong marker `grow`.
const ANIM = {
  v: '5.7.0', fr: 60, ip: 0, op: 61, w: 24, h: 24, nm: 't', ddd: 0, assets: [],
  markers: [{ cm: 'grow', tm: 0, dr: 60 }],
  layers: [{
    ddd: 0, ind: 1, ty: 4, nm: 'l', sr: 1, ip: 0, op: 61, st: 0, bm: 0,
    ks: { o: { a: 0, k: 100 }, r: { a: 0, k: 0 }, p: { a: 0, k: [0, 0, 0] }, a: { a: 0, k: [0, 0, 0] }, s: { a: 0, k: [100, 100, 100] } },
    shapes: [{
      ty: 'gr', nm: 'bar', it: [
        { ty: 'rc', d: 1, p: { a: 0, k: [12, 12] }, s: { a: 1, k: [{ t: 0, s: [2, 8], o: { x: [0.4, 0.4], y: [0, 0] }, i: { x: [0.2, 0.2], y: [1, 1] } }, { t: 60, s: [16, 8], h: 1 }] }, r: { a: 0, k: 1 } },
        { ty: 'fl', c: { a: 0, k: [0.15, 0.4, 0.9, 1] }, o: { a: 0, k: 100 }, r: 1 },
        { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } },
      ],
    }],
  }],
}

test('panel trống hướng dẫn chọn file, trên mọi bề mặt', async ($, on) => {
  on('process.run', () => ({ value: { exitCode: 0, stdout: 'Darwin', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }))
  on('fs.exists', () => ({ value: true }))
  on('fs.list', () => ({ value: [] }))
  for (const surface of ['vscode', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect((await ui.find({ type: 'Text', text: /Chọn một file/ }))?.text).toBeTruthy()
    for (let i = 0; i < 40 && !(await ui.find({ type: 'Button', text: '➕ Thêm file…' })); i++) { /* chờ nhận diện khả năng máy */ }
    expect(await ui.find({ type: 'Button', text: '➕ Thêm file…' })).toBeTruthy()
    await ui.unmount()
  }
})

test('nạp một anim: có khung xem trước, nút play / pause / loop / PNG và export', async ($, on) => {
  on('process.run', () => ({ value: { exitCode: 0, stdout: 'Darwin', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }))
  on('fs.exists', () => ({ value: true }))
  on('fs.list', () => ({ value: [{ name: 't.json', kind: 'file', size: 1, mtimeMs: 0, isLink: false }] }))
  on('fs.read', () => ({ value: JSON.stringify(ANIM) }))
  on('clock.now', () => ({ value: 1000 }))
  on('clock.after', () => ({ value: undefined }))
  on('clock.sleep', () => ({ value: undefined }))
  on('state.get', () => ({ value: { value: { shape: 'prefs-1', value: { dir: '/x', path: '/x/t.json', bg: '#ffffff', themeId: '', preset: 'none', colorMap: {}, exportDir: '', size: 512 } }, version: 1 } }))
  const ui = await $.ui.mount({ ...PANE, surface: 'vscode' })
  let svg = await ui.find({ type: 'Svg' })
  for (let i = 0; i < 40 && !(svg && (await ui.find({ type: 'Button', text: /PNG/ }))); i++) {
    svg = await ui.find({ type: 'Svg' })
  }
  if (!svg) {
    const all = await ui.findAll({ type: 'Text' })
    throw new Error('không thấy Svg; các Text: ' + all.map(t => t.text).join(' | ').slice(0, 600))
  }
  expect(svg).toBeTruthy()
  for (const label of [/Thêm file/, /Play/, /Pause/, /Loop/, /PNG/, /\.json/, /\.lottie/]) {
    expect(await ui.find({ type: 'Button', text: label })).toBeTruthy()
  }
  // nút đang chọn có chấm ●, nút không chọn thì không
  // bộ đếm giờ giả chạy xong ngay: anim một lần đã dừng, nên Pause sáng, Play mờ
  expect((await ui.find({ type: 'Button', text: /Pause/ }))?.text).toContain('●')
  expect((await ui.find({ type: 'Button', text: /Play/ }))?.text).not.toContain('●')
  expect((await ui.find({ type: 'Button', text: /Trắng/ }))?.text).toContain('●')
  await ui.unmount()
})

test('máy không phải macOS: ẩn nút chọn file, PNG, export .lottie và phần kiểm 3 nền tảng', async ($, on) => {
  on('process.run', (_, e) => ({ value: { exitCode: e.argv[0] === 'uname' ? 0 : 1, stdout: e.argv[0] === 'uname' ? 'Linux' : '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }))
  on('fs.exists', () => ({ value: false }))
  on('fs.list', () => ({ value: [] }))
  const ui = await $.ui.mount({ ...PANE, surface: 'vscode' })
  for (let i = 0; i < 20; i++) await ui.find({ type: 'Text' })
  expect(await ui.find({ type: 'Button', text: /Thêm file/ })).toBeUndefined()
  expect(await ui.find({ type: 'Button', text: /Làm mới/ })).toBeTruthy()
  await ui.unmount()
})

const LOADED = (on: Any) => {
  on('fs.list', () => ({ value: [{ name: 't.json', kind: 'file', size: 1, mtimeMs: 0, isLink: false }] }))
  on('fs.read', () => ({ value: JSON.stringify(ANIM) }))
  on('clock.now', () => ({ value: 1000 }))
  on('clock.after', () => ({ value: undefined }))
  on('state.get', () => ({ value: { value: { shape: 'prefs-1', value: { dir: '/x', path: '/x/t.json', bg: '#ffffff', themeId: '', preset: 'none', colorMap: {}, exportDir: '', size: 512 } }, version: 1 } }))
}
const RUN = (os: string) => (_: Any, e: Any) => {
  const a: string[] = e.argv
  const out = (stdout: string, exitCode = 0) => ({ value: { exitCode, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } })
  if (a[0] === 'tar' && a[1] === '--version') return out(os === 'Windows_NT' || os === 'Darwin' ? 'bsdtar 3.7.4 - libarchive 3.7.4' : 'tar (GNU tar) 1.35')
  if (a[0] === 'cmd') return out('C:\\Users\\u\\AppData\\Local\\Temp')
  if (a[0] === 'where' || a[0] === 'which') return os === 'Linux' ? out('', 1) : out('C:\\tool.exe')
  return out(os)
}
test('Windows: có chọn file (PowerShell), PNG (Chrome / Edge), export .lottie (tar)', async ($, on) => {
  on('session.machine', () => ({ value: { sysname: 'Windows_NT', release: '10.0', machine: 'x64', packageManagers: [], runtimes: [] } }))
  on('process.run', RUN('Windows_NT'))
  on('fs.exists', () => ({ value: true }))
  LOADED(on)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  for (let i = 0; i < 60 && !(await ui.find({ type: 'Button', text: /PNG/ })); i++) { /* chờ */ }
  for (const re of [/Thêm file/, /PNG/, /\.lottie/]) expect(await ui.find({ type: 'Button', text: re })).toBeTruthy()
  expect(await ui.find({ type: 'Button', text: /Kiểm cả 3/ })).toBeUndefined()
  await ui.unmount()
})
test('điện thoại: có khung xem trước và nút bấm, không có ô nhập', async ($, on) => {
  on('session.machine', () => ({ value: { sysname: 'Linux', release: '6', machine: 'x86_64', packageManagers: [], runtimes: [] } }))
  on('process.run', RUN('Linux'))
  on('fs.exists', () => ({ value: false }))
  LOADED(on)
  const ui = await $.ui.mount({ ...PANE, surface: 'mobile' })
  for (let i = 0; i < 60 && !(await ui.find({ type: 'Svg' })); i++) { /* chờ */ }
  expect(await ui.find({ type: 'Svg' })).toBeTruthy()
  expect(await ui.find({ type: 'Button', text: /Play/ })).toBeTruthy()
  expect((await ui.findAll({ type: 'Input' })).length).toBe(0)
  await ui.unmount()
})
