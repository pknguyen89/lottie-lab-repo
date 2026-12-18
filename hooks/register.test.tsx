import { expect, test } from 'claude-code/testing'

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
