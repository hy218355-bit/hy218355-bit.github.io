"""採用した paper.svg（紙色の地に紺のトランペット）を、製品の4か所（原稿のSVG・180px・64px・iOSの1024px）へ入れる。
paper.png は design/icon-polish/render.swift で paper.svg から描いたもの。App Store用に透過をなくしてから縮小する。
  python3 design/icon-wordless/export.py          書き出す
  python3 design/icon-wordless/export.py --check  製品の絵が原稿と同じか、大きさ・透過なし・200KB未満かを見る"""
import io,sys
from pathlib import Path
from PIL import Image
H=Path(__file__).resolve().parent;R=H.parent.parent
SVG=(H/'paper.svg').read_text(encoding='utf-8').replace('文字のない案・paper','吹奏楽部のつくりかた・紺のトランペット')
big=Image.new('RGB',(1024,1024),'#F1EBDD');src=Image.open(H/'paper.png').convert('RGBA');big.paste(src,(0,0),src)
def png(n):
    b=io.BytesIO();(big if n==1024 else big.resize((n,n),Image.Resampling.LANCZOS)).save(b,'PNG',optimize=True);return b.getvalue()
OUT={'tsukurikata/img/app-icon.svg':SVG.encode('utf-8'),'tsukurikata/icon-180.png':png(180),'tsukurikata/icon-64.png':png(64),
     'tsukurikata-ios/Tsukurikata/Assets.xcassets/AppIcon.appiconset/icon-1024.png':png(1024)}
bad=0
for p,data in OUT.items():
    f=R/p
    if '--check' not in sys.argv: f.write_bytes(data)
    now=f.read_bytes();same=now==data
    if p.endswith('.png'):
        im=Image.open(io.BytesIO(now));info=f'{im.size[0]}x{im.size[1]} {im.mode}'
        same=same and im.mode=='RGB' and im.info.get('transparency') is None and len(now)<200*1024
    else: info='SVG'
    bad+=not same;print('ok' if same else 'NG',p,info,len(now),'B')
sys.exit(bool(bad))
