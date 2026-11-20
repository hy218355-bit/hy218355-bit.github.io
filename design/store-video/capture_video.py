#!/usr/bin/env python3
"""ストア動画の素材を撮る。撮影専用のシミュレータとアプリのコピーを使い、製品・実機・実際のセーブは変更しない。
   python3 design/store-video/capture_video.py --device <シミュレータID> --language ja|en --out <出力フォルダ>
   出力：screen.mov（シミュレータの録画・音なし）、game.wav（ゲームの音）、marks.json（台本の区切りの時刻）"""
import argparse, base64, hashlib, json, os, shutil, signal, subprocess, time, wave
from pathlib import Path
HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
BUILT = Path('/private/tmp/tsukurikata-store-sim/Build/Products/Debug-iphonesimulator/Tsukurikata.app')
BUNDLE = 'io.github.hy218355-bit.tsukurikata'
p = argparse.ArgumentParser(); p.add_argument('--device', required=True); p.add_argument('--language', choices=['ja', 'en'], required=True); p.add_argument('--out', required=True)
args = p.parse_args()
OUT = Path(args.out); OUT.mkdir(parents=True, exist_ok=True)
COPY = Path(f'/private/tmp/tsukurikata-video-capture-{args.device[:8]}/Tsukurikata.app')
def run(*a, check=True, timeout=120): return subprocess.run(a, check=check, timeout=timeout, capture_output=True, text=True)
if COPY.exists(): shutil.rmtree(COPY)
shutil.copytree(BUILT, COPY)
js = (HERE / 'capture_video.js').read_text().replace('__FIXTURE__', (ROOT / 'design/app-store/fixture.json').read_text()).replace('__LANGUAGE__', json.dumps(args.language))
(COPY / 'selftest.js').write_text(js)
for src in (ROOT / 'tsukurikata').rglob('*'):
  if src.is_file():
    dst = COPY / 'Game/tsukurikata' / src.relative_to(ROOT / 'tsukurikata')
    if not dst.is_file() or hashlib.sha256(src.read_bytes()).digest() != hashlib.sha256(dst.read_bytes()).digest():
      raise SystemExit('同梱ゲームが一致しません: ' + str(src))
run('xcrun', 'simctl', 'install', args.device, str(COPY))
run('xcrun', 'simctl', 'ui', args.device, 'appearance', 'light')
run('xcrun', 'simctl', 'status_bar', args.device, 'override', '--time', '9:41', '--batteryState', 'charged', '--batteryLevel', '100', '--cellularBars', '4', '--wifiBars', '3')
run('xcrun', 'simctl', 'terminate', args.device, BUNDLE, check=False)
data = Path(run('xcrun', 'simctl', 'get_app_container', args.device, BUNDLE, 'data').stdout.strip())
report = data / 'Documents/selftest.txt'; report.unlink(missing_ok=True)
run('xcrun', 'simctl', 'launch', args.device, BUNDLE, '-selftest', '-tab', 'play')
def log(): return report.read_text(errors='replace') if report.exists() else ''
def wait(word, sec):
  end = time.monotonic() + sec
  while time.monotonic() < end:
    t = log()
    if 'VIDEO_FAILED' in t or '[web] error:' in t: raise SystemExit(t[-3000:])
    if word in t: return t
    time.sleep(0.2)
  raise SystemExit(f'{word} が時間切れ: ' + log()[-2000:])
ready = wait('VIDEO_READY', 240)
print([x for x in ready.splitlines() if 'VIDEO_READY' in x][-1], flush=True)
movie = OUT / 'screen.mov'; movie.unlink(missing_ok=True)
recorder = subprocess.Popen(['xcrun', 'simctl', 'io', args.device, 'recordVideo', '--codec=h264', '--force', str(movie)], stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
done = wait('VIDEO_DONE', 180)
time.sleep(1.0)
recorder.send_signal(signal.SIGINT)
recorder.wait(timeout=60)
wait('AUDIO_END', 240)
t = log()
info = json.loads([x for x in t.splitlines() if 'VIDEO_DONE ' in x][-1].split('VIDEO_DONE ', 1)[1])
chunks = {}
for line in t.splitlines():
  if 'AUDIO_CHUNK ' in line:
    _, rest = line.split('AUDIO_CHUNK ', 1); i, b64 = rest.split(' ', 1); chunks[int(i)] = base64.b64decode(b64)
pcm = b''.join(chunks[i] for i in sorted(chunks))
assert len(pcm) == info['frames'] * 4, ('音の長さが合わない', len(pcm), info['frames'])
with wave.open(str(OUT / 'game.wav'), 'wb') as w:
  w.setnchannels(2); w.setsampwidth(2); w.setframerate(int(info['sr'])); w.writeframes(pcm)
(OUT / 'marks.json').write_text(json.dumps(info, ensure_ascii=False, indent=1) + '\n')
run('xcrun', 'simctl', 'terminate', args.device, BUNDLE, check=False)
print(json.dumps({k: v for k, v in info.items() if k != 'marks'} | {'marks': [m[0] for m in info['marks']], 'movie': movie.stat().st_size}, ensure_ascii=False))
