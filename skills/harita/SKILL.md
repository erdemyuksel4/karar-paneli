---
name: harita
description: Projenin mimari haritasını karar paneli için bir kez çıkarır ya da yeniler. Kullanıcı "haritayı çıkar", "haritayı yenile", "mimari haritası" dediğinde ya da panel istediğinde kullan.
---

# Mimari haritası

Karar paneli projeyi parçalarıyla gösterir. Haritayı sen bir kez yazarsın, panel dosyadan okur.

1. Önce hazır bilgiyi oku: `ARCHITECTURE.md`, `CLAUDE.md`, `AGENTS.md`, `README.md`, `docs/README.md`. Yetmezse klasör adlarına bak. Bütün kodu okuma.
2. Projeyi yaptığı işe göre parçalara ayır: küçük projede 2-5 bölge (`groups`) ve 6-16 modül, büyük projede gerektiği kadar; harita kendini sığdırır. Bölgeleri kullanıcının gördüğünden temele doğru sırala, harita onları bu sırayla gösterir. Bölge projenin neresi olduğunu söyler: "Arayüz: bilgisayar", "Sunucu", "Ortak temel" gibi. Projenin parçası olmayan yardımcı araçlar ayrı bir bölgeye girer. Klasör adı değil, kullanıcının tanıyacağı ad kullan ("services/stream" değil "Ekran yayını").
3. Haritayı geçici klasörde bir JSON dosyasına yaz:

```json
{
  "about": "Küçük bir arkadaş grubunun yazışıp konuştuğu uygulama.",
  "groups": [
    {
      "name": "Sunucu",
      "modules": [
        { "id": "mesaj", "name": "Mesajlar", "does": "Yazılanları saklar ve gruptakilere dağıtır.", "uses": ["kimlik"], "files": ["apps/server/src/durable"] },
        { "id": "kimlik", "name": "Kimlik", "does": "Bağlananın kim olduğunu denetler.", "files": ["apps/server/src/auth.ts"] }
      ]
    }
  ]
}
```

`about`: projenin ne olduğu, 1-2 kısa cümle, panelin en üstünde durur. `does`: projeyi hiç bilmeyen birinin anlayacağı 1-2 tam cümle, kullanıcının dilinde. `uses`: çalışmak için gerek duyduğu modüllerin id'leri, tahmin etme, koddan doğrula. Üç veya daha çok modülün kullandığı modül haritada "genel parça" olarak işaretlenir. `id`: yalnızca a-z, 0-9 ve -. Haritayı yenilerken aynı kalan modüllerin id'sini değiştirme, eski kararlar ona bağlı.

4. Proje klasöründeyken kaydet:

```bash
node "${CLAUDE_PLUGIN_ROOT}/src/cli.mjs" map < harita.json
```

5. Yeri belli olmayan kararları gör, sonra yerleştir. `stage` için tahmin etme, koda ya da ilerleme belgesine bak: `karar` (yapılmadı), `yazildi` (yayında değil), `kullanimda`.

```bash
node "${CLAUDE_PLUGIN_ROOT}/src/cli.mjs" unplaced
echo '[{"decision":1,"module":"mesaj","stage":"kullanimda"}]' | node "${CLAUDE_PLUGIN_ROOT}/src/cli.mjs" place
```

Haritayı sohbette tekrar etme. Kaç modül çıktığını ve panelin `/karar` ile açıldığını tek cümleyle söyle.
