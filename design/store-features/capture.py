#!/usr/bin/env python3
# 撮影専用のシミュレータとアプリのコピーを使う。製品・実機・実際のセーブは変更しない。
import argparse, hashlib, json, shutil, subprocess, time
from pathlib import Path
from PIL import Image
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
BUILT=Path('/private/tmp/tsukurikata-store-sim/Build/Products/Debug-iphonesimulator/Tsukurikata.app')
import os
# iPhoneとiPadを同時に撮るときは、CAPTURE_COPYでコピーの置き場所を分ける
COPY=Path(os.environ.get('CAPTURE_COPY','/private/tmp/tsukurikata-features-capture/Tsukurikata.app'))
BUNDLE='io.github.hy218355-bit.tsukurikata'
def run(*args,check=True,timeout=60):
 return subprocess.run(args,check=check,timeout=timeout,capture_output=True,text=True)
def prepare():
 if COPY.exists(): shutil.rmtree(COPY)
 shutil.copytree(BUILT,COPY)
 js=(HERE/'capture.js').read_text().replace('__FIXTURE__',(HERE.parent/'app-store/fixture.json').read_text()).replace('__LANGUAGE__',json.dumps(args.language)).replace('__HERO__',json.dumps(args.hero)).replace('__GRADUATE__',json.dumps(args.graduate))
 (COPY/'selftest.js').write_text(js)
 files=list((ROOT/'tsukurikata').rglob('*'))
 checked=0
 for src in files:
  if src.is_file():
   dst=COPY/'Game/tsukurikata'/src.relative_to(ROOT/'tsukurikata')
   if not dst.is_file() or hashlib.sha256(src.read_bytes()).digest()!=hashlib.sha256(dst.read_bytes()).digest():
    raise RuntimeError('同梱ゲームが一致しません: '+str(src))
   checked+=1
 return checked
p=argparse.ArgumentParser();p.add_argument('--device',required=True);p.add_argument('--name',required=True);p.add_argument('--language',choices=['ja','en','ko','zh-Hans','zh-Hant','es','fr','de','pt-BR','it','nl','ru','tr','id','vi','th'],required=True);p.add_argument('--hero',default='m2026-j14-79c84182',help='部員カードで見せる部員のid（既定は福田 楓）');p.add_argument('--graduate',default='m2026-n6-79c84182',help='卒業の場面で見せる3年生のid（既定は、3学年の姿が並ぶ小川 栞）');p.add_argument('--shots',nargs='+',default=['week:light','play:light','members:light','member:light','play:dark']);args=p.parse_args()
checked=prepare()
run('xcrun','simctl','install',args.device,str(COPY),timeout=120)
run('xcrun','simctl','status_bar',args.device,'override','--time',os.environ.get('CAPTURE_TIME','9:41'),'--batteryState','charged','--batteryLevel','100','--cellularBars','4','--wifiBars','3')
# 各国語の実画面は大きいので、CAPTURE_OUTでリポジトリの外へ出せる
out=Path(os.environ.get('CAPTURE_OUT',HERE/'screenshots'));out.mkdir(parents=True,exist_ok=True)
manifest=[]
for spec in args.shots:
 scene,theme=spec.split(':');name=f'{args.name}-{scene}-{theme}'
 run('xcrun','simctl','terminate',args.device,BUNDLE,check=False)
 run('xcrun','simctl','ui',args.device,'appearance',theme)
 data=Path(run('xcrun','simctl','get_app_container',args.device,BUNDLE,'data').stdout.strip())
 report=data/'Documents/selftest.txt';report.unlink(missing_ok=True)
 result=run('xcrun','simctl','launch',args.device,BUNDLE,'-selftest','-tab',scene)
 deadline=time.monotonic()+240;logs=''
 while time.monotonic()<deadline:
  logs=report.read_text() if report.exists() else ''
  if 'CAPTURE_FAILED' in logs or '[web] error:' in logs or '[web] rejection:' in logs:raise RuntimeError(logs)
  lines=[x for x in logs.splitlines() if 'CAPTURE_READY ' in x]
  if lines:break
  time.sleep(.5)
 else:raise RuntimeError('撮影の準備が時間切れ: '+logs)
 meta=json.loads(lines[-1].split('CAPTURE_READY ',1)[1])
 if meta['scrollWidth']>meta['width'] or meta['brokenImages']:raise RuntimeError(str(meta))
 # 長い準備のあとは表示の固定が外れることがあるので、撮る直前にもう一度かける
 run('xcrun','simctl','status_bar',args.device,'override','--time',os.environ.get('CAPTURE_TIME','9:41'),'--batteryState','charged','--batteryLevel','100','--cellularBars','4','--wifiBars','3');time.sleep(1)
 run('xcrun','simctl','io',args.device,'screenshot',str(out/(name+'.png')))
 # App Storeはアルファチャンネルを受け付けないため、見た目を保ってRGBで保存する。
 Image.open(out/(name+'.png')).convert('RGB').save(out/(name+'.png'))
 (out/(name+'.log')).write_text(logs)
 meta.update(file=name+'.png',matchingGameResources=checked)
 manifest.append(meta);print(json.dumps(meta,ensure_ascii=False),flush=True)
 run('xcrun','simctl','terminate',args.device,BUNDLE,check=False)
(out/(args.name+'-checks.json') if 'CAPTURE_OUT' in os.environ else HERE/(args.name+'-checks.json')).write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
