'use strict';
/* 部員と演奏
   部員一人ひとりが自分の楽譜を吹く。音程・リズム・音色・表現の力と、本人の癖、部のまとまり、譜読み、
   会場、本番の緊張から、1音ずつの「ずれ」を決める。審査はそのずれを測って行う。 */

const STAT_KEYS = ['pitch', 'rhythm', 'tone', 'expr'];
const STAT_LABEL = {pitch: '音程', rhythm: 'リズム', tone: '音色', expr: '表現'};
const STAT_DESC = {
  pitch: 'ユニゾンのうなり・和音の響き',
  rhythm: '縦の線・テンポの安定・音の長さ',
  tone: '音の出だし・息の支え・音割れ',
  expr: '強弱・テンポの揺れ・ビブラート',
};

const TRAITS = {
  sharp:   {name: '上ずりがち',   desc: '音程が高めになりやすい。'},
  flat:    {name: 'ぶら下がりがち', desc: '音程が低めになりやすい。'},
  rush:    {name: '走りがち',     desc: 'テンポより先に出てしまう。'},
  drag:    {name: 'もたりがち',   desc: '出だしが遅れやすい。'},
  loud:    {name: '音が大きい',   desc: '伴奏でも目立ってしまう。表現が育つと抑えられる。'},
  shy:     {name: '音が小さい',   desc: '旋律でも埋もれがち。'},
  nervous: {name: '本番に弱い',   desc: '本番の緊張で力が落ちやすい。'},
  clutch:  {name: '本番に強い',   desc: '本番でも力が落ちにくい。'},
  steady:  {name: 'マイペース',   desc: 'どこでも同じように吹ける。'},
};
const TRAIT_IDS = Object.keys(TRAITS);

/* ===== スキル =====
   部員の得意わざ。○（Lv1）と◎（Lv2）がある。生まれつき持っている子もいれば、練習を続けたり、相談への答え方で身につく子もいる。
   m.sp[スキル] に育ち具合をためる（1で○、2.5で◎）。効き目は数点ずつ（出来を決めるのは練習で育てた力）
   grow：その力の練習の伸び（Lv1 あたり）、play：本番の音での力（Lv1 あたり、0〜100 の点）、
   aura：同じパートのほかの部員の本番の音（Lv1 あたり）、auraGrow：同じパートのほかの部員の練習の伸び（Lv1 あたり） */
const SKILLS = {
  sense:  {name: 'センス',         desc: '何を練習しても、少し伸びやすい',               grow: {pitch: .03, rhythm: .03, tone: .03, expr: .03}},
  ear:    {name: 'いい耳',         desc: '音程が伸びやすく、本番でも音程がぶれにくい',   grow: {pitch: .06}, play: {pitch: 1.5}},
  groove: {name: 'リズム感',       desc: 'リズムが伸びやすく、本番でも走らない',         grow: {rhythm: .06}, play: {rhythm: 1.5}},
  breath: {name: '息が長い',       desc: '音色が伸びやすく、長い音がやせない',           grow: {tone: .06}, play: {tone: 1.5}},
  song:   {name: '歌心',           desc: '表現が伸びやすく、フレーズをよく歌う',         grow: {expr: .06}, play: {expr: 1.5}},
  reader: {name: '譜読みが速い',   desc: '新しい曲の楽譜を早く覚える',                   read: .2},
  nerve:  {name: '度胸',           desc: '本番の緊張に強い',                             calm: .1},
  tough:  {name: '体力自慢',       desc: '練習で疲れにくい',                             cost: .15},
  pillar: {name: 'パートの柱',     desc: 'この子がいると、同じパートの音色がよくなる',   aura: {tone: 1.2}, auraGrow: .03},
  center: {name: '音程の要',       desc: 'この子がいると、同じパートの音程がそろう',     aura: {pitch: 1.2}},
  mentor: {name: '面倒見がいい',   desc: '同じパートの部員が、練習で伸びやすくなる',     auraGrow: .04},
  mood:   {name: 'ムードメーカー', desc: '部のやる気とまとまりを支える',                 mood: 1},
};
const SKILL_IDS = Object.keys(SKILLS);
const skillLv = (m, id) => { const v = m.sp?.[id] || 0; return v >= 2.5 ? 2 : v >= 1 ? 1 : 0; };
const skillMark = lv => lv >= 2 ? '◎' : '○';
const skillsOf = m => SKILL_IDS.filter(id => skillLv(m, id)).map(id => ({id, lv: skillLv(m, id), ...SKILLS[id]}));
// 生まれつきのスキル（入部したときに決まる。中学で吹いていた子は少し多い）
function innateSkills(id, exp){
  const sp = {}, h = hash(id, 'skill');
  const pool = ['sense', 'ear', 'groove', 'breath', 'song', 'reader', 'nerve', 'tough', 'mood'];
  const n = h < (exp ? 0.12 : 0.06) ? 2 : h < (exp ? 0.4 : 0.3) ? 1 : 0;
  for(let i = 0; i < n; i++){
    const k = pool[Math.floor(hash(id, 'skill', i) * pool.length)];
    sp[k] = hash(id, 'skillLv', i) < 0.12 ? 2.5 : 1;
  }
  return sp;
}
// 同じパートのほかの部員から受ける効き目（いちばん強い1人ぶん）
function sectionAura(members, m, key){
  const sec = SEAT[m.seat]?.sec;
  let best = 0;
  for(const x of members) if(x.id !== m.id && x.seat && SEAT[x.seat]?.sec === sec)
    for(const id of SKILL_IDS){ const lv = skillLv(x, id), v = key === 'grow' ? SKILLS[id].auraGrow : SKILLS[id].aura?.[key]; if(lv && v) best = Math.max(best, v * lv); }
  return best;
}

/* ===== 座席（ステージ配置） ===== */
const SEAT_ROWS = [
  [['picc1','picc','picc'], ['fl1a','fl','fl1'], ['fl1b','fl','fl1'], ['fl2a','fl','fl2'], ['ob1','ob','ob'], ['cl1a','cl','cl1'], ['cl1b','cl','cl1'], ['cl1c','cl','cl1'], ['asax1','asax','asax1'], ['asax2','asax','asax2']],
  [['fg1','fg','fg'], ['ebcl1','ebcl','ebcl'], ['cl2a','cl','cl2'], ['cl2b','cl','cl2'], ['cl3a','cl','cl3'], ['cl3b','cl','cl3'], ['bcl1','bcl','bcl'], ['tsax1','tsax','tsax'], ['bsax1','bsax','bsax'], ['hn1','hn','hn1'], ['hn2','hn','hn2'], ['hn3','hn','hn3'], ['hn4','hn','hn4']],
  [['tp1a','tp','tp1'], ['tp1b','tp','tp1'], ['tp2a','tp','tp2'], ['tp3a','tp','tp3'], ['tb1','tb','tb1'], ['tb2','tb','tb2'], ['btb1','btb','btb'], ['euph1','euph','euph'], ['euph2','euph','euph'], ['tuba1','tuba','tuba'], ['tuba2','tuba','tuba'], ['cb1','cb','cb']],
  [['perc1','timp','perc1'], ['perc2','sd','perc2'], ['perc3','bd','perc3'], ['perc4','cym','perc4']],
];
const SEATS = [];
SEAT_ROWS.forEach((row, r) => {
  row.forEach(([id, inst, part], k) => {
    let x, y;
    if(r < 3){
      const R = [0.34, 0.56, 0.78][r];
      const a = (-78 + 156 * (k + 0.5) / row.length) * Math.PI / 180;
      x = Math.sin(a) * R; y = Math.cos(a) * R;
    } else {
      x = -0.42 + 0.84 * k / (row.length - 1); y = 0.94;
    }
    SEATS.push({id, inst, part, row: r, x, y, pan: clamp(x * 1.15, -0.9, 0.9), sec: INST[inst].sec});
  });
});
const SEAT = Object.fromEntries(SEATS.map(s => [s.id, s]));
// 空席を埋める順番（和音が欠けやすいところから）
const FILL_ORDER = ['tp3a', 'hn3', 'cl3a', 'cl2b', 'hn4', 'euph2', 'tuba2', 'tb2', 'asax2', 'cl3b', 'fl2a', 'perc4', 'ebcl1',
  'picc1', 'fl1b', 'cl1b', 'cl1c', 'fg1', 'bcl1', 'tsax1', 'hn2', 'tp1b', 'tp2a', 'btb1', 'cb1', 'perc2', 'perc3',
  'cl1a', 'fl1a', 'ob1', 'tp1a', 'hn1', 'tb1', 'euph1', 'tuba1', 'asax1', 'perc1', 'cl2a', 'bsax1'];

const SURNAMES = '佐藤 鈴木 高橋 田中 伊藤 渡辺 山本 中村 小林 加藤 吉田 山田 佐々木 山口 松本 井上 木村 林 清水 山崎 森 池田 橋本 阿部 石川 山下 中島 石井 小川 前田 岡田 長谷川 藤田 後藤 近藤 村上 遠藤 青木 坂本 福田 太田 西村 藤井 金子 岡本 藤原 中野 三浦 原田 中川 松田 竹内 小野 田村 中山 和田 石田 森田 上田 原 内田 柴田 酒井 宮崎 横山 高木 安藤 宮本 大野 小島 工藤 野口 桜井 千葉 岩崎 松井 菅原 久保 杉山'.split(' ');
const GIVEN = '陽菜 結衣 葵 凛 美咲 楓 莉子 真央 杏 彩花 七海 心春 優奈 千尋 遥 紗希 明里 花音 菜月 美月 悠真 蓮 湊 陽翔 颯太 大翔 樹 悠斗 蒼 瑛太 拓海 健太 翔 航 律 奏 響 晴 光 歩 柚 透 真琴 優 渚 薫 千夏 紬 澪 詩 雫 智也 亮 隼 朔 環 絢 茜 栞 萌 和奏 恵 碧 理央 早紀 健 誠 陸 海斗 文香'.split(' ');

// オーナーの指定による、この作品の名前と顔の配役。現実の人の性別の判定には使わない。
const GIVEN_MALE = '悠真 蓮 湊 陽翔 颯太 大翔 樹 悠斗 蒼 瑛太 拓海 健太 翔 航 透 智也 亮 隼 朔 健 誠 陸 海斗'.split(' ');
const GIVEN_FEMALE = GIVEN.filter(name => !GIVEN_MALE.includes(name));
function namePresentation(member){
  const own = characterOf(member);
  if(own) return own.style;
  const given = String(member?.originalName || member?.name || '').trim().split(/\s+/).pop();
  if(GIVEN_MALE.includes(given)) return 'male';
  if(GIVEN_FEMALE.includes(given)) return 'female';
  return hash(member?.id || '', 'name-cast') < .35 ? 'male' : 'female';
}

// 個性のある49人。見た目の目印・しぐさ・話し方だけの個性で、力・癖・希望はほかの部員と同じ決め方（採点にも関係しない）。
// だれがこの子かは部員のidの後ろの番号で分かるので、セーブには足さない。絵の設定は design/people/characters.py。
// tag：ひと言で言うと、says：1年のとき／2年のとき／3年のとき／ふだん／ふだん
const CHARACTERS = [
  [100, 'female', 'お日さま', ['「おはようございます！ 今日もいい音、出しちゃいます！」', '「後輩に、朝から元気ですねって言われました！」', '「わたしが笑ってると、みんなの音も明るくなるんです」', '「元気が足りない人、いませんか？ 分けてあげます！」', '「眠そうな人には、大きめにあいさつします！」']],
  [101, 'female', 'ねむたがり', ['「ふぁ……あ、起きてます、起きてます」', '「今年は、一回も寝坊してません。……今週は」', '「本番の日だけは、ちゃんと目が覚めるんです」', '「チューニングの音って、子守歌みたいですよね……」', '「お昼寝に、いちばんいい席を見つけました」']],
  [102, 'female', 'いつもヘッドホン', ['「……あ、すみません。お手本、聴いてました」', '「音量、少しだけ下げるようにしました」', '「今は、みんなの音をいちばん聴いていたいです」', '「この曲のここ、何回聴いても好きです」', '「電池が切れると、世界が静かすぎます」']],
  [103, 'female', 'お嬢さま', ['「ごきげんよう。今日もよろしくお願いいたします」', '「歩いて帰るのも、楽しいものですわね」', '「この部に入って、本当によかったと思っておりますの」', '「コンビニのおにぎり、初めていただきました。感動です」', '「これが、うわさの購買のパンですの？」']],
  [104, 'female', '本の虫', ['「作曲した人の本、借りてきちゃいました」', '「図書室の音楽の棚、全部読んでしまいました」', '「楽譜も、読めば読むほど新しいことが書いてあります」', '「この曲のお話、知ってますか？ 長くなりますけど……」', '「あと一ページ……あ、もう練習の時間ですか」']],
  [105, 'female', '食いしん坊', ['「合奏のあとのパンが、いちばんおいしいです！」', '「購買のおばさんに、名前を覚えられました」', '「はい、半分こ。がんばった人から、どうぞ」', '「おなかがすくと、音もしぼんじゃうんです」', '「あの、いいにおい、しませんか？」']],
  [106, 'female', 'みんなのあこがれ', ['「かっこいいって言われるの、まだ慣れなくて」', '「後輩に手紙をもらいました。どうしましょう」', '「大丈夫。わたしの音についてきてください」', '「重い楽器、持ちますよ。こっちに貸してください」', '「ほんとは、かわいいものも好きなんです」']],
  [107, 'female', 'はずかしがりや', ['「み、見られてると、息が……」', '「後輩と、目を見て話せました。三秒くらい」', '「前髪、留めたんです。みんなの顔が、よく見えます」', '「あの……今日は、少しだけ大きく吹けました」', '「あ、あの……お、おはようございます」']],
  [108, 'female', 'おしゃれさん', ['「今日のヘアピン、曲のイメージで選んだんです」', '「後輩のリボン、選んであげました」', '「本番の日のみんなの髪、わたしに任せてください」', '「楽器もぴかぴかにしてきました。見てください！」', '「先生、今日の服、いい色ですね」']],
  [109, 'female', '走るのが好き', ['「朝、走ってきました！ 息ならまだまだ続きます！」', '「毎朝走る道、去年の倍になりました！」', '「最後の本番まで、全力で走りきります！」', '「長い音なら、だれにも負けません」', '「新しいくつだと、早く走りたくなりますね」']],
  [110, 'female', 'ふしぎちゃん', ['「いま、音がひとつ、あっちに飛んでいきました」', '「後輩にも、あの音が見えたみたいです」', '「みんなの音が重なると、星空みたいになるんです」', '「月がきれいな夜は、音もよく伸びるんですよ」', '「今日の風、ちょっと青かったですね」']],
  [111, 'female', 'しっかり者', ['「今日の練習、順番を書き出しておきました」', '「後輩の予定も、いっしょに管理してます」', '「後輩のことは任せてください。ちゃんと見てます」', '「楽譜の忘れ物、ないですか？ 予備もあります」', '「先生、明日の会議、忘れてませんか？」']],
  [112, 'male', '人なつっこい', ['「先生！ 聴いてください、できたんです！」', '「ぼくの後輩です！ 見てください、すごいんです！」', '「後輩ができて、毎日うれしくてしかたないです！」', '「今日も一番乗りです！ ほめてください！」', '「先生、どこ行くんですか？ ついていきます！」']],
  [113, 'male', '子猫といっしょ', ['「……こいつが、ついてくるだけです」', '「こいつ、重くなりました。……育ちすぎです」', '「こいつも、みんなの音が好きみたいです」', '「べつに、さびしくないです。……合奏は、好きですけど」', '「名前ですか？ ……まだ、考え中です」']],
  [114, 'male', 'のんびりさん', ['「あわてなくても、音は逃げませんよ」', '「後輩が、ぼくの横でよく昼寝してます」', '「ぼくがどっしりしてると、みんな安心するみたいです」', '「おにぎり、多めに握ってきました。どうぞ」', '「今日は、梅とツナです。どっちにします？」']],
  [115, 'male', 'お調子者', ['「今日の合奏、笑ったら負けですよ？」', '「後輩が笑ってくれると、調子に乗っちゃいます」', '「みんなが固くなったら、ぼくの出番です」', '「今の、わざとです。……すみません、間違えました」', '「先生、今ちょっと笑いましたよね？」']],
  [116, 'male', '負けずぎらい', ['「すぐに背も音も、大きくなりますから！」', '「一センチ伸びました！ 先月から！」', '「見てください。背も音も、ちゃんと伸びました！」', '「もう一回！ もう一回だけ、お願いします！」', '「負けてません。まだ途中なんです」']],
  [117, 'male', 'はかせ', ['「メトロノームの中、どうなってるか知ってますか？」', '「ノートが三冊目に入りました。図も増えました」', '「計算だと……いや、もう耳で分かるようになりました」', '「いい音が出た理由を、ノートにまとめています」', '「ちょっと、音の高さを測ってもいいですか？」']],
  [118, 'male', '王子さま', ['「お先にどうぞ。ドアは、ぼくが押さえています」', '「後輩に、歩き方をまねされてます」', '「この三年間の音を、みんなに贈りたいです」', '「きれいな音は、きれいな姿勢からです」', '「傘なら、もう一本ありますよ」']],
  [119, 'male', 'お茶が好き', ['「まあまあ、まずはお茶でもどうぞ」', '「後輩が、いいお茶をいれるようになりましてね」', '「後輩の音を聴くと、孫の発表会みたいな気持ちになります」', '「急がば回れ、と言いますからねえ」', '「茶柱が立ちました。今日はいい日ですよ」']],
  [120, 'female', 'おしとやか', ['「おはようございます。窓、開けておきました」', '「お花、今日は後輩が選んでくれました」', '「朝の音楽室の静けさが、ずっと好きでした」', '「小さな音ほど、ていねいに出したいんです」', '「ゆっくりで大丈夫です。待っていますね」']],
  [121, 'female', '部のマスコット', ['「譜面台は、いちばん低くしてくださいね」', '「後輩に、頭をなでられました……」', '「後輩のほうが大きいですけど、わたしが先輩です！」', '「小さいけど、音は大きいんですよ！」', '「背の順は、いつも先頭です！ 助かります！」']],
  [122, 'female', '高嶺の花', ['「話しかけにくいですか？ そんなことないですよ」', '「後輩が、やっと話しかけてくれました」', '「きれいな音ですね、と言われるのがいちばんうれしいです」', '「すましてるって言われます。緊張してるだけなんです」', '「お昼、だれかと一緒に食べたいんですけど……」']],
  // いろいろな国の子（2026年12月24日、オーナーの「海外の高校生も入れようかな」「海外の人多いから、普通に他と同じように」「その調子で各国の子達入れようあと20人」）。
  // 札や特別な扱いは付けない。名前だけは決まっていて、最後の1は姓を先に書く名前。ふだんのひと言の1つ目に、ふるさとの話を入れる
  [123, 'female', 'よく笑う子', ['「外で吹くと、空まで届く気がしませんか？」', '「笑いすぎて、となりの教室に注意されました」', '「笑いすぎて、息が続くようになりました」', '「おじいちゃんの村は、人より羊が多いんです」', '「羊の鳴きまね、聞きたいですか？」'], 'メイヴ ケリー'],
  [124, 'female', 'いつも鼻歌', ['「気づいたら、もう歌ってるんです」', '「鼻歌に、後輩がハモってくれました」', '「みんなの鼻歌、全部わたしの曲になってました」', '「うちの日曜日は、朝からみんなで歌うんです」', '「今のは、わたしが作った歌です」'], 'アマ メンサー'],
  [125, 'male', 'リズムの申し子', ['「机でも、かばんでも、たたけば楽器です」', '「たたきすぎて、机に注意書きを貼られました」', '「休みの小節にも、リズムはありますよね」', '「近所のお祭りは、太鼓の音で起きるんです」', '「信号を待つ間も、足が踊ってます」'], 'ガブリエル シルバ'],
  [126, 'female', '雲をながめる子', ['「あの雲、チューバの形に見えませんか？」', '「雲の名前、後輩のほうが詳しくなりました」', '「空が広いと、音も遠くまで行けますね」', '「ふるさとの夏は、夜になっても明るいんです」', '「今日の雲は、パンみたいです。おいしそう」'], 'アイノ ビルタネン'],
  [127, 'male', 'なぞなぞ好き', ['「問題です。吹くほど軽くなるもの、なんだ？」', '「後輩の答えが、ぼくより面白いんです」', '「最後の問題です。答えは、この三年間です」', '「おばあちゃんは、なぞなぞを百個知ってます」', '「ヒントですか？ 高いですよ」'], 'アルジュン メータ'],
  [128, 'male', '編み物男子', ['「あの……首、寒くないですか？ 編みますよ」', '「今年は、セーターに挑戦してます」', '「みんなの分のマフラー、編みあがりました」', '「ふるさとは風が強くて、毛糸が手放せません」', '「手が空いてると、落ち着かないんです」'], 'キャラム スチュアート'],
  [129, 'female', 'ダンス大好き', ['「じっとして聴くなんて、無理です！」', '「昼休み、後輩と踊ってます！」', '「この曲の踊り方、後輩に全部教えました」', '「うちの誕生日は、朝まで踊るんですよ」', '「先生も、踊ります？」'], 'バレンティナ ロペス'],
  [130, 'female', '星にくわしい子', ['「今夜は、南の空がきれいに見えますよ」', '「流れ星、今年は三つも見ました」', '「みんなにも、星の名前を付けたいくらいです」', '「ふるさとの島では、星が海にうつるんです」', '「くもりの日も、星はちゃんとそこにいますよ」'], 'プトリ ラハユ'],
  [131, 'female', '冗談ばっかり', ['「今日は大事な話が……うそです！」', '「後輩が、わたしの冗談に慣れてきました」', '「さびしいって言ったら、冗談だと思われました」', '「うちは親せきが多くて、いつもお祭りです」', '「今のは本当です。……たぶん」'], 'ジャスミン サントス'],
  [132, 'male', 'やさしいのっぽ', ['「高い棚の楽譜、取りましょうか」', '「後輩が、ぼくを目印に集まってきます」', '「低い声のほうが、よく届くこともあるんですね」', '「うちでは、お茶を三杯飲むまで帰れません」', '「ドアのところ、いつも頭に気をつけてます」'], 'ウスマン ディオップ'],
  [133, 'male', '早口の電車好き', ['「あっ今の音、ドアが閉まる音と同じです！」', '「路線図、見ないで書けるようになりました」', '「急がなくていい旅も、あるんですね」', '「ふるさとの夜行列車で、国を三つ越えました」', '「すみません、いま三倍速でした？」'], 'フェリックス ウェーバー'],
  [134, 'female', '発明家', ['「譜めくり機、作ってみました。見ます？」', '「譜めくり機、三号機まで来ました」', '「失敗作が百個。どれも捨てられません」', '「おじいちゃんの工房で、ねじと育ちました」', '「このねじ、どこのでしたっけ……」'], 'ジュリア リッチ'],
  [135, 'female', '手帳がかわいい', ['「練習できた日は、手帳に花のシールです」', '「手帳に書ききれなくて、紙を足しました」', '「三年分の手帳、読み返すと泣いちゃいます」', '「初雪の日は、大事な人に連絡するんですよ」', '「かわいいシール、一枚どうぞ」'], 'ユ ソヨン', 1],
  [136, 'male', '風を読む子', ['「いい風ですね。凧、あげに行きませんか」', '「後輩の凧、ぼくのより高く上がりました」', '「糸を引くのも、音を伸ばすのも同じですね」', '「ふるさとの春は、空が凧だらけになります」', '「今日は、いい風が来そうですよ」'], 'リン ハオラン', 1],
  [137, 'female', '雨の日が好き', ['「雨の音って、拍手に似てませんか？」', '「傘を忘れた後輩と、一緒に帰りました」', '「晴れの日も、好きになりました」', '「ふるさとは雨が多くて、傘の店も多いんです」', '「新しい傘を買うと、雨が待ち遠しいです」'], 'チェン イージュン', 1],
  [138, 'female', '詩を書く子', ['「この曲を言葉にすると、夜明けの色です」', '「詩を見せたら、後輩が曲をつけてくれました」', '「三年間の詩、最後の一行だけ書けません」', '「うちの近くのパン屋は、朝五時から歌ってます」', '「今の言葉、いいですね。書いておきます」'], 'カミーユ ロラン'],
  [139, 'male', '応援団長', ['「がんばれー！ あ、声、大きすぎました？」', '「応援の言葉、ノートに書きためてます！」', '「応援してたつもりが、されてました」', '「ふるさとの夕ごはんは、夜の十時なんです」', '「先生も、がんばれー！」'], 'ディエゴ ガルシア'],
  [140, 'male', '鳥のものまね', ['「今のは、ぼくです。鳥じゃないですよ」', '「鳴きまね、十種類になりました」', '「鳥が返事をしてくれたんです。本当ですよ」', '「ふるさとは平らで、どこでも自転車で行けます」', '「今のは、本物の鳥です」'], 'ダーン デフリース'],
  [141, 'female', 'ししゅうの名人', ['「一針ずつなら、どんな絵もできあがります」', '「ししゅう、今度は鳥を三羽ぬってます」', '「楽譜のふくろ、全員分ぬいました」', '「おばあちゃんの冬は、ししゅうの季節でした」', '「糸の色を選んでいると、時間を忘れます」'], 'アーニャ ソコロワ'],
  [142, 'male', 'さいころ名人', ['「次の出番、さいころで決めません？」', '「後輩とさいころで勝負して、負けました」', '「運もいいですけど、練習もしましたよ」', '「ふるさとの町は、橋をわたると別の大陸です」', '「同じ目が続いたら、いいことがありますよ」'], 'エムレ カヤ'],
  [143, 'female', '花博士', ['「道ばたの花にも、ちゃんと名前があります」', '「お花の名前、もう二百は言えます」', '「わたしたちも、咲くのに三年かかりましたね」', '「お正月には、桃の花をかざるんですよ」', '「音楽室に、お花をかざってもいいですか？」'], 'グエン ラン', 1],
  [144, 'male', 'おばけがこわい', ['「夜の音楽室は、だれかと一緒がいいです……」', '「後輩がいるので、こわくないふりをしてます」', '「おばけより、本番のほうがこわかったです」', '「ふるさとの四月は、町じゅうで水をかけ合います」', '「今、後ろにだれかいませんでした？」'], 'タナワット シースック'],
  [145, 'male', '波の音が好き', ['「目を閉じると、合奏が波に聞こえるんです」', '「波の音の録音、毎晩聴いてます」', '「いい波は、待ってる人にだけ来るんですよ」', '「ふるさとのクリスマスは、夏の浜辺です」', '「いつか、みんなをふるさとの海に呼びたいです」'], 'クーパー ハリス'],
  [146, 'female', 'お話じょうず', ['「むかしむかし……あ、練習が先ですか？」', '「後輩が、お話の続きを待ってるんです」', '「この三年間、いちばんいい物語になりました」', '「ふるさとの市場は、声まで色とりどりです」', '「続きは、また明日」'], 'サルマ アラウィ'],
  [147, 'male', '雪が好き', ['「雪が降ったら、起こしてくださいね」', '「今年の初雪、いちばんに見つけました」', '「静かな雪の夜みたいな音、出したいです」', '「ふるさとでは、冬の湖をすべって渡ります」', '「夏になると、雪のことばかり考えてます」'], 'イーサン トランブレ'],
  [148, 'female', '山育ち', ['「深呼吸なら、だれにも負けません！」', '「校舎の階段なら、息も切れません」', '「山の上まで届く音、出せるようになりました」', '「ふるさとは雲の上なんです。本当に」', '「平らな道って、歩きやすいですね」'], 'ルス キスペ'],
].map(([base, style, tag, says, name = '', familyFirst = 0]) => ({base, style, tag, says, name, familyFirst}));
const CHARACTER = Object.fromEntries(CHARACTERS.map(c => [c.base, c]));
const characterOf = m => CHARACTER[/-[jn]\d+-[0-9a-f]+-c(\d+)$/.exec(String(m?.id ?? m ?? ''))?.[1]] || null;

function makeNameFromPool(used, given, ...seed){
  for(let k = 0; k < 50; k++){
    const n = SURNAMES[Math.floor(hash(...seed, 's', k) * SURNAMES.length)] + ' ' + given[Math.floor(hash(...seed, 'g', k) * given.length)];
    if(!used.has(n)){ used.add(n); return n; }
  }
  return '新入部員';
}
function makeName(used, ...seed){ return makeNameFromPool(used, GIVEN, ...seed); }
function makeStats(base, spread, ...seed){
  const st = {};
  for(const k of STAT_KEYS){
    const b = k === 'expr' ? base * 0.7 : base;
    st[k] = Math.round(clamp(b + spread * clampG(gauss(...seed, k)), 2, 95));
  }
  return st;
}
// 本番の強さ（メンタル）：もとの性格と、それまでの場数で決まる
function mentalInit(trait, grade, ...seed){
  const base = {nervous: 18, clutch: 72, steady: 60}[trait] ?? 42;
  return Math.round(clamp(base + (grade - 1) * 8 + 6 * clampG(gauss(...seed, 'mental')), 5, 95));
}
function pickTrait(...seed){
  const h = hash(...seed, 'trait');
  return h < 0.12 ? null : TRAIT_IDS[Math.floor(hash(...seed, 'tr2') * TRAIT_IDS.length)];
}

// 役職：部長・副部長・学生指揮はいちばん上の学年から（3年生がいない年は2年生、部ができた年は1年生から）
function assignTitles(members){
  for(const m of members) delete m.title;
  const top = Math.max(0, ...members.map(m => m.grade));
  const by = id => members.find(m => m.seat === id && m.grade === top);
  const third = members.filter(m => m.grade === top).sort((a, b) => avgStat(b) - avgStat(a));
  const boss = by('cl1a') || third[0];
  if(boss) boss.title = '部長';
  const vice = members.length >= 4 && third.find(m => !m.title);
  if(vice) vice.title = '副部長';
  const cond = members.length >= 15 && third.find(m => !m.title && SEAT[m.seat]?.sec !== 'cl');
  if(cond) cond.title = '学生指揮';
  for(const sec of SECTIONS){
    const ms = members.filter(m => SEAT[m.seat]?.sec === sec.id && !m.title).sort((a, b) => b.grade - a.grade || avgStat(b) - avgStat(a));
    if(ms[0]) ms[0].title = 'パートリーダー';
  }
}
const avgStat = m => STAT_KEYS.reduce((a, k) => a + m.stats[k], 0) / 4;

/* ===== 曲の区間ごとの譜読み =====
   部員は曲の区間（PIECES[].spans）ごとに譜読みを持つ（m.fam[曲] は区間ごとの配列）。くり返しの区間（same）は、もとの区間と同じ譜読みを使う */
// 曲を覚えるのに必要な練習量。難しさ3を今までと同じ速さにし、覚えた値は変えない。
const READING_LOAD = [0, 0.8, 0.9, 1, 1.2, 1.4];
const pieceDifficulty = pid => { const n = PIECES[pid]?.readDifficulty; return Number.isInteger(n) && n >= 1 && n <= 5 ? n : 3; };
const readingLoad = pid => READING_LOAD[pieceDifficulty(pid)];
const readUnit = (pid, i) => PIECES[pid].spans[i]?.same ?? i;
// 練習で選べる区間（くり返しの区間は除く）
const readUnits = pid => PIECES[pid].spans.map((sp, i) => ({...sp, i})).filter(sp => sp.same == null);
// 区間ごとの覚えやすさ：その人の楽譜で音が多い区間（速いパッセージなど）ほど、譜読みに時間がかかる。
// 区間の長さで重みをつけた平均が1になるようにする（曲全体の譜読みの速さは変えない）。part がなければどの区間も1
const READ_EASE = {};
function readEase(pid, part){
  const key = `${pid}:${part}`;
  if(READ_EASE[key]) return READ_EASE[key];
  const units = readUnits(pid), evs = (part && arrangement(pid).parts[part]) || [];
  const len = u => u.to - u.from, total = units.reduce((a, u) => a + len(u), 0);
  const dens = units.map(u => evs.filter(e => e.b >= u.from - 1e-6 && e.b < u.to - 1e-6).length / len(u) + 0.25);
  const mean = units.reduce((a, u, k) => a + dens[k] * len(u), 0) / total;
  let f = dens.map(d => evs.length ? clamp(Math.pow(d / mean, -0.7), 0.55, 1.6) : 1);
  const fm = units.reduce((a, u, k) => a + f[k] * len(u), 0) / total;
  f = f.map(x => x / fm);
  return READ_EASE[key] = Object.fromEntries(units.map((u, k) => [u.i, f[k]]));
}
// 部員の、区間ごとの譜読み（0〜100）。前の形（曲全体で1つの数）は、どの区間も同じ値とみなす
function readOf(m, pid){
  const v = m.fam?.[pid];
  return PIECES[pid].spans.map((_, i) => Array.isArray(v) ? v[readUnit(pid, i)] ?? 0 : typeof v === 'number' ? v : 0);
}
// 曲全体の譜読み（区間の長さで重みをつけた平均）
function readMean(m, pid){
  const sp = PIECES[pid].spans, v = readOf(m, pid);
  return sp.reduce((a, x, i) => a + v[i] * (x.to - x.from), 0) / sp.reduce((a, x) => a + x.to - x.from, 0);
}
// その拍がどの区間か
const spanAt = (pc, b) => { let k = 0; pc.spans.forEach((x, i) => { if(b >= x.from - 1e-6) k = i; }); return k; };

// ラボ用：全席がうまった仮想の部
function fullBand(stats){
  const used = new Set();
  return SEATS.map((s, i) => ({
    id: `lab-${i}`, name: makeName(used, 'lab', s.id), grade: 2, seat: s.id,
    stats: {...stats}, trait: pickTrait('lab', s.id), mental: 50,
  }));
}

/* ===== 演奏の生成 ===== */
const SEC_LAG = {fl: 0, dr: 0, cl: 0, sax: .005, tp: -.006, hn: .026, tb: .015, low: .034, perc: -.015};
const CRACK = {brass: {p: .1}, squeak: {p: .07}, over: {p: .05}};
const ROLE_WEIGHT = {mel: 2, mel3: 1.2, cm: 1.3, pad: 1, bass: 1.2, hit: .8};
const DYN_SPREADS = [0.65, 1, 1.3];
const RUBATOS = [0.3, 1, 1.6];

// 練習で育てた力を、演奏での力に直す。60から上は少し上乗せする（60から上は伸びにくくしたぶん。100はそのまま100）
const PLAY_LIFT = 5;
const playOf = x => x <= 60 || x >= 100 ? x : x + PLAY_LIFT * (x - 60) * (100 - x) / 400;

// 本番の日の調子：z はその日の揺れ（大きいほど緊張に飲まれている）。メンタルが弱いほど平均して下がり、振れ幅も大きい
function stageDrop(m, nerves, z, fatigue = 0){
  const steady = clamp01((m.mental ?? 40) / 100);
  const nv = nerves * (m.grade === 1 ? 1.2 : 1);
  const freeze = steady < 0.5 && z > 0.8 + 1.6 * steady;           // 頭が真っ白に（緊張しやすいほど起きやすい）
  const zone = steady > 0.55 && z < -(0.8 + 1.6 * (1 - steady));   // いつも以上の音が出る（落ち着いているほど起きやすい）
  return {drop: nv * (1.6 - 1.3 * steady) + nv * (1 - steady) * z + (freeze ? 10 : 0) - (zone ? 4 : 0) + fatigue, freeze, zone};
}
// トリルの上の音までの幅（半音いくつ）。その拍の音階（pc.scale、書いた音の高さで）の1つ上の音
function trillStep(pc, m, b){
  const sc = sectionAt(pc.scale, b, SCALE);
  return sc.includes((m + 1) % 12) ? 1 : 2;
}
/* ===== 指揮の効き =====
   自分で指揮すると、1タップごとの正確さが部員に伝わる。ぴったり（1）・いい感じ（0.8）なら、おまかせ（0.5）より出だしがそろい、
   歌い方も少し大きくなる。早い・遅い（0.35）と、おまかせより少し乱れる。2拍より長くタップがないと、部員は自分たちだけで吹く（おまかせと同じ）。
   指揮はあくまで演奏の補助：ぴったり振っても数点（ふつうの部で +2点ほど）。出来を決めるのは、練習で育てた部員の力 */
const LEAD_AUTO = 0.5;
// 指揮者がいないと、部員だけで歌える大きさには少しだけ上限がある。指揮が正確なほど上限が外れる
// LEAD_LIFT・LEAD_DROP：歌い方への効き、LEAD_TIGHT：出だしのそろい方への効き（engine.js）、JIT_K：指揮の拍のがたつきの減点
const AUTO_E_CAP = 0.85, LEAD_LIFT = 0.25, LEAD_DROP = 0.25, LEAD_TIGHT = 0.35, JIT_K = 1;
const tapLead = x => { const a = Math.abs(x.off); return a <= 0.07 ? 1 : a <= 0.15 ? 0.8 : 0.35; };
function leadAtTaps(taps, b, step = 1){
  const far = Math.max(2, step);   // 速い曲は1小節に1回振るので、その間は切れたとみなさない
  let i = taps.length - 1;
  while(i >= 0 && taps[i].k > b) i--;
  if(i < 0 || b - taps[i].k > far) return LEAD_AUTO;
  // 直前の2打をならす（1打だけ外しても、すぐには崩れない）
  return i > 0 && taps[i].k - taps[i - 1].k <= far ? (2 * tapLead(taps[i]) + tapLead(taps[i - 1])) / 3 : tapLead(taps[i]);
}
/* ===== フレーズ（聴くときの音だけ） =====
   曲ごとの切れ目（pc.phr.at の [拍, 息の深さ]）から、ひと息ぶんのまとまりと、その山の音を決める。
   休みのない旋律（木星など）でも、切れ目で息をつぎ、山へ向かって歌えるようにする。採点・図・保存には使わない。
   vol 音量の山（dB）、gap 息つぎで早く離す長さ（秒。浅い息 gap0 〜 深い息 gap1）、taper 離す前に抜く量（dB）、
   sway まん中へ流れて終わりでゆるむ量、end 切れ目の前をのばす量、pre 山の前のため、peak 山の音のゆとり（1拍の長さに対する割合） */
const PHRASE = {vol: 1.5, gap0: 0.02, gap1: 0.2, taper0: 1, taper1: 3, sway: 0.045, end: 0.16, pre: 0.07, peak: 0.05};
const PHRASE_CACHE = new Map();
function phrasesOf(pid){
  const pc = PIECES[pid];
  if(!pc?.phr) return null;
  if(PHRASE_CACHE.has(pid)) return PHRASE_CACHE.get(pid);
  const on = (b, k) => Math.abs(b / k - Math.round(b / k)) < 1e-6, pts = [[pc.phr.from, 0], ...pc.phr.at, [pc.beats, 0]], list = [];
  for(let i = 0; i + 1 < pts.length; i++){
    const a = pts[i][0], z = pts[i + 1][0];
    // 山の音：高い音・長い音・小節の頭ほど点が高い。拍の頭の音から選び、フレーズの出だしは避ける
    let pk = (a + z) / 2, best = -Infinity;
    for(const e of pc.mel){
      if(e.m == null || e.b < a - 1e-6 || e.b >= z - 1e-6 || !on(e.b, 1)) continue;
      const v = e.m + 1.5 * Math.log2(e.d) + (on(e.b, pc.meter) ? 2 : 0) - (e.b - a < 1 ? 3 : 0);
      if(v > best){ best = v; pk = e.b; }
    }
    list.push({a, z, pk, w: pts[i + 1][1], last: i + 2 === pts.length});
  }
  PHRASE_CACHE.set(pid, list);
  return list;
}
const phraseAt = (list, b) => { if(!list || b < list[0].a - 1e-6) return null; let i = list.length - 1; while(i > 0 && b < list[i].a - 1e-6) i--; return list[i]; };
// フレーズの中での音量の山（-0.64〜+0.36。平均はほぼ0）
function phraseSwell(ph, b){
  const p = clamp((ph.pk - ph.a) / (ph.z - ph.a), 0.35, 0.8), u = clamp01((b - ph.a) / (ph.z - ph.a));
  return Math.sin(Math.PI * (u < p ? u / p / 2 : 0.5 + (u - p) / (1 - p) / 2)) - 2 / Math.PI;
}
// 間合い：拍 b での、1拍の長さの倍率。S は効き目（0〜1）。のばす・ためる長さは、速い曲では2拍にまたがる
function phraseStretch(list, b, S, L){
  const ph = phraseAt(list, b);
  if(!ph || b >= ph.z) return 1;
  const u = (b - ph.a) / (ph.z - ph.a);
  // 中ほどへ向かって少し流れ、終わりへ向かってゆるむ（平均は0なので、曲の長さはほぼ変わらない）
  let x = PHRASE.sway * ((u < 0.45 ? 0.5 * ((0.45 - u) / 0.45) ** 2 : ((u - 0.45) / 0.55) ** 2) - 0.258);
  // 切れ目の前をのばす（曲の終わりは、楽譜の rit. に任せる）
  if(!ph.last && b >= ph.z - L) x += 2 * PHRASE.end * ph.w * (b - (ph.z - L)) / L;
  // 山の前で少しためて、山の音をたっぷり
  if(b >= ph.pk - L && b < ph.pk) x += 2 * PHRASE.pre * (b - (ph.pk - L)) / L;
  if(b >= ph.pk && b < ph.pk + L) x += PHRASE.peak;
  return 1 + S * x;
}
/* ===== 歌い方の仕上げ（聴くときの音だけ） =====
   楽譜の強弱が同じところでも、うまい奏者は1音ずつ同じ強さでは吹かない。一人ぶんの旋律・対旋律を休みで区切ったフレーズごとに見て、
   音の高い山へ向かって少しふくらませ、細かい音は拍の頭に重みを置き、フレーズの終わりののばす音は静かに抜く。
   フレーズの切れ目がある曲では、山はその切れ目ごとにつけ、切れ目の前の音を少し早く離して息をつぐ。
   効き目は表現の力（n.E）に比例するので、育つ前の部ではほとんど平らなまま。
   n.sg（[出だし, 終わり] のdB）・n.br（息つぎで早く離す秒）・n.vw（ビブラートの深さの重み）として音にだけ渡し、
   採点・図・保存には使わない（n.env・n.t・n.d は変えない） */
const SING = {contour: 0.22, contourMax: 2, arch: 1.2, pulse: 0.6, off: -0.4, bar: 0.3, taper: 3, lo: -3, hi: 2.5};
function singLine(list, pc, breath = 0){
  const lineNote = n => LINE_ROLES.has(n.role) || n.solo;
  const mel = [], orn = new Set(), phrases = phrasesOf(pc.id);
  list.forEach((n, i) => { if(!lineNote(n)) return; if(n.orn) orn.add(n.b); else mel.push({n, i}); });
  for(let a = 0; a < mel.length;){
    let z = a + 1;
    while(z < mel.length && mel[z].n.b - (mel[z-1].n.b + mel[z-1].n.db) < 0.2) z++;
    const P = mel.slice(a, z).map(x => x.n), first = P[0], last = P[P.length - 1];
    const t0 = first.t, span = last.t + last.d - t0, win = 2 * pc.meter;
    const short = n => n && n.db < 0.99;
    const raw = P.map((n, k) => {
      // 音の高さ：前後2小節の平均より高い音は少し強く、低い音は少し弱く
      let sw = 0, sm = 0;
      for(const q of P){ if(Math.abs(q.b - n.b) > win) continue; const w = Math.min(2, q.db); sw += w; sm += w * q.midi; }
      let g = clamp(SING.contour * (n.midi - sm / sw), -SING.contourMax, SING.contourMax);
      // フレーズの山：まん中あたりへ向かってふくらみ、終わりへ向かって収める（息ひとつぶんの長さのフレーズだけ）
      if(!phrases && P.length >= 3 && span >= 1.5 && span <= 12) g += SING.arch * (Math.sin(Math.PI * (n.t - t0) / span) - 2 / Math.PI);
      // 細かい音の並び：拍の頭に重みを置く（楽譜にアクセントのある音は、そのアクセントに任せる）
      if(!n.acc && short(n) && (short(P[k-1]) || short(P[k+1]))){
        const fr = n.b - Math.floor(n.b + 1e-6), bar = n.b / pc.meter;
        g += fr < 0.02 ? SING.pulse + (Math.abs(bar - Math.round(bar)) < 1e-6 ? SING.bar : 0) : Math.abs(fr - 0.5) < 0.02 ? 0 : SING.off;
      }
      return g;
    });
    // フレーズ全体の大きさは変えない（伴奏とのバランスを保つ）
    const dur = P.reduce((s, n) => s + n.d, 0) || 1, mean = P.reduce((s, n, k) => s + raw[k] * n.d, 0) / dur;
    P.forEach((n, k) => { const g = clamp((raw[k] - mean) * n.E, SING.lo, SING.hi); if(Math.abs(g) > 0.05) n.sg = [g, g]; });
    // フレーズの終わり：休みの前ののばす音は、後ろへ向かって抜く（曲の最後の音、cresc. の途中、トリルは抜かない）
    const after = list[mel[z-1].i + 1], rest = !after || after.orn || after.b - (last.b + last.db) > 0.2;
    const ev = last.env;
    if(rest && last.b + last.db < pc.beats - 1e-6 && last.db >= 1 && last.d >= 0.45 && !last.acc && last.art !== 'stac' && !orn.has(last.b)
      && ev[ev.length - 1][1] <= ev[0][1] * 1.03){
      const g0 = last.sg ? last.sg[0] : 0;
      last.sg = [g0, g0 - SING.taper * last.E];
    }
    a = z;
  }
  if(phrases) list.forEach((n, i) => {
    const ph = phraseAt(phrases, n.b), e = n.b + n.db, line = lineNote(n);
    // のばす音・山の音ほど、ビブラートを深く。伴奏は浅く
    n.vw = clamp((line ? 0.85 + 0.3 * Math.log2(Math.max(0.5, n.db * 80 / pc.tempi[1])) + (ph && Math.abs(n.b - ph.pk) < 0.01 ? 0.25 : 0) : 0.5) * (0.85 + 0.3 * n.env[0][1]), 0.3, 1.5);
    if(!line || !ph) return;
    if(!n.orn){ const g = n.sg || [0, 0]; n.sg = [g[0] + PHRASE.vol * phraseSwell(ph, n.b) * n.E, g[1] + PHRASE.vol * phraseSwell(ph, e) * n.E]; }
    // 息つぎ：切れ目で終わる音を早めに抜いて離し、次の音を吹き直す（一人ずつ少しずらす）。休みの前の音は、上で抜いてある
    const nx = list[i + 1], end = phraseAt(phrases, e - 0.02);
    if(!end || end.last || !end.w || Math.abs(end.z - e) > 0.01 || !nx || nx.b < e - 0.01 || nx.b - e > 0.2) return;
    n.br = lerp(PHRASE.gap0, PHRASE.gap1, end.w) * breath * (0.75 + 0.5 * hash(n.mid, 'breath', e));
    nx.join = false;
    if(n.d >= 0.45 && !n.acc && n.art !== 'stac' && !orn.has(n.b) && n.env[n.env.length - 1][1] <= n.env[0][1] * 1.03)
      n.sg = [n.sg[0], n.sg[1] - lerp(PHRASE.taper0, PHRASE.taper1, end.w) * n.E];
  });
  // 前打音・トリルの細かい音は、もとの音の出だしと同じ強さで
  if(orn.size){
    const at = new Map(mel.filter(x => x.n.sg).map(x => [x.n.b, x.n.sg[0]]));
    for(const n of list) if(n.orn && lineNote(n) && at.has(n.b)) n.sg = [at.get(n.b), at.get(n.b)];
  }
}
function perform(ctx){
  const pc = PIECES[ctx.pieceId];
  const seed = ctx.seed || 'band';
  // take：この演奏ごとのさいころ（どの音を外すか・出だしやテンポの揺れ方）。部員の癖（音程の高さ・遅れ方）は seed と部員で決まり、演奏ごとには変わらない。
  // take のない演奏（前の録音・お手本）は、前と同じ音になる
  const take = ctx.take != null ? [ctx.take] : [];
  // 指揮の効き（拍ごと）。指揮しない演奏はおまかせのまま
  const leadAt = typeof ctx.lead === 'function' ? ctx.lead : () => LEAD_AUTO;
  const venue = VENUE[ctx.venue || 'room'];
  const C = clamp01((ctx.cohesion ?? 30) / 100);
  const ip = ctx.interp || {tempo: 1, dyn: 1, rub: 1};
  const bpm = pc.tempi[ip.tempo ?? 1];
  const SPREAD = DYN_SPREADS[ip.dyn ?? 1];
  const RUB = RUBATOS[ip.rub ?? 1];
  const from = ctx.from ?? 0, to = ctx.to ?? pc.beats;

  // 部員ひとりずつの、区間ごとの譜読み（この曲の自分の楽譜をどれだけ吹けるか、0〜1）。録音の控え（pfams、前の形は pfam）→ 部員の記録（m.fam）の順に見る。
  // どちらもない仮想の部員（ラボ）や昔の録音は、ctx.fam（昔の録音は部全体の仕上がり）で代える
  const pfsOf = m => (m.pfams || (m.pfam != null ? pc.spans.map(() => m.pfam) : m.fam ? readOf(m, ctx.pieceId) : pc.spans.map(() => ctx.fam ?? 0))).map(v => clamp01(v / 100));
  // 演奏する範囲での平均（区間と重なる長さで重みをつける）
  const overlap = pc.spans.map(x => Math.max(0, Math.min(x.to, to) - Math.max(x.from, from)));
  const meanIn = pfs => { const w = overlap.reduce((a, x) => a + x, 0) || 1; return pfs.reduce((a, v, i) => a + v * overlap[i], 0) / w; };
  const players = [];
  for(const m of ctx.members){
    const seat = SEAT[m.seat];
    if(!seat) continue;
    let drop, freeze = false, zone = false;
    const fatigue = ctx.fatigue || 0;
    if(ctx.form && m.mental != null){
      ({drop, freeze, zone} = stageDrop(m, (ctx.nerves || 0) * (1 - SKILLS.nerve.calm * skillLv(m, 'nerve')), clampG(ctx.form[m.id] ?? 0), fatigue));
    } else {
      const nerveMul = m.trait === 'nervous' ? 1.6 : m.trait === 'clutch' ? 0.3 : m.trait === 'steady' ? 0.7 : 1;
      drop = (ctx.nerves || 0) * nerveMul * (m.grade === 1 ? 1.3 : 1) + fatigue;
    }
    // 緊張は息（音色）にいちばん出る
    const W = {tone: 1.15, rhythm: 1, pitch: 0.85, expr: 1};
    const st = {};
    // スキル：自分の得意（play）と、同じパートの柱・要（aura）が、本番の音での力を数点上げる
    const plus = k => skillsOf(m).reduce((a, x) => a + (x.play?.[k] || 0) * x.lv, 0) + sectionAura(ctx.members, m, k);
    for(const k of STAT_KEYS) st[k] = clamp01(playOf(m.stats[k] + plus(k) - drop * W[k]) / 100);
    // 譜読みが浅いうちは、うまい人でもフレーズを歌いきれない（全体のテンポの揺れには範囲での平均、1音ずつにはその区間の譜読みが効く）
    const pfs = pfsOf(m), E0 = st.expr;
    st.expr *= lerp(0.4, 1, meanIn(pfs));
    players.push({m, seat, st, pfs, E0, part: seat.part, sec: seat.sec, freeze, zone});
  }
  const avg = (k, list = players) => list.length ? list.reduce((a, p) => a + p.st[k], 0) / list.length : 0;
  // 部員の譜読みの平均（低いうちは、指揮の揺れに全員でついていけず、テンポもそろわない）
  const FAM = players.length ? players.reduce((a, p) => a + meanIn(p.pfs), 0) / players.length : 0;
  const bandR = avg('rhythm'), bandE = avg('expr');
  const secP = {};
  for(const s of SECTIONS) secP[s.id] = avg('pitch', players.filter(p => p.sec === s.id));

  // テンポ：指揮の揺れ（ついてこられるかは表現とまとまり次第）、だんだん走る、拍ごとのむら
  const SPB = 60 / bpm;
  const rubUse = RUB * clamp01(Math.min(bandE * 1.2, C * 1.2 + 0.2)) * lerp(0.6, 1, FAM);
  const iRb = 1 - bandR;
  const STEP = 0.125, cum = [0], cumIdeal = [0], wob = {};
  for(let i = 1; i * STEP <= pc.beats + 8; i++){
    const b = (i - 0.5) * STEP;
    const r = interp(pc.rubato, b) - 1;
    const tm = tmAt(pc, b);   // 楽譜の上のテンポの変化（序奏だけゆっくり、だんだん速く、など）
    let m = 1 + rubUse * r;
    m *= 1 - 0.09 * iRb * (1 - 0.6 * C) * Math.min(b, pc.beats) / pc.beats;
    m *= 1 + (0.06 * Math.pow(iRb, 1.2) * (1 - 0.5 * C) + 0.025 * Math.pow(1 - FAM, 1.5)) * venue.play.timing * clampG(wob[Math.floor(b)] ??= gauss(seed, 'tempo', Math.floor(b), ...take));
    cum.push(cum[i-1] + SPB * tm * Math.max(0.6, m) * STEP);
    cumIdeal.push(cumIdeal[i-1] + SPB * tm * (1 + RUB * r) * STEP);
  }
  const mapper = c => b => { const x = Math.max(0, b) / STEP, i = Math.min(Math.floor(x), c.length - 2); return c[i] + (c[i+1] - c[i]) * (x - i); };
  const b2s = mapper(cum), b2sIdeal = mapper(cumIdeal);
  const off = b2s(from);
  const ideal = b => 0.58 + (interp(pc.dyn, b) - 0.58) * SPREAD;

  // 担当がいないパートの旋律・低音・和音は、いる人が持ち替えて吹く（全員そろっていれば楽譜どおり）
  const red = reduction(ctx.pieceId, new Set(players.map(p => p.part)));

  const notes = [], hits = [], sharedG = {};
  for(const p of players){
    const {m, st, seat, pfs, E0} = p;
    const P = st.pitch, R = st.rhythm, T = st.tone, E = st.expr;
    const iP = 1 - P, iR = 1 - R, iT = 1 - T;
    const pk = [seed, m.id];
    // 頭が真っ白になると、音が上ずり、前へ走る
    const tend = clampG(gauss(...pk, 'tend')) + (m.trait === 'sharp' ? 1.2 : m.trait === 'flat' ? -1.2 : 0) + (p.freeze ? 0.8 : 0);
    const lag = SEC_LAG[p.sec] * (1 - C) + 0.035 * Math.pow(iR, 1.2) * clampG(gauss(...pk, 'lag'))
      + (m.trait === 'drag' ? 0.03 * iR : m.trait === 'rush' ? -0.03 * iR : 0) - (p.freeze ? 0.025 : 0);
    const nat = 1.5 * clampG(gauss(...pk, 'nat'));
    const loudMul = m.trait === 'loud' ? 1.2 - 0.1 * E : m.trait === 'shy' ? 0.78 + 0.12 * E : 1;
    const jf0 = clamp01((P - 0.65) / 0.3) * (0.4 + 0.6 * C);
    const evs = red.parts[p.part] || [];
    const mine = [];
    let prevMidi = null, prevEnd = -Infinity;
    evs.forEach(e => {
      if(e.b < from - 1e-6 || e.b >= to - 1e-6) return;
      const k = [...pk, ctx.pieceId, p.part, e.b, e.role, ...take], H = hasher(...k);
      // この音のある区間の譜読み。浅いと歌いきれず、和音のどの音を吹いているか分からないので音程をはめきれない
      const pf = pfs[spanAt(pc, e.b)], jf = jf0 * lerp(0.3, 1, pf);
      // 歌い方：指揮が正確なほど、部員は指揮者の歌い方に乗れる
      // 上限は歌い方（表現）だけにかける。旋律と伴奏の音量の関係（バランス）は、上限なしの値で決める
      const Ld = leadAt(e.b) - LEAD_AUTO, cap = AUTO_E_CAP + (1 - AUTO_E_CAP) * clamp01(Ld / (1 - LEAD_AUTO));
      const lift = (x, top) => clamp01(Ld > 0 ? x + (top - x) * LEAD_LIFT * Ld : x * (1 + LEAD_DROP * Ld));
      const Ef = E0 * lerp(0.4, 1, pf), EnD = lift(Ef, 1), En = lift(Math.min(cap, Ef), cap);
      // 譜読みが浅いと、音が抜け、出だしが揺れる（うまい人ほど揺れは小さい）
      if(H('miss') < 0.07 * Math.pow(1 - pf, 2) * (1 - 0.5 * R)) return;
      const t = Math.max(0, b2s(e.b) - off + lag + 0.07 * Math.pow(iR, 1.2) * venue.play.timing * (1 - 0.35 * C) * clampG(H.gauss('t'))
        + 0.03 * Math.pow(1 - pf, 1.5) * (1 - 0.4 * R) * clampG(H.gauss('ft')));
      const tIdeal = b2sIdeal(e.b) - b2sIdeal(from);
      const vScale = v => clamp(lerp(0.58, v, EnD) * loudMul, 0.04, 1);
      let wrong = 0;
      if(e.m != null && H('wr') < 0.16 * Math.pow(1 - pf, 2) * (1 - 0.5 * P)) wrong = (H('wd') < .5 ? 1 : -1) * (H('ws') < .6 ? 1 : 2);
      const endB = e.b + e.d;
      const fermata = endB >= pc.beats - 1e-6 ? 1.1 * En * RUB : 0;

      if(e.kind === 'hit'){
        const inst = e.inst;
        const written = e.role === 'hit' ? 0.58 + (e.v - 0.58) * SPREAD : ideal(e.b) * e.sc;
        const v = clamp(vScale(written) + 0.2 * iT * clampG(H.gauss('v')) * 0.5, 0.04, 1);
        const h = {mid: m.id, seat: seat.id, sec: p.sec, inst, role: e.role, t, tIdeal, v, key: k.join(':'), b: e.b, db: e.d || 0, tg: b2s(e.b) - off, R, T, weight: ROLE_WEIGHT.hit};
        if(e.roll){
          h.roll = true;
          h.dur = b2s(endB) - b2s(e.b) + fermata;
          h.v1 = clamp(vScale(0.58 + (e.v1 - 0.58) * SPREAD), 0.04, 1);
          h.uneven = 0.12 + 0.55 * iT;
        }
        if(e.m != null){
          h.midi = e.m + pc.trans + (INST[inst].fam === 'mallet' ? wrong : 0);
          h.cents = inst === 'timp' ? 18 * Math.pow(iP, 1.2) * clampG(gauss(...pk, 'tune', e.m))
            : inst === 'cbpizz' ? nat + 22 * Math.pow(iP, 1.1) * tend + 28 * Math.pow(iP, 1.4) * clampG(H.gauss('p')) + e.ji * jf : 0;
          if(inst === 'cbpizz'){ h.midi = e.m + pc.trans + wrong; h.err = h.cents - e.ji; }
        } else h.cents = 0;
        h.wrong = !!wrong && INST[inst].fam !== 'perc';
        hits.push(h);
        return;
      }

      const inst = INST[seat.inst];
      const tb = TIMBRE[inst.timbre];
      let d = b2s(endB) - b2s(e.b);
      if(e.art === 'stac') d = Math.min(d * 0.55, 0.32);
      else if(!e.leg) d *= 0.86 + 0.1 * En;
      if(e.d >= 2) d *= 1 - 0.3 * iR * (0.5 + 0.5 * H('hold'));
      d += fermata;
      const midi = e.m + pc.trans + wrong;
      const reg = (midi - inst.center) / 12 * 7 * iP;
      const shared = clampG(sharedG[p.sec + ':' + e.b] ??= gauss(seed, p.sec, ctx.pieceId, e.b, 'shared', ...take)) * 26 * Math.pow(1 - secP[p.sec], 1.4);
      const indiv = 28 * Math.pow(iP, 1.4) * clampG(H.gauss('p')) + 6 * Math.pow(1 - pf, 1.5) * clampG(H.gauss('fp'));
      const c = 0.55 * C;
      const miss = nat + 22 * Math.pow(iP, 1.1) * tend * venue.play.pitch + reg + (1 - c) * indiv + c * shared;
      const cents = miss + e.ji * jf;
      const ck = tb.crack ? CRACK[tb.crack] : null;
      // 裏返りやすいのは、休みのあとの出だしや大きく跳んだ音。短く切る音（後打ちなど）や同じ音の連打、順次進行は裏返りにくい
      const jump = prevMidi == null || e.b - prevEnd > 1 ? null : Math.abs(midi - prevMidi);
      const leap = jump == null ? 1.3 : jump === 0 ? 0.3 : jump <= 4 ? 0.5 : jump <= 9 ? 1 : 1.4;
      const crackP = ck ? ck.p * iT * iT * (midi > inst.center + 5 ? 1.5 : 1) * (e.art === 'stac' ? 0.35 : 1) * leap * (d < 0.3 ? 0.6 : 1) * (p.freeze ? 2.5 : 1) : 0;
      prevMidi = midi; prevEnd = e.b + e.d;
      let crack = 0;
      if(H('cr') < crackP){
        crack = tb.crack === 'brass' ? (H('cd') < .6 ? 1 : -1) * (320 + 380 * H('ca'))
          : tb.crack === 'squeak' ? 1902 : 1200;
      }
      const vj = 0.1 * iT * clampG(H.gauss('vj'));
      const env = [];
      const pts = Math.max(2, Math.ceil(d / 0.25));
      for(let j = 0; j <= pts; j++){
        const fr = j / pts;
        // アクセントは出だしだけ強く、すぐ元の大きさへ戻す
        let v = vScale(ideal(e.b + e.d * Math.min(1, fr)) * e.sc * (e.solo ? 1.12 : 1) * (e.acc ? 1 + 0.3 * Math.max(0, 1 - 3 * fr) : 1));
        if(e.d >= 2 && (e.role === 'mel' || e.role === 'mel3' || e.role === 'cm')) v += 0.07 * En * Math.sin(Math.PI * fr);
        v *= 1 - 0.35 * Math.pow(iT, 1.3) * fr * fr;
        env.push([d * fr, clamp(v + vj, 0.04, 1)]);
      }
      const note = {
        mid: m.id, seat: seat.id, sec: p.sec, part: p.part, inst: seat.inst, role: e.role, solo: !!e.solo, b: e.b, db: e.d, tg: b2s(e.b) - off, key: k.join(':'),
        midi, t, tIdeal, d, cents, err: wrong ? 100 : cents - e.ji, wrong: !!wrong, T, E: En, R,
        scoop: -(0.5 + H('sc')) * 45 * iP * (tb.brass ? 1.2 : 0.6),
        settle: 0.03 + 0.16 * iP,
        sag: -(e.d >= 1.5 ? 22 : 7) * Math.pow(iT, 1.2),
        crack, crackDur: 0.06 + 0.05 * H('cl'),
        vib: (inst.vib || 0) * En * Math.sqrt(T),
        att: tb.att * (1 + 0.9 * iT),
        blat: 1 + (tb.brass ? 0.6 : 0.4) * Math.pow(iT, 1.2),
        bright: 1 + 0.4 * iT,
        art: e.art, slur: !!e.slur, leg: !!e.leg, acc: !!e.acc, env,
        weight: (ROLE_WEIGHT[e.role] || 1) * (e.solo ? 1.5 : 1),
      };
      // 前打音：拍の少し前に短く入れる（リズムの力があるほど短く、はっきり）
      if(e.gr?.length){
        const gd = 0.05 + 0.04 * iR, v0 = env[0][1] * 0.9;
        e.gr.forEach((g, i) => mine.push({...note, midi: g + pc.trans + wrong, t: Math.max(0, t - gd * (e.gr.length - i)), d: gd, env: [[0, v0], [gd, v0]],
          orn: true, art: 'slur', slur: true, leg: true, crack: 0, weight: note.weight * 0.3}));
      }
      // トリル（その調の1つ上の音と交互に）・トレモロ（同じ音をくり返す）：うまい人ほど速く、粒がそろう
      if(e.tr || e.trem){
        const step = 1 / (e.tr ? 9 + 5 * R : 7 + 4 * R);
        const up = e.tr ? trillStep(pc, e.m, e.b) : 0, n = Math.max(2, Math.floor(d / step));
        for(let j = 0; j < n; j++){
          const o = j * step, tj = t + o + 0.3 * step * Math.pow(iR, 1.2) * clampG(H.gauss('tr' + j));
          const dj = j === n - 1 ? d - o : step * (e.tr ? 1 : 0.55);
          mine.push({...note, midi: midi + (j % 2 ? up : 0), t: tj, d: dj, env: [[0, interp(env, o)], [dj, interp(env, Math.min(d, o + dj))]],
            orn: j > 0, art: j && e.tr ? 'slur' : e.tr ? note.art : 'stac', slur: j ? !!e.tr : note.slur, leg: !!e.tr && j < n - 1, ...(j ? {crack: 0} : {})});
        }
      } else mine.push(note);
    });
    mine.sort((a, b) => a.t - b.t);
    for(let i = 0; i < mine.length; i++){
      const n = mine[i], pr = mine[i-1];
      if(pr && n.t < pr.t + 0.02) n.t = pr.t + 0.02;
      n.join = !!(pr && pr.leg && n.t - (pr.t + pr.d) < 0.12);
      notes.push(n);
    }
    singLine(mine, pc, rubUse * clamp01(bandE));
  }
  hits.sort((a, b) => a.t - b.t);
  const bars = [];
  for(let b = from; b <= to + 1e-6; b += pc.meter) bars.push(b2s(b) - off);
  const idealLine = [];
  for(let b = from; b <= to + 1e-6; b += 0.25) idealLine.push([b2s(b) - off, ideal(b)]);
  const ends = [...notes.map(n => n.t + n.d), ...hits.map(h => h.t + (h.dur || 0))];
  const total = Math.max(1, ...ends) + 0.4;
  // 楽譜の拍 ⇔ この演奏での時刻（指揮で速さを変えるときや、図を描くときに使う）
  const b2t = b => b2s(b) - off;
  const t2b = t => { let lo = from, hi = to + 8; for(let i = 0; i < 40; i++){ const mid = (lo + hi) / 2; if(b2t(mid) < t) lo = mid; else hi = mid; } return (lo + hi) / 2; };
  const mental = players.filter(p => p.freeze || p.zone).map(p => ({mid: p.m.id, kind: p.freeze ? 'freeze' : 'zone'}));
  const inSpan = b => b >= from - 1e-6 && b < to - 1e-6;
  const miss = {mel: red.miss.mel.filter(inSpan).length, bass: red.miss.bass.filter(inSpan).length};
  return {pieceId: ctx.pieceId, venue: venue.id, from, to, bpm, notes, hits, bars, ideal: idealLine, total, b2t, t2b, meter: pc.meter, mental, miss,
    idealDur: b2sIdeal(to) - b2sIdeal(from), realDur: b2s(to) - off, cohesion: C, fam: FAM, interp: {...ip}, rubUse, spread: SPREAD,
    bandE, bandR, players: players.length, secs: [...new Set(players.map(p => p.sec))]};
}

/* ===== 演奏を測る ===== */
// 曲の中での受け持ち：パートごとに、旋律・ソロ・対旋律・低音・和音をどれだけ吹くか（曲の長さに対する割合）
const NEED_CACHE = {};
function pieceNeeds(pid){
  if(NEED_CACHE[pid]) return NEED_CACHE[pid];
  const pc = PIECES[pid], L = pc.spans[pc.spans.length - 1].to;
  const cover = segs => { let sum = 0, end = -1e9; for(const x of segs.slice().sort((a, b) => a.f - b.f)){ if(x.t <= end) continue; sum += x.t - Math.max(x.f, end); end = x.t; } return sum / L; };
  const KINDS = {mel: ['mel'], cm: ['cm', 'mel3'], bass: ['bass'], pad: ['pad']};
  const part = {}, segsBySec = {}, sec = {};
  for(const [p, segs] of Object.entries(pc.roles)){
    const sc = INST[PART_INST[p]]?.sec;
    if(!sc) continue;
    part[p] = {solo: segs.some(x => x.solo), ...Object.fromEntries(Object.entries(KINDS).map(([k, rs]) => [k, cover(segs.filter(x => rs.includes(x.r)))]))};
    (segsBySec[sc] ||= []).push(...segs);
    if(part[p].solo) (sec[sc] ||= {}).soloPart = p;
  }
  for(const [sc, segs] of Object.entries(segsBySec)) sec[sc] = {...sec[sc], solo: !!sec[sc]?.soloPart, ...Object.fromEntries(Object.entries(KINDS).map(([k, rs]) => [k, cover(segs.filter(x => rs.includes(x.r)))]))};
  if(pc.perc && Object.keys(pc.perc).length) sec.perc = {...(sec.perc || {}), perc: true};
  return NEED_CACHE[pid] = {part, sec};
}
// 受け持ちの印（和音は、ほかの受け持ちがないときだけ）
const needTags = r => {
  if(!r) return [];
  const t = [r.solo && 'ソロ', r.mel >= 0.3 && '旋律', r.cm >= 0.3 && '対旋律', r.bass >= 0.4 && 'ベース', r.perc && '打楽器'].filter(Boolean);
  return t.length ? t : r.pad >= 0.3 ? ['和音'] : [];
};
// 曲がその楽器（セクション）をどれだけ必要とするか：旋律・ソロ・低音を受け持つ楽器ほど重い（曲の長さに対する受け持ちの割合から）
const LACK_MAX = 12, NEED_W = {};
function needWeight(pid){
  return NEED_W[pid] ||= Object.fromEntries(Object.entries(pieceNeeds(pid).sec)
    .map(([id, r]) => [id, (r.solo ? 1.5 : 0) + 3 * (r.mel || 0) + 1.5 * (r.cm || 0) + 2 * (r.bass || 0) + 0.5 * (r.pad || 0) + (r.perc ? 1.5 : 0)])
    .filter(([, w]) => w > 0.2));
}
// この曲で、一人もいない楽器と、審査での減点（必要な楽器が欠けているほど、最大 LACK_MAX 点）。secs は演奏する部員のセクション
function lackOf(pid, secs){
  const w = needWeight(pid), have = new Set(secs), tot = Object.values(w).reduce((a, x) => a + x, 0) || 1;
  const miss = Object.keys(w).filter(id => !have.has(id)).sort((a, b) => w[b] - w[a]);
  return {miss, pts: Math.round(LACK_MAX * miss.reduce((a, id) => a + w[id], 0) / tot * 10) / 10};
}
const lackNames = miss => miss.map(id => SEC[id].name);

const THIN_MAX = 12;
// 音数の多い楽器に埋もれないよう、一人ずつの演奏を先に測る。
// 当日の音程・リズム・音色と譜面の取り違えで決まるので、学年や人数だけでは加点しない。
function ensembleOf(perf){
  const byMember = new Map();
  for(const n of [...perf.notes, ...perf.hits]){
    const p = byMember.get(n.mid) || {sum: 0, weight: 0};
    const pitch = n.err != null ? Math.exp(-Math.abs(n.err) / 18) : 1;
    const q = n.wrong ? 0 : Math.cbrt(pitch * (n.R ?? 0) * (n.T ?? n.R ?? 0)) * (n.crack ? 0.2 : 1);
    const w = n.weight || 1;
    p.sum += q * w; p.weight += w;
    byMember.set(n.mid, p);
  }
  const qs = [...byMember.values()].map(p => p.sum / p.weight).sort((a, b) => a - b);
  // 全体が育ち始めの部と、育った部で一人だけ大きく乱す場合を分ける。
  const reference = Math.max(0.15, (qs[Math.floor((qs.length - 1) * 0.75)] || 0) - 0.15);
  const strain = qs.reduce((a, q) => a + 4 * Math.pow(clamp01((reference - q) / 0.5), 2), 0);
  // 一人の乱れは残し、初心者が何人かいるだけで最大減点へ張りつかないよう、重なりをなだらかにする。
  const disruption = 20 * (1 - Math.exp(-strain / 20));
  // 安定して吹ける人の音を重ねるほど厚くなる。大編成でも加点は頭打ちにする。
  const support = qs.reduce((a, q) => a + clamp01((q - 0.45) / 0.4), 0);
  const fullness = 4 * clamp01((support - 8) / 31);
  return {disruption, fullness, support};
}
function analyze(perf){
  const pc = PIECES[perf.pieceId];
  const lv = (inst, v) => INST[inst].gain * (0.03 + 0.97 * Math.pow(v, 1.8));
  const sec = {};
  for(const s of SECTIONS) sec[s.id] = {pw: 0, pe: 0, rw: 0, re: 0, tw: 0, te: 0, cracks: 0, n: 0, loud: 0, sp: 0, spw: 0};
  let pW = 0, pE = 0, tW = 0, tE = 0, eW = 0, eE = 0, cracks = 0, wrong = 0;
  for(const n of perf.notes){
    const vm = n.env.reduce((a, [, v]) => a + v, 0) / n.env.length;
    const w = n.weight * Math.sqrt(lv(n.inst, vm) / 0.03) * Math.min(1.5, 0.4 + n.d);
    const s = sec[n.sec];
    if(n.wrong){ wrong++; continue; }
    pW += w; pE += w * Math.abs(n.err);
    s.pw += w; s.pe += w * Math.abs(n.err); s.n++;
    tW += w; tE += w * n.T;
    s.tw += w; s.te += w * n.T;
    if(n.crack){ cracks++; s.cracks++; }
    if(n.role === 'mel' || n.solo){ eW += w; eE += w * n.E; }
    else { eW += w * 0.35; eE += w * 0.35 * n.E; }
    s.loud += lv(n.inst, vm) * n.d;
  }
  for(const h of perf.hits){ if(h.wrong) wrong++; }
  // ユニゾンのばらつき（同じパートの同じ音どうし）
  const groups = {};
  for(const n of perf.notes){ if(!n.wrong && !n.orn) (groups[n.part + ':' + n.b] ||= []).push(n); }
  let sW = 0, sE = 0;
  for(const g of Object.values(groups)){
    if(g.length < 2) continue;
    const mean = g.reduce((a, n) => a + n.err, 0) / g.length;
    for(const n of g){ const dv = Math.abs(n.err - mean); sW += n.weight; sE += n.weight * dv; sec[n.sec].sp += dv * n.weight; sec[n.sec].spw += n.weight; }
  }
  // 縦の線：同じ拍に出る音どうしの出だしのずれ（拍の4分の1ごとにまとめる。5連符や32分音符の多い曲は pc.grid で細かくする）
  const beats = {}, grid = pc.grid || 4;
  for(const x of [...perf.notes, ...perf.hits]) if(!x.orn) (beats[Math.round(x.b * grid)] ||= []).push(x);
  let rW = 0, rE = 0;
  for(const g of Object.values(beats)){
    if(g.length < 2) continue;
    const ts = g.map(x => x.t).sort((a, b) => a - b);
    const med = ts[Math.floor(ts.length / 2)];
    for(const x of g){
      const dv = Math.abs(x.t - med) * 1000;
      rW += x.weight; rE += x.weight * dv;
      sec[x.sec].rw += x.weight; sec[x.sec].re += x.weight * dv;
    }
  }
  // 旋律と伴奏のバランス（0.5秒ごと。短い刻みも拾えるよう、1/8秒ずつ見て足し合わせる）
  const bins = {};
  for(const n of perf.notes){
    const isMel = n.role === 'mel' || n.solo;
    for(let t = Math.ceil(n.t * 8) / 8; t < n.t + n.d; t += 0.125){
      const v = interp(n.env, t - n.t);
      const b = bins[Math.floor(t * 2) / 2] ||= {mel: 0, acc: 0};
      const pw = Math.pow(lv(n.inst, v), 2);
      if(isMel) b.mel += pw; else b.acc += pw;
    }
  }
  let bSum = 0, bN = 0;
  for(const b of Object.values(bins)){
    if(b.mel <= 0) continue;
    // 伴奏がほとんど鳴っていない所（全員のユニゾンや、旋律と低音だけの所）は、差が開きすぎないよう頭打ちにする
    bSum += Math.min(15, 10 * Math.log10(b.mel / Math.max(1e-9, b.acc)) + 3);
    bN++;
  }
  const balanceDb = bN ? bSum / bN : 0;
  const pitchDev = pW ? pE / pW : 0, spread = sW ? sE / sW : 0, rhythmMs = rW ? rE / rW : 0;
  const drift = perf.conducted ? Math.max(0, Math.abs(perf.realDur / perf.idealDur - 1) - 0.08) : Math.abs(perf.realDur / perf.idealDur - 1);
  const secOut = {};
  for(const s of SECTIONS){
    const x = sec[s.id];
    secOut[s.id] = {
      n: x.n, cracks: x.cracks, loud: x.loud,
      pitch: x.pw ? x.pe / x.pw : null, spread: x.spw ? x.sp / x.spw : null,
      rhythm: x.rw ? x.re / x.rw : null, tone: x.tw ? x.te / x.tw : null,
    };
  }
  const score = {
    pitch: 100 * Math.exp(-(0.7 * pitchDev + 0.45 * spread) / 18),
    // 指揮した演奏は、拍ごとにテンポががたつくほど落ち着かない演奏になる
    // 指揮した演奏の拍のがたつき：人が振る1拍ごとの±5%くらいの揺れは減点しない
    rhythm: 100 * Math.exp(-(rhythmMs / 55 + drift * 3 + (perf.conducted ? JIT_K * Math.max(0, (perf.jitter || 0) - 0.12) : 0))),
    tone: clamp(100 * (tW ? tE / tW : 0) - 250 * cracks / Math.max(50, perf.notes.length), 0, 100),
    expr: 100 * (eW ? eE / eW : 0) * (0.75 + 0.25 * clamp01(perf.rubUse / Math.max(0.3, RUBATOS[perf.interp.rub ?? 1]))),
    balance: clamp(75 + 8 * (balanceDb - pc.balRef), 0, 100),
  };
  // 誰も吹けない旋律・低音（管楽器が一人もいない、など）
  const missingMel = perf.miss?.mel ? ['mel'] : [], missingBass = perf.miss?.bass ? ['low'] : [];
  const wrongRate = wrong / Math.max(50, perf.notes.length + perf.hits.length);
  // 人数が少ないと響きが薄い（30人より少ないと、少しずつ下がる）
  const thin = THIN_MAX * clamp((30 - (perf.players || 0)) / 25, 0, 1.15);
  // この曲で受け持ちのある楽器が、一人もいない（旋律やソロの楽器ほど大きい）
  const lack = lackOf(perf.pieceId, perf.secs || SECTIONS.map(s => s.id));
  const ensemble = ensembleOf(perf);
  const penalty = Math.min(25, 200 * wrongRate) + missingMel.length * 8 + missingBass.length * 8 + thin + lack.pts + ensemble.disruption;
  return {score, penalty, ...ensemble, thin, lack, silent: !perf.notes.length && !perf.hits.length, pitchDev, spread, rhythmMs, drift, cracks, wrong, balanceDb, sec: secOut, missingMel, missingBass, focus: pc.focus, ceiling: pc.ceiling};
}

/* ===== 審査 ===== */
// 講評の印（よかった所・次の課題）の名前
const MARK_LABEL = {...STAT_LABEL, balance: 'バランス', thick: '厚み', mel: '旋律', read: '譜読み', lineup: '人選', size: '人数', lead: '指揮'};
const JUDGES = [
  {name: '審査員A（指揮者）',   w: {pitch: .38, tone: .27, rhythm: .15, expr: .1, balance: .1}},
  {name: '審査員B（作曲家）',   w: {expr: .4, balance: .2, tone: .15, pitch: .15, rhythm: .1}},
  {name: '審査員C（演奏家）',   w: {rhythm: .35, pitch: .25, balance: .15, tone: .15, expr: .1}},
];
const LEVELS = {
  pref:     {name: '県大会',   venue: 'hall',  gold: 72, A: 78, B: 60, rep: '支部大会'},
  block:    {name: '支部大会', venue: 'grand', gold: 77, A: 82, B: 66, rep: '全国大会'},
  national: {name: '全国大会', venue: 'grand', gold: 82, A: 86, B: 72, rep: null},
};
const DIM_LABEL = {pitch: '音程', rhythm: 'リズム', tone: '音色', expr: '表現', balance: 'バランス'};

function worstSec(a, key, dir = 1){
  let best = null, bv = dir > 0 ? -Infinity : Infinity;
  for(const [id, s] of Object.entries(a.sec)){
    if(!s.n || s[key] == null) continue;
    const v = s[key];
    if(dir > 0 ? v > bv : v < bv){ bv = v; best = id; }
  }
  return best ? SEC[best].name : null;
}
function commentFor(dim, a, good){
  if(good){
    switch(dim){
      case 'pitch': return `${worstSec(a, 'pitch', -1) || '各パート'}を中心に音程がよく合い、和音が豊かに響いていました。`;
      case 'rhythm': return '縦の線がよくそろい、テンポも安定していました。';
      case 'tone': return `${worstSec(a, 'tone', 1) || '全体'}の柔らかく芯のある音色が印象的です。`;
      case 'expr': return a.focus.expr > 1 ? '歌心があり、最後のリタルダンドまで音楽が自然に流れていました。' : '音楽の流れに勢いがあり、聴いていて楽しい演奏でした。';
      case 'balance': return '旋律がよく聞こえ、伴奏とのバランスが見事です。';
    }
  }
  switch(dim){
    case 'pitch': {
      const s = worstSec(a, 'spread', 1) || worstSec(a, 'pitch', 1);
      return `${s || '全体'}の音程にばらつきがあり、ユニゾンのうなりが気になりました。チューナーだけでなく、隣の音を聴き合いましょう。`;
    }
    case 'rhythm': {
      const s = worstSec(a, 'rhythm', 1);
      return a.drift > 0.04 ? 'テンポが前へ流れてしまい、長い音が保たれていません。' : `${s || '全体'}の出だしがそろわず、縦の線が乱れています。`;
    }
    case 'tone': {
      const s = worstSec(a, 'tone', -1);
      return a.cracks > 3 ? `音が裏返る場面が${a.cracks > 20 ? '何度も' : a.cracks + '回'}ありました。${s || ''}は息の支えを見直しましょう。` : `${s || '全体'}の音の出だしが不安定で、響きが薄く感じます。`;
    }
    // 「正確ですが」は、音程とリズムがそろい、間違いや裏返りがほとんどない演奏にだけ言う
    case 'expr': return (a.score.pitch >= 70 && a.score.rhythm >= 70 && a.wrong <= 2 && a.cracks <= 3 ? '正確ですが、' : '') + '音楽が平板に聞こえます。フレーズの山をどこに作るか、全員で共有しましょう。';
    case 'balance': {
      const loud = worstSec(a, 'loud', 1);
      return `${loud || '伴奏'}が大きく、旋律が埋もれてしまう場面がありました。`;
    }
  }
}
// 解釈（テンポ・抑揚・揺れ）が部の実力に合っているか
function interpNotes(perf){
  const out = [];
  const ip = perf.interp, pc = PIECES[perf.pieceId];
  let adj = 0;
  // 曲ごとのルール（js/pieces/<曲>.js の interpRules）
  for(const r of pc.interpRules?.(perf, ip) || []) if(r){ adj += r[0]; if(r[1]) out.push(r[1]); }
  if(ip.dyn === 2 && perf.bandE < 0.6){ adj -= 4; out.push('強弱をつけようとする意図はわかりますが、大げさに聞こえます。'); }
  if(ip.dyn === 2 && perf.bandE >= 0.75){ adj += 2; }
  if(ip.dyn === 0){ adj -= 2; out.push('強弱の幅が控えめで、もう一歩踏み込んでほしいところです。'); }
  if(ip.rub === 2 && perf.cohesion < 0.6){ adj -= 4; out.push('テンポの揺れに合奏がついていけていません。'); }
  if(ip.rub === 2 && perf.cohesion >= 0.75 && perf.bandE >= 0.7){ adj += 2; }
  return {adj, notes: out};
}
// 序盤の成長を点に残し、中盤から上の賞には磨き込みを要する。
// 仕上がった演奏は元の点幅へ戻す。無音は0点、最高の演奏は100点まで届く。
function contestPoints(x){
  const finish = clamp01((x - 75) / 20);
  return clamp(0.85 * x + 9 * clamp01(x / 20) + 6 * finish * finish * (3 - 2 * finish), 0, 100);
}
function judge(perf, a, levelId){
  const L = LEVELS[levelId] || LEVELS.pref;
  const it = interpNotes(perf);
  const used = new Set();
  const judges = JUDGES.map((j, i) => {
    const w = {};
    let tot = 0;
    for(const [k, x] of Object.entries(j.w)){ w[k] = x * (a.focus[k] || 1); tot += w[k]; }
    let sc = 0;
    for(const k of Object.keys(w)) sc += a.score[k] * w[k] / tot;
    sc = a.silent ? 0 : Math.round(clamp(contestPoints(sc * a.ceiling - a.penalty + (a.fullness || 0) + it.adj) + 2.5 * clampG(gauss('judge', levelId, i, Math.round(sc))), 0, 100));
    // 審査員が重く見る3項目から、ほかの審査員とかぶらない講評を選ぶ
    const dims = Object.entries(w).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([k]) => k);
    const pick = (list, good) => {
      for(const k of list){
        if(good ? a.score[k] < 70 : a.score[k] >= 72) continue;
        const c = commentFor(k, a, good);
        if(!used.has(c)){ used.add(c); marks[good ? 'good' : 'next'].push(k); return c; }
      }
      return null;
    };
    const comments = [], marks = {good: [], next: []};
    const strong = pick(dims.slice().sort((x, y) => a.score[y] - a.score[x]), true);
    const weak = pick(dims.slice().sort((x, y) => a.score[x] - a.score[y]), false);
    if(strong) comments.push(strong);
    if(weak) comments.push(weak);
    if(i === 1 && it.notes.length) comments.push(it.notes[0]);
    if(i === 2 && a.wrong >= 4){ marks.next.push('read'); comments.push('まだ譜面が手の内に入っていない箇所が見られます。'); }
    if(i === 0 && a.missingMel.length){ marks.next.push('mel'); comments.push('人数の少ないパートの旋律が聞こえにくくなっていました。'); }
    if(i === 0 && a.lack.pts >= 1) comments.push(`${lackNames(a.lack.miss.slice(0, 2)).join('や')}${a.lack.miss.length > 2 ? 'など' : ''}がいないため、その受け持ちをほかの楽器で補っていました。この曲本来の響きには、まだ届いていません。`);
    else if(i === 0 && a.disruption >= 3){ marks.next.push('lineup'); comments.push('音程やリズムが不安定な奏者の音が重なり、全体の響きが乱れています。本番に出るメンバーを見直しましょう。'); }
    else if(i === 0 && a.thin >= 4){ marks.next.push('size'); comments.push(a.thin >= 7 ? '少ない人数でよく工夫していますが、響きの厚みはまだこれからです。' : '人数がもう少しそろうと、響きに厚みが出てきそうです。'); }
    else if(i === 0 && a.fullness >= 2){ marks.good.push('thick'); comments.push('安定した音が重なり、厚みのある響きになっています。'); }
    if(i === 0 && perf.conducted && perf.jitter > 0.2){ marks.next.push('lead'); comments.push('指揮の拍が安定せず、合奏が落ち着きませんでした。'); }
    if(!comments.length) comments.push('全体によくまとまっています。あと一歩の磨き込みを期待します。');
    return {name: j.name, score: sc, grade: sc >= L.A ? 'A' : sc >= L.B ? 'B' : 'C', comment: comments.join(''), marks};
  });
  return {judges, ...awardOf(judges, levelId), level: levelId};
}
// 審査員の点から、平均・賞・代表を決める
function awardOf(judges, levelId){
  const L = LEVELS[levelId] || LEVELS.pref;
  const avg = judges.reduce((s, j) => s + j.score, 0) / judges.length;
  const award = avg >= L.gold && judges.every(j => j.grade !== 'C') ? 'gold' : avg >= L.B - 4 ? 'silver' : 'bronze';
  const rep = !!L.rep && award === 'gold' && judges.every(j => j.grade === 'A');
  return {avg, award, rep};
}
// 3人の印を1つにまとめる。ほめた人と課題と言った人がいれば、課題のほうに出す。印のない前の結果は空
function judgeMarks(j){
  const all = k => [...new Set(j.judges.flatMap(x => x.marks?.[k] || []))].filter(x => MARK_LABEL[x]), next = all('next');
  return {good: all('good').filter(k => !next.includes(k)), next};
}
// A部門：課題曲（js）と自由曲（jf）の採点を、審査員ごとに w：1−w で合わせる。講評は自由曲から（2人目の審査員は課題曲にもふれる）
function mergeJudges(js, jf, levelId, w){
  const L = LEVELS[levelId] || LEVELS.pref;
  const judges = jf.judges.map((x, i) => {
    const sc = Math.round(w * js.judges[i].score + (1 - w) * x.score);
    return {name: x.name, score: sc, grade: sc >= L.A ? 'A' : sc >= L.B ? 'B' : 'C', comment: i === 1 ? `課題曲は、${js.judges[i].comment}自由曲は、${x.comment}` : x.comment,
      marks: i === 1 ? {good: [...js.judges[i].marks.good, ...x.marks.good], next: [...js.judges[i].marks.next, ...x.marks.next]} : x.marks};
  });
  return {judges, ...awardOf(judges, levelId), level: levelId};
}
// 演奏会（コンクール以外）の出来：0〜100
function quality(a){
  if(a.silent) return 0;
  const w = {pitch: .25, rhythm: .25, tone: .2, expr: .15, balance: .15};
  let s = 0;
  for(const k of Object.keys(w)) s += a.score[k] * w[k];
  // 演奏会では、できた音を基準に、課題の割合で下げる。大会の固定減点はjudgeに残す。
  // 少人数の最初の音も0点にせず、同じ課題なら演奏の実力が上がるほど出来も伸びる。
  return clamp(s * Math.exp(-a.penalty / 100) + (a.fullness || 0), 0, 100);
}
