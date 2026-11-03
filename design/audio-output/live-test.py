#!/usr/bin/env python3
# 実機には触れず、専用シミュレータを別の画面へ移してから戻し、音の復帰を確かめる。
import json, shutil, subprocess, time
from pathlib import Path
HERE=Path(__file__).resolve().parent
DEVICE='F23140A0-5295-427F-A708-0D2B3303A8CB'
BUNDLE='io.github.hy218355-bit.tsukurikata'
SOURCE=Path('/private/tmp/tsukurikata-audio-fix-sim/Build/Products/Debug-iphonesimulator/Tsukurikata.app')
COPY=Path('/private/tmp/tsukurikata-audio-live-copy/Tsukurikata.app')
def run(*args,check=True):return subprocess.run(args,check=check,text=True,capture_output=True,timeout=60)
if COPY.exists():shutil.rmtree(COPY)
shutil.copytree(SOURCE,COPY)
(COPY/'selftest.js').write_text((HERE/'live-test.js').read_text())
run('xcrun','simctl','terminate',DEVICE,BUNDLE,check=False)
run('xcrun','simctl','install',DEVICE,str(COPY))
container=Path(run('xcrun','simctl','get_app_container',DEVICE,BUNDLE,'data').stdout.strip())
report=container/'Documents/selftest.txt';report.unlink(missing_ok=True)
run('xcrun','simctl','launch',DEVICE,BUNDLE,'-selftest')
end=time.monotonic()+150
switched=False
while time.monotonic()<end:
 log=report.read_text() if report.exists() else ''
 if 'LIVE_AUDIO_READY ' in log and not switched:
  run('xcrun','simctl','launch',DEVICE,'com.apple.Preferences')
  time.sleep(2)
  run('xcrun','simctl','launch',DEVICE,BUNDLE)
  switched=True
 if 'SELFTEST OK ' in log or 'SELFTEST FAIL ' in log:
  (HERE/'live-test.log').write_text(log)
  assert 'SELFTEST OK ' in log and 'AUDIO prepared-before-web ' in log and 'AUDIO play ' in log and 'AUDIO foreground ' in log,log
  assert log.index('AUDIO prepared-before-web ') < log.index('play start '),log
  assert log.count('AUDIO prepared-before-web ')==1,log
  print(log)
  break
 time.sleep(.25)
else:raise RuntimeError('再生の確認が時間切れ')
