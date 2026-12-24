'use strict';
/* ===== ビゼー《アルルの女》第2組曲より「メヌエット」 =====
   実音のまま。1拍＝4分音符、3/4拍子（1小節＝3拍）、変ホ長調。原曲は Andantino quasi Allegretto（4分音符＝72）。
   第2組曲はビゼーの死後にギローがまとめたもので、この曲はビゼーの歌劇《美しきパースの娘》の音楽から入れられた。
   楽譜は、ブライトコプフ社の総譜（[1904]、プレート 24750。パブリックドメイン、IMSLP #61760）を1小節ずつ読んだ。
   全96小節（約4分）は長いので、次の6つを原曲の順につなぐ。つなぎ目はどれも和音と旋律の流れが同じ所を選んだ。
     1〜10小節：ハープの前奏 → フルートの主題
     19〜26小節：フルートの中間の歌（B）
     39〜42小節：木管のユニゾンで高まり f へ（27〜30小節の飾りのある形。26小節から39小節は同じ和音の進みでつながる）
     43〜49小節＋66小節：全員の f（変イ長調。原曲の50小節と66小節は同じ音楽で、66小節にサックスの出だしがある）
     67〜74小節：フルートの飾りのある主題に、アルトサックスの対旋律（原曲はサックスのソロ。ファゴットとクラリネットにも同じ音の代わりがある）
     87〜96小節：終わり（calando・smorzando、いちばん高い E♭ でのばす）
   省いた所：11〜18小節（主題の2回目。飾りは67小節からの形で聴ける）、27〜38小節（同じ音楽の前半）、51〜65小節（全員の続き）、75〜86小節（B の再現） */
{
  // 6つの部分の小節の数。L は部分ごとの音をつないで1本の線にする（書かない部分は休み）
  const NB = [10, 8, 4, 8, 8, 10];
  const join = (...ss) => ss.map((s, i) => s ?? Array(NB[i]).fill('r:3').join(' | ')).join(' | ');
  const L = (...ss) => line(join(...ss));
  const T3 = 'G5 G5:.75 F5:.25 Eb5:.25 F5:.25 G5:.25 Ab5:.25';
  const T5 = 'F5 F5:.75 G5:.25 F5:.25 Eb5:.25 D5:.25 C5:.25';
  const T7 = 'Eb5 Eb5 F5:.25 Eb5:.25 D5:.25 Eb5:.25';
  // 飾りのある主題（67〜74小節）。87〜93小節も同じ音
  const DECO = [T3, 'Bb5:.25 G5:.25 Bb5:.25 G5:.25 Eb6:.25 Bb5:.25 Eb6:.25 Bb5:.25 G6:.5 r:.5', T5,
    'Bb4:.25 F4:.25 Bb4:.25 D5:.25 F5:.25 D5:.25 F5:.25 D5:.25 Bb5:.5 r:.5', T7,
    'F5:.25 G5:.25 Ab5:.25 Bb5:.25 C6:1.25 Bb5:.25 Ab5:.25 G5:.25',
    "F5:.5' F5:.5' F5:.5' F5:.5' (G5)F5:.25 E5:.25 F5:.25 G5:.25"];
  const TUTTI_A = 'Ab5> Ab5> Bb5>';
  const TUTTI_B = 'C6:.75> Bb5:.25 Ab5:.25 G5:.25 F5:.25 Eb5:.25 Db5:.25 C5:.25 Bb4:.25 Ab4:.25';
  const TUTTI_C = 'Eb5 Eb5:.25 D5:.25 Eb5:.25 G5:.25 F5:.25 Ab5:.25 G5:.25 Bb5:.25';
  const TUTTI_D = 'Ab5:.25 G5:.25 Ab5:.25 C6:.25 Ab5:.25 G5:.25 Ab5:.25 C6:.25 Ab5:.5 r:.5';
  const TUTTI_E = 'Ab5:.25 G5:.25 Ab5:.25 C6:.25 Ab5:.5 r:1.5';
  const ME_MEL = L(
    ['r:3', 'r:3', T3, 'Bb5:.5 G5:.5 Eb6:.5 Bb5:.5 G6:.5 r:.5', T5, 'Bb4:.5 D5:.5 F5:.5 D5:.5 Bb5:.5 r:.5', T7,
      'F5:.5 G5:.5 Ab5:.5 Bb5:.5 C6:.5 r:.5', 'F5 F5 (G5)F5:.25 E5:.25 F5:.25 G5:.25', 'Eb5:1.5 r:1.5'].join(' | '),
    ['F5:.5 G5:.5 Ab5:1.5 F5:.5', 'G5:.5 Ab5:.5 Bb5:1.5 G5:.5', 'Ab5:.5 Bb5:.5 C6:1.5 D6:.5', 'Bb5:.5 Eb6:.5 C6:.5 Bb5:.5 G5:.5 Eb5:.5',
      'F5:.5 F5:.25 G5:.25 Ab5:1.5 F5:.5', 'G5:.5 G5:.25 Ab5:.25 Bb5:1.5 G5:.5', 'A5:.5 A5:.25 Bb5:.25 C6:1.5 A5:.5', 'D6:.5 C6:.5 Cb6:.5 Bb5:.5 A5:.5 Ab5:.5'].join(' | '),
    ['Ab5:.25 G5:.25 G5:.25 G5:.25 G5:.25 G5:.25 G5:.25 G5:.25 Ab5:.25 G5:.25 F5:.25 G5:.25',
      'Ab5:.25 Bb5:.25 C6:.25 B5:.25 D6:.25 C6:.25 Eb6:.25 D6:.25 C6:.25 Bb5:.25 Ab5:.25 G5:.25',
      'F5:.25 F5:.25 F5:.25 F5:.25 F5:.25 F5:.25 F5:.25 F5:.25 (G5)F5:.25 E5:.25 F5:.25 G5:.25', 'Eb5:1.5 r:1.5'].join(' | '),
    [TUTTI_A, TUTTI_B, TUTTI_C, TUTTI_D, TUTTI_A, TUTTI_B, TUTTI_C, TUTTI_E].join(' | '),
    [...DECO, 'Eb5:1.5 r:1.5'].join(' | '),
    [...DECO, 'Eb5:2 G5', 'Bb5:2 G5', 'Eb6:3'].join(' | '),
  );
  const ME_CH = chords([
    'Eb:3 | Eb:3 | Eb:3 | Eb:3 | Bb:3 | Bb:3 | Cm:3 | Fm:3 | Bb7:3 | Eb:3',
    'Bb:3 | Eb:3 | Bb7:3 | Eb:3 | Bb:3 | Eb:3 | D7:3 | Gm:3',
    'Eb7:3 | Ab:3 | Bb7:3 | Eb:3',
    'Ab:2 Eb7:1 | Ab:3 | Eb7:3 | Ab:3 | Ab:2 Eb7:1 | Ab:3 | Eb7:3 | Ab:3',
    'Eb:3 | Eb:3 | Bb:3 | Bb:3 | Cm:3 | Fm:3 | Bb7:3 | Eb:3',
    'Eb:3 | Eb:3 | Bb:3 | Bb:3 | Cm:3 | Fm:3 | Bb7:3 | Eb:3 | Eb:3 | Eb:3'].join(' | '));
  // 低音：1〜18小節はチェロのピチカートだけ。19小節からコントラバスが加わる（役の sh で1オクターブ下に）
  const LOW_DECO = "Eb3' r:2 | Eb3' r:2 | Bb2' r:2 | Bb2' r:2 | C3' r:2 | Ab2:.5' F3:.5' r:.5 F3:.5' r:.5 F3:.5' | Bb2' r:2";
  const LOW_D = ['Ab2> C3> Eb3>', 'Ab2> r:2', 'Eb3 Eb3 Eb3:.5 Eb3:.5', 'Ab3 Ab2 r'];
  const ME_BASS = L(
    `${LOW_DECO.replace("Eb3' r:2 | Eb3' r:2", "Eb3' r:2 | Eb3' r:2 | Eb3' r:2 | Eb3' r:2")} | Eb3' r:2`,
    "Bb2' r Bb2' | Bb2' r Bb2' | Bb2' r Bb2' | Bb2' r:2 | Bb2' r Bb2' | Eb3' r Eb3' | D3' r D3' | G2' r:2",
    "Eb3' r Eb3' | Ab2' r Ab2' | Bb2' r Bb2' | Eb3' r:2",
    [...LOW_D, ...LOW_D].join(' | '),
    `${LOW_DECO} | Eb3' r:2`,
    "Eb3' r:2 | Eb3' r:2 | Bb2' r:2 | Bb2' r:2 | C3' r:2 | Ab2' r:2 | Bb2' Bb2' Bb2' | Eb2' r:2 | G3:.5 Eb4:.5 Bb3:.5 G3:.5 Eb3:.5 Bb2:.5 | Eb2:3",
  );
  // ハープの8分音符（→ マリンバ）。左手の低い音は低音の役に入れた
  const H1 = 'Eb3:.5 Bb3:.5 Eb4:.5 Bb3:.5 G4:.5 Bb3:.5', H3 = 'Eb3:.5 Bb3:.5 Eb4:.5 Bb3:.5 F4:.5 Bb3:.5', H4 = 'Eb3:.5 Bb3:.5 G4:.5 Bb3:.5 G4:.5 Bb3:.5';
  const H7 = 'C3:.5 G3:.5 C4:.5 G3:.5 Eb4:.5 G3:.5', H8 = 'Ab2:.5 F3:.5 C4:.5 F3:.5 Eb4:.5 F3:.5', H9 = 'Bb2:.5 Bb3:.5 F4:.5 D4:.5 Ab4:.5 D4:.5';
  const ME_HARP = L(
    [H1, H1, H3, H4, 'Bb2:.5 Bb3:.5 D4:.5 Bb3:.5 Eb4:.5 Bb3:.5', 'Bb2:.5 Bb3:.5 F4:.5 Bb3:.5 D4:.5 Bb3:.5', H7, H8, H9, H1].join(' | '),
    ['D4:.5 Bb3:.5 F4:.5 Bb3:.5 D4:.5 Bb3:.5', 'Eb4:.5 Bb3:.5 G4:.5 Bb3:.5 Eb4:.5 Bb3:.5', 'F4:.5 Bb3:.5 Ab4:.5 Bb3:.5 F4:.5 Bb3:.5', 'G4:.5 C5:.5 Ab4:.5 G4:.5 Eb4:.5 C4:.5',
      'D4:.5 Bb3:.5 F4:.5 Bb3:.5 D4:.5 Bb3:.5', 'Eb4:.5 Bb3:.5 G4:.5 Bb3:.5 Eb4:.5 Bb3:.5', 'F#4:.5 D4:.5 A4:.5 D4:.5 F#4:.5 D4:.5', 'Bb4 r:2'].join(' | '),
    ['Eb4:.5 G4:.5 Db5:.5 Eb5:.5 Db5:.5 G4:.5', 'Eb4:.5 Ab4:.5 Eb5:.5 C5:.5 Ab4:.5 F4:.5', 'D4:.5 Bb4:.5 Ab4:.5 Bb4:.5 D4:.5 Bb4:.5', 'G4:.5 Eb4:.5 Bb3:.5 G3:.5 Eb3:.5 r:.5'].join(' | '),
    ['Ab4> Ab4> Bb4>', 'C5> r:2', 'G4 G4 Bb4:.5 G4:.5', 'Ab4 Ab4 r', 'Ab4> Ab4> Bb4>', 'C5> r:2', 'G4 G4 Bb4:.5 G4:.5', 'Ab4 r:2'].join(' | '),
    [H3, H4, 'Bb2:.5 Bb3:.5 D4:.5 Bb3:.5 Eb4:.5 Bb3:.5', 'Bb2:.5 Bb3:.5 F4:.5 Bb3:.5 D4:.5 Bb3:.5', H7, H8, H9, H1].join(' | '),
    [H3, H4, 'Bb2:.5 Bb3:.5 F4:.5 Bb3:.5 G4:.5 Bb3:.5', 'Bb2:.5 Bb3:.5 F4:.5 Bb3:.5 D4:.5 Bb3:.5', 'r:.5 G3:.5 Eb4:.5 C4:.5 G4:.5 r:.5', 'r:.5 Ab3:.5 Eb4:.5 C4:.5 F4:.5 r:.5',
      'Ab4 Ab4 Ab4', 'G4:.5 Bb4:.5 G4:.5 Eb4:.5 Bb3:.5 G3:.5', 'r:3', 'r:3'].join(' | '),
  );
  // 弦のピチカート（第1ヴァイオリンは4分音符、第2ヴァイオリン・ヴィオラは裏の8分音符）→ クラリネットの短い音
  const off = n => `r:.5 ${n}:.5' r:.5 ${n}:.5' r:.5 ${n}:.5'`;
  const V1A = "r Eb4' G4' | r Eb4' G4' | r Eb4' F4' | r G4' G4' | r D4' Eb4' | r F4' D4' | r C4' Eb4' | r C4' Eb4' | r D4' Bb4' | r Eb4' G4'";
  const V1E = "r Eb4' F4' | r Eb4' Eb4' | r D4' Eb4' | r F4' D4' | r C4' Eb4' | r C4' Eb4' | r D4' Ab4' | r Eb4' G4'";
  const V1F = "r Eb4' F4' | r Eb4' Eb4' | r D4' Eb4' | r F4' D4' | r Eb4' G4' | r Eb4' F4' | Ab4' Ab4' Ab4' | G4:.5' Bb4:.5' G4:.5' Eb4:.5' Bb3:.5' G3:.5' | r:3 | r:3";
  const V2_6 = Array(6).fill(off('Bb3')).join(' | ');
  const V2E = [off('Bb3'), off('Bb3'), off('Bb3'), off('Bb3'), off('G3'), "r C4' Eb4'", "r:.5 Ab3:.5' r:.5 Bb3:.5' r:.5 Bb3:.5'", off('Bb3')].join(' | ');
  const VAE = [off('Bb3'), off('Bb3'), off('Bb3'), off('Bb3'), off('G3'), off('F3'), off('Bb3'), off('Bb3')].join(' | ');
  const V2F = [off('Bb3'), off('Bb3'), off('Bb3'), off('Bb3'), "r:.5 G3:.5' r:.5 C4:.5' r:1", "r Eb4:.5' C4:.5' r", "D4' D4' D4'", "G4:.5' Bb4:.5' G4:.5' Eb4:.5' Bb3:.5' G3:.5'", 'r:3', 'r:3'].join(' | ');
  const VB1 = "D4' F4' D4' | Eb4' G4' Eb4' | F4' Ab4' F4' | G4:.5 C5:.5 Ab4:.5 G4:.5 Eb4:.5 C4:.5 | D4' F4' D4' | Eb4' G4' Eb4' | F#4' A4' F#4' | Bb4' r:2";
  const VB2 = [off('Bb3'), off('Bb3'), off('Bb3'), 'G4:.5 C5:.5 Ab4:.5 G4:.5 Eb4:.5 C4:.5', off('Bb3'), off('Bb3'), off('D4'), "Bb3' r:2"].join(' | ');
  const REP = (a, b, c, d, e) => [a, b, c, d, a, b, c, e].join(' | ');
  const ME_LINES = {
    harp: ME_HARP,
    v1: L(V1A, VB1, 'Eb4:.5 G4:.5 Db5:.5 r:1.5 | Eb4:.5 Ab4:.5 Eb5:.5 r:1.5 | D4 Ab4 D4 | G4:.5 Eb4:.5 Bb3:.5 G3:.5 r:1', null, V1E, V1F),
    v2: L(`${V2_6} | ${off('G3')} | r C4' Eb4' | r:.5 Ab3:.5' r:.5 Bb3:.5' r:.5 Bb3:.5' | ${off('Bb3')}`, VB2,
      'r:1.5 Eb5:.5 Db5:.5 G4:.5 | r:1.5 C5:.5 Ab4:.5 F4:.5 | r:.5 Bb4:.5 r:.5 Bb4:.5 r:.5 Bb4:.5 | G4:.5 Eb4:.5 Bb3:.5 G3:.5 r:1', null, V2E, V2F),
    va: L(`${V2_6} | ${off('G3')} | ${off('F3')} | ${off('Bb3')} | ${off('Bb3')}`, VB2,
      'r:1.5 Eb4:.5 Db4:.5 Bb3:.5 | r:1.5 C4:.5 Ab3:.5 F3:.5 | r:.5 Bb3:.5 r:.5 Bb3:.5 r:.5 Bb3:.5 | Bb3:.5 G3:.5 r:2', null, VAE, V2F),
    // チェロの上の声（39〜42小節）
    vc: L(null, null, 'Eb3:.5 G3:.5 Db4:.5 Eb4:.5 r:1 | Eb3:.5 Ab3:.5 Eb4:.5 r:1.5 | D3 Ab3 D3 | G3:.5 Eb3:.5 Bb2:.5 G2:.5 Eb2:.5 r:.5'),
    // ホルン1番の長い音（39〜42小節）
    hnC: L(null, null, 'Db4:3> | C4 r:2 | Bb3:3 | Bb3:.5 r:2.5'),
    // 全員の f（43〜49小節と66小節）
    cl1T: L(null, null, null, REP('Eb5> Eb5> Eb5>', 'Eb5> C5:.25 Bb4:.25 Ab4:.25 G4:.25 F4:.25 Eb4:.25 Db4:.25 C4:.25', 'G4 Eb5:.25 D5:.25 Eb5:.25 G5:.25 F5:.25 Ab5:.25 G5:.25 Bb5:.25', TUTTI_D, TUTTI_E)),
    cl2T: L(null, null, null, REP('C5> C5> Db5>', 'C5> C5:.25 Bb4:.25 Ab4:.25 G4:.25 F4:.25 Eb4:.25 Db4:.25 C4:.25', 'Bb3 G4 Ab4:.5 Bb4:.5', 'C5 C5 r', 'C5 r:2')),
    saxT: L(null, null, null, REP('Ab4> Ab4> G4>', 'Ab4> r:2', 'Db4 Db4 Eb4:.5 Db4:.5', 'C4 C4 r', 'C4 r:2')),
    fg1T: L(null, null, null, REP('Ab3> C3> Eb3>', 'Ab3> r:2', 'Bb3 Bb3 C4:.5 Bb3:.5', 'C4 Ab3 r', 'C4 r:2')),
    fg2T: L(null, null, null, REP('Ab2> C2> Eb2>', 'Ab2> r:2', 'Eb3 Eb3 Eb3:.5 Eb3:.5', 'Ab3 Ab2 r', 'Ab3 Ab2 r')),
    hn1T: L(null, null, null, REP('C4> C4> G4>', 'Ab4> r:2', 'Db4 Db4 Eb4:.5 Db4:.5', 'C4 C4 r', 'C4 r:2')),
    hn2T: L(null, null, null, REP('Ab3> Ab3> Bb3>', 'C4> r:2', 'Bb3 Bb3 C4:.5 Bb3:.5', 'Ab3 Ab3 r', 'Ab3 r:2')),
    hn3T: L(null, null, null, REP('Eb4> Eb4> Eb4>', 'Eb4> r:2', 'Eb4 Eb4 Eb4:.5 Eb4:.5', 'Eb4 Eb4 r', 'Eb4 r:2')),
    hn4T: L(null, null, null, REP('Eb4> Eb4> Bb3>', 'Ab3> r:2', 'G3 G3 G3:.5 G3:.5', 'Eb4 Eb4 r', 'Eb4 r:2')),
    tp1T: L(null, null, null, REP('Eb5> Eb5> Eb5>', 'Eb5> r:2', 'Eb5 Eb5 Eb5:.5 Eb5:.5', 'Eb5 Eb5 r', 'Eb5 r:2')),
    // サックスの対旋律（66〜74小節。67小節は、低い音から始まる）
    sax: L(null, null, null, `${Array(7).fill('r:3').join(' | ')} | r Eb4:.5 C4:.5 Bb3:.5 Ab3:.5`,
      'G3:1.5 Eb3:.5 Ab3:.75 F3:.25 | Bb3:1.5 Eb4:.5 Bb3:.5 G3:.5 | F3:1.5 Ab3:.5 G3:.75 Bb3:.25 | Bb3:.5 A3:.5 Ab3 r | G3:.75 Eb4:.25 Eb4 Eb4:.3333 D4:.3333 Eb4:.3334 | C4:1.5 r:1.5 | Bb3:2 D3 | Eb3 r:2'),
  };
  // 役の書き方を短くする
  const FB = ['asax1', 'cl1', 'tp1'], SAX_FB = ['fg', 'tsax', 'cl2'];
  const mel = (f, t, sh = 0, sc = 1) => ({f, t, r: 'mel', sh, sc});
  const solo = (f, t, sc = 1) => ({f, t, r: 'mel', sh: 0, sc, solo: true, fb: FB});
  const cm = (ln, f, t, sc, sh = 0, more = {}) => ({f, t, r: 'cm', line: ln, sh, sc, ...more});
  const bass = (f, t, sh, sc, more = {}) => ({f, t, r: 'bass', sh, sc, ...more});
  // 部分の頭の拍
  const A = 0, Bb = 30, C = 54, D = 66, E = 90, F = 114, END = 144;
  const quiet = (ln, sc) => [cm(ln, A, C, sc), cm(ln, E, END, sc)];

  addPiece({
    id: 'menuet', readDifficulty: 3, year: 1879, era: 'romantic', kind: 'opera',
    title: '「メヌエット」',
    full: 'ビゼー《アルルの女》第2組曲より「メヌエット」',
    composer: 'G.ビゼー／E.ギロー編（1879年）',
    key: '変ホ長調', trans: 0, meter: 3, beats: END,
    // 原曲は Andantino quasi Allegretto（4分音符＝72）
    tempi: [66, 72, 78],
    desc: 'フルートがハープにのって歌う、吹奏楽でも親しまれている旋律。後半はアルトサックスがフルートに寄りそいます。',
    asks: '音色・表現・バランス',
    focus: {pitch: 1, tone: 1.2, expr: 1.15, rhythm: .9, balance: 1.05},
    outGain: 1.9,
    balRef: 10.9, ceiling: .96,
    spans: [{name: 'フルートの歌', short: 'フルート', from: A, to: C}, {name: '高まりと全員', short: '全員', from: C, to: E}, {name: 'サックスとの二重奏・終わり', short: '二重奏', from: E, to: END}],
    slur: 'bar',
    scale: [[0, [3, 5, 7, 8, 10, 0, 2]]],
    mel: ME_MEL,
    chords: ME_CH,
    bass: ME_BASS,
    lines: ME_LINES,
    // 原曲の強弱：主題は pp、8小節に < 。B は pp から cresc. して sf、dim.。39小節から cresc. molto で f。全員は f。67小節 p。87小節 pp、終わりは smorzando
    dyn: [[0,.34],[2.9,.34],[3,.36],[20,.36],[23.9,.46],[24,.36],[29.9,.36],
      [30,.36],[36,.42],[38.9,.46],[39,.38],[41.9,.34],[42,.36],[46,.44],[50.9,.54],[51,.62],[53.9,.46],
      [54,.46],[57,.54],[60,.62],[63,.7],[65.9,.76],
      [66,.78],[86.9,.78],[87,.76],[89.9,.56],
      [90,.5],[105,.5],[108,.46],[113.9,.44],
      [114,.38],[125.9,.36],[126,.34],[132,.32],[138,.28],[141,.24],[144,.2]],
    // 楽譜のテンポは変わらない。87小節からの calando と smorzando、終わりの longa だけ
    tcurve: [[0,1],[126,1],[129,1.08],[132,1.16],[135,1.26],[138,1.36],[141,1.5],[144,2.2]],
    rubato: [[0,1],[28,1],[29.8,1.06],[30,1],[52,1],[53.8,1.05],[54,1],[64,1],[65.8,1.05],[66,1],[112,1],[113.8,1.06],[114,1],[144,1.1]],
    // フレーズの切れ目 [拍, 息の深さ（1 大きく・.5 小さく・0 切らない）]。time は間合いの量。4小節ごと
    phr: {from: 6, time: .7, at: [[18,.5],[30,1],[42,.5],[54,0],[66,1],[78,.5],[90,1],[102,.5],[114,1],[126,.5]]},
    groups: {},
    /* 吹奏楽の席への移し方
       フルート1番のソロ → フルート（いなければアルトサックス1st、クラ1st、トランペット1st）。フルート2番は原曲どおり全員の所だけ。
       ハープ → マリンバ。第1ヴァイオリン → クラ1st、第2ヴァイオリン → クラ2nd、ヴィオラ → クラ3rd（どれも短い音）。
       チェロのピチカート → 弦バス（ピチカート）とユーフォニアム（短く）。19小節からのコントラバス → 弦バスの1オクターブ下とチューバ。
       39〜42小節：フルート・オーボエ・クラ1番の16分音符は原曲どおり。弦の分散和音はクラ2nd・3rd・アルト2nd・ユーフォへ。
       全員の f：オーボエ・クラ・ファゴット・ホルン4本・トランペット2本・トロンボーン3番は原曲の線。原曲にないアルト2nd・テナー・トロンボーン1、2番は同じ音のホルンとファゴットの線を重ねた。
       ピッコロは原曲にはない。全員の所だけ、旋律を軽く1オクターブ上で重ねた。
       67〜74小節：アルトサックスのソロは原曲どおり。ファゴットは原曲の同じ音の代わりを小さく重ねた */
    roles: {
      picc:  [mel(D, E, 12, .35)],
      fl1:   [solo(A, C, 1.25), mel(C, E, 0, 1), solo(E, END, 1.25)],
      fl2:   [mel(C, E, 0, .9)],
      ob:    [mel(C, E, 0, .9)],
      ebcl:  [mel(D, E, 0, .5)],
      cl1:   [...quiet('v1', .6), mel(C, D, 0, .8), cm('cl1T', D, E, .85)],
      cl2:   [...quiet('v2', .6), cm('v1', C, D, .55), cm('cl2T', D, E, .8)],
      cl3:   [...quiet('va', .6), cm('v2', C, D, .55), cm('cl2T', D, E, .75)],
      asax1: [cm('saxT', D, E - 2, .85), cm('sax', E - 2, F, 1.3, 0, {solo: true, fb: SAX_FB})],
      asax2: [cm('va', C, D, .5), cm('hn1T', D, E, .75)],
      tsax:  [cm('fg1T', D, E, .75)],
      fg:    [cm('fg1T', D, E - 2, .8), cm('sax', E - 2, F, .4)],
      bcl:   [bass(Bb, D, 0, .3), cm('fg2T', D, E, .8)],
      bsax:  [bass(Bb, D, 0, .28), bass(D, E, 0, .75)],
      hn1:   [cm('hnC', C, D, .6), cm('hn1T', D, E, .85)],
      hn2:   [cm('hn2T', D, E, .85)],
      hn3:   [cm('hn3T', D, E, .85)],
      hn4:   [cm('hn4T', D, E, .85)],
      tp1:   [cm('tp1T', D, E, .75)],
      tp2:   [cm('hn3T', D, E, .75)],
      tp3:   [cm('hn1T', D, E, .65)],
      tb1:   [cm('hn2T', D, E, .7)],
      tb2:   [cm('fg1T', D, E, .7)],
      btb:   [cm('fg2T', D, E, .8)],
      euph:  [bass(A, C, 0, .26), cm('vc', C, D, .5), cm('fg1T', D, E, .75), bass(E, END, 0, .26)],
      tuba:  [bass(Bb, D, -12, .24), bass(D, E, -12, .75), bass(F + 21, END, -12, .3)],
      cb:    [bass(A, Bb, 0, .42, {rh: 'pizz'}), bass(Bb, D, -12, .45, {rh: 'pizz'}), bass(D, E, -12, .8), bass(E, END, 0, .42, {rh: 'pizz'})],
      // ハープ → マリンバ。鍵盤打楽器は小さい音の下限があるので、低めの倍率にする
      perc3: [cm('harp', A, D, .08, 0, {inst: 'mrb'}), cm('harp', D, E, .1, 0, {inst: 'mrb'}), cm('harp', E, END, .08, 0, {inst: 'mrb'})],
    },
    perc: {
      // ティンパニ（A♭ と E♭）：全員の所だけ、原曲どおり
      perc1: [66, 78].flatMap(b => [[0,'Ab2'],[1,'Ab2'],[2,'Eb3'],[3,'Ab2'],[6,'Eb3'],[7,'Eb3'],[8,'Eb3'],[8.5,'Eb3'],[9,'Ab2'],[10,'Ab2']].map(([k, n]) => ({i: 'timp', b: b + k, m: nn(n), v: .48}))),
    },
    // 解釈（テンポ・揺れ）が部の実力に合っているか。当てはまるものを [点の増減, 講評] で返す
    interpRules: (perf, ip) => [
      ip.tempo === 2 && perf.bandR < 0.7 && [-3, '速さに指がついていかず、フルートの細かい音が流れてしまいました。'],
      ip.tempo === 0 && perf.bandE < 0.6 && [-2, 'ゆっくりしたテンポを支えきれず、メヌエットの軽さが消えていました。'],
      ip.rub === 0 && [-2, '歌い方が機械的で、フルートの旋律の息づかいが伝わってきません。'],
    ],
  });
}
