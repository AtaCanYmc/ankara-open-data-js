# CLI Kılavuzu

`ankara-cli`, EGO, ASKİ ve ABB servislerini terminalden sorgular.

## Kurulum

[Kaynaktan derledikten](index.md#kurulum) sonra depo dizininde komutu genel erişime açın:

```bash
npm link
ankara-cli --help
```

Bağlantı kurmak istemezseniz `ankara-cli` yerine `node dist/cli/index.js` yazın.

## Komutlar

| Komut | Gösterdiği veri | Varsayılan limit |
| :--- | :--- | ---: |
| `durak <durak_no>` | Duraktaki otobüsler ve varış süreleri | |
| `hat-ara [query]` | Kod veya ada göre EGO hatları | 15 |
| `durak-ara <query>` | Ad veya semte göre duraklar | 15 |
| `gecis-saatleri <hat_kodu> <durak_no>` | Hattın duraktan planlanan geçişleri | |
| `duyurular` | EGO duyuruları | 10 |
| `barajlar` | ASKİ baraj doluluk ve hacimleri | |
| `kesintiler` | ASKİ su kesintileri | |
| `kiosklar [ilce]` | Sumatik ve kiosk noktaları | 20 |
| `hal [tur]` | Toptancı Hal fiyatları | 25 |
| `ihaleler` | ABB ihale ilanları | 15 |
| `etkinlikler` | ABB etkinlikleri | 15 |
| `health` | Beş probun durumu ve gecikmesi | |

Limiti olan komutlar `-l, --limit <number>` kabul eder.

```bash
ankara-cli durak 10940
ankara-cli hat-ara 481
ankara-cli durak-ara KIZILAY --limit 10
ankara-cli gecis-saatleri 481 10940
ankara-cli kiosklar ÇANKAYA --limit 10
```

### `hal` seçenekleri

`tur` argümanı `vegetable` (varsayılan), `fruit`, `imported` veya `fish` olabilir. `-d, --date <DD.MM.YYYY>` geçmiş bir günü sorgular.

```bash
ankara-cli hal fruit --limit 3 --format csv
```

```text
urunAdi,urunTuru,birim,enDusukFiyat,enYuksekFiyat,tarih
Armut (Ankara),Meyve,kg,25,50,29.12.2026
Armut (Deveci),Meyve,kg,35,75,29.12.2026
Armut (Santamaria),Meyve,kg,30,75,29.12.2026
```

## Çıktı biçimleri

Tüm komutlar `-f, --format` seçeneğini destekler.

| Biçim | Kullanım |
| :--- | :--- |
| `table` | Terminalde okuma. Varsayılandır, sütunları özetler ve uzun değerleri kısaltır. |
| `json` | `jq` ve benzeri araçlara tüm alanlarla aktarım. |
| `csv` | Hesap tablosuna aktarım. |
| `ndjson` | Satır satır işleme ve günlük hatları. |

```bash
ankara-cli kiosklar ÇANKAYA --format csv > cankaya-sumatik.csv
ankara-cli --compact barajlar --format json | jq .toplamDolulukYuzde
```

`barajlar --format json` raporun tamamını, `csv` ve `ndjson` yalnızca baraj satırlarını yazar.

## Genel seçenekler

| Seçenek | Açıklama |
| :--- | :--- |
| `--timeout <ms>` | İstek süre sınırı. Verilmezse yalnızca `health` 10 saniye uygular. |
| `--compact` | JSON çıktısını tek satırda yazar. |
| `--pretty` | JSON çıktısını girintili yazar. Varsayılandır, `--compact` ile birlikte kullanılamaz. |
| `-V, --version` | Paket sürümünü yazar. |

## Çıkış kodları

| Kod | Anlam |
| :--- | :--- |
| `0` | Başarılı |
| `1` | Servis veya çalışma zamanı hatası. `health` tüm problar başarısızsa bu kodu verir. |
| `2` | `--limit`, `--timeout`, `--date` veya `tur` değeri geçersiz |

Eksik argüman ve bilinmeyen seçenek hataları da `1` ile çıkar.
