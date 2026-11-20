#!/usr/bin/env python3
"""撮った素材（capture_video.py の出力）から、ストア動画（アプリプレビュー）を作る。
   python3 design/store-video/build.py <素材フォルダ> <言語 ja|en> <端末 iphone|ipad> <text_png> <compose> <出力.mp4>
   iPhoneは886×1920、iPadは1200×1600、30コマ/秒、H.264＋AAC。字幕は紙色・紺・真鍮色で、掲載画像と同じ世界観にする。"""
import json, subprocess, sys, wave
from array import array
from pathlib import Path
from PIL import Image, ImageDraw

SRC, LANG, DEV, TEXT, COMPOSE, OUT = Path(sys.argv[1]), sys.argv[2], sys.argv[3], sys.argv[4], sys.argv[5], Path(sys.argv[6])
INK, PAPER, BRASS = '#203d47', '#f3f0e7', '#b8914c'
W, H = (886, 1920) if DEV == 'iphone' else (1200, 1600)
# 区間：目印からの秒（台本の区切り A・B・C・stamp からの位置）と長さ。合計15〜30秒
CUTS = [('A', 0.4, 5.4), ('B', 0.4, 6.6), ('C', -0.3, 7.0), ('stamp', -2.6, 4.8)]
COPY = {
 'ja': [('1年目の4月。部員は5人', 'はじめての合奏'), ('3年目。39人の合奏', '育てたぶんだけ、音が変わる'),
        ('タップで指揮する', 'テンポも強弱も、あなたの手で'), ('めざせ、金賞', 'コンクールの結果発表')],
 'en': [('Year 1, April: five players', 'Their very first rehearsal'), ('Year 3: a band of 39', 'Grow your band. Hear the change.'),
        ('Tap to conduct', 'Set the tempo and dynamics yourself'), ('Go for gold', 'Competition results')],
}[LANG]
work = SRC / f'build-{LANG}-{DEV}'; work.mkdir(exist_ok=True)
info = json.loads((SRC / 'marks.json').read_text())
marks = {n: t for n, t in info['marks']}
t_flash = marks['flash']
# iPadは画面が広いので、見せたい部分を4:3で切り出す（録画の左上を原点とする x, y, 幅, 高さ）。字幕は舞台に重ならないよう下に置く
CROP = {'ipad': [[20, 430, 1250, 1667], [20, 430, 1250, 1667], [252, 70, 1560, 2080], [352, 70, 1360, 1813]], 'iphone': [None] * 4}[DEV]
segs = [dict(src=(marks[k] - t_flash) / 1000 + off, dur=dur, captionAt='bottom', **({'crop': c} if c else {})) for (k, off, dur), c in zip(CUTS, CROP)]

# 字幕：上の帯（紺）に、大きな一行と小さな一行
band = 270 if DEV == 'iphone' else 250
big, small = (60, 34) if DEV == 'iphone' else (64, 34)
items = []
for i, (a, b) in enumerate(COPY):
  font = 'system' if LANG == 'ja' else 'avenir'
  items.append(dict(text=a, bold=True, size=big, color=PAPER, maxWidth=W - 120, font=font, lang=LANG, out=str(work / f'cap{i}a.png')))
  items.append(dict(text=b, bold=False, size=small, color='#d6ded8', maxWidth=W - 120, font=font, lang=LANG, out=str(work / f'cap{i}b.png')))
(work / 'items.json').write_text(json.dumps(items, ensure_ascii=False))
subprocess.run([TEXT, str(work / 'items.json'), str(work / 'results.json')], check=True)
res = {r['out']: r for r in json.loads((work / 'results.json').read_text())}
for i in range(len(COPY)):
  im = Image.new('RGBA', (W, band), INK)
  d = ImageDraw.Draw(im)
  d.line((60, 3, W - 60, 3), fill=BRASS, width=3)
  a, b = Image.open(work / f'cap{i}a.png').convert('RGBA'), Image.open(work / f'cap{i}b.png').convert('RGBA')
  ra, rb = res[str(work / f'cap{i}a.png')], res[str(work / f'cap{i}b.png')]
  y = round(band * 0.30 - ra['top']) if 'top' in ra else 70
  im.alpha_composite(a, (60, max(0, y)))
  im.alpha_composite(b, (60, max(0, round(band * 0.30 + big * 1.25 - rb.get('top', 0)))))
  im.save(work / f'caption{i}.png')
for s, i in zip(segs, range(len(COPY))): s['caption'] = str(work / f'caption{i}.png')

# 音：目印の時刻をゲームの音の時計に直し、区間ごとに切り出してつなぐ（つなぎ目は短くフェード）
with wave.open(str(SRC / 'game.wav')) as w:
  sr, frames = w.getframerate(), w.readframes(w.getnframes())
pcm = array('h'); pcm.frombytes(frames)
flash_audio = info['flashAc'] - info['first']
out = array('h')
fade = int(sr * 0.03)
for s in segs:
  a0 = int(round((flash_audio + s['src']) * sr)); n = int(round(s['dur'] * sr))
  part = pcm[max(0, a0) * 2:(a0 + n) * 2]
  if a0 < 0: part = array('h', [0] * (-a0 * 2)) + part
  part = part + array('h', [0] * max(0, n * 2 - len(part)))
  for k in range(fade):
    g = k / fade
    for c in range(2):
      part[k * 2 + c] = int(part[k * 2 + c] * g); part[(n - 1 - k) * 2 + c] = int(part[(n - 1 - k) * 2 + c] * g)
  out += part
with wave.open(str(work / 'edit.wav'), 'wb') as w:
  w.setnchannels(2); w.setsampwidth(2); w.setframerate(sr); w.writeframes(out.tobytes())
plan = dict(video=str(SRC / 'screen.mov'), audio=str(work / 'edit.wav'), out=str(OUT), width=W, height=H, fps=30, sampleRate=sr, segments=segs)
(work / 'plan.json').write_text(json.dumps(plan, ensure_ascii=False, indent=1))
subprocess.run([COMPOSE, str(work / 'plan.json')], check=True)
print(json.dumps({'out': str(OUT), 'seconds': round(sum(s['dur'] for s in segs), 2), 'sr': sr, 'segments': [round(s['src'], 2) for s in segs]}, ensure_ascii=False))
