#!/usr/bin/env python3
"""各言語の訳（design/i18n/<言語>/*.txt）を、ゲームの辞書 tsukurikata/js/i18n/<言語>.js にまとめる。
   訳のかぎは日本語の原文から作る10桁の番号。英語の辞書（i18n-en.js）の全項目が原稿で、master.json に番号・日本語・英語を書き出す。
   1行に「番号 訳」。改行は \\n と書く。訳の {0} などは日本語の原文にあるものだけ使える。
   ゲームで選べるのは、全項目の98%以上が訳せた言語だけ（足りない文は英語で出る）。
   python3 design/i18n/build.py"""
import hashlib, json, re, sys
from pathlib import Path
HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
s = (ROOT / 'tsukurikata/js/i18n-en.js').read_text()
EN = json.loads(s[s.index('=') + 1:s.index(';\nwindow.SUIB')])
hid = lambda ja: hashlib.sha1(ja.encode()).hexdigest()[:10]
master = {hid(k): [k, v] for k, v in EN.items()}
assert len(master) == len(EN), '番号が重なった'
(HERE / 'master.json').write_text(json.dumps(master, ensure_ascii=False, indent=0) + '\n')
ORDER = ['ko', 'zh-Hans', 'zh-Hant', 'es', 'fr', 'de', 'pt-BR', 'it', 'nl', 'ru', 'tr', 'id', 'vi', 'th']
slots = lambda t: set(re.findall(r'\{\d+\}', t))
ready, report = [], {}
for lang in ORDER:
  d = HERE / lang
  if not d.exists(): continue
  out, bad = {}, []
  for f in sorted(d.glob('*.txt')):
    for n, line in enumerate(f.read_text().splitlines(), 1):
      if not line.strip(): continue
      i, _, text = line.partition(' ')
      text = text.replace('\\n', '\n')
      if i not in master: bad.append(f'{f.name}:{n} 知らない番号 {i}'); continue
      ja, en = master[i]
      if not text.strip() and en.strip(): bad.append(f'{f.name}:{n} 空 {i}'); continue
      if not slots(text) <= slots(ja): bad.append(f'{f.name}:{n} 変数 {i} {sorted(slots(text))} / {sorted(slots(ja))}'); continue
      if slots(en) - slots(text): bad.append(f'{f.name}:{n} 変数が足りない {i} {sorted(slots(en) - slots(text))}')
      out[ja] = text
  cover = len(out) / len(master)
  report[lang] = {'訳': len(out), '全': len(master), '割合': round(cover, 4), '問題': len(bad)}
  for b in bad[:20]: print(lang, b)
  (ROOT / 'tsukurikata/js/i18n' / f'{lang}.js').write_text("'use strict';\n/* " + lang + " の表示用原稿。design/i18n/build.pyで生成する。 */\n(window.TSUKURIKATA_I18N=window.TSUKURIKATA_I18N||{})['" + lang + "']=" + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
  if cover >= 0.98 or lang in sys.argv[1:]: ready.append(lang)
ver = hashlib.sha1(''.join((ROOT / 'tsukurikata/js/i18n' / f'{l}.js').read_text() for l in ready).encode()).hexdigest()[:8]
(ROOT / 'tsukurikata/js/i18n/langs.js').write_text("'use strict';\n/* ゲームで選べる言語（日本語・英語のほか）。design/i18n/build.pyで生成する。 */\nwindow.SUIBU_LANGS=" + json.dumps(ready) + ";\nwindow.SUIBU_LANGS_VERSION='" + ver + "';\n")
print(json.dumps({'選べる言語': ready, '各言語': report}, ensure_ascii=False))
