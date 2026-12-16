"""部員の顔の原画から、うれしい・ほほえみ・くやしいの3つの表情を作る。

原画（img/faces/*.webp）は変えない。目と口の位置（design/face-moods/landmarks.json）を使い、
原画の線をなめらかに動かして表情を変える。うれしい顔だけ、開いた口とほおの赤みを描き足す。
結果の画面の小さな丸で表情が分かるよう、顔を大きめに切り出して img/faces/moods/ へ書き出す。

位置の測り直し（Mac）：原画をPNGにして
  swift tsukurikata/tools/face_landmarks.swift 原画.png 列 行 ... > 位置.json
"""
from pathlib import Path
from io import BytesIO
import json
import sys
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'tsukurikata/img/faces'
OUT = SRC / 'moods'
CELL = 144          # 1人ぶんの大きさ。いちばん大きい48pxの表示を、3倍の画面でそのまま出せる。大きすぎると縮めたときに髪のふちがざらつく
LIMIT = 100000      # 1枚の上限（バイト）


def smooth(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def sample(a, x, y):
    h, w = a.shape[:2]
    x, y = np.clip(x, 0, w - 1.001), np.clip(y, 0, h - 1.001)
    i, j = x.astype(int), y.astype(int)
    fx, fy = (x - i)[..., None], (y - j)[..., None]
    return (a[j, i] * (1 - fx) + a[j, i + 1] * fx) * (1 - fy) + (a[j + 1, i] * (1 - fx) + a[j + 1, i + 1] * fx) * fy


class Face:
    """目を結ぶ線を横の軸にした、顔の座標。長さの単位は両目の間（E）。"""

    def __init__(self, picture, mark):
        self.a = np.asarray(picture).astype(float)
        self.h, self.w = self.a.shape[:2]
        self.p = {k: np.array(mark[k], float) for k in ('le', 're', 'lips', 'lb', 'rb')}
        if self.p['le'].mean(0)[0] > self.p['re'].mean(0)[0]:
            self.p['le'], self.p['re'] = self.p['re'], self.p['le']
        self.eyes = [self.p['le'].mean(0), self.p['re'].mean(0)]
        axis = self.eyes[1] - self.eyes[0]
        self.E = np.hypot(*axis)
        self.ax = axis / self.E
        self.ay = np.array([-self.ax[1], self.ax[0]])
        self.Y, self.X = np.mgrid[0:self.h, 0:self.w].astype(float)
        self.sx, self.sy = self.X.copy(), self.Y.copy()
        u = self.p['lips'] @ self.ax
        left, right = self.p['lips'][u.argmin()], self.p['lips'][u.argmax()]
        self.mouth, self.half = (left + right) / 2, (u.max() - u.min()) / 2

    def local(self, c):
        x, y = self.X - c[0], self.Y - c[1]
        return x * self.ax[0] + y * self.ax[1], x * self.ay[0] + y * self.ay[1]

    def move(self, w, du, dv):
        self.sx += w * (du * self.ax[0] + dv * self.ay[0])
        self.sy += w * (du * self.ax[1] + dv * self.ay[1])

    def open_eyes(self, target, most):
        # 半目の子ほど大きくひらく。もともと大きい目はそのまま
        for key, c in zip(('le', 're'), self.eyes):
            pu, pv = (self.p[key] - c) @ self.ax, (self.p[key] - c) @ self.ay
            width = pu.max() - pu.min()
            k = np.clip(target / ((pv.max() - pv.min()) / width), 1, most)
            u, v = self.local(c)
            w = 1 - smooth((np.hypot(u / (width * .95), v / (self.E * .30)) - .35) / .65)
            self.move(w, 0, v / k - v)

    def bend_mouth(self, half, lift, rest):
        # 口を横へ広げ、はしを上げる（lift が負なら下げる）
        u, v = self.local(self.mouth)
        w = 1 - smooth((np.hypot(u / (half * 1.8), v / (self.E * .42)) - .45) / .55)
        t = np.clip(np.abs(u) / half, 0, 1.45)
        self.move(w, u * self.half / half - u, lift * self.E * (t ** 2 - rest))

    def tilt_brows(self, tilt, up):
        # まゆの内がわを上げて、困った形にする
        for key in ('lb', 'rb'):
            c = self.p[key].mean(0)
            side = -1 if (c - self.eyes[0]) @ self.ax > self.E / 2 else 1
            u, v = self.local(c)
            t = np.clip(side * u / (self.E * .28), -1, 1)
            w = 1 - smooth((np.hypot(u / (self.E * .48), v / (self.E * .26)) - .5) / .5)
            self.move(w, 0, (tilt * t + up) * self.E)

    def render(self):
        return sample(self.a, self.sx, self.sy)


def smile(f, wide=.86, lift=.12, eye=.40):
    f.smile_half = max(f.half * 1.06, wide * f.E / 2)
    f.bend_mouth(f.smile_half, lift, .22)
    f.open_eyes(eye, 1.5)
    return f.render()


def joy(f):
    b = smile(f, wide=.92, lift=.13, eye=.38)
    E, m, hw, K = f.E, f.mouth, f.smile_half, 4
    low = ((f.p['lips'] - m) @ f.ay).max()
    depth, lift, lw = max(low + .05 * E, .235 * E), .108 * E, max(1.3, .016 * E)

    def points(u, v):
        return [tuple(q * K) for q in m + np.outer(u, f.ax) + np.outer(v, f.ay)]

    def mask(draw):
        i = Image.new('L', (f.w * K, f.h * K), 0)
        draw(ImageDraw.Draw(i))
        return np.asarray(i.resize((f.w, f.h), Image.BOX)).astype(float) / 255

    def area(q):
        return mask(lambda d: d.polygon(q, fill=255))

    def line(u, v, w):
        return mask(lambda d: d.line(points(u, v), fill=255, width=int(round(w * K)), joint='curve'))

    def put(b, w, color, alpha=1.):
        w = w[..., None] * alpha
        return b * (1 - w) + np.array(color, float) * w

    n = 48
    t = np.linspace(-1, 1, n)
    top = -lift * t ** 2
    bottom = top + depth * (1 - t ** 2) ** .62
    inside = area(points(t * hw, top) + points(t[::-1] * hw, bottom[::-1]))
    s = np.linspace(-.80, .80, n)
    edge = -lift * s ** 2
    teeth = area(points(s * hw, edge) + points(s[::-1] * hw, (edge + depth * .36 * (1 - (s / .80) ** 2) ** .45)[::-1])) * inside
    r = np.linspace(0, 2 * np.pi, 40)
    tongue = area(points(np.cos(r) * hw * .46, depth * 1.02 + np.sin(r) * depth * .36)) * inside
    light = b.mean(2)
    b = put(b, line(t[6:-6] * hw, bottom[6:-6] + lw * 1.1, lw * 2), (214, 138, 120), .75)
    b = put(b, inside, (138, 60, 54))
    b = put(b, tongue, (214, 128, 116), .95)
    b = put(b, teeth, (250, 245, 238))
    b = put(b, line(t * hw, bottom, lw * .8), (118, 62, 48), .75)
    b = put(b, line(t * hw, top, lw * 1.25), (104, 58, 46), .9)
    # ほおの赤み（髪にはのせない）
    for c, side in zip(f.eyes, (-1, 1)):
        u, v = f.local(c + f.ay * E * .40 + f.ax * E * .12 * side)
        b = put(b, np.exp(-((u / (E * .22)) ** 2 + (v / (E * .13)) ** 2)) * .20 * smooth((light - 120) / 50), (240, 120, 100))
    return b


def regret(f):
    f.bend_mouth(f.half, -.10, .45)
    f.open_eyes(.36, 1.4)
    f.tilt_brows(.085, .02)
    return f.render()


MOODS = dict(joy=joy, smile=smile, regret=regret)


def crop(f, b):
    # 頭のてっぺんからえり元まで。丸の中で顔が大きく見えるようにする
    side = min(f.E * 3.55, f.w - 4, f.h - 4)
    c = (f.eyes[0] + f.eyes[1]) / 2 + f.ay * f.E * .10
    x = np.clip(c[0] - side / 2, 2, f.w - 2 - side)
    y = np.clip(c[1] - side / 2, 2, f.h - 2 - side)
    picture = Image.fromarray(b.clip(0, 255).round().astype('uint8'))
    return picture.resize((CELL, CELL), Image.LANCZOS, box=(x, y, x + side, y + side))


def main():
    sheets = json.loads((SRC / 'manifest.json').read_text())['sheets']
    marks = {(m['sheet'], m['cell']): m for m in json.loads((ROOT / 'design/face-moods/landmarks.json').read_text())}
    OUT.mkdir(exist_ok=True)
    record = []
    for s in sheets:
        picture = Image.open(SRC / s['file']).convert('RGB')
        w, h = picture.width / s['cols'], picture.height / s['rows']
        boards = {k: Image.new('RGB', (s['cols'] * CELL, s['rows'] * CELL)) for k in MOODS}
        for cell in range(s['cols'] * s['rows']):
            col, row = cell % s['cols'], cell // s['cols']
            part = picture.crop((int(col * w), int(row * h), int(col * w + w), int(row * h + h)))
            for name, draw in MOODS.items():
                f = Face(part, marks[(s['file'], cell)])
                boards[name].paste(crop(f, draw(f)), (col * CELL, row * CELL))
        for name, board in boards.items():
            for quality in range(88, 40, -2):
                buffer = BytesIO()
                board.save(buffer, 'WEBP', quality=quality, method=6)
                if buffer.tell() <= LIMIT:
                    break
            file = f'{name}-{s["file"]}'
            (OUT / file).write_bytes(buffer.getvalue())
            record.append(dict(file=file, mood=name, source=s['file'], width=board.width, height=board.height, quality=quality, bytes=buffer.tell()))
            print(file, quality, buffer.tell(), flush=True)
    (ROOT / 'design/face-moods/manifest.json').write_text(json.dumps(record, ensure_ascii=False, indent=1) + '\n')


if __name__ == '__main__':
    sys.exit(main())
