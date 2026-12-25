"""文字のないアイコンの見本（2026年12月25日、オーナーの「アイコンが日本語だと避けるのでは？」）。
採用中の design/icon-typeset/paper.svg のトランペットの線画をそのまま使い、題名を外して大きく斜めに置く。生成画像は使わない。
  python3 design/icon-wordless/build.py"""
import re
from pathlib import Path
H=Path(__file__).resolve().parent;src=(H.parent/'icon-typeset/paper.svg').read_text(encoding='utf-8')
horn=re.search(r'<g transform="rotate\(-8 512 700\)[^>]*>(.*?)</g>',src,re.S)[1]
# 文字がないぶん、小さくしても線が消えないように太らせる
horn2=re.sub(r'stroke-width="(\d+)"',lambda m:f'stroke-width="{round(int(m[1])*1.3)}"',horn)
def make(name,paper,ink,brass):
    g=horn2.replace('#F1EBDD','PAPER').replace('#1E3844',ink).replace('#AB733C',brass).replace('PAPER',paper)
    # 線画の真ん中（513,594）を、アイコンの真ん中へ
    (H/f'{name}.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><title>文字のない案・{name}</title><path d="M0 0h1024v1024H0z" fill="{paper}"/><g transform="translate(530 575) rotate(-30) scale(1.2) translate(-513 -594)" stroke-linecap="round" stroke-linejoin="round">{g}</g></svg>',encoding='utf-8')
make('paper','#F1EBDD','#1E3844','#AB733C');make('navy','#1E3844','#F1EBDD','#D9A566')
