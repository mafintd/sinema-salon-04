# 🎬 KADİFE SİNEMA — SALON 04

Retro Türk sinema salonu atmosferinde geçen, **3D 1. şahıs çok oyunculu** web watch-party ve mini oyun deneyimi.

## Özellikler
- **Fuaye & Büfe + SALON 04:** Afişli fuaye, otomatik açılan kadife salon kapıları, mısır makinesinin patladığı büfe, 40 eğimli kadife koltuk, yeşil **"ÇIKIŞ"** tabelaları, açılıp kapanan kırmızı kadife perdeler, film başlayınca kısılan duvar aplikleri ve toz zerrecikleri.
- **3D Perdede YouTube + Ortak Kuyruk + Ekran Paylaşımı:** Herkesin ekleyip kontrol edebildiği YouTube kuyruğu ve sesli WebRTC Ekran Paylaşımı.
- **Koltuğa Oturma & Sinema Modu:** İstediğin koltuğa `E` ile otur, sağdaki-soldaki arkadaşlarına bak, `C` ile perdeye odaklan.
- **Sosyal Etkileşimler:** Avatar özelleştirme, yazılı sohbet + kafa üstü balon + ekran altı sinema altyazısı, elde tutulan patlamış mısır kovası (yeme/fırlatma), gerçek zamanlı lazer pointer, alkış / gülme / "Şşşt!" / domates atma tepkileri ve isteğe bağlı tatlı NPC izleyiciler.
- **Mini Oyunlar:** Fuayede çalışan **Retro Atari Kabini (Mısır Yılanı & Bot/2P Pong)**, **Mısır Basketi + İsabet Sayacı**, **İnteraktif 4 Parçalı Jukebox** ve **Film Sonu Puanlama + Domates/Alkış Yağmuru**.

## Bilgisayarında Çalıştırma
Node.js kurulumu gerekmez!
1. Klasördeki **`baslat.bat`** dosyasına çift tıkla (veya terminalde `python -m http.server 8080` çalıştır).
2. Tarayıcıda `http://localhost:8080` açılır.

## Arkadaşlarınla Ücretsiz Online Yayınlama (1 Dakika)
Proje tamamen statik web dosyalarından oluşur (sunucu maliyeti **0 TL**, uyku modu yok):
- **Netlify Drop (En Hızlı):** [app.netlify.com/drop](https://app.netlify.com/drop) sayfasına tüm `sinema-salon-04` klasörünü sürükle-bırak. Sana anında `https://...netlify.app` linki verir!
- **Vercel / Cloudflare Pages / GitHub Pages:** Klasörü yükleyip doğrudan statik site olarak yayınlayabilirsin (build komutu gerekmez).
- Yayınladığın linkte **"Oda Kur"** seçip sağ üstteki **"🔗 Davet"** linkini arkadaşlarına atman yeterli!

## Kontroller
- `WASD` (+ `Shift` koş): Yürü
- `Fare`: Etrafa bak
- `E`: Koltuğa otur / Büfeden mısır doldur / Atari & Jukebox kullan
- `C`: Koltukta Sinema Modu aç/kapat
- `Space` / `E`: Koltuktan kalk
- `M`: Sinema Kumandası (YouTube, Kuyruk, Ekran Paylaşımı, Perde & Işıklar)
- `T` / `Enter`: Yazılı sohbet
- `1 / 2 / 3`: Patlamış Mısır / Lazer Pointer / Eller Boş
- `Sol Tık`: Mısır fırlat veya Lazer tut
- `Sağ Tık` / `Q`: Patlamış mısır ye
- `4 / 5 / 6 / 7`: Alkış / Gülme / Şşşt! / Domates At!
- `Tab`: Mini Oyun Skor Tablosu
