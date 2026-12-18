/**
 * Checked translations of the app's most visible short labels (tabs, headers, main buttons).
 * Machine translation gets these wrong without context ("Rematch" → "Réglage"), so these win
 * over src/i18n/<code>.json. Hausa, Yoruba, Igbo, Amharic and Zulu use the machine's for now.
 */
const ORDER = ['fr', 'es', 'pt', 'ar', 'sw', 'hi', 'ur', 'bn', 'id', 'ms', 'tl', 'vi', 'th', 'zh', 'ja', 'ko', 'tr', 'ru', 'uk', 'de', 'it', 'nl', 'pl', 'fa'] as const;

// prettier-ignore
const LABELS: Record<string, string[]> = {
  'Live': ['Live', 'En vivo', 'Ao vivo', 'مباشر', 'Mubashara', 'लाइव', 'لائیو', 'লাইভ', 'Live', 'Langsung', 'Live', 'Trực tiếp', 'ไลฟ์', '直播', 'ライブ', '라이브', 'Canlı', 'Эфиры', 'Ефіри', 'Live', 'Live', 'Live', 'Na żywo', 'زنده'],
  'Go live': ['Passer en live', 'Transmitir en vivo', 'Fazer live', 'ابدأ البث', 'Anza mubashara', 'लाइव जाएं', 'لائیو جائیں', 'লাইভে যান', 'Mulai live', 'Mula siaran langsung', 'Mag-live', 'Phát trực tiếp', 'เริ่มไลฟ์', '开播', 'ライブ配信する', '라이브 시작', 'Canlı yayın aç', 'Начать эфир', 'Почати ефір', 'Live gehen', 'Vai in live', 'Live gaan', 'Rozpocznij transmisję', 'پخش زنده'],
  'Discover': ['Découvrir', 'Descubrir', 'Descobrir', 'اكتشف', 'Gundua', 'खोजें', 'دریافت کریں', 'আবিষ্কার', 'Jelajahi', 'Teroka', 'Tuklasin', 'Khám phá', 'ค้นพบ', '发现', '見つける', '탐색', 'Keşfet', 'Знакомства', 'Знайомства', 'Entdecken', 'Scopri', 'Ontdekken', 'Odkrywaj', 'کاوش'],
  'Games': ['Jeux', 'Juegos', 'Jogos', 'ألعاب', 'Michezo', 'गेम्स', 'گیمز', 'গেম', 'Game', 'Permainan', 'Mga laro', 'Trò chơi', 'เกม', '游戏', 'ゲーム', '게임', 'Oyunlar', 'Игры', 'Ігри', 'Spiele', 'Giochi', 'Games', 'Gry', 'بازی‌ها'],
  'Events': ['Événements', 'Eventos', 'Eventos', 'الفعاليات', 'Matukio', 'इवेंट्स', 'ایونٹس', 'ইভেন্ট', 'Acara', 'Acara', 'Mga event', 'Sự kiện', 'อีเวนต์', '活动', 'イベント', '이벤트', 'Etkinlikler', 'События', 'Події', 'Events', 'Eventi', 'Evenementen', 'Wydarzenia', 'رویدادها'],
  'Houses': ['Maisons', 'Casas', 'Casas', 'البيوت', 'Nyumba', 'हाउस', 'ہاؤس', 'হাউস', 'House', 'Rumah', 'Mga House', 'Nhà', 'บ้าน', '小屋', 'ハウス', '하우스', 'Evler', 'Дома', 'Будинки', 'Houses', 'Case', 'Huizen', 'Domy', 'خانه‌ها'],
  'Moments': ['Moments', 'Momentos', 'Momentos', 'لحظات', 'Nyakati', 'मोमेंट्स', 'لمحات', 'মুহূর্ত', 'Momen', 'Detik', 'Mga sandali', 'Khoảnh khắc', 'โมเมนต์', '动态', 'モーメント', '모먼트', 'Anlar', 'Моменты', 'Моменти', 'Momente', 'Momenti', 'Momenten', 'Chwile', 'لحظه‌ها'],
  'Wallet': ['Portefeuille', 'Billetera', 'Carteira', 'المحفظة', 'Pochi', 'वॉलेट', 'والیٹ', 'ওয়ালেট', 'Dompet', 'Dompet', 'Wallet', 'Ví', 'กระเป๋าเงิน', '钱包', 'ウォレット', '지갑', 'Cüzdan', 'Кошелёк', 'Гаманець', 'Wallet', 'Portafoglio', 'Portemonnee', 'Portfel', 'کیف پول'],
  'Coins': ['Pièces', 'Monedas', 'Moedas', 'العملات', 'Sarafu', 'कॉइन', 'کوائنز', 'কয়েন', 'Koin', 'Syiling', 'Coins', 'Xu', 'เหรียญ', '金币', 'コイン', '코인', 'Jeton', 'Монеты', 'Монети', 'Münzen', 'Monete', 'Munten', 'Monety', 'سکه‌ها'],
  'Gold': ['Or', 'Oro', 'Ouro', 'الذهب', 'Dhahabu', 'गोल्ड', 'گولڈ', 'গোল্ড', 'Emas', 'Emas', 'Gold', 'Vàng', 'โกลด์', '金豆', 'ゴールド', '골드', 'Altın', 'Золото', 'Золото', 'Gold', 'Oro', 'Goud', 'Złoto', 'طلا'],
  'Top up': ['Recharger', 'Recargar', 'Recarregar', 'اشحن', 'Ongeza salio', 'रिचार्ज करें', 'ری چارج کریں', 'রিচার্জ', 'Isi ulang', 'Tambah nilai', 'Mag-top up', 'Nạp', 'เติมเงิน', '充值', 'チャージ', '충전', 'Yükle', 'Пополнить', 'Поповнити', 'Aufladen', 'Ricarica', 'Opwaarderen', 'Doładuj', 'شارژ'],
  'Cash out': ['Retirer', 'Retirar', 'Sacar', 'سحب', 'Toa pesa', 'पैसे निकालें', 'رقم نکالیں', 'টাকা তুলুন', 'Tarik dana', 'Keluarkan wang', 'I-cash out', 'Rút tiền', 'ถอนเงิน', '提现', '換金', '출금', 'Para çek', 'Вывести', 'Вивести', 'Auszahlen', 'Preleva', 'Uitbetalen', 'Wypłać', 'برداشت'],
  'Notifications': ['Notifications', 'Notificaciones', 'Notificações', 'الإشعارات', 'Arifa', 'सूचनाएं', 'اطلاعات', 'বিজ্ঞপ্তি', 'Notifikasi', 'Pemberitahuan', 'Mga notification', 'Thông báo', 'การแจ้งเตือน', '通知', 'お知らせ', '알림', 'Bildirimler', 'Уведомления', 'Сповіщення', 'Mitteilungen', 'Notifiche', 'Meldingen', 'Powiadomienia', 'اعلان‌ها'],
  'Messages': ['Messages', 'Mensajes', 'Mensagens', 'الرسائل', 'Ujumbe', 'संदेश', 'پیغامات', 'মেসেজ', 'Pesan', 'Mesej', 'Mga mensahe', 'Tin nhắn', 'ข้อความ', '消息', 'メッセージ', '메시지', 'Mesajlar', 'Сообщения', 'Повідомлення', 'Nachrichten', 'Messaggi', 'Berichten', 'Wiadomości', 'پیام‌ها'],
  'Settings': ['Paramètres', 'Ajustes', 'Configurações', 'الإعدادات', 'Mipangilio', 'सेटिंग्स', 'ترتیبات', 'সেটিংস', 'Pengaturan', 'Tetapan', 'Mga setting', 'Cài đặt', 'การตั้งค่า', '设置', '設定', '설정', 'Ayarlar', 'Настройки', 'Налаштування', 'Einstellungen', 'Impostazioni', 'Instellingen', 'Ustawienia', 'تنظیمات'],
  'Appearance': ['Apparence', 'Apariencia', 'Aparência', 'المظهر', 'Mwonekano', 'रूप', 'ظاہری شکل', 'চেহারা', 'Tampilan', 'Penampilan', 'Itsura', 'Giao diện', 'ธีม', '外观', '外観', '화면 모드', 'Görünüm', 'Оформление', 'Вигляд', 'Darstellung', 'Aspetto', 'Weergave', 'Wygląd', 'ظاهر'],
  'Language': ['Langue', 'Idioma', 'Idioma', 'اللغة', 'Lugha', 'भाषा', 'زبان', 'ভাষা', 'Bahasa', 'Bahasa', 'Wika', 'Ngôn ngữ', 'ภาษา', '语言', '言語', '언어', 'Dil', 'Язык', 'Мова', 'Sprache', 'Lingua', 'Taal', 'Język', 'زبان'],
  'Phone language': ['Langue du téléphone', 'Idioma del teléfono', 'Idioma do telefone', 'لغة الهاتف', 'Lugha ya simu', 'फ़ोन की भाषा', 'فون کی زبان', 'ফোনের ভাষা', 'Bahasa ponsel', 'Bahasa telefon', 'Wika ng phone', 'Ngôn ngữ điện thoại', 'ภาษาของโทรศัพท์', '手机语言', '端末の言語', '휴대폰 언어', 'Telefon dili', 'Язык телефона', 'Мова телефона', 'Telefonsprache', 'Lingua del telefono', 'Taal van telefoon', 'Język telefonu', 'زبان گوشی'],
  'Followers': ['Abonnés', 'Seguidores', 'Seguidores', 'المتابِعون', 'Wafuasi', 'फ़ॉलोअर्स', 'فالوورز', 'ফলোয়ার', 'Pengikut', 'Pengikut', 'Mga follower', 'Người theo dõi', 'ผู้ติดตาม', '粉丝', 'フォロワー', '팔로워', 'Takipçiler', 'Подписчики', 'Підписники', 'Follower', 'Follower', 'Volgers', 'Obserwujący', 'دنبال‌کننده‌ها'],
  'Following': ['Abonnements', 'Siguiendo', 'Seguindo', 'يتابع', 'Unaowafuata', 'फ़ॉलोइंग', 'فالوئنگ', 'ফলোয়িং', 'Mengikuti', 'Mengikuti', 'Sinusundan', 'Đang theo dõi', 'กำลังติดตาม', '关注', 'フォロー中', '팔로잉', 'Takip edilen', 'Подписки', 'Підписки', 'Folge ich', 'Seguiti', 'Volgend', 'Obserwowani', 'دنبال‌شده‌ها'],
  'Follow': ['Suivre', 'Seguir', 'Seguir', 'متابعة', 'Fuata', 'फ़ॉलो करें', 'فالو کریں', 'ফলো', 'Ikuti', 'Ikut', 'I-follow', 'Theo dõi', 'ติดตาม', '关注', 'フォロー', '팔로우', 'Takip et', 'Подписаться', 'Підписатися', 'Folgen', 'Segui', 'Volgen', 'Obserwuj', 'دنبال کردن'],
  'Rematch': ['Revanche', 'Revancha', 'Revanche', 'إعادة المباراة', 'Marudiano', 'दोबारा मैच', 'دوبارہ مقابلہ', 'আবার ম্যাচ', 'Tanding ulang', 'Perlawanan semula', 'Rematch', 'Đấu lại', 'แข่งใหม่', '再来一局', '再戦', '재대결', 'Rövanş', 'Реванш', 'Реванш', 'Revanche', 'Rivincita', 'Revanche', 'Rewanż', 'بازی برگشت'],
  'Play again': ['Rejouer', 'Jugar de nuevo', 'Jogar de novo', 'العب مجددًا', 'Cheza tena', 'फिर से खेलें', 'دوبارہ کھیلیں', 'আবার খেলুন', 'Main lagi', 'Main lagi', 'Maglaro ulit', 'Chơi lại', 'เล่นอีกครั้ง', '再玩一次', 'もう一度遊ぶ', '다시 하기', 'Tekrar oyna', 'Играть снова', 'Грати знову', 'Nochmal spielen', 'Gioca ancora', 'Opnieuw spelen', 'Zagraj ponownie', 'دوباره بازی کن'],
  'Your turn': ['À vous', 'Tu turno', 'Sua vez', 'دورك', 'Zamu yako', 'आपकी बारी', 'آپ کی باری', 'আপনার পালা', 'Giliranmu', 'Giliran anda', 'Ikaw na', 'Đến lượt bạn', 'ตาคุณ', '轮到你了', 'あなたの番', '당신 차례', 'Sıra sende', 'Ваш ход', 'Ваш хід', 'Du bist dran', 'Tocca a te', 'Jouw beurt', 'Twój ruch', 'نوبت شماست'],
  'Send a gift': ['Envoyer un cadeau', 'Enviar un regalo', 'Enviar um presente', 'أرسل هدية', 'Tuma zawadi', 'गिफ़्ट भेजें', 'تحفہ بھیجیں', 'উপহার পাঠান', 'Kirim hadiah', 'Hantar hadiah', 'Magpadala ng regalo', 'Gửi quà', 'ส่งของขวัญ', '送礼物', 'ギフトを贈る', '선물 보내기', 'Hediye gönder', 'Отправить подарок', 'Надіслати подарунок', 'Geschenk senden', 'Invia un regalo', 'Cadeau sturen', 'Wyślij prezent', 'ارسال هدیه'],
  'Done': ['OK', 'Listo', 'Concluído', 'تم', 'Sawa', 'हो गया', 'ہو گیا', 'সম্পন্ন', 'Selesai', 'Selesai', 'Tapos na', 'Xong', 'เสร็จ', '完成', '完了', '완료', 'Tamam', 'Готово', 'Готово', 'Fertig', 'Fine', 'Klaar', 'Gotowe', 'تمام'],
  'Back': ['Retour', 'Atrás', 'Voltar', 'رجوع', 'Rudi', 'वापस', 'واپس', 'ফিরে যান', 'Kembali', 'Kembali', 'Bumalik', 'Quay lại', 'กลับ', '返回', '戻る', '뒤로', 'Geri', 'Назад', 'Назад', 'Zurück', 'Indietro', 'Terug', 'Wstecz', 'بازگشت'],
  'More': ['Plus', 'Más', 'Mais', 'المزيد', 'Zaidi', 'और', 'مزید', 'আরও', 'Lainnya', 'Lagi', 'Higit pa', 'Thêm', 'เพิ่มเติม', '更多', 'その他', '더보기', 'Daha fazla', 'Ещё', 'Ще', 'Mehr', 'Altro', 'Meer', 'Więcej', 'بیشتر'],
  'Not now': ['Plus tard', 'Ahora no', 'Agora não', 'ليس الآن', 'Si sasa', 'अभी नहीं', 'ابھی نہیں', 'এখন না', 'Nanti saja', 'Bukan sekarang', 'Hindi muna', 'Để sau', 'ไว้ทีหลัง', '以后再说', '後で', '나중에', 'Şimdi değil', 'Не сейчас', 'Не зараз', 'Nicht jetzt', 'Non ora', 'Niet nu', 'Nie teraz', 'الان نه'],
  'Sign up': ['S’inscrire', 'Registrarse', 'Cadastrar-se', 'إنشاء حساب', 'Jisajili', 'साइन अप करें', 'سائن اپ کریں', 'সাইন আপ', 'Daftar', 'Daftar', 'Mag-sign up', 'Đăng ký', 'สมัคร', '注册', '登録', '가입하기', 'Kaydol', 'Регистрация', 'Реєстрація', 'Registrieren', 'Iscriviti', 'Aanmelden', 'Zarejestruj się', 'ثبت‌نام'],
  'Log in': ['Se connecter', 'Iniciar sesión', 'Entrar', 'تسجيل الدخول', 'Ingia', 'लॉग इन करें', 'لاگ ان کریں', 'লগ ইন', 'Masuk', 'Log masuk', 'Mag-log in', 'Đăng nhập', 'เข้าสู่ระบบ', '登录', 'ログイン', '로그인', 'Giriş yap', 'Войти', 'Увійти', 'Anmelden', 'Accedi', 'Inloggen', 'Zaloguj się', 'ورود'],
  'Log out': ['Se déconnecter', 'Cerrar sesión', 'Sair', 'تسجيل الخروج', 'Toka', 'लॉग आउट करें', 'لاگ آؤٹ کریں', 'লগ আউট', 'Keluar', 'Log keluar', 'Mag-log out', 'Đăng xuất', 'ออกจากระบบ', '退出登录', 'ログアウト', '로그아웃', 'Çıkış yap', 'Выйти', 'Вийти', 'Abmelden', 'Esci', 'Uitloggen', 'Wyloguj się', 'خروج'],
  'Pool': ['Billard', 'Billar', 'Sinuca', 'بلياردو', 'Pool', 'पूल', 'پول', 'পুল', 'Biliar', 'Biliard', 'Bilyar', 'Bi-a', 'พูล', '台球', 'ビリヤード', '당구', 'Bilardo', 'Бильярд', 'Більярд', 'Billard', 'Biliardo', 'Pool', 'Bilard', 'بیلیارد'],
};

/** The glossary for one language, English → translation. */
export function glossaryFor(code: string): Record<string, string> {
  const i = (ORDER as readonly string[]).indexOf(code);
  if (i < 0) return {};
  const out: Record<string, string> = {};
  for (const [en, list] of Object.entries(LABELS)) if (list[i]) out[en] = list[i]!;
  return out;
}

/** For the self-check in scripts: every row has one entry per language. */
export const glossaryRows = () => Object.entries(LABELS).map(([en, list]) => ({ en, count: list.length, expected: ORDER.length }));
