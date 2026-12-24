"""部員149人の絵（Codexの画像生成）を、ゲームで使う形に切り分ける。

元の絵は1人に2枚。
  faces.png … 横3列が1年・2年・3年、縦3段が ふだん・うれしい・くやしい
  body.png  … 左から1年・2年・3年の全身
書き出すのは img/people/ の
  f<番号>-<学年>.webp … 横に ふだん・うれしい・くやしい（1つ264px）
  s<番号>.webp        … 小さく出すときの顔。横に表情、縦に1年・2年・3年（1つ128px）
  b<番号>.webp        … 横に1年・2年・3年の全身（1つ 330×792px。背の高さの差はそのまま。背景は抜いてある）

使い方: python3 tsukurikata/tools/build_people.py <元の絵のフォルダ（000〜148）> [--body] [番号...]
  --body を付けると、顔はそのままで全身だけ作り直す
  100〜148 は動きのあるポーズなので、同じフォルダの mask.png（design/people/mask.swift で作る）も使って背景を抜く
"""
from io import BytesIO
from pathlib import Path
import fcntl
import json
import sys
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'tsukurikata/img/people'
RECORD = ROOT / 'design/people/manifest.json'
FACE = 264                  # 88pxの表示を3倍の画面でそのまま出せる大きさ
SMALL = 128                 # 48px以下の表示用。大きな絵をブラウザに縮めさせると、髪や口元がざらつく
BODY = (330, 792)           # 高さ264pxの表示を3倍の画面でそのまま出せる大きさ
# 背景と色が近く、見分けにくい白い小物の場所（縦・横・半径。元の絵の画素）。花の髪かざり・巻いた紙・ひなぎく・湯のみ・すずらん
KEEP = {107: [(114, 258, 17), (96, 696, 17), (85, 1150, 17)], 117: [(368, 1374, 78)], 118: [(232, 1162, 25)], 119: [(312, 316, 34)], 120: [(252, 790, 32)]}
# 細い毛先やリボンがある子の場所（上・下・左・右）。hair は髪のすき間の紙の色だけを抜き、毛先は濃さですけ具合を決める所、
# ribbon は水色のリボン（青みで決める）、keep は hair の中でも耳・ぽんぽん・濃い色のリボンなのでふつうに抜く所、tone は髪の色
FINE = {
    120: dict(
        hair=[(8, 205, 215, 256), (140, 205, 215, 283), (8, 205, 352, 392), (160, 205, 342, 392), (8, 205, 672, 716), (8, 205, 806, 842),
              (8, 185, 1142, 1176), (128, 162, 1142, 1194), (162, 182, 1142, 1184), (8, 120, 1262, 1286), (130, 205, 1255, 1300)],
        keep=[(94, 137, 340, 362), (86, 128, 795, 814), (104, 138, 1158, 1190), (92, 129, 1250, 1273)],
        ribbon=[(72, 142, 352, 384), (74, 146, 800, 836), (128, 186, 1245, 1296)]),
    121: dict(
        tone=(155, 118, 100),
        hair=[(45, 92, 245, 490), (45, 200, 245, 300), (200, 255, 240, 320), (45, 195, 426, 490), (194, 255, 412, 490),
              (25, 80, 655, 890), (25, 180, 655, 705), (195, 245, 655, 705), (178, 206, 722, 746), (25, 170, 838, 890), (190, 245, 825, 890), (178, 206, 799, 826),
              (8, 52, 1045, 1320), (8, 228, 1045, 1106), (8, 232, 1244, 1320)],
        keep=[(195, 222, 280, 314), (194, 222, 412, 445), (180, 206, 687, 722), (175, 202, 821, 856), (18, 49, 1203, 1234)]),
    122: dict(
        tone=(96, 76, 70),
        hair=[(25, 66, 232, 408), (25, 220, 232, 262), (30, 220, 365, 408),
              (12, 58, 664, 830), (12, 168, 664, 702), (12, 140, 800, 830), (140, 182, 791, 804),
              (8, 54, 1098, 1276), (8, 170, 1098, 1150), (165, 326, 1062, 1124), (134, 195, 1246, 1276)],
        keep=[(76, 130, 355, 388), (100, 140, 353, 368), (92, 133, 795, 813), (134, 200, 804, 836), (70, 137, 1250, 1290)]),
}
SIZE = {121: .9}                        # 小柄な子は、ほかの部員とならんだときも背が低く見えるようにする
# となりの人と手足が上下にすれちがう絵。（この高さより上は、この横位置で分ける・下は、この横位置で分ける）で、右の人たちを離す
APART = {129: (650, 578, 500)}
# 巻き毛や長い髪で、毛のすき間に紙の色が残る子。その子の髪の濃い色と、髪のある高さ（背に対する割合）から、すき間を自動で抜く
WISP = {
    123: ((150, 88, 52), .4), 124: ((66, 48, 42), .48), 125: ((58, 44, 42), .2), 127: ((48, 42, 46), .2), 128: ((140, 74, 44), .2),
    129: ((84, 56, 46), .42), 131: ((62, 50, 48), .42), 134: ((92, 60, 44), .26), 137: ((92, 66, 56), .36), 138: ((104, 70, 56), .28), 139: ((70, 50, 44), .2),
    142: ((66, 48, 42), .2), 143: ((62, 54, 54), .56), 146: ((72, 52, 44), .42), 148: ((56, 44, 46), .3),
}
HAIR = np.array([72., 60., 58.])        # 毛先のすけ具合を決めるときの、髪の濃い色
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


def within(shape, boxes):
    area = np.zeros(shape, bool)
    for top, bottom, left, right in boxes:
        area[top:bottom, left:right] = True
    return area


def strands(a, fine):
    # 髪と紙だけの所。ほお・耳（赤みのある、まとまった面）は除く
    warm = a[..., 0] - a[..., 2]
    skin = ndimage.binary_dilation(ndimage.binary_opening((warm > 26) & (a.min(2) > 175), iterations=3), iterations=4)
    blue = within(a.shape[:2], fine.get('ribbon', ())) & (warm < -4)
    return within(a.shape[:2], fine['hair']) & ~within(a.shape[:2], fine['keep']) & ~skin & ~blue, blue


def wisps(a, boxes, tone, low):
    # 髪と、髪のすき間の紙。髪の色から紙の色までの、まっすぐな線の上にある色だけを選ぶ（肌・上着・シャツは外れる）
    h, w = a.shape[:2]
    warm, line = a[..., 0] - a[..., 2], PAPER - tone
    t = np.clip(((a - tone) * line).sum(2) / (line ** 2).sum(), 0, 1)
    off = np.sqrt(((a - tone - t[..., None] * line) ** 2).sum(2))
    navy = ndimage.binary_opening((warm < 3) & (a.max(2) < 135), iterations=2)
    skin = ndimage.binary_dilation(ndimage.binary_opening((warm > 34) & (a[..., 0] > 128) & (a.min(2) > (150 if tone[0] > 130 else 74)) & (off > 13), iterations=4), iterations=3)
    core = ndimage.binary_opening((off < 34) & (t < .5) & ~navy & ~skin & (warm > 2))
    bits, n = ndimage.label(core, np.ones((3, 3)))
    core = np.isin(bits, 1 + np.flatnonzero(ndimage.sum(core, bits, np.arange(1, n + 1)) > 700))      # 手のりんかく線などは髪と数えない
    palm = ndimage.binary_dilation(ndimage.binary_opening(skin, iterations=8), iterations=9)            # 手首のそばの袖口は抜かない
    nearer = ndimage.distance_transform_edt(~core)
    area = np.zeros((h, w), bool)
    for x0, x1, y0, y1 in boxes:
        tall = y1 - y0
        area[max(0, y0 - 4):int(y0 + tall * low), max(0, x0 - 4):x1 + 4] = True
        part = skin[y0:y0 + int(tall * .22), x0:x1]
        label, n = ndimage.label(part)
        if not n:
            continue
        # いちばん高い所の大きな肌＝顔。目と歯、その下の襟は守る
        face = min((s for i, s in enumerate(ndimage.find_objects(label), 1) if (label[s] == i).sum() > tall * tall * .0022), key=lambda s: abs((s[1].start + s[1].stop) / 2 - (x1 - x0) / 2) + s[0].start, default=None)
        if face is None:
            continue
        top, bottom, left, right = y0 + face[0].start, y0 + face[0].stop, x0 + face[1].start, x0 + face[1].stop
        inset = int((right - left) * .12)
        area[top:bottom, left + inset:right - inset] = False
        middle = (left + right) // 2
        area[bottom - int(tall * .01):bottom + int(tall * .2), middle - int(tall * .062):middle + int(tall * .062)] = False
    return area & (off < 30) & ~skin & ~palm & (nearer < 9) & (nearer < ndimage.distance_transform_edt(~navy) + 2)


def matte(a, back, dark, k, fine=None):
    # ふちの3px：内がわの濃い色から、紙の色がどれだけまざっているかを出して、にじみを消す
    solid = ndimage.binary_erosion(~back, iterations=3, border_value=1)
    near = ndimage.binary_dilation(back, np.ones((3, 3)), iterations=3) & ~back
    at = ndimage.distance_transform_edt(~solid, return_distances=False, return_indices=True)
    ink = a[at[0], at[1]]
    if fine:
        hair, blue = fine['area'] if 'area' in fine else strands(a, fine)
        ink = np.where(hair[..., None], np.array(fine.get('tone', HAIR)), ink)
    away = ink - PAPER
    span = (away ** 2).sum(2)
    mix = np.clip(((a - PAPER) * away).sum(2) / np.maximum(span, 1), 0, 1)
    alpha = np.where(back, 0., np.where(near & (span > 44 ** 2), mix, 1.))
    if fine:
        alpha = np.where(hair & ~near & ndimage.binary_dilation(back, iterations=8) & ~back, 1 - (1 - mix) * np.clip((k - .55) / .15, 0, 1), alpha)      # 毛と毛の間の、紙が見えている所
        alpha = np.where(blue & near, np.clip(np.maximum((15 - a[..., 0] + a[..., 2]) / 40, (1 - k) / .4), 0, 1), alpha)
    color = np.where((alpha > .05)[..., None], PAPER + (a - PAPER) / np.maximum(alpha, .05)[..., None], ink)
    alpha = np.where(dark, np.clip(1 - k, 0, 1) * 1.05, alpha)
    color = np.where(dark[..., None], 30., color)
    return np.dstack([np.clip(color, 0, 255), np.clip(alpha, 0, 1) * 255])


def cutout(a, boxes):
    """紙の背景を抜いて、色（0〜255）と透け具合（0〜1）にする。足もとの影は、透ける黒として残す"""
    h, w = a.shape[:2]
    far = np.abs(a - PAPER).max(2)
    bottom = np.flatnonzero((far > 60).sum(1) > 4)[-1]
    foot = np.arange(h)[:, None] > bottom - h * .045
    k = (a / PAPER).mean(2)
    # 影：足もとで、紙の色がそのまま暗くなった所。茶色い靴のつやは、もっと赤いので分かれる
    shade = foot & (np.abs(a - PAPER * k[..., None]).max(2) < 26) & (k > .42) & (a[..., 0] < a[..., 2] * np.where(k > .64, 1.42, 1.17))
    # 紙の色：明るくて、少しだけ黄色い。白いシャツは青みがあり、肌はもっと赤いので分かれる
    warm = a[..., 0] - a[..., 2]
    pale = (a.min(2) > 188) & (warm > 7) & (warm < 40)
    # 首元の白いシャツは紙の色と近い子がいるので、囲まれたすき間として抜かない。範囲は、紺の上着が始まる高さから決める
    chest = np.zeros((h, w), bool)
    # 上着は紺から墨色まで。髪は茶色がかっているので分かれる
    navy = ndimage.binary_opening((warm < 2) & (a.max(2) < 130), np.ones((3, 3)))
    collars = []
    for x0, x1, y0, y1 in boxes:
        tall = y1 - y0
        head = far[y0:y0 + int(tall * .12), x0:x1] > 60
        middle = x0 + np.average(np.arange(x1 - x0), weights=head.sum(0))
        inside = navy[:, int(middle - tall * .11):int(middle + tall * .11)].sum(1)
        top = y0 + int(tall * .1) + np.argmax(inside[y0 + int(tall * .1):] > tall * .035)
        # 首をかしげている子がいるので、首元のまん中は頭と上着の中間にする
        coat = navy[top + int(tall * .04):top + int(tall * .14), x0:x1]
        middle = (middle + x0 + np.average(np.arange(x1 - x0), weights=coat.sum(0) + 1e-6)) / 2
        collars.append((slice(int(top - tall * .05), int(top + tall * .07)), slice(int(middle - tall * .055), int(middle + tall * .055))))
        for y in range(int(top - tall * .016), int(y0 + tall * .38)):
            # 襟の所で広く、下へ行くほど細い。広いままだと、腕と腰の間まで守ってしまう
            half = max(.02, min(.036 + (y - top) / tall * .7, .058 - (y - top) / tall * .16)) * tall
            chest[y, int(middle - half):int(middle + half)] = True
    # 外から続く紙の色。シャツへは、細いすき間から入りこまないよう、広くつながる所だけ
    flat = far < 7
    def reach(m):
        label, n = ndimage.label(m)
        edge = np.unique(np.concatenate([label[0], label[-1], label[:, 0], label[:, -1]]))
        return np.isin(label, edge[edge > 0])
    back = reach(flat & ~chest) | ndimage.binary_dilation(reach(ndimage.binary_erosion(flat, iterations=2, border_value=1)), iterations=3, mask=flat)
    # 髪のすき間、足の間、腕と体の間。まわりを囲まれていても、紙の色そのものを含むなら背景
    hole, n = ndimage.label(pale & ~back & ~chest, np.ones((3, 3)))
    if n:
        ids = np.arange(1, n + 1)
        size, pure = ndimage.sum(pale, hole, ids), ndimage.sum(far < 7, hole, ids)
        back |= np.isin(hole, ids[(pure > 5) & (pure > size * .22)])
    # 髪のまわりの白いにじみ。袖口や襟も白くて小さいので、まわりの暗い色が髪の茶色か、上着の紺かで見分ける
    speck, n = ndimage.label((a.min(2) > 170) & (np.abs(warm) < 45) & ~back & ~chest, np.ones((3, 3)))
    deep = a.max(2) < 150
    for i, at in enumerate(ndimage.find_objects(speck), 1):
        y, x = (slice(max(0, v.start - 6), v.stop + 6) for v in at)
        me = speck[y, x] == i
        if me.sum() > 900 or not (ndimage.binary_dilation(me, iterations=3) & back[y, x]).any():
            continue
        ring = ndimage.binary_dilation(me, iterations=5) & deep[y, x]
        if ring.sum() > 6 and np.median(warm[y, x][ring]) > 3:
            back[y, x] |= me
    back = ndimage.binary_propagation(back, mask=back | (pale & ~chest & ndimage.binary_dilation(back, iterations=3)) | shade)
    # 首と紺の上着にはさまれた所はシャツの襟。背景として抜けていたら戻す
    coats = ndimage.binary_opening(navy, np.ones((3, 3)), iterations=2)
    left = lambda m: np.logical_or.accumulate(m, 1)
    right = lambda m: left(m[:, ::-1])[:, ::-1]
    for at in collars:
        body, coat = ~back[at], coats[at] & ~back[at]
        back[at] &= ~((left(coat) & right(body)) | (left(body) & right(coat)))
    # 体から離れた、ごく小さなかけらは消す
    bits, n = ndimage.label(~back, np.ones((3, 3)))
    back |= np.isin(bits, np.flatnonzero(ndimage.sum(~back, bits, np.arange(n + 1)) < 140)) & (bits > 0)
    return matte(a, back, back & shade & (k < .985), k)


def face_area(a, box):
    # 顔の肌のつながりを囲む範囲。口の中の歯と白目を、背景のすき間と間違えないため
    x0, x1, y0, y1 = box
    tall = y1 - y0
    part = a[y0:y0 + int(tall * .2), x0:x1]
    skin = (part[..., 0] > 205) & (part[..., 1] > 150) & (part[..., 1] < 226) & (part[..., 0] - part[..., 2] > 34)
    label, n = ndimage.label(ndimage.binary_opening(skin, np.ones((3, 3))))
    keep = np.zeros(a.shape[:2], bool)
    if n:
        face = label == 1 + np.argmax(ndimage.sum(skin, label, np.arange(1, n + 1)))
        rows = np.logical_or.accumulate(face, 1) & np.logical_or.accumulate(face[:, ::-1], 1)[:, ::-1]
        cols = np.logical_or.accumulate(face, 0) & np.logical_or.accumulate(face[::-1], 0)[::-1]
        keep[y0:y0 + part.shape[0], x0:x1] = ndimage.binary_erosion(rows & cols, iterations=5)
    return keep


def cutout_active(a, boxes, sure, keep=(), fine=None, wisp=None):
    """動きのあるポーズ（個性のある部員）の背景を抜く。上げた腕と首の間も抜き、歯・白いヘアバンド・髪かざりは残す。
    sure は macOS の切り抜きが人物とみた強さ（0〜1、design/people/mask.swift）"""
    h, w = a.shape[:2]
    far = np.abs(a - PAPER).max(2)
    k = (a / PAPER).mean(2)
    warm = a[..., 0] - a[..., 2]
    bottom = np.flatnonzero((far > 60).sum(1) > 4)[-1]
    foot = np.arange(h)[:, None] > bottom - h * .045
    shade = foot & (np.abs(a - PAPER * k[..., None]).max(2) < 26) & (k > .42) & (a[..., 0] < a[..., 2] * np.where(k > .64, 1.42, np.where(k > .54, 1.36, 1.17)))
    flat = far < 7
    faces = np.logical_or.reduce([face_area(a, box) for box in boxes])
    for y, x, radius in keep:
        faces |= (np.arange(h)[:, None] - y) ** 2 + (np.arange(w) - x) ** 2 < radius ** 2
    label, n = ndimage.label(ndimage.binary_erosion(flat, iterations=2, border_value=1))
    edge = np.unique(np.concatenate([label[0], label[-1], label[:, 0], label[:, -1]]))
    back = ndimage.binary_dilation(np.isin(label, edge[edge > 0]), iterations=3, mask=flat)
    # 残った紙の色：まわりの明るい所まで見て、紙の色そのものが主なら背景。シャツや小物の白は、少し違う色が主になる
    pale = (a.min(2) > 188) & (warm > -6) & (warm < 40)
    deep = a.max(2) < 150
    solid = np.zeros((h, w), bool)
    parts, n = ndimage.label(pale & ~back & ~faces)
    for i, at in enumerate(ndimage.find_objects(parts), 1):
        me = parts[at] == i
        size, pure = me.sum(), (far[at][me] < 1).mean()
        if size > 30 and pure >= .22:
            back[at] |= me
        elif pure < .15 and size > 100 and sure[at][me].mean() > .8 or size > 250 and pure < .1:
            solid[at] |= me         # シャツ・ヘアバンド・カップなどの白
    # 外とつながった細いすき間
    rest, n = ndimage.label(flat & ~back & ~faces & ~solid)
    for i, at in enumerate(ndimage.find_objects(rest), 1):
        y, x = (slice(max(0, v.start - 7), v.stop + 7) for v in at)
        me = rest[y, x] == i
        near = ndimage.binary_dilation(me, iterations=4) & pale[y, x]
        ring = ndimage.binary_dilation(me, iterations=6) & deep[y, x]
        hair = ring.sum() > 6 and np.median(warm[y, x][ring]) > 3
        if np.median(far[y, x][near]) < (5 if me.sum() > 40 else 14 if hair else 7) or sure[y, x][me].mean() < .3:
            back[y, x] |= me
    # 髪のまわりの、紙の色のにじみ。人物とみた所の白（花の髪かざりなど）は残す
    speck, n = ndimage.label((a.min(2) > 170) & (np.abs(warm) < 45) & ~back & ~faces & ~solid, np.ones((3, 3)))
    for i, at in enumerate(ndimage.find_objects(speck), 1):
        y, x = (slice(max(0, v.start - 6), v.stop + 6) for v in at)
        me = speck[y, x] == i
        if me.sum() > 900 or sure[y, x][me].mean() > .985 or not (ndimage.binary_dilation(me, iterations=3) & back[y, x]).any():
            continue
        ring = ndimage.binary_dilation(me, iterations=5) & deep[y, x]
        if ring.sum() > 6 and np.median(warm[y, x][ring]) > 3:
            back[y, x] |= me
    back = ndimage.binary_propagation(back, mask=back | (pale & (far < 14) & ~faces & ~solid & ndimage.binary_dilation(back, iterations=3)) | shade)
    bits, n = ndimage.label(~back, np.ones((3, 3)))
    back |= np.isin(bits, np.flatnonzero(ndimage.sum(~back, bits, np.arange(n + 1)) < 140)) & (bits > 0)
    if fine:
        hair, blue = strands(a, fine)
        gap = within((h, w), fine['hair']) & ~within((h, w), fine['keep']) & (far < 14)      # 首や手のそばの、紙の色そのもの
        back = np.where(hair, a.min(2) > 205, (back | gap) & ~blue)
    if wisp:
        hair = wisps(a, boxes, np.array(wisp[0], float), wisp[1])
        back = np.where(hair, back | (a.min(2) > 212), back)
        fine = dict(tone=wisp[0], area=(hair, np.zeros((h, w), bool)))
    return matte(a, back, back & shade & (k < .985), k, fine)


def shrink(a, size):
    # 透ける所の色がにじまないよう、透け具合を掛けてから縮める
    alpha = a[..., 3:] / 255
    planes = [Image.fromarray(x.astype('float32')).resize(size, Image.LANCZOS) for x in np.moveaxis(np.dstack([a[..., :3] * alpha, alpha * 255]), 2, 0)]
    out = np.dstack([np.asarray(x) for x in planes])
    cover = np.clip(out[..., 3:], 0, 255) / 255
    return Image.fromarray(np.dstack([np.clip(out[..., :3] / np.maximum(cover, .004), 0, 255), cover * 255]).round().astype('uint8'))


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


def apart(a, cut, fill, gap=90):
    y, above, below = cut
    out = np.empty((a.shape[0], a.shape[1] + gap, *a.shape[2:]), a.dtype)
    out[:] = fill
    for rows, x in ((slice(0, y), above), (slice(y, None), below)):
        out[rows, :x] = a[rows, :x]
        out[rows, x + gap:] = a[rows, x:]
    return out


def figures(path):
    a = np.asarray(Image.open(path).convert('RGB')).astype(float)
    base = paper(a)
    cut = APART.get(int(path.parent.name))
    if cut:
        a = apart(a, cut, base)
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
    scale = min((BODY[1] - 16) / tall, (BODY[0] - 10) / wide) * SIZE.get(int(path.parent.name), 1)
    mask = path.with_name('mask.png')
    if mask.exists():
        shape = np.asarray(Image.open(mask).convert('L')) / 255
        a = cutout_active(toned(a, base), boxes, apart(shape, cut, 0) if cut else shape, KEEP.get(int(path.parent.name), ()), FINE.get(int(path.parent.name)), WISP.get(int(path.parent.name)))
    else:
        a = cutout(toned(a, base), boxes)
    board = Image.new('RGBA', (BODY[0] * 3, BODY[1]), (0, 0, 0, 0))
    for i, (x0, x1, y0, y1) in enumerate(boxes):
        pad = int(a.shape[1] * .004)
        x0, x1 = max(0, x0 - pad), min(a.shape[1], x1 + pad)
        y0, y1 = max(0, y0 - pad), min(a.shape[0], y1 + pad)
        size = (int(round((x1 - x0) * scale)), int(round((y1 - y0) * scale)))
        part = shrink(a[y0:y1, x0:x1], size)
        # 足の位置をそろえて、まん中に置く。となりの枠へははみ出させない
        left = max(0, (BODY[0] - size[0]) // 2)
        board.paste(part.crop((0, 0, min(size[0], BODY[0]), size[1])), (i * BODY[0] + left, BODY[1] - 6 - size[1]))
    return board, [round((b[3] - b[2]) / tall, 3) for b in boxes], round(wide / tall, 3)


def save(picture, file, quality, limit):
    for q in range(quality, 50, -4):
        buffer = BytesIO()
        picture.save(buffer, 'WEBP', quality=q, method=6, alpha_quality=60)
        if buffer.tell() <= limit:
            break
    (OUT / file).write_bytes(buffer.getvalue())
    return dict(file=file, width=picture.width, height=picture.height, quality=q, bytes=buffer.tell())


def main():
    source = Path(sys.argv[1])
    only = '--body' in sys.argv
    todo = [int(x) for x in sys.argv[2:] if x != '--body'] or list(range(149))
    OUT.mkdir(parents=True, exist_ok=True)
    RECORD.parent.mkdir(parents=True, exist_ok=True)
    record = {x['base']: x for x in json.loads(RECORD.read_text())} if RECORD.exists() else {}
    for base in todo:
        folder = source / f'{base:03d}'
        if only:
            board, heights, wide = figures(folder / 'body.png')
            record[base].update(body=save(board, f'b{base:03d}.webp', 84, 90000), heights=heights, wide=wide)
            print(base, record[base]['body']['bytes'], heights, wide, flush=True)
            continue
        cut = faces(folder / 'faces.png')
        strips = [save(s, f'f{base:03d}-{i + 1}.webp', 80, 34000) for i, s in enumerate(cut)]
        tiny = save(small(cut), f's{base:03d}.webp', 76, 24000)
        board, heights, wide = figures(folder / 'body.png')
        record[base] = dict(base=base, faces=strips, small=tiny, body=save(board, f'b{base:03d}.webp', 84, 90000), heights=heights, wide=wide)
        print(base, [s['bytes'] for s in strips], tiny['bytes'], record[base]['body']['bytes'], heights, wide, flush=True)
    # いくつかに分けて同時に作っても、記録を消し合わない
    with open(RECORD, 'r+' if RECORD.exists() else 'w+', encoding='utf-8') as f:
        fcntl.flock(f, fcntl.LOCK_EX)
        old = f.read()
        whole = {x['base']: x for x in json.loads(old)} if old.strip() else {}
        whole.update({k: record[k] for k in todo})
        f.seek(0)
        f.truncate()
        f.write(json.dumps([whole[k] for k in sorted(whole)], ensure_ascii=False, indent=1) + '\n')


if __name__ == '__main__':
    main()
