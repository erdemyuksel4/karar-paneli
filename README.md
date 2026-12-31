# karar-paneli

Claude Code'un senin adına verdiği kararları kaydeden ve gösteren eklenti.

1. Claude dosya değiştirdiği bir işi sabit bir formatla (`kayit` bloğu) bitirir. Bu blok sohbette görünmez.
2. Betik bloğu okur ve kaydeder. Eksik varsa Claude'dan bir kez ister.
3. Panel projenin mimari haritasını gösterir: bölgeler (arayüz, sunucu gibi) projeye bağlı bir ağaç olarak durur, birine basınca içindeki parçalar aynı görünümle açılır. Turuncu sayı seni bekleyen kararlardır. Bir parçaya basınca ne yaptığını ve orada alınan kararları, bir karara basınca raporunu görürsün: hedefi, seçenekleri, neden bunun seçildiği, avantajı ve dezavantajı.
4. Karar sayfasındaki hazır sorular hemen sohbete gider, Claude orada cevaplar. "Kendim yazayım" kararı mesaj kutuna koyar, altına yazıp gönderirsin. Tarayıcıdaki panelde yazdığın ise sonraki mesajınla iletilir.

Haritayı çıkarmak dışında betikler yapay zekâ kullanmaz ve internete bağlanmaz.

## Kurulum

Claude Code ve Node.js 20 veya üstü gerekir.

Terminalde:

```text
claude plugin marketplace add erdemyuksel4/karar-paneli
claude plugin install karar-paneli@karar-paneli
```

Claude masaüstü uygulamasında: mesaj kutusunun yanındaki + düğmesi, Plugins, Add marketplace. Oraya `erdemyuksel4/karar-paneli` yaz, sonra Add plugin de.

Kurduktan sonra yeni bir oturum aç.

Bir kez kurulur, bütün projelerde çalışır; projeye dosya eklemez. Her projenin haritası ve kararları ayrıdır.
Yeni bir projede `/karar` yaz ve "Haritayı çıkar"a bas: Claude projeyi bir kez okuyup haritayı yazar. Proje değişince "haritayı yenile" demen yeter.

Panel iki yerde açılır:

- Claude'un içinde, sohbetin yanında "Karar" adıyla: bakılacak karar varsa kendiliğinden, ya da `/karar` yazınca. `/karar örnek` tasarımı uydurma kararlarla gösterir.
- Tarayıcıda: Windows'ta `Kararlar.cmd`, diğerlerinde `node panel/server.mjs --ac`. Adres: http://localhost:4178

Açık panel kendini yeniler: aynı projedeki başka bir oturum karar eklese de birkaç saniye içinde görünür.

## Bilmen gerekenler

- Kayıtlar eklentide değil, kullanıcı klasöründeki `.karar-paneli` içinde durur. Eklentiyi paylaşınca kararların gitmez.
- Her kararla birlikte son birkaç mesajınız `.karar-paneli/konusmalar` içine kopyalanır. Komut ve kod çıktıları kopyalanmaz.
- Bir projede istemiyorsan tarayıcıdaki panelde "Bütün kararlar" altında projeyi seçip "Bu projede kapat" de.
- Betik kaydın biçimini denetler, doğruluğunu değil. `karar yok` denen işleri "Yapılan işler" altında görürsün.
- Testler: `node --test` ve `claude plugin test .`

## Lisans

MIT, `LICENSE` dosyasına bak.
