'use strict';
/* アプリを離れて戻ったときの音（2026年12月24日、オーナーの「アプリから離れると音が出なくなる」）。
   iPhoneは、離れたアプリの音を止める。止められた音のしくみ（AudioContext）は、起こし直すと「動いている」と言いながら無音のままになることがある。
   そこで、離れるときに閉じて、戻ったら新しく作る。聴いていた演奏は続きから、指揮の途中なら数え始めから。
   順番が大事：①音のしくみを閉じる → ②アプリが音の準備（setActive）をやり直す → ③新しく作る。鳴っている間に②をすると音が切れる。
   採点・録音・保存には触らない。 */
const AWAY = {on: false, kind: null, at: 0, play: null};
// 指揮の途中（説明を見ている間・数え始め・演奏中）
const conductingLive = () => ['wait', 'count', 'play'].includes(CD.phase);
function audioLeave(){
  if(!E.ac) return;
  // もう離れた印があるときは、覚えたことを残す（戻った直後に、新しいしくみだけが先にできた場合）
  AWAY.kind = conductingLive() ? 'conduct' : TG.snd ? 'tune' : U.playing && E.pb ? 'play' : AWAY.on ? AWAY.kind : null;
  AWAY.on = true;
  if(AWAY.kind === 'play' && E.pb){ AWAY.at = Math.max(0, E.elapsed()); AWAY.play = {perf: E.pb.perf, opts: E.pb.opts}; }
  if(TG.snd){ TG.snd = null; cancelAnimationFrame(TG.raf); }
  cancelAnimationFrame(U.raf);
  E.drop();
}
// go：続きを鳴らしてよいとき。電話のあとなど、鳴らさないほうがよいときは、止めた状態にもどす
function audioBack(go = true){
  if(!AWAY.on) return;
  const {kind, at, play} = AWAY;
  Object.assign(AWAY, {on: false, kind: null, at: 0, play: null});
  // 戻るまでの間に、本人が止めたり閉じたりしていたら、続きは鳴らさない
  if(kind === 'conduct' && !conductingLive() || kind === 'tune' && $('#tuneGame').hidden || kind === 'play' && (!U.playing || E.pb)) return;
  if(kind === 'conduct'){ const stage = CD.stage; cancelAnimationFrame(CD.raf); CD.phase = 'idle'; openConduct(stage); return; }
  if(kind === 'tune'){ if(go && E.ensure()) tgSound(true); else $('#tgPlay').textContent = '▶ 鳴らす'; return; }
  if(kind !== 'play') return;
  if(!go || !E.ensure()){ stopPlay(); return; }
  // 指揮した録音は、そのときの拍の進み方も、続きの所へ置き直す
  const saved = play.opts.saved, clock = saved ? BeatClock.fromSaved(saved.ev, E.ac.currentTime + 0.3 - at, saved.taps, saved.step) : undefined;
  E.play(play.perf, null, {...play.opts, clock, at});
  followPlayback();
}
// 電話・アラームなど、アプリを開いたまま止められたとき。止められていなければ何もしない
const audioBroken = () => !!E.ac && (E.broken || E.ac.state !== 'running');
// 鳴らし始めても音の時計が進まないときは、1回だけ作り直す
function audioWatch(pb){
  const ac = E.ac, t = ac.currentTime;
  if(pb.opts.again) return;
  setTimeout(() => {
    if(E.pb !== pb || E.ac !== ac || document.hidden || ac.currentTime - t > 0.2) return;
    pb.opts = {...pb.opts, again: true}; audioLeave(); audioBack();
  }, 1500);
}
document.addEventListener('visibilitychange', () => {
  if(window.TSUKURIKATA_NATIVE){
    // アプリでは、音の準備をやり直したアプリが audioBack を呼ぶ。合図が来なかったときだけ、自分で戻す
    if(document.hidden) audioLeave(); else setTimeout(audioBack, 1500);
    return;
  }
  // ブラウザでは、ほかのタブを見ている間も鳴らしておく。戻ったときに止められていたら作り直す
  if(!document.hidden) setTimeout(() => { if(!document.hidden && audioBroken()){ audioLeave(); audioBack(); } }, 250);
});
