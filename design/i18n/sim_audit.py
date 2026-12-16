"""訳した画面をiOSのシミュレータ（WebKit）で開き、文字の重なり・はみ出し・日本語の取り残しを16言語で調べる。
  python3 design/i18n/sim_audit.py iphone|ipad [言語…]
Chromiumのプレビューでは出ない崩れがある（<summary>の中のautoの列が、訳す前の日本語の幅のまま残る）ので、ここで確かめる。
先にシミュレータ用のデバッグビルドを作っておく（場所はAUDIT_APP。既定は/private/tmp/tsukurikata-store-sim）。ゲームのファイルは今のtsukurikata/を入れ直すので、毎回のビルドは要らない。
各行の{}が空なら問題なし。列見出しの+2pxは目に見えない差。"""
import json,os,shutil,subprocess,sys,tempfile,time
from pathlib import Path
R=Path(__file__).resolve().parents[2];S=Path(os.environ.get('AUDIT_OUT') or tempfile.mkdtemp(prefix='tsukurikata-audit-'));APP=Path(os.environ.get('AUDIT_APP','/private/tmp/tsukurikata-store-sim/Build/Products/Debug-iphonesimulator/Tsukurikata.app'));B='io.github.hy218355-bit.tsukurikata'
dev=os.environ.get('AUDIT_DEVICE') or {'iphone':'F23140A0-5295-427F-A708-0D2B3303A8CB','ipad':'BC8683F5-D125-456D-96CC-0F3ADB9DB064'}[sys.argv[1]]
langs=sys.argv[2:] or 'ja en ko zh-Hans zh-Hant es fr de pt-BR it nl ru tr id vi th'.split()
c=S/sys.argv[1]/'Tsukurikata.app';shutil.rmtree(c,ignore_errors=True);shutil.copytree(APP,c)
shutil.copytree(R/'tsukurikata',c/'Game/tsukurikata',dirs_exist_ok=True)
(c/'selftest.js').write_text((Path(__file__).with_name('sim_audit.js')).read_text().replace('__FIXTURE__',(R/'design/app-store/fixture.json').read_text()).replace('__LANGS__',json.dumps(langs)))
def sim(*a): return subprocess.run(['xcrun','simctl',*a],capture_output=True,text=True,timeout=400)
sim('boot',dev);sim('bootstatus',dev);print(sim('install',dev,str(c)).stderr)
sim('terminate',dev,B);rep=Path(sim('get_app_container',dev,B,'data').stdout.strip())/'Documents/selftest.txt';rep.unlink(missing_ok=True)
sim('launch',dev,B,'-selftest');end=time.time()+900;t=''
while time.time()<end:
    t=rep.read_text() if rep.exists() else ''
    if 'AUDIT_DONE' in t or 'CAPTURE_FAILED' in t: break
    time.sleep(2)
(S/f'{sys.argv[1]}.txt').write_text(t);sim('terminate',dev,B)
for l in t.splitlines():
    if 'AUDIT ' in l or 'FAILED' in l or 'error' in l: print(l[:3000])
