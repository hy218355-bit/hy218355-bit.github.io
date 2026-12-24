'use strict';
/* 表示だけを切り替える。ゲームのデータ・セーブ・操作用の属性は翻訳しない。
   日本語の原文をかぎに、英語（TSUKURIKATA_EN）とほかの言語（TSUKURIKATA_I18N）の辞書で置き換える。
   ほかの言語は選んだ言語の辞書だけを読み、その言語に訳のない文は英語で出す。 */
(function(){
 const KEY='suibu-language-v1', SAVE='suibu-nisshi-v2', japanese=/[ぁ-んァ-ヶ一-龯]/;
 // 言語の名前は、その言語で書く（最初の言語選びと設定に出す）
 const NAMES={ja:'日本語',en:'English',ko:'한국어','zh-Hans':'简体中文','zh-Hant':'繁體中文',es:'Español',fr:'Français',de:'Deutsch','pt-BR':'Português',
  it:'Italiano',nl:'Nederlands',ru:'Русский',tr:'Türkçe',id:'Bahasa Indonesia',vi:'Tiếng Việt',th:'ไทย'};
 const LANGS=['ja','en',...(window.SUIBU_LANGS||[])].filter((l,i,a)=>NAMES[l]&&a.indexOf(l)===i);
 const DICT=window.TSUKURIKATA_I18N=window.TSUKURIKATA_I18N||{};
 // 端末の言語から選ぶ。用意のない言語は英語
 function fromDevice(){
  for(const raw of [...(navigator.languages||[]),navigator.language||'']){
   const tag=String(raw).toLowerCase();if(!tag)continue;
   if(tag.startsWith('ja'))return 'ja';
   if(tag.startsWith('zh')){const l=/hant|-tw|-hk|-mo/.test(tag)?'zh-Hant':'zh-Hans';if(LANGS.includes(l))return l;continue;}
   if(tag.startsWith('pt')&&LANGS.includes('pt-BR'))return 'pt-BR';
   if(tag.startsWith('in')&&LANGS.includes('id'))return 'id';
   const hit=LANGS.find(l=>l.toLowerCase()===tag.split('-')[0]);if(hit)return hit;
  }
  return 'en';
 }
 let saved=null;try{saved=localStorage.getItem(KEY);}catch(e){}
 let language=LANGS.includes(saved)?saved:fromDevice();
 const needs=l=>l!=='ja'&&l!=='en'&&!DICT[l];
 const src=l=>'js/i18n/'+l+'.js?v='+(window.SUIBU_LANGS_VERSION||'1');
 // 起動のときは、ほかのスクリプトより先に選んだ言語の辞書を読む
 if(needs(language)&&document.readyState==='loading')document.write('<script src="'+src(language)+'"><\/script>');
 function load(l){
  return new Promise(done=>{
   if(!needs(l))return done();
   const s=document.createElement('script');s.src=src(l);s.onload=s.onerror=()=>done();document.head.appendChild(s);
  });
 }
 const exact=new Map(),loose=new Map(),patterns=[],sentences=[],cache=new Map(),rawText=new WeakMap(),rawAttrs=new WeakMap();
 let memberNames=new Set(),customNames=new Set();
 // 名前：英語とヨーロッパなどの言語は英語圏の名前、韓国語は読みのハングル、中国語は元の漢字のまま
 const castOf=l=>l==='ja'||l.startsWith('zh')?null:l==='ko'?window.SUIBU_KO_NAMES:window.SUIBU_EN_NAMES;
 let cast=null,fullNamePattern=null,honorPattern;
 // いろいろな国の子は、名前が決まっている（i18n-names-world.js）。中国語でも、カタカナの名前だけは替える
 const WORLD=window.SUIBU_WORLD_NAMES||{},worldFull=Object.keys(WORLD).map(n=>n.replace(' ','[ 　]')).join('|');
 const joinKeys=o=>Object.keys(o).sort((a,b)=>b.length-a.length).join('|');
 function useCast(){
  const base=castOf(language);cast=null;fullNamePattern=null;
  if(language==='ja'||!base&&!worldFull)return;
  cast={family:{},given:{},...base,full:{},part:{},brief:{}};
  for(const [name,to]of Object.entries(WORLD)){
   const [full,first,last]=to[language]||to.en,parts=name.split(' ');
   cast.full[name]=full;cast.part[parts[0]]=first;cast.part[parts[1]]=last;cast.brief[name]=to.f?last:first;
  }
  fullNamePattern=new RegExp([worldFull,base&&'('+joinKeys(cast.family)+')[ 　]+('+joinKeys(cast.given)+')'].filter(Boolean).join('|'),'gu');
 }
 const castFull=(family,given)=>cast.order==='family'?cast.family[family]+' '+cast.given[given]:cast.given[given]+' '+cast.family[family];
 function englishName(value,short=false){
  const text=String(value??''),trim=text.trim();
  if(!cast||customNames.has(trim))return text;
  const own=trim.replace(/[ 　]+/,' ');
  if(cast.full[own])return short?cast.brief[own]:cast.full[own];
  const parts=trim.split(/[ 　]+/),family=cast.family[parts[0]],given=cast.given[parts[1]];
  if(parts.length===2&&family&&given)return short?given:castFull(parts[0],parts[1]);
  return cast.given[trim]||cast.family[trim]||cast.part[trim]||text;
 }
 // 言語ごとの日付・人数・学校名・短い見出し
 const MONTHS={en:['January','February','March','April','May','June','July','August','September','October','November','December'],
  es:['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'],
  fr:['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'],
  de:['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'],
  'pt-BR':['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'],
  it:['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'],
  nl:['januari','februari','maart','april','mei','juni','juli','augustus','september','oktober','november','december'],
  ru:['январь','февраль','март','апрель','май','июнь','июль','август','сентябрь','октябрь','ноябрь','декабрь'],
  ruOf:['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'],
  tr:['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'],
  id:['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'],
  th:['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม']};
 // ロシア語の数のかたち（1・2〜4・5以上）
 const ruN=(n,one,few,many)=>{const k=Math.abs(Number(String(n).replace(/[^0-9]/g,'')))||0,a=k%10,b=k%100;return a===1&&b!==11?one:a>=2&&a<=4&&(b<12||b>14)?few:many;};
 const cap=s=>s.charAt(0).toLocaleUpperCase(language)+s.slice(1);
 const FMT={
  en:{date:(y,m,w)=>MONTHS.en[m-1]+(y?' '+y:'')+(w?' · Week '+w:''),joined:(y,m)=>'Since joining in '+MONTHS.en[m-1]+' '+y,people:n=>n+' players',school:r=>r+' High School'},
  ko:{date:(y,m,w)=>(y?y+'년 ':'')+m+'월'+(w?' '+w+'주차':''),joined:(y,m)=>y+'년 '+m+'월 입부부터',people:n=>n+'명'},
  'zh-Hans':{date:(y,m,w)=>(y?y+'年':'')+m+'月'+(w?'第'+w+'周':''),joined:(y,m)=>y+'年'+m+'月入社以来',people:n=>n+'人'},
  'zh-Hant':{date:(y,m,w)=>(y?y+'年':'')+m+'月'+(w?'第'+w+'週':''),joined:(y,m)=>y+'年'+m+'月入社以來',people:n=>n+'人'},
  es:{date:(y,m,w)=>cap(MONTHS.es[m-1])+(y?' de '+y:'')+(w?' · semana '+w:''),joined:(y,m)=>'Desde su ingreso en '+MONTHS.es[m-1]+' de '+y,people:n=>n+(n==='1'?' músico':' músicos'),school:r=>'Instituto '+r},
  fr:{date:(y,m,w)=>cap(MONTHS.fr[m-1])+(y?' '+y:'')+(w?' · semaine '+w:''),joined:(y,m)=>'Depuis son arrivée en '+MONTHS.fr[m-1]+' '+y,people:n=>n+(n==='1'?' musicien':' musiciens'),school:r=>'Lycée '+r},
  de:{date:(y,m,w)=>MONTHS.de[m-1]+(y?' '+y:'')+(w?' · Woche '+w:''),joined:(y,m)=>'Seit dem Eintritt im '+MONTHS.de[m-1]+' '+y,people:n=>n+' Spieler',school:r=>r+'-Oberschule'},
  'pt-BR':{date:(y,m,w)=>cap(MONTHS['pt-BR'][m-1])+(y?' de '+y:'')+(w?' · semana '+w:''),joined:(y,m)=>'Desde a entrada em '+MONTHS['pt-BR'][m-1]+' de '+y,people:n=>n+(n==='1'?' músico':' músicos'),school:r=>'Colégio '+r},
  it:{date:(y,m,w)=>cap(MONTHS.it[m-1])+(y?' '+y:'')+(w?' · settimana '+w:''),joined:(y,m)=>"Dall'ingresso a "+MONTHS.it[m-1]+' '+y,people:n=>n+(n==='1'?' musicista':' musicisti'),school:r=>'Liceo '+r},
  nl:{date:(y,m,w)=>cap(MONTHS.nl[m-1])+(y?' '+y:'')+(w?' · week '+w:''),joined:(y,m)=>'Lid sinds '+MONTHS.nl[m-1]+' '+y,people:n=>n+(n==='1'?' muzikant':' muzikanten'),school:r=>r+'-school'},
  ru:{date:(y,m,w)=>cap(MONTHS.ru[m-1])+(y?' '+y:'')+(w?' · неделя '+w:''),joined:(y,m)=>'В оркестре с '+MONTHS.ruOf[m-1]+' '+y,people:n=>n+' '+ruN(n,'участник','участника','участников'),school:r=>'школа '+r},
  tr:{date:(y,m,w)=>MONTHS.tr[m-1]+(y?' '+y:'')+(w?' · '+w+'. hafta':''),joined:(y,m)=>'Katılış: '+MONTHS.tr[m-1]+' '+y,people:n=>n+' müzisyen',school:r=>r+' Lisesi'},
  id:{date:(y,m,w)=>MONTHS.id[m-1]+(y?' '+y:'')+(w?' · Minggu '+w:''),joined:(y,m)=>'Sejak bergabung '+MONTHS.id[m-1]+' '+y,people:n=>n+' pemain',school:r=>'SMA '+r},
  vi:{date:(y,m,w)=>'Tháng '+m+(y?' năm '+y:'')+(w?' · Tuần '+w:''),joined:(y,m)=>'Vào ban nhạc từ tháng '+m+'/'+y,people:n=>n+' người',school:r=>'Trường '+r},
  th:{date:(y,m,w)=>MONTHS.th[m-1]+(y?' '+y:'')+(w?' · สัปดาห์ที่ '+w:''),joined:(y,m)=>'เข้าวงตั้งแต่ '+MONTHS.th[m-1]+' '+y,people:n=>n+' คน',school:r=>'โรงเรียน '+r},
 };
 const fmt=()=>FMT[language]||FMT.en;
 // 講評の「音が裏返る場面が17回ありました」など
 const TIMES={en:n=>n+' times',ko:n=>n+'번','zh-Hans':n=>n+'次','zh-Hant':n=>n+'次',es:n=>n+' veces',fr:n=>n+' fois',de:n=>n+'-mal','pt-BR':n=>n+' vezes',it:n=>n+' volte',nl:n=>n+' keer',
  ru:n=>n+' '+ruN(n,'раз','раза','раз'),tr:n=>n+' kez',id:n=>n+' kali',vi:n=>n+' lần',th:n=>' '+n+' ครั้ง'};
 const CONTEST_SHORT={en:{'県':'P','支部':'R','全国':'N'},ko:{'県':'현','支部':'지','全国':'전'},'zh-Hans':{'県':'县','支部':'支','全国':'全'},'zh-Hant':{'県':'縣','支部':'支','全国':'全'},
  es:{'県':'P','支部':'R','全国':'N'},fr:{'県':'D','支部':'R','全国':'N'},de:{'県':'L','支部':'R','全国':'B'},'pt-BR':{'県':'E','支部':'R','全国':'N'},
  it:{'県':'P','支部':'R','全国':'N'},nl:{'県':'P','支部':'R','全国':'L'},ru:{'県':'О','支部':'Р','全国':'Н'},tr:{'県':'İ','支部':'B','全国':'U'},id:{'県':'P','支部':'W','全国':'N'},vi:{'県':'T','支部':'K','全国':'Q'},th:{'県':'จ','支部':'ภ','全国':'ป'}};
 // 練習の欄の列見出しはスマホで21pxしかないので、名簿の表の見出しも、各言語で4〜5字に縮める（ベトナム語は2行に折り返す。index.htmlの html:lang(vi)）
 const HEAD_SHORT={en:{'体力':'Sta.','リズム':'Rhy.','譜読み':'Read.'},ko:{'体力':'체력','リズム':'리듬','譜読み':'악보'},'zh-Hans':{'体力':'体力','リズム':'节奏','譜読み':'读谱'},'zh-Hant':{'体力':'體力','リズム':'節奏','譜読み':'讀譜'},
  es:{'体力':'Res.','リズム':'Rit.','譜読み':'Lect.','音程':'Afin.','音色':'Timb.','表現':'Expr.'},fr:{'体力':'Énd.','リズム':'Ryt.','譜読み':'Lect.','音程':'Just.','音色':'Timb.','表現':'Expr.'},de:{'体力':'Kond.','リズム':'Rhy.','譜読み':'Lesen','音程':'Int.','音色':'Klang','表現':'Ausd.'},'pt-BR':{'体力':'Fôl.','リズム':'Rit.','譜読み':'Leit.','音程':'Afin.','音色':'Timb.','表現':'Expr.'},
  it:{'体力':'Res.','リズム':'Rit.','譜読み':'Lett.','音程':'Int.','音色':'Timb.','表現':'Espr.'},nl:{'体力':'Uith.','リズム':'Ritme','譜読み':'Lezen','音程':'Int.','音色':'Klank','表現':'Expr.'},ru:{'体力':'Вын.','リズム':'Ритм','譜読み':'Ноты','音程':'Стр.','音色':'Тем.','表現':'Выр.'},tr:{'体力':'Day.','リズム':'Ritim','譜読み':'Nota','音程':'Ent.','音色':'Ton','表現':'İfade'},
  id:{'体力':'Stam.','リズム':'Ritme','譜読み':'Baca','音程':'Nada','音色':'Warna','表現':'Eks.'},vi:{'体力':'Sức','リズム':'Nhịp','譜読み':'Đọc','音程':'Cao độ','音色':'Âm sắc','表現':'Biểu cảm'},th:{'体力':'แรง','リズム':'จังหวะ','譜読み':'อ่าน','音程':'ระดับ','音色':'โทน','表現':'อารมณ์'}};
 // 上の暦は1か月が4マス（スマホで約56px）しかないので、月は短い形（Apr・Sep など）、冬も短くする
 const calMonth=source=>{
  const m=/^(1[0-2]|[1-9])月$/.exec(source);
  if(!m)return source==='冬'?{es:'Inv.','pt-BR':'Inv.',it:'Inv.',id:'Dingin',vi:'Đông',th:'หนาว'}[language]:undefined;
  if(/^(ko|zh)/.test(language))return undefined;
  if(language==='vi')return 'T'+m[1];
  const word=new Intl.DateTimeFormat(language,{month:'short',timeZone:'UTC'}).format(new Date(Date.UTC(2026,m[1]-1,15)));
  return cap(language==='th'?word:word.replace(/\.$/,''));
 };
 // 学校名のかけら（ライバル校）。英語などはローマ字、韓国語はハングル、中国語は元の字で「高中」
 const SCHOOL_HEAD={'桜':['Sakura','사쿠라'],'青':['Ao','아오'],'緑':['Midori','미도리'],'白':['Shira','시라'],'若':['Waka','와카'],'朝':['Asa','아사'],'夕':['Yu','유'],'星':['Hoshi','호시'],'月':['Tsuki','쓰키'],
  '汐':['Shio','시오'],'潮':['Shio','시오'],'風':['Kaze','가제'],'松':['Matsu','마쓰'],'柳':['Yanagi','야나기'],'梅':['Ume','우메'],'藤':['Fuji','후지'],'楓':['Kaede','가에데'],'椿':['Tsubaki','쓰바키'],
  '葵':['Aoi','아오이'],'鈴':['Suzu','스즈'],'霞':['Kasumi','가스미'],'萩':['Hagi','하기']};
 const SCHOOL_TAIL={'ヶ丘':['gaoka','가오카'],'台':['dai','다이'],'浜':['hama','하마'],'野':['no','노'],'が原':['gahara','가하라'],'坂':['saka','사카'],'川':['kawa','카와'],'崎':['saki','사키'],
  '見':['mi','미'],'里':['sato','사토'],'森':['mori','모리'],'沢':['sawa','사와']};
 // 中国語の学校名は元の字を生かし、かなを外して、その字体にそろえる（「県立桜ヶ丘」→「县立樱丘」）
 const ZH_SCHOOL={'桜':'樱櫻','緑':'绿綠','風':'风風','楓':'枫楓','鈴':'铃鈴','浜':'滨濱','沢':'泽澤','県':'县縣','見':'见見','潮':'潮潮','学':'学學','園':'园園'};
 const zhSchool=name=>[...name.replace(/[ヶが]/g,'')].map(ch=>ZH_SCHOOL[ch]?.[language==='zh-Hant'?1:0]??ch).join('');
 // 「支部大会金賞」など。県大会の訳の書き方（「·」や空白）にそろえる
 const contestAward=text=>{
  const m=/^(県大会|支部大会|全国大会)(金賞|銀賞|銅賞)$/.exec(text),base=m&&exact.get('県大会'+m[2]);if(!base)return undefined;
  const level=exact.get(m[1]),home=exact.get('県大会');if(!level)return undefined;
  if(base.startsWith(home))return level+base.slice(home.length);
  const at=base.indexOf(' · ');return at<0?level+' '+exact.get(m[2]):level+base.slice(at);
 };
 function registerNames(values){
  memberNames=new Set();customNames=new Set();
  for(const value of values){
   const m=typeof value==='string'?{name:value}:value;
   if(!m)continue;
   if(m.originalName&&m.name!==m.originalName)customNames.add(m.name);
   for(const name of [m.name,m.originalName].filter(Boolean)){
    memberNames.add(name);
    for(const part of name.split(/[ 　]+/))memberNames.add(part);
   }
  }
  cache.clear();
 }
 const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const balanced=text=>{
  const pairs={'（':'）','「':'」','『':'』','【':'】'},stack=[];
  for(const ch of text){if(pairs[ch])stack.push(pairs[ch]);else if(['）','」','』','】'].includes(ch)&&stack.pop()!==ch)return false;}
  return !stack.length;
 };
 function splitTop(text,delimiters){
  const pairs={'（':'）','「':'」','『':'』','【':'】'},stack=[],parts=[];let buffer='';
  const emit=ch=>{parts.push(buffer,ch);buffer='';};
  for(const ch of text){
   if(pairs[ch]){if(!stack.length&&delimiters.includes(ch))emit(ch);else buffer+=ch;stack.push(pairs[ch]);}
   else if(Object.values(pairs).includes(ch)){if(stack.at(-1)===ch)stack.pop();if(!stack.length&&delimiters.includes(ch))emit(ch);else buffer+=ch;}
   else if(!stack.length&&delimiters.includes(ch))emit(ch);else buffer+=ch;
  }
  parts.push(buffer);return parts;
 }
 function add(source,target){
  if(!source||target===undefined||target===null)return;
  if(!/\{\d+\}/.test(source)){exact.set(source,target);return;}
  const fixed=source.replace(/\{\d+\}/g,'');
  if(/^(から|を|の|と|は|が|へ|に)$/.test(fixed.replace(/[\s・：:／/。→（）「」]/g,'')))return;
  const numeric=/^\{\d+\}(?:人|年|月|週|席|件|つ|年間|年度|人目|点|曲)[・。]?$/u.test(source);
  const grade=/^\{\d+\}年・\{\d+\}$/u.test(source);
  // 一文字の助詞だけでどの文にも合う翻訳を作らない。短い単位は数値に限る。
  if(fixed.length<3&&!numeric&&!grade&&!['【{0}】{1}','{0}：{1}','{0}連続','{0}点','+{0}点','−{0}点','部の{0}','体力{0}','{0}だけ','{1}だけ','{0}曲'].includes(source))return;
  const brief=/^(?:[^{}【】：:。、\s]{1,4}\{\d+\}|\{\d+\}[^{}【】：:。、\s]{1,4})$/.test(source)&&!numeric;
  const ids=[],nameSlots=[],strict=[],inner=[];let from=0,body='';
  for(const match of source.matchAll(/\{(\d+)\}/g)){
   body+=escape(source.slice(from,match.index));const id=Number(match[1]),prior=ids.indexOf(id);
   const numberSlot=/^(?:年|月|週|人|点|か所|席|件|文字|回|%|％)/u.test(source.slice(match.index+match[0].length))||/Lv$/.test(source.slice(0,match.index));
   // 「部の{0}」「パート{0}」のような短い型は名前だけに使う。「パートで、一人ずつ吹く練習をする。……」のような文には合わせない
   // 「{0}{1}がいないため」のように続く変数は、まとめてひとつの名前として見る
   if(brief||/^(?:\{\d+\})*(?:は|が|の|と|を|に|で|も)/.test(source.slice(match.index+match[0].length)))nameSlots.push(ids.length+1);
   const before=source.slice(0,match.index),after=source.slice(match.index+match[0].length);
   // 絵や前の文が入るところは、空のこともある：文のあと・文の先頭（「{0}おすすめ」）・終わり（「{0}人を選んだ{1}」）・数のすぐあと（「{4}点{5}）」）
   const empty=before.endsWith('。')||(!before&&!brief&&/^[^{}はがのをとにでへもさ、。・：（）「」｜\s　][^{}]{3,}/.test(after)&&!/^(?:たち|など|だけ)/.test(after))||(!after&&!brief&&/[^{}]{3,}[^{}（「：はがをとにで\s　]$/.test(before))||/\}(?:人|点|件|回|か所)$/.test(before);
   // 文のすぐ前やかっこの中でない変数。前の文の途中からここまでを、ひとつの言葉として取らない
   if(prior<0&&after&&!/^[。」』）\n]/.test(after))strict.push(ids.length+1);
   // かっこの中身をまるごと入れる変数
   if(prior<0&&/[（「『]$/.test(before)&&/^[）」』]/.test(after))inner.push(ids.length+1);
   if(prior>=0)body+='\\'+(prior+1);else{ids.push(id);body+=numeric||numberSlot||(grade&&ids.length===1)?'([0-9.,+−-]+)':after.startsWith(' スキル')?'([^／]+?)':empty?'([\\s\\S]*?)':'([\\s\\S]+?)';}
   from=match.index+match[0].length;
  }
  // 名前のあとの「さん」は先に外すことがあるので、型の側では「さん」をなくてもよいものにする
  body+=escape(source.slice(from));body=body.replace(/\)さん/g,')(?:さん)?');patterns.push({re:new RegExp('^'+body+'$'),ids,nameSlots,strict,inner,brief,head:brief&&!source.startsWith('{'),wide:source.includes('　'),slash:source.includes('／'),tail:source.endsWith('}')?ids.length:0,target,weight:source.replace(/\{\d+\}/g,'').length});
 }
 // 型に合うか。かっこの途中で切れたり、知らせの「見出し　名前」や「部のやる気+1／中島 遥 表現の伸び+5%」の「／」をまたいだりする合い方は使わない。
 // 「大ホール（支部・全国）（残響 約2.8秒）」のように短く取ると切れるものは、長く取り直して確かめる
 const fits=(p,m)=>m&&m.slice(1).every((v,i)=>balanced(v)&&(p.slash||p.inner.includes(i+1)||!v.includes('／')||exact.has(v.trim())||splitTop(v,'／').length===1)&&(p.wide||i+1===p.tail||!v.includes('　')||customNames.has(v.trim())))&&p.strict.every(i=>(!m[i].includes('。')||/[。！？」』）]\s*$/.test(m[i])))&&p.nameSlots.every(i=>!(p.head?/[。、・：　]/:p.brief?/[。、]/:/。/).test(m[i]));
 function match(p,text){
  const m=p.re.exec(text);if(!m||fits(p,m))return m;
  if(p.ids.length<2)return null;
  p.far=p.far||new RegExp(p.re.source.replace(/([*+])\?\)/g,'$1)'));
  const far=p.far.exec(text);return fits(p,far)?far:null;
 }
 // 変数に入った文のすぐあとに、次の文が続くときは空白をあける（中国語・タイ語は「。」や空白の書き方がちがうので足さない）
 const spaced=()=>!/^(?:zh|th)/.test(language);
 function fill(p,m,depth){
  const end=/[.!?…][”"»“]?$/,open=language==='de'?/^[\p{L}\p{N}„]/u:/^[\p{L}\p{N}“«¿¡]/u;
  let out='',from=0,top=false;
  // 文の頭になる所は大文字で始める（変数が空のときは、すぐあとの言葉）
  const put=text=>{out+=top?cap(text):text;};
  for(const g of p.target.matchAll(/\{\d+\}(?:\{\d+\})*/g)){
   put(p.target.slice(from,g.index));from=g.index+g[0].length;
   const value=translate([...g[0].matchAll(/\{(\d+)\}/g)].map(([,id])=>m[p.ids.indexOf(Number(id))+1]||'').join(''),depth+1);
   top=!out?false:/[.!?][”"»“]? $/.test(out);
   if(!value){top=top||!out&&m[1]==='';continue;}
   put(value);top=spaced()&&end.test(value)&&open.test(p.target.slice(from));
   if(top)out+=' ';
  }
  put(p.target.slice(from));return out;
 }
 // 「。」のすぐあと（続く空白ごと）と、空白の並びで区切る。区切りも配列に残す（後読みの正規表現はiOS 16.3以前で読めないので使わない）
 function splitAfter(s){
  const out=[];let start=0,i=0;
  while(i<s.length){
   if(s[i]==='。'&&i<s.length-1){let j=i+1;while(j<s.length&&/\s/u.test(s[j]))j++;out.push(s.slice(start,i+1),s.slice(i+1,j));start=j;i=j;continue;}
   if(/[\s　]/u.test(s[i])){let j=i;while(j<s.length&&/[\s　]/u.test(s[j]))j++;out.push(s.slice(start,i),s.slice(i,j));start=j;i=j;continue;}
   i++;
  }
  out.push(s.slice(start));return out;
 }
 // 名前の並びの「、」や文末の「。」など、言葉を訳したあとに残る日本語の記号を、その言語の書き方にする。略語のあとの「..」は1つに
 function tidy(text){
  if(language==='ja')return text;
  const one=text.replace(/(^|[^.])\.\.(?=[^.]|$)/g,'$1.');
  if(language.startsWith('zh'))return one;
  return one.replace(/^・/,'· ').replace(/ *、 */g,', ').replace(/。(?=[^\s」』）)”’»"])/g,'. ').replace(/。/g,'.').replace(/ *： */g,language==='fr'?' : ':': ').replace(/ *（/g,' (').replace(/）/g,')');
 }
 function translate(value,depth=0){
  const text=String(value??'');if(language==='ja')return text;if(!japanese.test(text))return depth?text:tidy(text);
  if(memberNames.has(text.trim()))return englishName(text);
  // 思い出の「高木先輩」「和田さん」は姓だけ。日本語以外では敬称を外し、姓をその言語の名前にする
  const called=/^([^\s　]{1,6})(?:先輩|さん)$/.exec(text.trim());
  if(called&&window.SUIBU_EN_NAMES?.family[called[1]])return cast?cast.family[called[1]]||called[1]:called[1];
  if(called&&cast?.part[called[1]])return cast.part[called[1]];
  // 自分で付けた名前も、うしろの敬称だけを外す
  const own=/^(.+)(?:先輩|さん)$/.exec(text.trim());if(own&&customNames.has(own[1]))return own[1];
  // 部員の名前のあとの「さん」は、日本語以外では付けない（名前の候補表にある姓名のときだけ）
  if(honorPattern===undefined){const n=window.SUIBU_EN_NAMES;honorPattern=n?new RegExp('('+(worldFull?worldFull+'|':'')+'(?:'+joinKeys(n.family)+')[ 　]+(?:'+joinKeys(n.given)+'))さん','gu'):null;}
  const plain=honorPattern?text.replace(honorPattern,'$1'):text;
  if(plain!==text)return translate(plain,depth);
  // 文中の名前を先に置き換え、姓と名の空白を文章の区切りとして分解しない。
  const named=fullNamePattern?text.replace(fullNamePattern,(whole,family,given)=>customNames.has(whole)?whole:family?castFull(family,given):cast.full[whole.replace('　',' ')]):text;
  if(named!==text)return translate(named,depth);
  if(cache.has(depth+':'+text))return cache.get(depth+':'+text);
  const trim=text.trim();let result=exact.get(trim);
  // 「パーカッション4（シンバル・鍵盤）（コンクール控え）」のように、かっこが2つ続くものは、うしろの1つだけ分ける
  const twin=result===undefined&&/^(.+）)(（[^（）]+）)$/.exec(trim);
  if(twin&&balanced(twin[1])&&exact.has(twin[1].replace(/^[^・]*年・/,'')))result=translate(twin[1],depth+1)+translate(twin[2],depth+1);
  if(result===undefined)result=contestAward(trim);
  const skill=/^(.*)([○◎])$/.exec(trim);
  if(result===undefined&&skill&&exact.has(skill[1]))result=exact.get(skill[1])+skill[2];
  if(result===undefined&&trim.startsWith('→')&&depth<20)result='→ '+translate(trim.slice(1).trim(),depth+1);
  if(result===undefined&&/[。.]+$/.test(trim)&&exact.has(trim.replace(/[。.]+$/,'')))result=exact.get(trim.replace(/[。.]+$/,''))+(language.startsWith('zh')?'。':language==='th'?'':'.');
  if(result===undefined&&/(?:高等学校|高校)$/.test(trim)){
   const name=trim.replace(/^(県立|市立|私立)/,'').replace(/高等学校$|高校$/,'');
   if(language.startsWith('zh'))result=zhSchool(trim.replace(/高等学校$|高校$/,'高中'));
   else for(const [first,reading]of Object.entries(SCHOOL_HEAD)){
    const tail=SCHOOL_TAIL[name.slice(first.length)];
    if(!name.startsWith(first)||!tail)continue;
    result=language==='ko'?reading[1]+tail[1]+' 고등학교':(fmt().school||FMT.en.school)(reading[0]+tail[0]);
   }
  }
  // 「後藤 遥 表現の伸び+5%」は、名前と項目を分けて訳す
  const gain=result===undefined&&/^([^／。（「]+?)[ 　](\S+の伸び\+[0-9.]+%)$/.exec(trim);
  if(gain&&depth<20)result=translate(gain[1],depth+1)+' '+translate(gain[2],depth+1);
  const date=/^(?:(\d{4})年)?(1[0-2]|[1-9])月(?:\s*第?(\d+)週)?$/.exec(trim);
  const joined=/^(\d{4})年(1[0-2]|[1-9])月の入部から$/.exec(trim);
  if(joined)result=fmt().joined(joined[1],Number(joined[2]));
  const ranks=/^([GFSABCDE])から([GFSABCDE])$/.exec(trim);
  if(ranks)result=ranks[1]+' → '+ranks[2];
  if(date)result=fmt().date(date[1],Number(date[2]),date[3]);
  // 見出しと実績の「2026年度 1月」。年度なので月の名前だけを添える
  const term=!/^(?:ko|zh)/.test(language)&&/^(\d{4})年度 (1[0-2]|[1-9])月$/.exec(trim);
  if(term)result=term[1]+' · '+fmt().date(undefined,Number(term[2]));
  if(result===undefined&&depth<20){
   for(const p of patterns){const m=match(p,trim);if(m){result=fill(p,m,depth);break;}}
  }
  if(result===undefined&&depth<20){
   const sentence=sentences.find(([source])=>trim.startsWith(source));
   if(sentence){const at=trim.indexOf(sentence[0]);const rest=trim.slice(at+sentence[0].length),gap=!rest||language.startsWith('zh')||/^[\s」』）]/.test(rest)?'':' ';result=translate(trim.slice(0,at),depth+1)+sentence[1]+gap+translate(rest,depth+1);}
  }
  if(result===undefined&&depth<20){
   // 複数の講評がつながっていても、元の二文以上のまとまりを先に試す。
   const ends=[...trim.matchAll(/。/g)].map(m=>m.index+1).filter(i=>i<trim.length).reverse();
   for(const end of ends){const first=trim.slice(0,end);if(!balanced(first))continue;
    // 選んだ答え（「目指そう。そのための練習をしよう」「修理に出す（その間は予備の楽器）」など）のあとに結果が続く日誌も、答えのまとまりで訳す。
    if((first.length>4&&exact.has(first.slice(0,-1)))||patterns.some(p=>p.weight>=6&&match(p,first))){
     result=translate(first,depth+1)+' '+cap(translate(trim.slice(end).trim(),depth+1).replace(/^\s+/,''));break;
    }
   }
  }
  if(result===undefined&&depth<20){
   // 日誌や選択欄でつながった短い表示は、意味の切れ目ごとに訳す。
   const words=trim.split(/([\s　]+)/);
   let parts=words.length>1&&words.every(balanced)&&words.some(w=>/[（「《]/.test(w)&&exact.has(w))?words:/。\s*（/.test(trim)?splitTop(trim,'（）'):[trim];
   for(const delimiters of ['／/','・','：:','【】','（）'])if(parts.length===1)parts=splitTop(trim,delimiters);
   const at=trim.indexOf('。');
   if(parts.length===1&&at>=0&&at<trim.length-1&&balanced(trim.slice(0,at+1)))parts=[trim.slice(0,at+1),' ',trim.slice(at+1).trim()];
   // 知らせの「見出し　名前」は、名前の中の○◎で切らないよう、全角の空白で先に分ける
   if(parts.length===1&&trim.includes('　'))parts=splitAfter(trim);
   if(parts.length===1)parts=splitTop(trim,'「」○◎→、\n');
   if(parts.length===1)parts=splitAfter(trim);
   if(parts.length>1)result=parts.map(part=>({ '・':' · ','／':' / ','：':': ','「':'“','」':'”','【':'[','】':']','（':' (','）':')','→':'→ ' }[part]??translate(part,depth+1))).join('');
   else{
    const stat=/^(.+?)([+−-][0-9.]+)$/.exec(trim);
    if(stat&&exact.has(stat[1]))result=exact.get(stat[1])+stat[2];
    const count=/^([0-9]+(?:[／/][0-9]+)?)人$/.exec(trim);
    if(count)result=fmt().people(count[1].replace('／','/'));
    const times=/^([0-9]+)回$/.exec(trim);
    if(times)result=(TIMES[language]||TIMES.en)(times[1]);
   }
  }
  if(result===undefined)result=loose.get(trim);
  // 卒業した先輩など、いまの名簿にいない人の姓や名だけが残ったとき
  if(result===undefined&&cast)result=cast.family[trim]||cast.given[trim]||cast.part[trim];
  if(result===undefined)return text;
  if(language==='en')result=result.replace(/\b1 (players|weeks|recordings|seats|characters)\b/g,(_,word)=>'1 '+word.slice(0,-1));
  // 中国語は「。」のあとを空けない
  if(language.startsWith('zh'))result=result.replace(/([。！？]) +(?=\S)/g,'$1');
  result=text.slice(0,text.indexOf(trim))+result+text.slice(text.indexOf(trim)+trim.length);
  if(!depth)result=tidy(result);
  if(cache.size>2000)cache.clear();cache.set(depth+':'+text,result);return result;
 }
 function original(node,current,map){
  const previous=map.get(node);
  return previous&&current===previous.last?previous.source:current;
 }
 // ゲームが「・」でつないだ名前などの並びは、日本語以外ではその言語の区切りにする（文字と文字のあいだだけ）
 const joins=text=>language==='ja'||!text.includes('・')?text:text.replace(/([\p{L}\p{M}\p{N}）)」])・(?=[\p{L}\p{N}（(「])/gu,(m,a)=>a+(language.startsWith('zh')?'、':', '));
 function textNode(node){
  const parent=node.parentElement;if(!parent||parent.closest('script,style,pre,textarea,input,[data-no-i18n]'))return;
  const current=node.nodeValue,source=original(node,current,rawText);
  const short=language!=='ja'&&parent.matches?.('.cal .contest')?(CONTEST_SHORT[language]||CONTEST_SHORT.en)[source.trim()]:undefined;
  const heading=language!=='ja'&&parent.closest('.rkhead,#rosterTable th.num')?(HEAD_SHORT[language]||HEAD_SHORT.en)[source.trim()]:undefined;
  const month=language!=='ja'&&parent.matches?.('.cal .mo')?calMonth(source.trim()):undefined;
  const person=cast&&parent.matches?.('.pm .who b')?englishName(source,true):undefined;
  const next=joins(person??short??heading??month??translate(source));
  if(current!==next)node.nodeValue=next;
  rawText.set(node,{source,last:next});
 }
 const attrs=['title','aria-label','placeholder','alt','data-tip','data-tipname'];
 function element(el){
  if(el.closest('script,style,pre,[data-no-i18n]'))return;
  let saved=rawAttrs.get(el);if(!saved){saved=new Map();rawAttrs.set(el,saved);}
  for(const key of attrs){
   if(!el.hasAttribute(key))continue;
   const current=el.getAttribute(key),previous=saved.get(key),source=previous&&current===previous.last?previous.source:current,next=joins(translate(source));
   if(next!==current)el.setAttribute(key,next);saved.set(key,{source,last:next});
  }
 }
 function apply(root=document.body){
  if(!root)return;
  if(root.nodeType===Node.TEXT_NODE){textNode(root);return;}
  if(root.nodeType!==Node.ELEMENT_NODE)return;
  element(root);const walker=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);
  let n;while((n=walker.nextNode())){if(n.nodeType===Node.TEXT_NODE)textNode(n);else element(n);}
 }
 let observer=null,frame=0;const pending=new Set();
 function flush(){
  frame=0;observer?.disconnect();
  try{for(const node of pending)if(node.isConnected)apply(node);}finally{pending.clear();observe();}
 }
 function observe(){observer?.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attrs});}
 function controls(){
  const pref=document.getElementById?.('prefLanguage');
  if(pref&&pref.dataset.langs!==LANGS.join()){pref.dataset.langs=LANGS.join();pref.innerHTML=LANGS.map(l=>'<button type="button" data-language="'+l+'" lang="'+l+'">'+NAMES[l]+'</button>').join('');}
  for(const button of document.querySelectorAll('[data-language]'))button.setAttribute('aria-pressed',String(button.dataset.language===language));
  const now=document.getElementById?.('langNow');if(now)now.textContent=NAMES[language];
 }
 // 辞書を作り直す。英語のあとに選んだ言語を重ね、訳のない文は英語のまま残す
 function rebuild(){
  exact.clear();loose.clear();patterns.length=0;sentences.length=0;cache.clear();useCast();
  if(language==='ja')return;
  const merged=Object.assign({},window.TSUKURIKATA_EN||{},language==='en'?{}:DICT[language]||{});
  for(const [source,target]of Object.entries(merged)){
   if(window.SUIBU_SCHOOL_FRAGMENTS?.includes(source))continue;
   add(source,target);
   // 「▶ 最後の本番の音」「・特に伸びる」「（コンクール控え）」は、記号を絵にしたり文をつないだりすると中の言葉だけが出る。ほかに訳がないときに使う
   const part=/^(?:▶ |・|♪：|。)([^・（）]+)$|^（([^（）]+)）$/.exec(source);
   if(part&&!/\{\d+\}/.test(source)){const word=target.trim().replace(/^(?:▶|·|・|♪\s*[:：]|[.。])\s*/,'').replace(/^[(（](.*)[)）]$/,'$1');loose.set(part[1]||part[2],part[1]?cap(word):word);}
   // 「{3}おすすめ」のように絵が先に付くボタンは、言葉だけが出る
   const label=/^\{\d+\}([^{}]{3,4})$/.exec(source),said=label&&/^\{\d+\}([^{}]+)$/.exec(target);if(said)loose.set(label[1],cap(said[1].trim()));
   // 「（控え{0}人）」「（去年は{0}{1}）」も、かっこを外した中だけが出る
   const inner=/\{\d+\}/.test(source)&&/^（([^（）]+)）$/.exec(source),open=inner&&/^\s*[(（](.*)[)）]$/.exec(target);
   if(open&&!merged[inner[1]]&&!/^(?:[^{}]{1,4}\{\d+\}|\{\d+\}[^{}]{1,4})$/.test(inner[1]))add(inner[1],open[1]);
  }
  patterns.sort((a,b)=>b.weight-a.weight);
  sentences.push(...[...exact].filter(([s])=>s.length>=5&&s.endsWith('。')).sort((a,b)=>b[0].length-a[0].length));
 }
 function switchTo(next){
  language=next;try{localStorage.setItem(KEY,next);}catch(e){}
  rebuild();observer?.disconnect();
  // 原文へ戻してから訳し直す（前の言語の訳を、次の言語の原文として扱わない）
  document.documentElement.lang=next;document.title=translate('吹奏楽部のつくりかた');apply();controls();observe();
  document.dispatchEvent(new CustomEvent('languagechange',{detail:{language:next}}));
 }
 // 辞書を読んである言語は、その場で切り替える。まだの言語は読み終えてから
 function setLanguage(next){
  if(!LANGS.includes(next))return Promise.resolve();
  if(!needs(next)){switchTo(next);return Promise.resolve();}
  return load(next).then(()=>switchTo(next));
 }
 // はじめて起動したときだけ、言語を選んでもらう（すでに遊んでいるセーブがあれば出さない）
 function picker(){
  let fresh=false;try{fresh=localStorage.getItem(KEY)===null&&localStorage.getItem(SAVE)===null;}catch(e){}
  if(!fresh||LANGS.length<3)return;
  const box=document.createElement('div');
  box.className='lang-picker';box.id='langPicker';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-labelledby','langPickerTitle');box.dataset.noI18n='';
  box.innerHTML='<div class="lang-picker-card"><img src="icon-180.png" width="72" height="72" alt=""><h2 id="langPickerTitle">Language · 言語</h2><div class="lang-picker-grid">'
   +LANGS.map(l=>'<button type="button" data-pick-language="'+l+'" lang="'+l+'"'+(l===language?' data-suggest':'')+'>'+NAMES[l]+'</button>').join('')+'</div></div>';
  const others=[...document.body.children].filter(el=>el!==box&&!el.inert);
  for(const el of others)el.inert=true;
  document.body.appendChild(box);
  box.querySelector('[data-suggest]')?.focus({preventScroll:true});
  box.addEventListener('click',e=>{
   const b=e.target.closest('[data-pick-language]');if(!b)return;
   setLanguage(b.dataset.pickLanguage).then(()=>{
    for(const el of others)el.inert=false;
    box.remove();document.dispatchEvent(new CustomEvent('languagepicked',{detail:{language}}));
   });
  });
 }
 function boot(){
  rebuild();document.documentElement.lang=language;document.title=translate('吹奏楽部のつくりかた');
  apply();controls();
  observer=new MutationObserver(records=>{
   for(const r of records){if(r.type==='childList')for(const n of r.addedNodes)pending.add(n);else pending.add(r.target);}
   if(!frame)frame=requestAnimationFrame(flush);
  });observe();
  document.addEventListener('click',e=>{const button=e.target.closest('[data-language]');if(button)setLanguage(button.dataset.language);});
  picker();
 }
 window.SuibuLanguage={get:()=>language,list:()=>LANGS.slice(),set:setLanguage,text:translate,apply,names:registerNames,name:(value,short=false)=>cast?englishName(value,short):String(value??'')};
 for(const name of ['alert','confirm','prompt']){
  const original=window[name];if(typeof original==='function')window[name]=function(message,...args){return original.call(window,translate(message),...args);};
 }
 for(const name of ['fillText','strokeText','measureText']){
  const original=CanvasRenderingContext2D.prototype[name];
  CanvasRenderingContext2D.prototype[name]=function(text,...args){return original.call(this,translate(text),...args);};
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
