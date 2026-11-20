# 3つの原稿と、App Store Connect の日本語の紹介文（17曲へ直す）をまとめ、長さを確かめて JSON にする
#   python3 -I design/app-store/l10n/build.py <ASCから読んだmeta.json>
import json, sys, runpy
from pathlib import Path
HERE = Path(__file__).resolve().parent
L = {}
for p in ['part1.py', 'part2.py', 'part3.py']: L.update({k: v for k, v in runpy.run_path(str(HERE / p))['L'].items()})
meta = json.loads(Path(sys.argv[1]).read_text())
ja = meta['v:ja']['description']
if '17曲' not in ja:
  ja = ja.replace('15曲', '17曲').replace('・パッヘルベル「カノン」\n', '・パッヘルベル「カノン」\n・ビゼー《アルルの女》第2組曲より「メヌエット」\n・グルック「精霊の踊り」\n')
assert '17曲' in ja and '精霊の踊り' in ja
L['ja']['desc'] = ja
LIM = dict(name=30, subtitle=30, keywords=100, promo=170, desc=4000, whats=4000)
bad = []
for loc, d in L.items():
  for k, n in LIM.items():
    if k in d and len(d[k]) > n: bad.append(f'{loc} {k} {len(d[k])}>{n}')
  if 'keywords' in d and (', ' in d['keywords'] or len(d['keywords'].encode()) > 100 and loc in ('ko', 'zh-Hans', 'zh-Hant', 'th')):
    bad.append(f"{loc} keywords bytes {len(d['keywords'].encode())}")
print('言語', len(L), ' '.join(L))
for b in bad: print('長すぎ', b)
(HERE / 'localizations-1.1.json').write_text(json.dumps(L, ensure_ascii=False, indent=1) + '\n')
