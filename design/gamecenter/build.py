#!/usr/bin/env python3
"""Game Center の実績の原稿を作る（2026年11月26日、オーナーが「Game Centerの実績」を選んだ）。
   python3 design/gamecenter/build.py
   ゲームの実績（game.js の ACHIEVEMENTS）の名前と説明を、ゲームの訳（design/i18n）から16言語ぶん集めて achievements.json にする。
   IDは tsukurikata.ach.<ゲームの実績のid>。点は難しさで決め、合計は1000まで（Appleの決まり）。"""
import hashlib, json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent
src = (ROOT / 'tsukurikata/js/game.js').read_text()
body = src[src.index('const ACHIEVEMENTS = ['):]
body = body[:body.index('\n];')]
ACH = [dict(id=m[0], name=m[1], desc=m[2]) for m in re.findall(r"\{id: '(\w+)',\s*name: '([^']+)',\s*desc: '([^']+)'", body)]
assert len(ACH) == 23, len(ACH)

# 点（1〜100、合計1000まで。あとで実績を足せるよう余らせる）と絵（アイコン・もう1つのアイコン・言葉を使わない印）
ART = {
 'gold':       (15, 'award', None, ''),
 'rep':        (25, 'up', None, ''),
 'adiv':       (15, 'members', None, 'A'),
 'block':      (30, 'stage', None, ''),
 'national':   (50, 'star', None, ''),
 'ngold':      (60, 'award', 'star', ''),
 'allgold':    (30, 'award', 'award', ''),
 'full':       (30, 'members', None, '39'),
 'ensgold':    (20, 'note', None, ''),
 'ensrep':     (30, 'note', 'up', ''),
 'teien':      (20, 'conduct', None, ''),
 'skill2':     (20, None, None, '◎'),
 'coach5':     (30, 'metronome', None, '5'),
 'firstclass': (20, 'crest', None, '1'),
 'rivalwin':   (20, None, None, 'VS'),
 'years10':    (40, 'week', None, '10'),
 'ngold3':     (80, 'star', None, '×3'),
 'setall':     (60, 'award', None, '6'),
 'rival5':     (40, None, None, 'VS5'),
 'grads5':     (40, 'crest', None, '5'),
 'alumni':     (25, 'journal', None, ''),
 'allb':       (50, None, None, 'B'),
 'years20':    (60, 'week', None, '20'),
}
assert set(ART) == {a['id'] for a in ACH}
assert sum(v[0] for v in ART.values()) <= 1000

# ゲームの訳：番号は原文のsha1の先頭10字。英語は master.json、ほかは design/i18n/<言語>/cNN.txt
master = json.loads((ROOT / 'design/i18n/master.json').read_text())
def table(lang):
  t = {}
  for f in sorted((ROOT / 'design/i18n' / lang).glob('c*.txt')):
    for line in f.read_text().split('\n'):
      if len(line) > 11 and line[10] == ' ': t[line[:10]] = line[11:].lstrip(' ').replace('\\n', '\n')
  return t
LANGS = {'ko': 'ko', 'zh-Hans': 'zh-Hans', 'zh-Hant': 'zh-Hant', 'es': 'es', 'fr': 'fr', 'de': 'de', 'pt-BR': 'pt-BR', 'it': 'it', 'nl': 'nl', 'ru': 'ru', 'tr': 'tr', 'id': 'id', 'vi': 'vi', 'th': 'th'}
TAB = {k: table(v) for k, v in LANGS.items()}
# ASCの地域 → ゲームの言語（英語・スペイン語・フランス語は各地域に同じ文）
LOCALES = {'ja': 'ja', 'en-US': 'en', 'en-GB': 'en', 'en-AU': 'en', 'en-CA': 'en', 'ko': 'ko', 'zh-Hans': 'zh-Hans', 'zh-Hant': 'zh-Hant',
           'es-ES': 'es', 'es-MX': 'es', 'fr-FR': 'fr', 'fr-CA': 'fr', 'de-DE': 'de', 'pt-BR': 'pt-BR', 'it': 'it', 'nl-NL': 'nl',
           'ru': 'ru', 'tr': 'tr', 'id': 'id', 'vi': 'vi', 'th': 'th'}
# 30字（名前）・120字（説明）に入らないものだけ、短い言い方（なければ空）
SHORT = json.loads((HERE / 'short.json').read_text()) if (HERE / 'short.json').exists() else {}

def tr(ja, lang):
  if lang == 'ja': return ja
  k = hashlib.sha1(ja.encode()).hexdigest()[:10]
  if k not in master: raise SystemExit(f'訳の表にない: {ja}')
  if lang == 'en': return master[k][1]
  if k not in TAB[lang]: raise SystemExit(f'{lang} の訳がない: {ja}')
  return TAB[lang][k]

out, long = [], []
for a in ACH:
  pts, icon, icon2, mark = ART[a['id']]
  texts = {}
  for loc, lang in LOCALES.items():
    s = SHORT.get(lang, {}).get(a['id'], {})
    name, desc = s.get('name') or tr(a['name'], lang), s.get('desc') or tr(a['desc'], lang)
    if len(name) > 30 or len(desc) > 120: long.append((lang, a['id'], len(name), name, len(desc)))
    texts[loc] = {'name': name, 'desc': desc}
  out.append({'id': a['id'], 'gc': f"tsukurikata.ach.{a['id']}", 'points': pts, 'art': {'icon': icon, 'icon2': icon2, 'mark': mark}, 'texts': texts})
(HERE / 'achievements.json').write_text(json.dumps(out, ensure_ascii=False, indent=1))
for x in sorted(set(long)): print('長い', x)
print('実績', len(out), '点の合計', sum(o['points'] for o in out), '地域', len(LOCALES), '長すぎ', len(set(long)))
