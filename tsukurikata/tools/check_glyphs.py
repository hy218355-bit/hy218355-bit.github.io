# 画面に出てくる字のうち、同梱のフォント（本文の Zen Kaku Gothic New）に入っていない字を調べる
# 使い方: python3 tsukurikata/tools/check_glyphs.py
# 文章を足したら確かめる。足りない字があれば tools/build_fonts.py でフォントを作り直す
# （いまわざと入っていないのは ▶♩♮⤓𝄪 の5つ。端末の標準フォントで出る。độ は index.html のコメントの中だけ）
import os, glob, re
from fontTools.ttLib import TTFont
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
src = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
# 案内の全文は端末標準フォントで表示するため、ゲーム用の同梱フォントの対象から外す。
src = re.sub(r'<!-- アプリの案内：build_legal.py で生成 -->.*?<!-- アプリの案内ここまで -->', '', src, flags=re.S)
# 日本語以外の言語は端末標準フォントで表示するので、各言語の訳（js/i18n/）・韓国語の名前・訳の仕組み（i18n.js。中国語の字は元のフォントにない）は見ない。
# 英語の辞書（i18n-en.js）は、かぎの日本語（前のセーブの日誌に残る文も入る）だけを見る（build_fonts.py と同じ）
def is_ja(c):
    return '\u3000' <= c <= '\u30ff' or '\u3400' <= c <= '\u9fff' or '\uf900' <= c <= '\ufaff' or '\uff00' <= c <= '\uffef'
for f in sorted(glob.glob(os.path.join(ROOT, 'js/**/*.js'), recursive=True)):
    name = os.path.basename(f)
    if os.path.basename(os.path.dirname(f)) == 'i18n' or name in ('i18n-names-ko.js', 'i18n-names-world.js', 'i18n.js'):
        continue
    text = open(f, encoding='utf-8').read()
    src += ''.join(c for c in text if is_ja(c)) if name == 'i18n-en.js' else text
chars = {c for c in src if ord(c) > 0x7f}
for f in sorted(glob.glob(os.path.join(ROOT, 'fonts/zen-kaku-gothic-new-*.woff2'))):
    cmap = TTFont(f).getBestCmap()
    miss = sorted(c for c in chars if ord(c) not in cmap)
    print(os.path.basename(f), len(miss), ''.join(miss))
