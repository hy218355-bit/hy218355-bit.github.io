'use strict';
/* アップデート情報（news.js）：先頭の版がアプリの版と同じか、日付の並び、文の長さと敬語、印、全言語の訳、3か所から同じ1枚が開くこと。 */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),html=read('index.html'),ui=read('js/ui.js');
const E={},el=()=>({innerHTML:'',textContent:''}),heard=[],shown=[];
const icons=new Set([...read('js/icons.js').matchAll(/(?:^|,)\s*'?([a-z-]+)'?:'</gm)].map(m=>m[1])),used=[];
const ctx=vm.createContext({window:{},document:{addEventListener:(t,f)=>heard.push([t,f]),querySelectorAll:()=>shown},$:q=>E[q]??=el(),esc:s=>String(s),uiIcon:n=>{used.push(n);return `<svg data-i="${n}"></svg>`;}});
vm.runInContext(read('js/news.js')+';renderNews();this.NEWS=NEWS;this.newsLine=newsLine',ctx);
const {NEWS}=ctx,[now,...past]=NEWS;
// 先頭は、いま作っているアプリの版。版を上げて書き足すのを忘れると、ここで止まる
const versions=new Set([...fs.readFileSync(path.join(root,'../tsukurikata-ios/Tsukurikata.xcodeproj/project.pbxproj'),'utf8').matchAll(/MARKETING_VERSION = "?([^;"]+)"?;/g)].map(m=>m[1]));
assert.deepEqual([...versions],[now.v],'先頭の版が、アプリの版（MARKETING_VERSION）と違う。news.js の先頭に、新しい版を足す');
// 前の版には公開した日があり、新しい順。番号も新しい順で、重ならない
const num=v=>v.split('.').reduce((a,x)=>a*100+Number(x),0)*(v.split('.').length===2?100:1);
for(const n of past) assert.match(n.at||'',/^20\d\d\.(0[1-9]|1[0-2])\.(0[1-9]|[12]\d|3[01])$/,n.v+' に公開した日がない');
for(let i=1;i<NEWS.length;i++){assert.ok(num(NEWS[i-1].v)>num(NEWS[i].v),'版の順');if(i>1)assert.ok(NEWS[i-1].at>=NEWS[i].at,'日付の順');}
assert.equal(NEWS.at(-1).v,'1.0');
// 1つは短い1文。遊ぶ人へのお知らせなので「です・ます」で終える（オーナーの「敬語にして。ユーザー様だぞ」）。同じ文をくり返さない
const texts=NEWS.flatMap(n=>n.items.map(i=>i[1]));
for(const n of NEWS) assert.ok(n.items.length>=1&&n.items.length<=8,n.v+' の数');
for(const t of texts) {assert.ok(t.length<=36,'長い：'+t);for(const x of t.replace(/（([^）]*)）$/,'。$1').split('。'))assert.match(x,/(です|ます|ました|ません)$/,'「です・ます」で終わっていない：'+t);}
assert.equal(new Set(texts).size,texts.length);
for(const i of used) assert.ok(icons.has(i),'印がない：'+i);
// 画面：いまの版は開いておき、前の版はたたむ
assert.equal(E['#newsNow'].textContent,now.v);
const out=E['#newsBody'].innerHTML;for(const t of texts)assert.ok(out.includes(`data-news="${t}"`),t);
// 折れる所：切れ目で分けても文は1文字も変わらず、日本語の1かたまりは1行（18字）に収まる
const plain=h=>h.replace(/<[^>]+>/g,''),parts=t=>[...ctx.newsLine(t).matchAll(/<span>([^<]+)<\/span>/g)].map(m=>m[1]);
for(const t of texts){assert.equal(plain(ctx.newsLine(t)),t);for(const x of parts(t))assert.ok(x.replace(/[!-~]{2}/g,'字').length<=18,'1行に収まらない：'+x);}
// 言語を変えたら、その言語の文に替わる
ctx.window.SuibuLanguage={text:t=>'EN '+t,get:()=>'en'};shown.push({dataset:{news:texts[0]},innerHTML:''});heard.find(h=>h[0]==='languagechange')[1]();assert.equal(shown[0].innerHTML,'EN '+texts[0]);delete ctx.window.SuibuLanguage;
assert.equal((out.match(/<details class="news-past">/g)||[]).length,past.length);assert.ok(out.indexOf('現在のバージョン')<out.indexOf('<details'));assert.ok(!/<details[^>]*open/.test(out));
// 置き場所：中身は1枚（#newsSheet）だけ。入口は、日誌の「設定」・今週の画面の上・タイトル画面の3つ
const list=html.slice(html.indexOf('<div class="set-list">'),html.indexOf('<!-- 設定の一覧ここまで -->')),sheet=html.match(/<dialog[^>]*id="newsSheet"[\s\S]*?<\/dialog>/)[0],top=html.slice(html.indexOf('<header'),html.indexOf('</header>'));
for(const id of ['newsBox','newsNow','newsBody','newsSheet'])assert.equal(html.split(`id="${id}"`).length,2,id);
assert.ok(sheet.includes('id="newsBody"')&&sheet.includes('data-news-close')&&/aria-labelledby="newsTitle"/.test(sheet));
assert.ok(/<button[^>]*id="newsBox"[^>]*data-news-open/.test(list)&&list.includes('id="newsNow"'),'設定の一覧の入口');
assert.ok(/<button[^>]*class="top-news"[^>]*data-news-open[^>]*aria-label="アップデート情報"/.test(top),'今週の画面の上の入口');
assert.ok(read('js/title.js').includes('data-news-open'),'タイトル画面の入口');
assert.ok(html.indexOf('js/news.js')>0&&html.indexOf('js/news.js')<html.indexOf('js/ui.js'));assert.ok(ui.includes('initNews();'));
// 勝手に開かない：開くのは、押したときだけ
assert.equal([html,ui,...['title','news','cloud','week-growth','util'].map(f=>read(`js/${f}.js`))].join('\n').match(/openNews\(\)/g).length,2,'openNews を呼ぶのは、押したときの1か所だけ');
// 設定の説明も、遊ぶ人への案内なので「です・ます」
const polite=[...list.split('id="appInfo"')[0].matchAll(/<p(?: class="small")?>([^<]+)<\/p>/g)].map(m=>m[1]).filter(t=>t.includes('。'));assert.ok(polite.length>=3);
for(const t of polite)for(const x of t.replace(/（[^）]*）/g,'').split('。').filter(Boolean))assert.match(x,/(です|ます|ません|ました|ください)$/,'設定の説明が敬語でない：'+x);
// 全言語に訳がある
const w=vm.createContext({window:{}});vm.runInContext(read('js/i18n-en.js'),w);
const langs=fs.readdirSync(path.join(root,'js/i18n')).filter(f=>f!=='langs.js');for(const f of langs)vm.runInContext(read('js/i18n/'+f),w);
const dict={en:w.window.TSUKURIKATA_EN,...w.window.TSUKURIKATA_I18N};assert.equal(Object.keys(dict).length,15);
for(const [l,d] of Object.entries(dict))for(const t of [...texts,'アップデート情報','現在のバージョン','つづきから','はじめる']){assert.ok(d[t],l+' の訳がない：'+t);assert.ok(!/[ぁ-んァ-ヶ]/.test(d[t]),l+' に日本語が残っている：'+d[t]);}
console.log(`アップデート情報：${NEWS.length}つの版・${texts.length}行／先頭はいまの版 ${now.v}／日付の順／印／敬語／16言語／3か所の入口：確認済み`);
