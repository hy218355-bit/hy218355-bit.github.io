'use strict';
/* 舞台のあとで：本番が終わったあとの、部員と朝野先生の会話（2026年12月24日、オーナーの
   「演奏が終わった後に、先生からアドバイスとかみんなに励ましたりしてほしい」「生徒の誰かが演奏に応じて何か言うとか」「青春だからね」）。
   部員のひと言 → 先生の励まし → 別の部員の返事 → 先生のアドバイス、の順。出来・賞・その日の様子（力を出せた子・緊張した子）・
   最初の演奏・引退公演で変わる。だれが何を言うかは、その本番ごとに決まっていて、開き直しても変わらない。
   言葉だけで、採点・成長・保存には関係しない。人を責めない。先生のアドバイスは、画面で選べる練習につながるものにする。 */
const AFTER = {
  // 部員のひと言。year は、来年もある1・2年生だけが言う
  say: {
    first: ['足がふるえて、まだ止まりません。でも、楽しかったです！', '拍手って、こんなにあったかいんですね。', '音、ひっくり返っちゃいました。次は、もっとちゃんと吹きたいです。'],
    poor: ['ぜんぜん、合いませんでした。……くやしいです。', 'お客さんの顔、見られませんでした。', '練習では、できてたのに。', '帰ったら、今日の録音を聴きます。こわいけど。'],
    fair: ['途中、すごくそろった所ありましたよね？', 'もう一回、やりたいです。今度はもっとうまくできます。', '最後の音、ちゃんとみんなで終われました。'],
    good: ['今の、今までで一番じゃないですか！', 'お母さんが、客席で手を振ってました。', 'みんなの音が、背中を押してくれました。'],
    great: ['まだ、耳の中で鳴ってます。', 'このまま、時間が止まればいいのに。', '鳥肌が立ちました。自分たちの演奏なのに。', 'この部に入って、よかった。'],
    zone: ['なんだか今日は、音が勝手に飛んでいきました！', '吹いてる間、こわいものが何もなかったです。'],
    freeze: ['頭が真っ白になって……みんな、ごめんなさい。', '指が動かなくて。みんなの音に、助けてもらいました。', '手のふるえ、最後まで止まりませんでした。'],
    rep: ['やった……！ ほんとに、呼ばれましたよね？', 'まだ終わらない。まだ、みんなと吹けるんだ。', '信じられなくて、となりの子と手をにぎってました。'],
    gold: ['金賞……！ がんばってきて、よかった！', '泣くつもり、なかったんですけど。'],
    miss: ['金賞なのに、涙が出ます。もっと、みんなと吹きたかった。', 'あと一歩。この一歩、絶対に忘れません。'],
    silver: ['銀、か。……うれしいのに、くやしいです。', '笑って帰ろうって、決めてたのに。', {t: '来年、この続きをやりましょう。', year: true}],
    bronze: ['くやしい。こんなにくやしいの、はじめてです。', '明日の朝、早く来ます。音楽室、開けてください。', {t: '先輩ともっと、上に行きたかったです。', year: true}],
    senior: ['終わっちゃった……。もう一曲、吹きたいです。', 'この景色、一生忘れません。', '下手だったころから、全部ここにつながってたんですね。', '最後の音、のばしすぎちゃいました。終わりたくなくて。'],
  },
  // 先生の言葉を聞いて、別の部員が返す
  reply: {
    first: ['明日も、音楽室に集まりますよね？', 'いつか、満員の拍手をもらいたいです。'],
    up: ['先生、写真撮りましょう！ みんなで！', '帰り道、みんなでアイス食べませんか？', '次の本番、いつですか？ もう待てません。'],
    down: ['はい。……次は、笑って終わりたいです。', '先生、もう一回だけ練習しませんか。', 'みんなでなら、もっとできる気がします。'],
    freeze: ['だいじょうぶ。次は、となりで支えるから。', 'こっちも、足ふるえてたよ。いっしょだね。'],
    junior: ['先輩の音、となりで聴けて幸せでした。', '先輩、泣かないでください。……こっちまで泣いちゃうので。', '先輩たちの音、ちゃんと受け取りました。'],
  },
  // 先生の励まし
  cheer: {
    first: ['はじめての舞台に立てましたね。ここが、みんなのスタートです。', 'ふるえる音も、まっすぐでした。わたしは好きですよ、今日の演奏。', '最後まで、だれも止まりませんでした。胸を張って帰りましょう。'],
    poor: ['うまくいかない日も、ちゃんと前へ進んでいます。顔を上げましょう。', 'くやしいと思えたなら、次はきっと変わります。', '今日の音を、いっしょに覚えておきましょう。いつか、笑って話せますよ。'],
    fair: ['お客さんの顔、見えましたか？ ちゃんと届いていましたよ。', 'あと少しで、ぐっと良くなります。みんなの音は、もうそこまで来ています。', 'そろった瞬間が、たしかにありました。あの感じを増やしていきましょう。'],
    good: ['気持ちのいい演奏でした。みんなの顔が、とてもよかったです。', '拍手、長かったですね。あれは、みんながもらった拍手ですよ。', '舞台の上で、ちゃんと聴き合えていましたね。うれしくなりました。'],
    great: ['聴いていて、胸がいっぱいになりました。ありがとう。', 'いまの音は、みんなで過ごした時間の音です。', '言うことがありません。……少し泣いてもいいですか。'],
    freeze: ['だいじょうぶ。こわくても舞台に立った。それが、いちばんすごいことです。', '緊張するのは、大切に思っているからですよ。次は、いっしょに深呼吸しましょう。'],
    rep: ['おめでとう！ まだ、このみんなで演奏できますね。', '名前を呼ばれた瞬間の顔、一生忘れません。さあ、次の舞台です。'],
    gold: ['金賞、おめでとう！ みんなの毎日が、音になっていました。', '笑っていいんですよ。今日は、思いっきり喜びましょう。'],
    miss: ['金賞です。でも、くやしいですよね。その気持ちも、宝物にしましょう。', '代表には、あと一歩。その一歩を、これからの自分たちに預けましょう。'],
    silver: ['銀色の賞状、堂々と持って帰りましょう。手応えは、本物です。', 'くやしい人、手を挙げて。……わたしも挙げます。また、やりましょう。'],
    bronze: ['結果は銅でも、舞台のみんなは輝いていましたよ。', '泣いていいですよ。泣いたぶんだけ、音は強くなります。', '今日の気持ちを、明日の最初の一音にしましょう。'],
    senior: ['3年間、よくがんばりました。みんなの先生でいられて、幸せです。', '最後の音が消えるまで、だれも動きませんでしたね。忘れません。', '3年生、おつかれさま。この音は、後輩たちが受け取りました。'],
  },
  // 先生のアドバイス。画面で選べる練習の名前を使う
  advice: {
    pitch: ['次の練習は、チューニングから。音の高さがそろうと、響きが変わりますよ。', 'となりの人の音を、よく聴いてみましょう。音程は、耳から良くなります。'],
    rhythm: ['メトロノームと仲良くなりましょう。縦がそろうと、一気に上手に聞こえます。', '息を吸うタイミングを、そろえてみましょう。出だしが、ぴたっと合いますよ。'],
    tone: ['ロングトーンを、あと少しだけ長く。まっすぐな息が、いい音になります。', 'おなかに息を入れて、遠くの人へ届けるつもりで吹いてみましょう。'],
    expr: ['次は、歌うように。フレーズ練習で、いちばん聴かせたい音を決めましょう。', 'この曲の好きな場面を、みんなで話してみませんか。音に気持ちがのりますよ。'],
    read: ['まずは譜読みを進めましょう。楽譜に慣れると、まわりの音が聴こえてきます。', '苦手な小節だけ、ゆっくりくり返しましょう。近道は、そこにあります。'],
    together: ['次は合奏を増やしましょう。合わせた時間だけ、音がひとつになります。', '旋律の人を、みんなで支えてみましょう。曲の形が、くっきりしますよ。'],
    rest: ['今週はよく眠ること。元気な体が、いちばんの楽器ですよ。', 'がんばりすぎの子がいますね。ひと休みも、りっぱな練習です。'],
    keep: ['このままの調子で。小さな音ほど、ていねいに合わせていきましょう。', 'もう、自分たちで直せる力があります。気づいたことを、伝え合ってみましょう。'],
  },
};
// 演奏の出来や賞から、その日の空気を決める。p：本番の結果（S.pending か、アンサンブルの結果）
function afterMood(p, o){
  if(o.senior) return 'senior';
  const award = p.judge?.award || p.award, rep = p.judge ? p.judge.rep : p.rep;
  if(award) return rep ? 'rep' : award === 'gold' ? (o.canRep ? 'miss' : 'gold') : award;
  if(o.first) return 'first';
  return p.q >= 80 ? 'great' : p.q >= 60 ? 'good' : p.q >= 35 ? 'fair' : 'poor';
}
// いま、いちばん伸ばすとよい所。審査で言われた課題があればそれを、なければ部の様子から
function afterAdvice(s, p){
  const known = {pitch: 'pitch', rhythm: 'rhythm', tone: 'tone', expr: 'expr', read: 'read', balance: 'together', mel: 'together', lead: 'together'};
  if(p.judge){ const k = judgeMarks(p.judge).next.map(x => known[x]).find(Boolean); if(k) return k; }
  const ms = seated(s); if(!ms.length) return 'keep';
  if(ms.reduce((a, m) => a + (m.sta ?? 100), 0) / ms.length < 40) return 'rest';
  if(s.pieceId && readAvg(s, s.pieceId) < 60) return 'read';
  if(s.cohesion < 45 && ms.length > 1) return 'together';
  // 表現は、基礎が育ってから
  const low = STAT_KEYS.filter(k => k !== 'expr' || ['pitch', 'rhythm', 'tone'].every(b => bandAvg(s, b) >= 50)).sort((a, b) => bandAvg(s, a) - bandAvg(s, b))[0];
  return bandAvg(s, low) >= 82 ? 'keep' : low;
}
// 会話を作る。crew：その日ステージに立った部員。戻り値は [{m（先生なら null）, mood, text, next}]
function afterTalk(s, p, crew, o = {}){
  if(!crew.length) return [];
  const mood = afterMood(p, o), key = `${s.recruitSeed || 0}:${p.recId}`;
  const pick = (list, ...k) => list[Math.floor(hash(key, ...k) * list.length)];
  const line = (list, m, k) => { const x = pick(list.filter(x => !x.year || m.grade < 3), k); return x.t || x; };
  const one = (list, k) => list.length ? pick(list, k) : null;
  // 録音の写しには役が残らないので、いまの部員から見る
  const boss = m => (s.members.find(x => x.id === m.id) || m).title === '部長';
  const at = kind => (p.mental || []).filter(x => x.kind === kind).map(x => crew.find(m => m.id === x.mid)).filter(Boolean);
  const happy = ['great', 'good', 'rep', 'gold'].includes(mood), froze = at('freeze'), zone = at('zone');
  // 話す人：引退公演は3年生。頭が真っ白になった子がいて、結果も重い日はその子。力を出せた子がいる明るい日はその子
  let a, kind = mood;
  if(mood === 'senior') a = crew.find(m => m.grade === 3 && boss(m)) || one(crew.filter(m => m.grade === 3), 'a');
  else if(froze.length && !happy && mood !== 'first'){ a = one(froze, 'a'); kind = 'freeze'; }
  else if(zone.length && (happy || mood === 'fair') && hash(key, 'zone') < .6){ a = one(zone, 'a'); kind = 'zone'; }
  a ||= one(crew.filter(m => boss(m) || hash(key, m.id, 'talk') < .5), 'a') || one(crew, 'a');
  const others = crew.filter(m => m.id !== a.id), b = mood === 'senior' ? one(others.filter(m => m.grade < 3), 'b') : one(others.filter(m => m.grade !== a.grade), 'b') || one(others, 'b');
  const back = mood === 'senior' ? 'junior' : mood === 'first' ? 'first' : kind === 'freeze' ? 'freeze' : happy ? 'up' : 'down';
  const face = kind === 'freeze' || ['poor', 'bronze', 'miss'].includes(mood) ? 'regret' : happy || kind === 'zone' ? 'joy' : 'normal';
  const talk = [{m: a, mood: face, text: line(AFTER.say[kind], a, 'say')}, {m: null, text: pick(AFTER.cheer[kind === 'freeze' ? 'freeze' : mood], 'cheer')}];
  if(b) talk.push({m: b, mood: happy || mood === 'first' || back === 'freeze' ? 'joy' : 'normal', text: line(AFTER.reply[back], b, 'reply')});
  // 引退公演のあとは、次の練習の話をしない
  if(mood !== 'senior') talk.push({m: null, next: true, text: pick(AFTER.advice[afterAdvice(s, p)], 'advice')});
  return talk;
}
function afterTalkHtml(p, crew, o){
  const talk = afterTalk(S, p, crew, o); if(!talk.length) return '';
  return `<section class="after-talk" data-talk="${esc(`${S.recruitSeed || 0}:${p.recId}`)}" aria-label="舞台のあとで">${talk.map(x => `<div class="talk ${x.m ? 'member' : 'teacher'}${x.next ? ' next' : ''}">${x.m ? memberFace(x.m, 60, {mood: x.mood}) : '<img src="img/advisor-asano.webp" width="60" height="60" alt="" decoding="async">'}
    <div><small>${x.m ? esc(x.m.name) : '朝野先生'}</small><p>${esc(x.text)}</p></div></div>`).join('')}</section>`;
}
// はじめて出たときだけ、1人ずつ話しだす
function animateAfterTalk(root){
  const box = root.querySelector('.after-talk'); if(!box) return;
  const seen = U.talkSeen ||= new Set(), key = box.dataset.talk;
  if(seen.has(key)) return;
  seen.add(key);
  if(fxCalm() || U.fxMode !== 'full') return;
  // 点数や賞を見てから話しだす。スマホでは、話す人が下のボタンにかくれる分だけ画面がついていく。自分で触ったら、もうついていかない
  const token = U.talkFollow = {}, stop = () => { if(U.talkFollow === token) U.talkFollow = null; };
  for(const k of ['pointerdown', 'wheel', 'keydown']) addEventListener(k, stop, {once: true, passive: true});
  [...box.children].forEach((el, i) => {
    const wait = 1300 + i * 1500;
    el.animate([{opacity: 0, translate: '0 12px'}, {opacity: 1, translate: '0 0'}], {duration: 360, delay: wait, easing: 'cubic-bezier(.25,.8,.3,1)', fill: 'backwards'});
    setTimeout(() => {
      if(U.talkFollow !== token || !el.isConnected || !narrow.matches || tabHidden('week')) return;
      const bar = document.querySelector('#week .result-actions'), over = el.getBoundingClientRect().bottom + 14 - Math.min(innerHeight, bar ? bar.getBoundingClientRect().top : innerHeight);
      if(over > 0) scrollBy({top: over, behavior: 'smooth'});
    }, wait - 150);
  });
}
