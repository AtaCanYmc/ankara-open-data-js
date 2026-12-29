# Endpoint Referansı

## `api.ego` (`https://egocptsrvand.ego.gov.tr/` ve `https://www.ego.gov.tr/`)

- `getDurakOtobusleri(durakNo, requestOptions?)` — Bir duraktaki canlı otobüs ve varış süreleri
- `getHatDurakOtobusleri(hatKodu, durakNo, requestOptions?)` — Belirli hat + durak için canlı ETA
- `getHatOtobusleri(hatKodu, requestOptions?)` — Bir hattaki tüm aktif otobüslerin canlı GPS konum, hız ve trafik bilgileri (`toGeoJSON` uyumlu)
- `getHareketSaatleri(hatKodu, requestOptions?)` — Hat sefer/hareket bilgisi (`mblSrv14`)
- `getDurakGecisSaatleri(hatKodu, durakNo, requestOptions?)` — Belirli hat ve durak için planlanan geçiş saatleri (hafta içi / hafta sonu)
- `getHatGuzergahVeSaatler(hatKodu, requestOptions?)` — Hattın hafta içi/cumartesi/pazar hareket saatleri ve sıralı durak güzergahı
- `araHat(query?, requestOptions?)` — Hat kodu veya adına göre arama
- `araDurak(query, requestOptions?)` — Durak adı veya semtine göre arama (koordinatlı)
- `getYakinDuraklar(lat, lng, mesafeMetre?, requestOptions?)` — Konuma yakın EGO durakları ve metro istasyonları
- `getDuyurular(requestOptions?)` — Güncel EGO ulaşım duyuruları

## `api.aski` (`https://www.aski.gov.tr/`)

- `getBarajDolulukOzeti(requestOptions?)` — ASKİ resmi JSON servisinden aktif ve toplam baraj doluluk yüzdesi
- `getBarajlar(requestOptions?)` — Günlük baraj özeti, 10 barajın doluluk/hacim detayı ve aylık gelen su miktarları
- `getSuKesintileri(requestOptions?)` — Güncel su kesintisi ve arıza bildirimleri
- `getKioskNoktalari(ilce?, requestOptions?)` — 100+ ASKİ Sumatik/Kiosk noktası (koordinatlı, `toGeoJSON` uyumlu)

## `api.abb` (`https://www.ankara.bel.tr/`)

- `getHalFiyatlari(options?, requestOptions?)` — Ankara Toptancı Hal günlük meyve (`fruit`), sebze (`vegetable`), ithal (`imported`) ve balık (`fish`) fiyatları
- `getDuyurular(requestOptions?)` — Ankara Büyükşehir Belediyesi güncel duyuruları
- `getHaberler(requestOptions?)` — Ankara Büyükşehir Belediyesi güncel haberleri
- `getIhaleler(requestOptions?)` — Ankara Büyükşehir Belediyesi açık ihale ilanları
- `getEtkinlikler(requestOptions?)` — Ankara Büyükşehir Belediyesi kültür, sanat ve şehir etkinlikleri
