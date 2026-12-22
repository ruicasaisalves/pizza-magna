#!/usr/bin/env python3
"""Checks sprites/ against manifest.json and draws the results. Needs only Pillow:  python3 check.py
out/contact.png     every sheet at 4x, now above and new below, the anchor marked with a cross
out/<scene>.png     a real frame of the game rebuilt with the new sprites (left: now, right: new), 3x"""
import json, os
from PIL import Image, ImageDraw
here = os.path.dirname(os.path.abspath(__file__)); p = lambda *a: os.path.join(here, *a)
man = {m['id']: m for m in json.load(open(p('manifest.json')))}
os.makedirs(p('out'), exist_ok=True)
errors = warnings = 0
def say(kind, id, text):
    global errors, warnings
    if kind == 'ERROR': errors += 1
    else: warnings += 1
    print(f'{kind:7} {id}: {text}')
def solid(im): return im.getchannel('A').point(lambda a: 255 if a == 255 else 0).getbbox()
new, now = {}, {}
for id, m in man.items():
    (w, h), n = m['cell'], m['frames']
    now[id] = Image.open(p('reference', 'sprites-now', id + '.png')).convert('RGBA')
    f = p(m['file'])
    if not os.path.exists(f): say('ERROR', id, 'file missing'); new[id] = now[id]; continue
    im = new[id] = Image.open(f).convert('RGBA')
    if im.size != (w * n, h): say('ERROR', id, f'is {im.size}, must be {(w*n, h)} ({n} frames of {w}x{h})'); new[id] = now[id]; continue
    al = {a for _, a in im.getchannel('A').getcolors()} - {0, 90, 255}
    if al: say('ERROR', id, f'soft edges: alpha values {sorted(al)[:6]}; only 0, 255 and 90 (the shadow) are allowed')
    for k in range(n):
        box = (k * w, 0, k * w + w, h); a, b = im.crop(box), now[id].crop(box)
        if not solid(a): say('ERROR', id, f'frame {k} is empty'); continue
        cols = len({c[:3] for _, c in a.getcolors(100000) if c[3] == 255})
        if cols > 40: say('warning', id, f'frame {k} has {cols} colours (aim for 32 or fewer)')
        A, B = solid(a), solid(b); d = [A[i] - B[i] for i in range(4)]
        if abs(d[3]) > 3: say('warning', id, f'frame {k}: the lowest pixel moved {d[3]:+d}; does it still stand on the anchor?')
        if max(map(abs, d[:3])) > 8: say('warning', id, f'frame {k}: the outline grew or shrank by {max(map(abs, d[:3]))} px; collisions keep the old size')
Z = 4; W = max(m['cell'][0] * m['frames'] for m in man.values()) * Z + 20
H = sum(m['cell'][1] * 2 * Z + 34 for m in man.values()); sheet = Image.new('RGBA', (W, H), (111, 165, 68, 255)); dr = ImageDraw.Draw(sheet); y = 0
for id, m in man.items():
    w, h = m['cell']; dr.text((8, y + 6), f"{id}  {w}x{h}  anchor {m['anchor'][0]},{m['anchor'][1]}  {m['what']}   (above: now, below: new)", fill='black'); y += 24
    for im in (now[id], new[id]):
        big = im.resize((im.width * Z, im.height * Z), Image.NEAREST); sheet.alpha_composite(big, (8, y))
        for k in range(m['frames']):
            x0, y0 = 8 + (k * w + m['anchor'][0]) * Z + 2, y + m['anchor'][1] * Z + 2
            dr.line((x0 - 6, y0, x0 + 6, y0), fill='magenta'); dr.line((x0, y0 - 6, x0, y0 + 6), fill='magenta')
        y += h * Z
    y += 10
sheet.convert('RGB').save(p('out', 'contact.png'))
for name in ('street', 'roadworks', 'finish'):
    pair = []
    for S in (now, new):
        im = Image.open(p('scenes', name + '-ground.png')).convert('RGBA')
        for d in json.load(open(p('scenes', name + '.json'))):
            w, h = man[d['id']]['cell']; cell = S[d['id']].crop((d['frame'] * w, 0, d['frame'] * w + w, h))
            layer = Image.new('RGBA', im.size); layer.paste(cell, (d['x'], d['y'])); im = Image.alpha_composite(im, layer)
        pair.append(im)
    o = Image.new('RGB', (pair[0].width * 2 + 6, pair[0].height)); o.paste(pair[0].convert('RGB'), (0, 0)); o.paste(pair[1].convert('RGB'), (pair[0].width + 6, 0))
    o.resize((o.width * 3, o.height * 3), Image.NEAREST).save(p('out', name + '.png'))
print(f'{errors} errors, {warnings} warnings. Pictures in out/')
raise SystemExit(1 if errors else 0)
