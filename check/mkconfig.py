#!/usr/bin/env python3
"""mkconfig.py <anim.lottie|.json> <outdir>: ghi outdir/config.json và outdir/anim.lottie (đóng gói .json thành .lottie tối thiểu)."""
import io, json, os, sys, zipfile
src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
raw = open(src, 'rb').read()
cfg = {"smId": "", "stable": [], "mode": "event", "input": "status", "maxPairs": 30}
if src.lower().endswith('.json'):
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('manifest.json', json.dumps({"version": "2", "generator": "lottie-lab", "animations": [{"id": "a"}]}))
        z.writestr('a/a.json', raw)
    raw = buf.getvalue()
else:
    z = zipfile.ZipFile(io.BytesIO(raw))
    man = json.loads(z.read('manifest.json'))
    sm_id = (man.get('initial') or {}).get('stateMachine') or ((man.get('stateMachines') or [{}])[0].get('id') or '')
    if sm_id and ('s/%s.json' % sm_id) in z.namelist():
        sm = json.loads(z.read('s/%s.json' % sm_id))
        cfg['smId'] = sm_id
        names = [s['name'] for s in sm['states']]
        # state ổn định: không có '>' trong tên (quy ước in_X>Y / out_X>Y), hoặc state có transition guard không phải _done
        def ext(s):
            return any(g.get('inputName') not in ('_done',) for t in s.get('transitions', []) for g in t.get('guards', []))
        stable = [s['name'] for s in sm['states'] if '>' not in s['name'] and ext(s)]
        if len(stable) < 2:
            stable = [s['name'] for s in sm['states'] if ext(s)]
        cfg['stable'] = stable
        strs = [i['name'] for i in sm.get('inputs', []) if i['type'] == 'String']
        evs = [i['name'] for i in sm.get('inputs', []) if i['type'] == 'Event' and not i['name'].startswith('_')]
        if strs and not evs:
            cfg['mode'] = 'string'; cfg['input'] = strs[0]
        # tên state ổn định phải trùng giá trị / event điều khiển; nếu khác, lấy giá trị từ guard
        vals = []
        for s in sm['states']:
            for t in s.get('transitions', []):
                for g in t.get('guards', []):
                    if g.get('type') == 'String' and g.get('compareTo') not in vals and cfg['mode'] == 'string':
                        vals.append(g['compareTo'])
                    if g.get('type') == 'Event' and not g['inputName'].startswith('_') and g['inputName'] not in vals and cfg['mode'] == 'event':
                        vals.append(g['inputName'])
        if vals and set(vals) != set(cfg['stable']):
            cfg['stable'] = [v for v in vals if v in names] or cfg['stable']
open(os.path.join(out, 'anim.lottie'), 'wb').write(raw)
json.dump(cfg, open(os.path.join(out, 'config.json'), 'w'))
print('config:', json.dumps(cfg))
