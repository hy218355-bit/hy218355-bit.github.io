// 専用シミュレータのコピーだけで実行する。実際の再生経路を測り、製品とセーブを変更しない。
(async()=>{
 const post=m=>webkit.messageHandlers.native.postMessage(m);
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 try{
  const end=Date.now()+120000;
  while(!S||!SAMPLES.ready||!VIR.man){
   if(SAMPLES.error||VIR.error||Date.now()>end)throw Error('音源を準備できない');
   await sleep(100);
  }
  U.fxMode='off';U.sfx=false;stopPlay();setTab('play');
  const saved=localStorage.getItem(SAVE_KEY);
  const perf=perform({members:fullBand({pitch:90,rhythm:90,tone:90,expr:90}),pieceId:'galop',cohesion:90,fam:100,venue:'hall',from:58,to:110});
  E.setVenue('hall');E.setSolo({type:'all'});E.unlock();
  playPerf(perf,'音声出力の確認');
  const meter=E.ac.createAnalyser();meter.fftSize=2048;E.chain.sum.connect(meter);
  const data=new Float32Array(meter.fftSize),read=()=>{meter.getFloatTimeDomainData(data);return Math.sqrt(data.reduce((n,x)=>n+x*x,0)/data.length);};
  await sleep(2000);
  const first={state:E.ac.state,time:E.ac.currentTime,rms:read()};
  post({type:'log',msg:'LIVE_AUDIO_READY '+JSON.stringify(first)});
  await sleep(8000);
  const last={state:E.ac.state,time:E.ac.currentTime,rms:read()};
  E.chain.sum.disconnect(meter);stopPlay();
  const unchanged=saved===localStorage.getItem(SAVE_KEY);
  post({type:'selftest',ok:first.state==='running'&&last.state==='running'&&first.rms>0.0001&&last.rms>0.0001&&last.time>first.time&&unchanged,detail:JSON.stringify({first,last,saveUnchanged:unchanged})});
 }catch(e){post({type:'selftest',ok:false,detail:String(e.message)+' '+String(e.stack)});}
})();
