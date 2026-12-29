<p align="center">
  <a href="https://atacanymc.com.tr/ankara-open-data-js/">
    <img src="site/assets/og.png" alt="ankara-open-data-js: Ankara'nın on barajının doluluk çizimi" width="860" />
  </a>
</p>

# ankara-open-data-js

[![CI](https://github.com/AtaCanYmc/ankara-open-data-js/actions/workflows/ci.yml/badge.svg)](https://github.com/AtaCanYmc/ankara-open-data-js/actions/workflows/ci.yml)
[![Lisans](https://img.shields.io/badge/lisans-Apache--2.0-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/node-%3E%3D22.12-339933.svg)](https://nodejs.org)

Ankara'nın kamuya açık belediye servisleri için TypeScript istemcisi, terminal aracı ve MCP sunucusu. EGO otobüsleri, ASKİ barajları, su kesintileri, hal fiyatları ve ihaleler tek paketten sorgulanır. API anahtarı gerekmez.

[Web sitesi](https://atacanymc.com.tr/ankara-open-data-js/) | [Dokümantasyon](https://atacanymc.com.tr/ankara-open-data-js/docs/) | [English](README.en.md)

## Kurulum

Paket henüz npm'de yayımlanmadı. Kaynaktan derleyin:

```bash
git clone https://github.com/AtaCanYmc/ankara-open-data-js.git
cd ankara-open-data-js
npm install
npm run build
```

Ardından kendi projenizde `npm install /mutlak/yol/ankara-open-data-js` çalıştırın. Node.js 22.12 veya üzeri gerekir. Paket yalnızca ESM olarak dağıtılır, tip tanımları dahildir.

## Kullanım

### Kütüphane

```typescript
import { AnkaraAPI, toGeoJSON } from "ankara-open-data-js";

const api = new AnkaraAPI({ cache: true, retry: true, timeoutMs: 10_000 });

// Kızılay'a 500 metre mesafedeki duraklar, harita için GeoJSON
const duraklar = await api.ego.getYakinDuraklar(39.9208, 32.8541, 500);
const harita = toGeoJSON(duraklar);

// 10940 numaralı durağa yaklaşan otobüsler
const satirlar = await api.ego.getDurakOtobusleri("10940");
const yoldakiler = satirlar.filter((s) => s.arac_no && s.arac_no !== "-");

// Baraj doluluğu ve hal fiyatları
const barajlar = await api.aski.getBarajlar();
const sebzeler = await api.abb.getHalFiyatlari({ type: "vegetable" });
```

### CLI

```bash
node dist/cli/index.js hal vegetable --limit 4
```

```text
┌──────────────────────┬───────┬─────┬─────┬────────────┐
│ urun                 │ birim │ min │ max │ tarih      │
├──────────────────────┼───────┼─────┼─────┼────────────┤
│ Alabaş               │ kg    │ 25  │ 50  │ 29.12.2026 │
│ Bakla                │ kg    │ 90  │ 130 │ 29.12.2026 │
│ Balkabağı            │ kg    │ 10  │ 30  │ 29.12.2026 │
│ Balkabağı (Soyulmuş) │ kg    │ 45  │ 70  │ 29.12.2026 │
└──────────────────────┴───────┴─────┴─────┴────────────┘
```

Satır araları kısaltıldı. `npm link` sonrasında aynı komut `ankara-cli hal vegetable --limit 4` olur. Çıktı biçimleri: `table`, `json`, `csv`, `ndjson`. Tüm komutlar [CLI kılavuzundadır](docs/CLI.md).

### MCP sunucusu

Claude Desktop, Cursor ve diğer MCP istemcilerinin yapılandırmasına ekleyin:

```json
{
  "mcpServers": {
    "ankara-open-data": {
      "command": "node",
      "args": ["/mutlak/yol/ankara-open-data-js/dist/mcp/index.js"]
    }
  }
}
```

## Servisler

| Ad alanı | Kapsam | Kaynak | Metot |
| :--- | :--- | :--- | ---: |
| `api.ego` | Varış süreleri, otobüs konumları, hatlar, duraklar, geçiş saatleri, duyurular | `egocptsrvand.ego.gov.tr`, `www.ego.gov.tr` | 10 |
| `api.aski` | Baraj doluluğu, su kesintileri, Sumatik ve kiosk noktaları | `www.aski.gov.tr` | 4 |
| `api.abb` | Hal fiyatları, duyurular, haberler, ihaleler, etkinlikler | `www.ankara.bel.tr` | 5 |

Tüm imzalar ve upstream adresleri [uç nokta referansındadır](docs/ENDPOINTS.md).

> [!NOTE]
> Ankara Büyükşehir Belediyesi'nin herkese açık bir CKAN portalı yoktur. ASKİ ve ABB metotlarının çoğu HTML sayfalarını ayrıştırır ve sayfa yapısı değişirse etkilenir. Kaynaklar CORS başlığı döndürmediği için metotlar sunucu tarafında çağrılmalıdır.

## Mimari

Üç arayüz aynı istemciyi kullanır. Önbellek, yeniden deneme, süre sınırı ve doğrulama tüm kaynaklarda aynı biçimde çalışır.

```mermaid
flowchart LR
    App["Uygulamanız"] --> API["AnkaraAPI"]
    MCP["ankara-mcp"] --> API
    CLI["ankara-cli"] --> Client["AnkaraClient"]
    API --> Client
    Client --> Core["Önbellek, yeniden deneme, süre sınırı, doğrulama"]
    Core --> EGO["EGO: JSON ve HTML"]
    Core --> ASKI["ASKİ: HTML ve JSON"]
    Core --> ABB["ABB: HTML"]
```

## Dokümantasyon

| Belge | İçerik |
| :--- | :--- |
| [Başlangıç](docs/index.md) | Kurulum, ilk istek ve arayüz seçimi |
| [Kod örnekleri](docs/EXAMPLES.md) | Varış süreleri, GeoJSON, iptal, sağlık kontrolü, mock test |
| [Yapılandırma](docs/CONFIGURATION.md) | İstemci seçenekleri, önbellek, yeniden deneme, hata sınıfları |
| [CLI](docs/CLI.md) ve [MCP](docs/MCP.md) | Komutlar, araçlar, sınırlar |
| [Sorun giderme](docs/TROUBLESHOOTING.md) | Bilinen sorunlar ve çözümleri |
| [Yol haritası](ROADMAP.md) ve [değişiklik günlüğü](CHANGELOG.md) | Planlanan ve tamamlanan işler |

## Geliştirme

```bash
make check         # derleme, tip denetimi, lint ve çevrimdışı testler
npm run test:live  # canlı EGO, ASKİ ve ABB servislerine karşı testler
```

Katkı kuralları [CONTRIBUTING.md](CONTRIBUTING.md), güvenlik bildirimi [SECURITY.md](SECURITY.md), test yapısı [tests/README.md](tests/README.md) dosyasındadır.

## Lisans

[Apache-2.0](LICENSE). Ankara Büyükşehir Belediyesi, EGO ve ASKİ ile resmi bağlantısı bulunmayan bağımsız bir projedir.
