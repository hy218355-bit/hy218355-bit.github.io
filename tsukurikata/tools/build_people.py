"""部員100人の絵（Codexの画像生成）を、ゲームで使う形に切り分ける。

元の絵は1人に2枚。
  faces.png … 横3列が1年・2年・3年、縦3段が ふだん・うれしい・くやしい
  body.png  … 左から1年・2年・3年の全身
書き出すのは img/people/ の
  f<番号>-<学年>.webp … 横に ふだん・うれしい・くやしい（1つ264px）
  s<番号>.webp        … 小さく出すときの顔。横に表情、縦に1年・2年・3年（1つ128px）
  b<番号>.webp        … 横に1年・2年・3年の全身（1つ 330×792px。背の高さの差はそのまま）

使い方: python3 tsukurikata/tools/build_people.py <元の絵のフォルダ（000〜099）> [番号...]
"""
from io import BytesIO
from pathlib import Path
import json
import sys
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'tsukurikata/img/people'
RECORD = ROOT / 'design/people/manifest.json'
FACE = 264                  # 88pxの表示を3倍の画面でそのまま出せる大きさ
SMALL = 128                 # 48px以下の表示用。大きな絵をブラウザに縮めさせると、髪や口元がざらつく
BODY = (330, 792)           # 高さ264pxの表示を3倍の画面でそのまま出せる大きさ
PAPER = np.array([251., 246., 236.])    # 絵の背景をそろえる色（画面の --face-paper と同じ）


def paper(a):
    # 背景の色は絵ごとに少し違うので、上のはしの明るい所で測って、同じ紙の色にそろえる
    edge = np.concatenate([a[4:24].reshape(-1, 3), a[:, 4:16].reshape(-1, 3), a[:, -16:-4].reshape(-1, 3)])
    return np.median(edge[edge.min(1) > 215], 0)


def toned(a, base):
    # 明るい所ほど紙の色へ寄せ、背景のわずかなむらは、紙の色そのものにする
    a = np.clip(a * (1 + (PAPER / base - 1) * np.clip((a.min(2, keepdims=True) - 90) / 130, 0, 1)), 0, 255)
    far = np.abs(a - PAPER).max(2, keepdims=True)
    return PAPER + (a - PAPER) * np.clip((far - 5) / 9, 0, 1)


def lanczos(a, size):
    return Image.fromarray(a.round().astype('uint8')).resize(size, Image.LANCZOS)


def faces(path):
    a = np.asarray(Image.open(path).convert('RGB')).astype(float)
    a = toned(a, paper(a))
    h, w = a.shape[0] / 3, a.shape[1] / 3
    strips = []
    for year in range(3):
        strip = Image.new('RGB', (FACE * 3, FACE))
        for mood in range(3):
            # 頭のてっぺんから胸もとまで。小さい丸でも顔が大きく見えるよう、肩の外がわを切る
            side = w * .86
            x, y = year * w + (w - side) / 2, mood * h + h * .012
            part = a[int(round(y)):int(round(y + side)), int(round(x)):int(round(x + side))]
            strip.paste(lanczos(part, (FACE, FACE)), (mood * FACE, 0))
        strips.append(strip)
    return strips


def small(strips):
    sheet = Image.new('RGB', (SMALL * 3, SMALL * 3))
    for i, strip in enumerate(strips):
        for mood in range(3):
            cell = strip.crop((mood * FACE, 0, (mood + 1) * FACE, FACE)).resize((SMALL, SMALL), Image.LANCZOS)
            sheet.paste(cell, (mood * SMALL, i * SMALL))
    return sheet


def figures(path):
    a = np.asarray(Image.open(path).convert('RGB')).astype(float)
    base = paper(a)
    ink = np.abs(a - base).max(2) > 26
    columns = ink.sum(0) > 2
    # 続いている列をまとめて、3人ぶんの横の範囲を見つける（足もとのうすい影は数えない）
    runs, start = [], None
    for x, on in enumerate(np.append(columns, False)):
        if on and start is None:
            start = x
        if not on and start is not None:
            runs.append([start, x])
            start = None
    merged = []
    for r in runs:
        if merged and r[0] - merged[-1][1] < a.shape[1] * .012:
            merged[-1][1] = r[1]
        else:
            merged.append(r)
    people = [r for r in merged if r[1] - r[0] > a.shape[1] * .07]
    if len(people) != 3:
        raise ValueError(f'{path}: 3人に分けられない {people}')
    boxes = []
    for x0, x1 in people:
        rows = np.flatnonzero(ink[:, x0:x1].sum(1) > 2)
        boxes.append((x0, x1, rows[0], rows[-1] + 1))
    # 3人とも同じ倍率にして、背の伸びが分かるようにする
    tall = max(b[3] - b[2] for b in boxes)
    wide = max(b[1] - b[0] for b in boxes)
    scale = min((BODY[1] - 16) / tall, (BODY[0] - 10) / wide)
    a = toned(a, base)
    board = Image.new('RGB', (BODY[0] * 3, BODY[1]), tuple(int(v) for v in PAPER))
    for i, (x0, x1, y0, y1) in enumerate(boxes):
        pad = int(a.shape[1] * .004)
        x0, x1 = max(0, x0 - pad), min(a.shape[1], x1 + pad)
        y0, y1 = max(0, y0 - pad), min(a.shape[0], y1 + pad)
        size = (int(round((x1 - x0) * scale)), int(round((y1 - y0) * scale)))
        part = lanczos(a[y0:y1, x0:x1], size)
        # 足の位置をそろえて、まん中に置く。となりの枠へははみ出させない
        left = max(0, (BODY[0] - size[0]) // 2)
        board.paste(part.crop((0, 0, min(size[0], BODY[0]), size[1])), (i * BODY[0] + left, BODY[1] - 6 - size[1]))
    return board, [round((b[3] - b[2]) / tall, 3) for b in boxes], round(wide / tall, 3)


def save(picture, file, quality, limit):
    for q in range(quality, 50, -4):
        buffer = BytesIO()
        picture.save(buffer, 'WEBP', quality=q, method=6)
        if buffer.tell() <= limit:
            break
    (OUT / file).write_bytes(buffer.getvalue())
    return dict(file=file, width=picture.width, height=picture.height, quality=q, bytes=buffer.tell())


def main():
    source = Path(sys.argv[1])
    todo = [int(x) for x in sys.argv[2:]] or list(range(100))
    OUT.mkdir(parents=True, exist_ok=True)
    RECORD.parent.mkdir(parents=True, exist_ok=True)
    record = {x['base']: x for x in json.loads(RECORD.read_text())} if RECORD.exists() else {}
    for base in todo:
        folder = source / f'{base:03d}'
        cut = faces(folder / 'faces.png')
        strips = [save(s, f'f{base:03d}-{i + 1}.webp', 80, 34000) for i, s in enumerate(cut)]
        tiny = save(small(cut), f's{base:03d}.webp', 76, 24000)
        board, heights, wide = figures(folder / 'body.png')
        record[base] = dict(base=base, faces=strips, small=tiny, body=save(board, f'b{base:03d}.webp', 84, 90000), heights=heights, wide=wide)
        print(base, [s['bytes'] for s in strips], tiny['bytes'], record[base]['body']['bytes'], heights, wide, flush=True)
    RECORD.write_text(json.dumps([record[k] for k in sorted(record)], ensure_ascii=False, indent=1) + '\n')


if __name__ == '__main__':
    main()
