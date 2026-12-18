#!/usr/bin/env python3
"""snaps_svg.py <dir-ảnh> <out.svg> <state1,state2,...>: dải ảnh các state (PNG thu nhỏ bằng sips) nhúng data URI, dưới 120 KB."""
import base64, os, subprocess, sys
d, out, names = sys.argv[1], sys.argv[2], sys.argv[3].split(',')
files = sorted([f for f in os.listdir(d) if f.startswith('snap_') and f.endswith('.png')], key=lambda f: int(f[5:-4]))
if not files: sys.exit(0)
T = 64; pad = 4; w = len(files) * (T + pad) + pad
parts = []
for i, f in enumerate(files):
    small = os.path.join(d, 's_' + f)
    subprocess.run(['sips', '-Z', str(T), os.path.join(d, f), '--out', small], capture_output=True)
    b64 = base64.b64encode(open(small, 'rb').read()).decode()
    x = pad + i * (T + pad)
    label = names[i] if i < len(names) else ''
    parts.append('<image x="%d" y="%d" width="%d" height="%d" href="data:image/png;base64,%s"/><text x="%d" y="%d" font-size="8" fill="#888" text-anchor="middle" font-family="sans-serif">%s</text>' % (x, pad, T, T, b64, x + T // 2, T + pad + 9, label[:11]))
svg = '<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d"><rect width="100%%" height="100%%" fill="#fff"/>%s</svg>' % (w, T + 18, w, T + 18, ''.join(parts))
open(out, 'w').write(svg)
