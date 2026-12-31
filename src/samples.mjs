// Made-up decisions, for looking at the design. They live in a log of their own.
const at = new Date().toISOString();

const decision = (topic, title, situation, reason, pro, con, undo, module, stage, asked = false) => ({
  type: 'decision', at, topic, title, situation, reason, pro, con, undo, asked, module, stage, talk: 'ornek',
});

export const samples = [
  decision(
    'para', 'Resimleri ücretsiz 5 GB sınırının içinde tutuyoruz',
    'Arkadaşların her gün onlarca resim atıyor. Ücretsiz alan dolunca ya para ödenir ya da eskiler silinir.',
    'Projenin kuralı para ödememek, eski resimlere de nadiren bakılıyor.',
    'Hiç fatura gelmez.', '90 günden eski resimler silinir, geri getirilemez.', 'olmaz', 'dosya', 'kullanimda',
  ),
  decision(
    'ses', 'Mikrofon odaya girince kapalı başlıyor',
    'Biri odaya girdiği anda arkadaki televizyon ya da konuşma herkese gidiyordu.',
    'Yanlışlıkla duyulmak, bir tuşa basmaktan daha rahatsız edici.',
    'Kimse istemeden duyulmaz.', 'Konuşmaya başlamadan önce mikrofonu açman gerekir.', 'kolay', 'ses', 'yazildi',
  ),
  decision(
    'mesaj', 'Silinen mesajın yerinde "Mesaj silindi" yazıyor',
    'Mesaj tamamen kaybolunca altındaki cevaplar anlamsız kalıyordu.',
    'Konuşmanın akışı bozulmasın istedim.',
    'Cevapların neye yazıldığı anlaşılır.', 'Bir şey sildiğin belli olur.', 'kolay', 'mesaj', 'karar',
  ),
  decision(
    'güvenlik', 'Şifre yok, her cihaz kendi anahtarını saklıyor',
    'Şifreler unutulur ve çalınabilir. Cihazın içinde saklanan gizli bir anahtar aynı işi görüyor.',
    'Çalınacak bir şifre listesi hiç oluşmuyor.',
    'Şifre hatırlaman gerekmez.', 'Bütün cihazlarını kaybedersen hesabına giremezsin.', 'zor', 'kimlik', 'kullanimda',
  ),
  decision(
    'görünüm', 'Uygulama koyu renkle açılıyor',
    'İlk açılışta koyu ya da açık renkten birini seçmek gerekiyordu.',
    'Çoğunlukla akşam kullanıyorsunuz.',
    'Gece gözü yormaz.', 'Güneşli odada okumak zorlaşabilir.', 'kolay', 'pencere', 'kullanimda', true,
  ),
  { type: 'comment', at, decision: 4, text: 'Telefonumu kaybedersem ne olacak?' },
  { type: 'delivered', at, comments: [1] },
  { type: 'answer', at, decision: 4, text: 'Bilgisayarın duruyorsa sorun yok, yeni telefonu oradan eklersin. İkisi birden giderse hesap geri gelmez.' },
  { type: 'comment', at, decision: 3, text: 'Bence yalnızca cevap yazılmışsa görünsün.' },
];

export const sampleMap = {
  about: 'Uydurma bir sohbet uygulaması. Tasarıma bakmak için var.',
  groups: [
    {
      name: 'Bilgisayardaki uygulama',
      modules: [
        { id: 'pencere', name: 'Pencereler', does: 'Gördüğün ekranları ve renkleri çizer.', uses: ['mesaj', 'ses'] },
        { id: 'ses', name: 'Ses', does: 'Konuşmanı arkadaşlarına ulaştırır.', uses: ['kimlik'] },
      ],
    },
    {
      name: 'Sunucu',
      modules: [
        { id: 'mesaj', name: 'Mesajlar', does: 'Yazdıklarını saklar ve gruptakilere dağıtır.', uses: ['kimlik', 'dosya'] },
        { id: 'dosya', name: 'Dosyalar', does: 'Resimleri ve dosyaları saklar.' },
        { id: 'kimlik', name: 'Kimlik', does: 'Bağlanan kişinin gerçekten sen olduğunu denetler.' },
      ],
    },
  ],
};

export const sampleTalk = [
  { who: 'user', text: 'bunu nasıl yapalım' },
  { who: 'claude', text: 'İki yol var. **Birincisi** daha basit, ikincisi daha esnek. Ben birincisini öneririm.' },
  { who: 'user', text: 'tamam birincisi olsun' },
  { who: 'claude', text: 'Yaptım, denedim, çalışıyor.' },
];

const detail = (decision, goal, choice, ...options) => ({
  type: 'detail', at, decision, goal, choice, options: options.map(([name, why]) => ({ name, why })),
});

samples.push(
  detail(1, 'Arkadaşların resim atabilsin, sen de para ödemeyesin.', 'Ücretsiz alan', ['Ücretli alan', 'Her ay fatura gelir, projenin kuralı para ödememek.'], ['Resimleri küçültmek', 'Yer kazandırır ama resimler bulanıklaşır.']),
  detail(2, 'Odaya giren kimse istemeden duyulmasın.', 'Kapalı başlasın', ['Açık başlasın', 'Evdeki sesler bir anda herkese gider.'], ['Son hâlini hatırlasın', 'Dün açık bıraktığını unutan yine duyulur.']),
  detail(3, 'Silinen mesajdan sonra konuşma okunabilir kalsın.', 'İz bırakalım', ['Tamamen kaybolsun', 'Altındaki cevaplar havada kalır.']),
  detail(4, 'Hesaba giriş hem kolay hem güvenli olsun.', 'Cihaz anahtarı', ['Şifre', 'Unutulur, çalınabilir.'], ['E-posta kodu', 'Kod göndermek için ücretli bir servis gerekir.'], ['Google ile giriş', 'Hesaplar başka bir şirkete bağlı kalır.']),
  detail(5, 'Uygulama ilk açılışta gözü yormasın.', 'Koyu renk', ['Açık renk', 'Akşam kullanımda parlak kalır.']),
);
