# Uç Nokta Referansı

`AnkaraAPI` 3 ad alanında 19 metot sunar. Tüm metotlar son argüman olarak [`RequestOptions`](CONFIGURATION.md#istek-seçenekleri) kabul eder.

## `api.ego`

Adresi `hibrit/` veya `mblSrv14/` ile başlayan uçlar `https://egocptsrvand.ego.gov.tr/` altındadır.

| Metot | Upstream uç | Açıklama |
| :--- | :--- | :--- |
| `getDurakOtobusleri(durakNo, requestOptions?)` | `mblSrv14/service.asp?FNC=Otobusler` | Duraktan geçen hatlar, yaklaşan otobüsler ve varış süreleri. |
| `getHatDurakOtobusleri(hatKodu, durakNo, requestOptions?)` | `mblSrv14/service.asp?FNC=Otobus` | Tek hat ve durak için varış bilgisi. |
| `getHatOtobusleri(hatKodu, requestOptions?)` | `mblSrv14/service.asp?FNC=Otobus` | Hattaki aktif otobüslerin konumu, hızı ve yönü. |
| `getHareketSaatleri(hatKodu, requestOptions?)` | `mblSrv14/service.asp?FNC=HareketSaatleri` | Mobil servisin hat hareket bilgisi. |
| `getDurakGecisSaatleri(hatKodu, durakNo, requestOptions?)` | `hibrit/action.asp?FNC=DuraktanGecisSaatleri` | Hattın duraktan planlanan geçiş saatleri. |
| `getHatGuzergahVeSaatler(hatKodu, requestOptions?)` | `https://www.ego.gov.tr/tr/hareketsaatleri` (HTML) | Hafta içi, cumartesi ve pazar saatleri ile sıralı durak listesi. |
| `araHat(query?, requestOptions?)` | `hibrit/action.asp?FNC=HatAra` | Hat koduna veya adına göre arama. Boş sorgu tüm hatları döndürür. |
| `araDurak(query, requestOptions?)` | `hibrit/action.asp?FNC=Duraklar` | Durak adına veya semte göre arama. |
| `getYakinDuraklar(lat, lng, mesafeMetre?, requestOptions?)` | `hibrit/action.asp?FNC=YakinDuraklar` | Konuma yakın duraklar ve metro istasyonları. Varsayılan yarıçap 500 metredir. |
| `getDuyurular(requestOptions?)` | `hibrit/action.asp?FNC=Duyurular` | Güncel EGO ulaşım duyuruları. |

`getDurakOtobusleri` ve `getHatOtobusleri` yanıtında araç taşımayan satırlar da bulunur. Bu satırlarda `arac_no` değeri `"-"` olur ve `sure` alanı "Bugün İçin Son Hareket Saati" gibi bir bilgi metni taşır. Yalnızca yoldaki otobüsler için [bu süzgeci](EXAMPLES.md#duraktaki-otobüsler) kullanın.

EGO `lat` ve `lng` değerlerini metin olarak döndürür. `toGeoJSON` bunları sayıya çevirir ve koordinatsız satırları atlar.

## `api.aski`

Tüm uçlar `https://www.aski.gov.tr/` altındadır.

| Metot | Upstream uç | Açıklama |
| :--- | :--- | :--- |
| `getBarajDolulukOzeti(requestOptions?)` | `POST TR/Default.aspx/Counter1` (JSON) | Aktif ve toplam doluluk yüzdesi. |
| `getBarajlar(requestOptions?)` | `TR/Baraj.aspx` (HTML) | Günlük rapor, 10 barajın hacim ve doluluğu, aylık gelen su. |
| `getSuKesintileri(requestOptions?)` | `TR/Kesinti.aspx` (HTML) | Güncel kesinti ve arıza bildirimleri. Kesinti yoksa boş dizi döner. |
| `getKioskNoktalari(ilce?, requestOptions?)` | `tr/KioksNoktalar.aspx` (HTML) | Sumatik ve kiosk noktalarının adres ve koordinatları. |

`getBarajDolulukOzeti` yanıtı çözümleyemezse yüzdeleri `0` döndürür. Değeri kullanmadan önce `success` alanını denetleyin.

## `api.abb`

Tüm uçlar `https://www.ankara.bel.tr/` altındadır ve HTML döndürür.

| Metot | Upstream uç | Açıklama |
| :--- | :--- | :--- |
| `getHalFiyatlari(options?, requestOptions?)` | `POST hal-fiyatlari` | Toptancı Hal'in günlük en düşük ve en yüksek fiyatları. |
| `getDuyurular(requestOptions?)` | `duyurular` | Belediye duyuruları. |
| `getHaberler(requestOptions?)` | `haberler` | Belediye haberleri. |
| `getIhaleler(requestOptions?)` | `ihaleler` | İhale ilanları, tarihleri ve kayıt numaraları. |
| `getEtkinlikler(requestOptions?)` | `etkinlikler` | Kültür, sanat ve şehir etkinlikleri. |

`getHalFiyatlari` seçenekleri:

| Alan | Varsayılan | Değerler |
| :--- | :--- | :--- |
| `type` | `"vegetable"` | `"vegetable"` sebze, `"fruit"` meyve, `"imported"` ithal, `"fish"` balık |
| `date` | Türkiye saatiyle bugün | `DD.MM.YYYY`, örneğin `"29.12.2026"` |

Duyuru, haber, ihale ve etkinlik metotları ilgili sayfanın ilk görünümünü okur, sonraki sayfalara geçmez. Etkinlik listesi geçmiş tarihli kayıtlar içerebilir.

## Veri kaynakları

- Ankara Büyükşehir Belediyesi'nin herkese açık bir CKAN portalı yoktur. `seffaf.ankara.bel.tr` harita servisi kimlik doğrulama ister ve bu pakette kullanılmaz.
- Kurumlar bu uçlar için bir sürüm veya süreklilik taahhüdü yayımlamaz. Üretimde [doğrulayıcı](CONFIGURATION.md#hata-yönetimi) ve [sağlık kontrolü](EXAMPLES.md#sağlık-kontrolü) kullanın.
- Kaynaklar CORS başlığı döndürmez. Metotları tarayıcıdan değil, sunucu tarafından çağırın.
