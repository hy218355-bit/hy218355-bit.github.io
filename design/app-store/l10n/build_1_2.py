#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""1.2 のストア文（21地域）を 1.1 の原稿から作る（2026年12月2日）。
   1.1 は審査が12日進まず、オーナーの「取り下げて1.2で出し直す」で、1.1 の中身に評価のお願い・Game Center・全曲パック（480円）を足して出す。
   - 説明文：「広告・課金・登録なし」の文を「広告・登録なし。3曲は無料、全曲パックで全曲。Game Center の実績」に差し替える
   - 新機能欄：1.1 の箇条（1.1 は公開されなかった）の3番目に、Game Center と全曲パックを足す
   python3 design/app-store/l10n/build_1_2.py → localizations-1.2.json"""
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
src = json.loads((HERE / 'localizations-1.1.json').read_text(encoding='utf-8'))
EN = ("Play offline. No ads, in-app purchases or account registration.",
      "Play offline, with no ads or account registration. Three free pieces are included: Can-Can, Pomp and Circumstance and Pachelbel's Canon. The All Pieces Pack, a one-time purchase, lets you choose from every piece. Game Center achievements are supported.")
FR = ("Jouable hors ligne. Sans publicité, sans achat intégré, sans création de compte.",
      "Jouable hors ligne, sans publicité ni création de compte. Trois morceaux libres sont gratuits ; le Pack toutes les œuvres, en achat unique, permet de choisir parmi toutes les œuvres. Compatible avec les succès Game Center.")
ES = ("Juega sin conexión. Sin anuncios, sin compras dentro de la app y sin registro.",
      "Juega sin conexión, sin anuncios y sin registro. Tres obras libres son gratis; con el Paquete de todas las obras (pago único) puedes elegir entre todas. Compatible con los logros de Game Center.")
DESC = {
 'ja': ("・通信なしで遊べます。広告・課金・アカウント登録はありません",
        "・通信なしで遊べます。広告・アカウント登録はありません\n・自由曲は「天国と地獄」「威風堂々」「カノン」の3曲を無料で選べます。すべての曲から選べる「全曲パック」（480円・1回の買い切り）もあります\n・Game Center の実績に対応しています"),
 'en-US': EN, 'en-GB': EN, 'en-AU': EN, 'en-CA': EN, 'fr-FR': FR, 'fr-CA': FR, 'es-ES': ES, 'es-MX': ES,
 'de-DE': ("Offline spielbar. Keine Werbung, keine In-App-Käufe, keine Registrierung.",
           "Offline spielbar, ohne Werbung und ohne Registrierung. Drei Selbstwahlstücke sind kostenlos; mit dem Alle-Stücke-Paket (Einmalkauf) wählst du aus allen Stücken. Mit Game-Center-Erfolgen."),
 'pt-BR': ("Jogue offline. Sem anúncios, sem compras no app e sem cadastro.",
           "Jogue offline, sem anúncios e sem cadastro. Três peças livres são grátis; com o Pacote com todas as músicas (compra única) você escolhe entre todas. Compatível com as conquistas do Game Center."),
 'it': ("Si gioca offline. Niente pubblicità, acquisti in-app o registrazione.",
        "Si gioca offline, senza pubblicità né registrazione. Tre brani a scelta sono gratuiti; con il Pacchetto tutti i brani (acquisto unico) puoi scegliere tra tutti. Supporta gli obiettivi di Game Center."),
 'nl-NL': ("Offline te spelen. Geen advertenties, geen in-app-aankopen en geen account nodig.",
           "Offline te spelen, zonder advertenties en zonder account. Drie stukken voor je eigen keuze zijn gratis; met het Alle-stukkenpakket (eenmalige aankoop) kies je uit alle stukken. Met Game Center-prestaties."),
 'ru': ("Играйте без интернета. Без рекламы, покупок в приложении и регистрации.",
        "Играйте без интернета, без рекламы и регистрации. Три пьесы по выбору доступны бесплатно; пакет «Все произведения» (разовая покупка) открывает выбор из всех произведений. Поддерживаются достижения Game Center."),
 'tr': ("Çevrimdışı oynanabilir. Reklam, uygulama içi satın alma ve hesap kaydı yok.",
        "Çevrimdışı oynanabilir; reklam ve hesap kaydı yok. Üç serbest eser ücretsizdir; Tüm Eserler Paketi (tek seferlik satın alma) ile tüm eserler arasından seçebilirsin. Game Center başarıları desteklenir."),
 'ko': ("오프라인으로 즐길 수 있습니다. 광고, 앱 내 구입, 회원 가입이 없습니다.",
        "오프라인으로 즐길 수 있으며 광고와 회원 가입이 없습니다. 자유곡 3곡은 무료이고, '전곡 팩'(한 번만 구입)으로 모든 곡 중에서 고를 수 있습니다. Game Center 업적을 지원합니다."),
 'zh-Hans': ("无需联网即可游玩。无广告、无内购、无需注册账号。",
             "无需联网即可游玩，无广告、无需注册账号。有 3 首自选曲可免费选择；购买“全曲包”（一次性购买）后可从所有乐曲中选择。支持 Game Center 成就。"),
 'zh-Hant': ("不需連網即可遊玩。沒有廣告、沒有 App 內購買、不需註冊帳號。",
             "不需連網即可遊玩，沒有廣告、不需註冊帳號。有 3 首自選曲可免費選擇；購買「全曲包」（一次性購買）後可從所有樂曲中選擇。支援 Game Center 成就。"),
 'th': ("เล่นได้แบบออฟไลน์ ไม่มีโฆษณา ไม่มีการซื้อในแอป และไม่ต้องสมัครบัญชี",
        "เล่นได้แบบออฟไลน์ ไม่มีโฆษณาและไม่ต้องสมัครบัญชี มีเพลงเลือกให้เลือกฟรี 3 เพลง และซื้อ “แพ็กเพลงทั้งหมด” (ซื้อครั้งเดียว) เพื่อเลือกได้จากทุกเพลง รองรับความสำเร็จของ Game Center"),
 'id': ("Bisa dimainkan offline. Tanpa iklan, pembelian dalam aplikasi, atau pendaftaran akun.",
        "Bisa dimainkan offline, tanpa iklan dan pendaftaran akun. Tiga lagu pilihan gratis; dengan Paket Semua Lagu (sekali beli) kamu bisa memilih dari semua lagu. Mendukung pencapaian Game Center."),
 'vi': ("Chơi không cần mạng. Không quảng cáo, không mua trong ứng dụng, không cần đăng ký tài khoản.",
        "Chơi không cần mạng, không quảng cáo, không cần đăng ký tài khoản. Có 3 bài tự chọn miễn phí; mua “Gói toàn bộ bản nhạc” (mua một lần) để chọn trong tất cả bản nhạc. Hỗ trợ thành tích Game Center."),
}
WEN = ["• Game Center achievements (all 23 in-game achievements)",
       "• New All Pieces Pack: three free pieces are included, and the pack lets you choose from every piece. If you already played the app, every piece stays available"]
WFR = ["• Succès Game Center (les 23 succès du jeu)",
       "• Nouveau Pack toutes les œuvres : trois morceaux sont gratuits, et le pack permet de choisir parmi toutes les œuvres. Si vous jouiez déjà, toutes les œuvres restent disponibles"]
WES = ["• Logros de Game Center (los 23 logros del juego)",
       "• Nuevo Paquete de todas las obras: tres obras son gratis y el paquete permite elegir entre todas. Si ya jugabas, conservas todas las obras"]
WHATS = {
 'ja': ["・Game Center の実績に対応しました（ゲームの実績23個）",
        "・「全曲パック」（480円）を追加。自由曲は3曲を無料で選べ、全曲パックですべての曲から選べます。これまで遊んでいた方は、そのまますべての曲を選べます"],
 'en-US': WEN, 'en-GB': WEN, 'en-AU': WEN, 'en-CA': WEN, 'fr-FR': WFR, 'fr-CA': WFR, 'es-ES': WES, 'es-MX': WES,
 'de-DE': ["• Game-Center-Erfolge (alle 23 Erfolge im Spiel)",
           "• Neu: Alle-Stücke-Paket. Drei Selbstwahlstücke sind kostenlos, mit dem Paket wählst du aus allen Stücken. Wer schon gespielt hat, behält alle Stücke"],
 'pt-BR': ["• Conquistas do Game Center (as 23 conquistas do jogo)",
           "• Novo Pacote com todas as músicas: três peças são grátis e o pacote libera a escolha entre todas. Quem já jogava continua com todas as músicas"],
 'it': ["• Obiettivi di Game Center (tutti i 23 obiettivi del gioco)",
        "• Nuovo Pacchetto tutti i brani: tre brani sono gratuiti e il pacchetto permette di scegliere tra tutti. Chi giocava già mantiene tutti i brani"],
 'nl-NL': ["• Game Center-prestaties (alle 23 prestaties uit het spel)",
           "• Nieuw: het Alle-stukkenpakket. Drie stukken zijn gratis, met het pakket kies je uit alle stukken. Speelde je al, dan houd je alle stukken"],
 'ru': ["• Достижения Game Center (все 23 достижения игры)",
        "• Новый пакет «Все произведения»: три пьесы бесплатны, а пакет открывает выбор из всех. Если вы уже играли, все произведения остаются доступны"],
 'tr': ["• Game Center başarıları (oyundaki 23 başarının tamamı)",
        "• Yeni Tüm Eserler Paketi: üç eser ücretsiz, paketle tüm eserler arasından seçebilirsin. Daha önce oynadıysan tüm eserler açık kalır"],
 'ko': ["• Game Center 업적 지원(게임 속 업적 23개)",
        "• '전곡 팩' 추가: 자유곡 3곡은 무료이고, 전곡 팩으로 모든 곡 중에서 고를 수 있습니다. 이전부터 즐기던 분은 그대로 모든 곡을 고를 수 있습니다"],
 'zh-Hans': ["• 支持 Game Center 成就（游戏中的全部 23 个成就）",
             "• 新增“全曲包”：3 首自选曲免费，购买全曲包后可从所有乐曲中选择。之前就在玩的玩家，可照常选择所有乐曲"],
 'zh-Hant': ["• 支援 Game Center 成就（遊戲中的全部 23 個成就）",
             "• 新增「全曲包」：3 首自選曲免費，購買全曲包後可從所有樂曲中選擇。之前就在玩的玩家，可照常選擇所有樂曲"],
 'th': ["• รองรับความสำเร็จของ Game Center (ความสำเร็จในเกมทั้ง 23 รายการ)",
        "• เพิ่ม “แพ็กเพลงทั้งหมด”: เพลงเลือก 3 เพลงเล่นฟรี และซื้อแพ็กเพื่อเลือกได้จากทุกเพลง ผู้ที่เล่นมาก่อนยังเลือกได้ทุกเพลงเหมือนเดิม"],
 'id': ["• Pencapaian Game Center (semua 23 pencapaian dalam game)",
        "• Baru: Paket Semua Lagu. Tiga lagu gratis, dan paket ini membuka pilihan dari semua lagu. Jika sudah bermain sebelumnya, semua lagu tetap tersedia"],
 'vi': ["• Hỗ trợ thành tích Game Center (toàn bộ 23 thành tích trong trò chơi)",
        "• Thêm “Gói toàn bộ bản nhạc”: 3 bài tự chọn miễn phí, mua gói để chọn trong tất cả bản nhạc. Nếu bạn đã chơi từ trước, mọi bản nhạc vẫn được chọn như cũ"],
}
out = {}
for loc, v in src.items():
  v = dict(v)
  old, new = DESC[loc]
  assert v['desc'].count(old) == 1, (loc, '説明文の差し替え先がない')
  v['desc'] = v['desc'].replace(old, new)
  w = v['whats'].split('\n')
  v['whats'] = '\n'.join(w[:2] + WHATS[loc] + w[2:])
  assert len(v['desc']) <= 4000 and len(v['whats']) <= 4000, (loc, len(v['desc']), len(v['whats']))
  out[loc] = v
(HERE / 'localizations-1.2.json').write_text(json.dumps(out, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
print('地域', len(out), '最長の説明文', max(len(v['desc']) for v in out.values()), '最長の新機能', max(len(v['whats']) for v in out.values()))
