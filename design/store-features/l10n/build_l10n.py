#!/usr/bin/env python3
"""各言語の実画面に、その言語の見出しと説明を添えた掲載画像を作る（2026年11月20日、ゲーム内も16言語になったので画面も各言語で撮る）。
   python3 -I design/store-features/l10n/build_l10n.py <出力先> <text_pngの実行ファイル> [<各言語の実画面のフォルダ>]
   実画面は capture.py --language <言語> で撮る（CAPTURE_OUTでリポジトリの外へ）。フォルダを省くと英語の画面を使う
   配置・色・寸法は build.py と同じ。文字は CoreText で組む（タイ語や中国語の字形のため）。出力は大きいのでリポジトリに入れない。"""
import json, subprocess, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
BASE = HERE.parent
OUT = Path(sys.argv[1]); TEXT = sys.argv[2]; SHOTS = Path(sys.argv[3]) if len(sys.argv) > 3 else None
# 掲載画像の言語 → ゲームの言語（スペイン語はメキシコも同じ画面）
GAME = {'pt': 'pt-BR', 'es-MX': 'es'}
INK, PAPER, BRASS = '#203d47', '#f3f0e7', '#b8914c'
SCENES = ['play', 'member', 'week', 'members', 'graduation']
# 言語ごとの [上の小見出し, 見出し2行, 説明1行]。日本語・英語の原稿（build.py）と同じ意味で、その言語として自然に
COPY = {
 'fr': [("UN ORCHESTRE QUI VOUS RESSEMBLE", ["Faites grandir l'orchestre.", "Entendez la différence."], "Écoutez vos répétitions prendre vie à chaque concert."),
        ("CHAQUE MEMBRE A SON HISTOIRE", ["Petits pas.", "Grands moments."], "Aidez chaque musicien à progresser, séance après séance."),
        ("CHAQUE SEMAINE COMPTE", ["L'entraînement d'aujourd'hui,", "le son de demain."], "Technique, lecture ou répétition : choisissez pour chacun."),
        ("VOS MUSICIENS. VOTRE SON.", ["Votre orchestre,", "à votre façon."], "Choisissez les instruments et les musiciens de votre son."),
        ("GARDEZ LE SON ET LES SOUVENIRS", ["Ils s'en vont.", "La musique reste."], "Revivez leurs progrès et réécoutez vos plus beaux moments.")],
 'de': [("EINE SCHULBAND NACH DEINER HANDSCHRIFT", ["Lass deine Band wachsen.", "Hör den Unterschied."], "Hör, wie dein Training in jedem Auftritt lebendig wird."),
        ("JEDES MITGLIED HAT SEINE GESCHICHTE", ["Kleine Schritte.", "Große Momente."], "Hilf jedem Musiker, Probe für Probe zu wachsen."),
        ("JEDE WOCHE ZÄHLT", ["Das Training von heute.", "Der Klang von morgen."], "Grundlagen, Notenlesen oder Bandprobe – du entscheidest."),
        ("DEINE MITGLIEDER. DEIN KLANG.", ["Deine Band.", "Dein Weg."], "Wähle die Instrumente und Musiker, die deinen Klang prägen."),
        ("DER KLANG BLEIBT. DIE ERINNERUNG AUCH.", ["Sie gehen.", "Die Musik bleibt."], "Blick auf ihr Wachstum zurück und erlebe große Momente neu.")],
 'es': [("UNA BANDA ESCOLAR HECHA POR TI", ["Haz crecer tu banda.", "Escucha el cambio."], "Escucha cómo tus ensayos cobran vida en cada actuación."),
        ("CADA MIEMBRO TIENE SU HISTORIA", ["Pequeños pasos.", "Grandes momentos."], "Ayuda a cada músico a crecer, ensayo a ensayo."),
        ("CADA SEMANA CUENTA", ["La práctica de hoy,", "el sonido de mañana."], "Técnica, lectura o ensayo general: tú eliges."),
        ("TUS MÚSICOS. TU SONIDO.", ["Tu banda,", "a tu manera."], "Elige los instrumentos y músicos que dan forma a tu sonido."),
        ("GUARDA EL SONIDO Y LOS RECUERDOS", ["Se gradúan.", "La música se queda."], "Repasa cómo crecieron y revive sus mejores momentos.")],
 'pt': [("UMA BANDA ESCOLAR DO SEU JEITO", ["Faça sua banda crescer.", "Ouça a diferença."], "Ouça seus ensaios ganharem vida em cada apresentação."),
        ("CADA INTEGRANTE TEM UMA HISTÓRIA", ["Pequenos passos.", "Grandes momentos."], "Ajude cada músico a evoluir, um ensaio de cada vez."),
        ("CADA SEMANA CONTA", ["O treino de hoje,", "o som de amanhã."], "Fundamentos, leitura ou ensaio geral: você escolhe."),
        ("SEUS MÚSICOS. SEU SOM.", ["Sua banda,", "do seu jeito."], "Escolha os instrumentos e músicos que formam o seu som."),
        ("GUARDE O SOM E AS MEMÓRIAS", ["Eles se formam.", "A música fica."], "Relembre a evolução deles e reviva os grandes momentos.")],
 'it': [("UNA BANDA SCOLASTICA FATTA DA TE", ["Fai crescere la banda.", "Senti la differenza."], "Ascolta le tue prove prendere vita in ogni esibizione."),
        ("OGNI MEMBRO HA UNA STORIA", ["Piccoli passi.", "Grandi momenti."], "Aiuta ogni musicista a crescere, una prova alla volta."),
        ("OGNI SETTIMANA CONTA", ["La pratica di oggi,", "il suono di domani."], "Tecnica, lettura o prova d'insieme: scegli tu."),
        ("I TUOI MUSICISTI. IL TUO SUONO.", ["La tua banda,", "a modo tuo."], "Scegli gli strumenti e i musicisti che creano il tuo suono."),
        ("CONSERVA IL SUONO E I RICORDI", ["Si diplomano.", "La musica resta."], "Ripercorri la loro crescita e riascolta i momenti più belli.")],
 'nl': [("EEN SCHOOLORKEST NAAR JOUW HAND", ["Laat je orkest groeien.", "Hoor het verschil."], "Hoor je oefening tot leven komen in elk optreden."),
        ("ELK LID HEEFT EEN VERHAAL", ["Kleine stappen.", "Grote momenten."], "Help elke muzikant groeien, repetitie na repetitie."),
        ("ELKE WEEK TELT", ["De oefening van vandaag,", "de klank van morgen."], "Basis, noten lezen of samenspel: jij kiest."),
        ("JOUW LEDEN. JOUW KLANK.", ["Jouw orkest,", "op jouw manier."], "Kies de instrumenten en muzikanten die jouw klank vormen."),
        ("BEWAAR DE KLANK EN DE HERINNERINGEN", ["Zij studeren af.", "De muziek blijft."], "Kijk terug op hun groei en beleef mooie momenten opnieuw.")],
 'ru': [("ШКОЛЬНЫЙ ОРКЕСТР ВАШИМИ РУКАМИ", ["Вырастите оркестр.", "Услышьте разницу."], "Услышьте плоды занятий в каждом выступлении."),
        ("У КАЖДОГО СВОЯ ИСТОРИЯ", ["Маленькие шаги.", "Большие моменты."], "Помогайте каждому расти — занятие за занятием."),
        ("КАЖДАЯ НЕДЕЛЯ ВАЖНА", ["Сегодня — занятия,", "завтра — звук."], "Основы, разбор нот или общая репетиция — выбирайте сами."),
        ("ВАШИ МУЗЫКАНТЫ. ВАШ ЗВУК.", ["Ваш оркестр.", "Ваш путь."], "Выберите инструменты и музыкантов для вашего звука."),
        ("ЗВУК ОСТАНЕТСЯ. И ВОСПОМИНАНИЯ ТОЖЕ.", ["Они выпускаются.", "Музыка остаётся."], "Вспомните их путь и переживите лучшие моменты снова.")],
 'tr': [("SENİN ELİNDE BİÇİMLENEN BİR OKUL BANDOSU", ["Bandonu büyüt.", "Farkı duy."], "Çalışmalarının her konserde hayat bulduğunu duy."),
        ("HER ÜYENİN BİR HİKÂYESİ VAR", ["Küçük adımlar.", "Büyük anlar."], "Her müzisyenin gelişmesine prova prova yardım et."),
        ("HER HAFTA ÖNEMLİ", ["Bugünün çalışması,", "yarının sesi."], "Temel çalışma, nota okuma ya da prova: sen seç."),
        ("SENİN ÜYELERİN. SENİN SESİN.", ["Senin bandon,", "senin tarzın."], "Sesini oluşturacak enstrümanları ve müzisyenleri seç."),
        ("SES KALIR. ANILAR DA.", ["Onlar mezun olur.", "Müzik kalır."], "Gelişimlerine dönüp bak, en güzel anları yeniden dinle.")],
 'id': [("BAND SEKOLAH YANG KAMU BENTUK", ["Besarkan band-mu.", "Dengar perubahannya."], "Dengar hasil latihanmu hidup di setiap penampilan."),
        ("SETIAP ANGGOTA PUNYA CERITA", ["Langkah kecil.", "Momen besar."], "Bantu setiap pemain berkembang, latihan demi latihan."),
        ("SETIAP MINGGU BERARTI", ["Latihan hari ini,", "suara esok hari."], "Dasar, membaca partitur, atau latihan bersama: kamu pilih."),
        ("ANGGOTAMU. SUARAMU.", ["Band-mu,", "dengan caramu."], "Pilih alat musik dan pemain yang membentuk suaramu."),
        ("SIMPAN SUARA DAN KENANGANNYA", ["Mereka lulus.", "Musiknya tetap ada."], "Kenang perkembangan mereka dan putar lagi momen terbaik.")],
 'vi': [("BAN NHẠC TRƯỜNG DO BẠN VUN ĐẮP", ["Nuôi dưỡng ban nhạc.", "Nghe sự đổi thay."], "Nghe thành quả luyện tập vang lên trong từng buổi diễn."),
        ("MỖI THÀNH VIÊN MỘT CÂU CHUYỆN", ["Bước nhỏ.", "Khoảnh khắc lớn."], "Giúp từng người chơi tiến bộ qua mỗi buổi tập."),
        ("MỖI TUẦN ĐỀU QUAN TRỌNG", ["Luyện tập hôm nay,", "âm thanh ngày mai."], "Kỹ năng cơ bản, đọc nhạc hay tập chung: bạn chọn."),
        ("THÀNH VIÊN CỦA BẠN. ÂM THANH CỦA BẠN.", ["Ban nhạc của bạn,", "theo cách của bạn."], "Chọn nhạc cụ và người chơi tạo nên âm thanh của bạn."),
        ("GIỮ LẠI ÂM THANH VÀ KỶ NIỆM", ["Các em tốt nghiệp.", "Âm nhạc ở lại."], "Nhìn lại chặng đường và nghe lại những khoảnh khắc đẹp.")],
 'ko': [("당신이 만드는 학교 관악부", ["키운 만큼,", "소리가 달라진다."], "연습의 성과를 실제 합주로 들어 보세요."),
        ("부원마다 이야기가 있다", ["이 아이의 성장이", "기뻐진다."], "잘하는 것도 서툰 것도 다른 부원들을 당신의 지도로."),
        ("한 주씩, 실력이 는다", ["오늘의 연습이", "내일의 소리로."], "기초, 악보 읽기, 합주. 한 명씩 연습을 고르세요."),
        ("당신이 만드는, 당신의 관악부", ["어떤 부로 만들지는", "당신에게 달렸다."], "악기와 멤버를 골라 하나의 소리를 만드세요."),
        ("소리도 추억도 남긴다", ["졸업해도,", "이 소리는 남는다."], "성장을 돌아보고, 녹음으로 그날의 연주를 다시.")],
 'zh-Hans': [("由你打造的学校管乐社", ["付出多少，", "声音就进步多少。"], "在真实的合奏中，听见练习的成果。"),
        ("每个人都有自己的故事", ["看着他们成长，", "满心欢喜。"], "擅长与不擅长各不相同，由你来指导每一位社员。"),
        ("一周一周，越来越好", ["今天的练习，", "成就明天的声音。"], "基本功、读谱、合奏，为每个人选择练习。"),
        ("你的管乐社，由你决定", ["打造怎样的社团，", "全看你。"], "挑选乐器与成员，汇成一个声音。"),
        ("留下声音，也留下回忆", ["即使毕业，", "这声音也会留下。"], "回顾成长，用录音重温那天的演奏。")],
 'zh-Hant': [("由你打造的學校管樂社", ["付出多少，", "聲音就進步多少。"], "在真實的合奏中，聽見練習的成果。"),
        ("每個人都有自己的故事", ["看著他們成長，", "滿心歡喜。"], "擅長與不擅長各不相同，由你來指導每一位社員。"),
        ("一週一週，越來越好", ["今天的練習，", "成就明天的聲音。"], "基本功、讀譜、合奏，為每個人選擇練習。"),
        ("你的管樂社，由你決定", ["打造怎樣的社團，", "全看你。"], "挑選樂器與成員，匯成一個聲音。"),
        ("留下聲音，也留下回憶", ["即使畢業了，", "這聲音也會留下。"], "回顧成長，用錄音重溫那天的演奏。")],
 'th': [("วงดนตรีโรงเรียนที่คุณสร้างเอง", ["ปั้นวงของคุณ", "แล้วฟังความเปลี่ยนแปลง"], "ฟังผลการฝึกซ้อมที่ปรากฏในการแสดงทุกครั้ง"),
        ("สมาชิกทุกคนมีเรื่องราว", ["ก้าวเล็ก ๆ", "สู่ช่วงเวลาสำคัญ"], "ช่วยให้นักดนตรีแต่ละคนเติบโต ทีละการซ้อม"),
        ("ทุกสัปดาห์มีความหมาย", ["การซ้อมวันนี้", "คือเสียงของวันพรุ่งนี้"], "พื้นฐาน อ่านโน้ต หรือซ้อมรวมวง คุณเลือกได้"),
        ("สมาชิกของคุณ เสียงของคุณ", ["วงของคุณ", "ในแบบของคุณ"], "เลือกเครื่องดนตรีและนักดนตรีที่สร้างเสียงของวง"),
        ("เก็บเสียงและความทรงจำไว้", ["พวกเขาจบการศึกษา", "แต่เสียงดนตรียังอยู่"], "ย้อนดูการเติบโต และฟังช่วงเวลาดี ๆ อีกครั้ง")],
}
COPY['es-MX'] = [(e, h, s.replace('actuación', 'presentación')) for e, h, s in COPY['es']]
NOTE = {'fr': "Détail de l'écran réel sur iPad", 'de': 'Ausschnitt aus der echten iPad-App', 'es': 'Detalle de la pantalla real del iPad', 'es-MX': 'Detalle de la pantalla real del iPad',
        'pt': 'Detalhe da tela real do iPad', 'it': 'Dettaglio dello schermo reale su iPad', 'nl': 'Detail van het echte iPad-scherm', 'ru': 'Фрагмент настоящего экрана iPad',
        'tr': 'Gerçek iPad ekranından bir ayrıntı', 'id': 'Detail dari layar iPad yang sebenarnya', 'vi': 'Chi tiết màn hình iPad thật', 'ko': '실제 iPad 화면 일부를 확대',
        'zh-Hans': '实际 iPad 画面局部放大', 'zh-Hant': '實際 iPad 畫面局部放大', 'th': 'ภาพบางส่วนจากหน้าจอ iPad จริง'}
SYSTEM = {'ru', 'vi', 'ko', 'zh-Hans', 'zh-Hant', 'th'}
LANGTAG = {'pt': 'pt-BR', 'es-MX': 'es-MX'}

def spec(lang, device, n):
  eyebrow, headline, sub = COPY[lang][n - 1]
  w, h = (1206, 2622) if device == 'iphone' else (2064, 2752)
  dark = n in (1, 5)
  fg = '#fffaf0' if dark else INK; muted = '#d6ded8' if dark else '#52676d'
  pad = 100 if device == 'iphone' else 150
  items = [dict(text=eyebrow, bold=True, size=31 if device == 'iphone' else 41, color=BRASS, maxWidth=w - 2 * pad - 110, pos=(pad, 132))]
  y = 242 if device == 'iphone' else 245
  for line in headline:
    items.append(dict(text=line, bold=True, size=112 if device == 'iphone' else 145, color=fg, maxWidth=w - 2 * pad, pos=(pad, y)))
    y += 143 if device == 'iphone' else 175
  items.append(dict(text=sub, bold=False, size=38 if device == 'iphone' else 51, color=muted, maxWidth=w - 2 * pad, pos=(pad, y + 20)))
  if device == 'ipad': items.append(dict(text=NOTE[lang], bold=False, size=28, color=muted, maxWidth=w - 2 * pad, pos=(pad, 2674)))
  for i, it in enumerate(items):
    it.update(font='system' if lang in SYSTEM else 'avenir', lang=LANGTAG.get(lang, lang), out=str(OUT / 'text' / f'{lang}-{device}-{n}-{i}.png'))
  return items

def ipad_crop(shot, scene):
  """iPadの実画面から見せる所を切り出す。カードの高さは部員と言語で変わるので、卒業は上端、部員カードは下端を画像から探す。"""
  if scene == 'graduation':
    bg = shot.getpixel((300, 300))
    top = next(y for y in range(150, 1200) if sum(abs(a - b) for a, b in zip(shot.getpixel((1030, y)), bg)) > 24 and shot.getpixel((1030, y))[2] > 225)
    return (470, top - 5, 1590, top + 1300)
  if scene == 'member':
    # カードの左の余白を下へたどり、ページの地の色に変わる所の手前で切る（下の検索欄を写さない）
    page = shot.getpixel((8, 1000))
    bottom = next((y for y in range(400, 1910) if sum(abs(a - b) for a, b in zip(shot.getpixel((56, y)), page)) < 12), 1910)
    assert bottom > 1400, '部員カードの下端が見つからない'
    return (30, 175, 2030, bottom - 12)
  return {'play': (30, 520, 2030, 2630), 'week': (1245, 175, 2030, 1360), 'members': (0, 50, 2064, 2260)}[scene]

def compose(lang, device, n, items, res):
  scene = SCENES[n - 1]
  src = SHOTS / f'{GAME.get(lang, lang)}-{device}-{scene}-light.png' if SHOTS else BASE / 'screenshots' / f'en-{device}-{scene}-light.png'
  shot = Image.open(src).convert('RGB')
  w, h = (1206, 2622) if device == 'iphone' else (2064, 2752)
  assert shot.size == (w, h)
  dark = n in (1, 5)
  bg = INK if dark else (PAPER if n != 4 else '#e6edea')
  im = Image.new('RGB', (w, h), bg); d = ImageDraw.Draw(im)
  pad = 100 if device == 'iphone' else 150
  d.line((pad, 94, w - pad, 94), fill=BRASS, width=3)
  d.text((w - pad - 70, 132), f'{n:02d}', font=ImageFont.truetype('/System/Library/Fonts/Avenir Next.ttc', 32 if device == 'iphone' else 42, index=0), fill=BRASS, anchor='lt')
  if device == 'ipad':
    crop = ipad_crop(shot, scene)
    shot = shot.crop(crop)
  sw = 850 if device == 'iphone' else (1100 if scene == 'week' else 1460 if scene == 'graduation' else 1764)
  sh = round(shot.height * sw / shot.width); x = (w - sw) // 2
  sy = 680 if device == 'iphone' else (850 if scene in ('member','graduation') else 790 if scene == 'week' else 730)
  border = 15 if device == 'iphone' else 20; rad = 62 if device == 'iphone' else 38
  box = (x - border, sy - border, x + sw + border, sy + sh + border)
  shadow = Image.new('RGBA', (w, h))
  ImageDraw.Draw(shadow).rounded_rectangle((box[0], box[1] + 30, box[2], box[3] + 30), rad, fill=(0, 0, 0, 80))
  im = Image.alpha_composite(im.convert('RGBA'), shadow.filter(ImageFilter.GaussianBlur(35)))
  d = ImageDraw.Draw(im)
  d.rounded_rectangle(box, rad, fill='#142b32', outline='#75827d', width=2)
  mask = Image.new('L', (sw, sh)); ImageDraw.Draw(mask).rounded_rectangle((0, 0, sw - 1, sh - 1), rad - border, fill=255)
  im.paste(shot.resize((sw, sh), Image.Resampling.LANCZOS), (x, sy), mask)
  for it in items:
    r = res[it['out']]
    assert r['size'] >= 26, ('文字を小さくしすぎない', lang, device, n, it['text'])
    t = Image.open(it['out']).convert('RGBA')
    im.alpha_composite(t, (it['pos'][0], max(0, round(it['pos'][1] - r['top']))))
  out = OUT / lang / f'{device}-{n:02d}-{scene}.png'; out.parent.mkdir(parents=True, exist_ok=True)
  im.convert('RGB').save(out, optimize=True)
  return out

(OUT / 'text').mkdir(parents=True, exist_ok=True)
jobs = [(lang, device, n, spec(lang, device, n)) for lang in COPY for device in ('iphone', 'ipad') for n in range(1, 6)]
items = [dict((k, v) for k, v in it.items() if k != 'pos') for *_, its in jobs for it in its]
(OUT / 'items.json').write_text(json.dumps(items, ensure_ascii=False))
subprocess.run([TEXT, str(OUT / 'items.json'), str(OUT / 'results.json')], check=True)
res = {r['out']: r for r in json.loads((OUT / 'results.json').read_text())}
# 見出しの2行は同じ大きさにそろえる（片方だけ縮むと釣り合わない）。小さいほうに合わせて組み直す
again = []
for *_, its in jobs:
  heads = [it for it in its if it['size'] in (112, 145)]
  low = min(res[it['out']]['size'] for it in heads)
  again += [dict((k, v) for k, v in dict(it, size=low).items() if k != 'pos') for it in heads if res[it['out']]['size'] > low]
if again:
  (OUT / 'again.json').write_text(json.dumps(again, ensure_ascii=False))
  subprocess.run([TEXT, str(OUT / 'again.json'), str(OUT / 'again-results.json')], check=True)
  res.update({r['out']: r for r in json.loads((OUT / 'again-results.json').read_text())})
shrunk = [(lang, device, n, it['text'], res[it['out']]['size']) for lang, device, n, its in jobs for it in its if res[it['out']]['size'] < it['size'] - 0.5]
files = [compose(lang, device, n, its, res) for lang, device, n, its in jobs]
for lang in COPY:
  for device in ('iphone', 'ipad'):
    rows = sorted((OUT / lang).glob(f'{device}-*.png'))
    tw = 300; th = round(Image.open(rows[0]).height * tw / Image.open(rows[0]).width)
    sheet = Image.new('RGB', (5 * tw + 6 * 16, th + 32), '#deded5')
    for i, p in enumerate(rows): sheet.paste(Image.open(p).resize((tw, th), Image.Resampling.LANCZOS), (16 + i * (tw + 16), 16))
    sheet.save(OUT / f'{lang}-{device}-overview.jpg', quality=90)
print(json.dumps({'images': len(files), 'languages': list(COPY), 'shrunk': len(shrunk)}, ensure_ascii=False))
for s in shrunk[:40]: print('縮めた', s)
