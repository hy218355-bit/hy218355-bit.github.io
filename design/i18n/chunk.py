#!/usr/bin/env python3
"""訳す原稿を区切って見る。python3 design/i18n/chunk.py <開始> <終わり>（master.json の並び順）"""
import json, sys
from pathlib import Path
m = list(json.loads((Path(__file__).resolve().parent / 'master.json').read_text()).items())
a, b = int(sys.argv[1]), int(sys.argv[2])
for i, (k, (ja, en)) in enumerate(m[a:b], a):
  print(f"{k}|{ja.replace(chr(10), '⏎')}|{en.replace(chr(10), '⏎')}")
