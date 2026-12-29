<p align="center">
  <img src="assets/logo.svg" alt="ankara-open-data-js logo" width="160" height="160" />
</p>

# ankara-open-data-js

Ankara Büyükşehir Belediyesi (ABB), EGO ve ASKİ canlı kamu veri servisleri (`egocptsrvand.ego.gov.tr`, `ego.gov.tr`, `aski.gov.tr`, `ankara.bel.tr`) için TypeScript ve JavaScript istemci kütüphanesi, terminal CLI aracı ve Model Context Protocol (MCP) sunucusu.

[![CI](https://github.com/AtaCanYmc/ankara-open-data-js/actions/workflows/ci.yml/badge.svg)](https://github.com/AtaCanYmc/ankara-open-data-js/actions/workflows/ci.yml)
[![Pages Deployment](https://github.com/AtaCanYmc/ankara-open-data-js/actions/workflows/pages.yml/badge.svg)](https://github.com/AtaCanYmc/ankara-open-data-js/actions/workflows/pages.yml)
[![License](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)
[![Node Version](https://img.shields.io/badge/Node-%3E%3D22.12.0-339933.svg)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6.svg)](https://www.typescriptlang.org/)

[Türkçe](README.md) | [English](README.en.md) | [Canlı Tanıtım ve Dokümantasyon](https://atacanymc.github.io/ankara-open-data-js/)

> **Veri Kaynağı Notu:** Ankara Büyükşehir Belediyesi'nin kamuya açık bir CKAN v3 portalı bulunmamaktadır (`seffaf.ankara.bel.tr` harita arka ucu kimlik doğrulama gerektirir). Bu kütüphane, EGO, ASKİ ve ABB'nin kamuya açık canlı JSON ve web veri kaynaklarını (toplam 19 metot) tip güvenli ve kararlı bir katmanla sunar.

---

## Bir Bakışta

| Bileşen | Giriş Noktası | Kapsam |
| :--- | :--- | :--- |
| Kütüphane | `import { AnkaraAPI } from "ankara-open-data-js"` | `api.ego` (10 ulaşım metodu: durak ETA, canlı hat otobüs GPS, durak geçiş saatleri, güzergah & hareket saatleri, hat/durak arama, yakın duraklar, duyurular), `api.aski` (4 su/altyapı metodu: baraj doluluk özeti, 10 baraj detayı, su kesintileri, 100+ Sumatik/Kiosk konumu), `api.abb` (5 belediye metodu: hal fiyatları, duyurular, haberler, ihaleler, etkinlikler), önbellek, retry, zaman aşımı, şema doğrulama, sağlık kontrolü ve GeoJSON. |
| CLI | `ankara-cli` | `durak`, `hat-ara`, `durak-ara`, `gecis-saatleri`, `duyurular`, `barajlar`, `kesintiler`, `kiosklar`, `hal`, `ihaleler`, `etkinlikler` ve `health` komutları; tablo, JSON, CSV ve NDJSON çıktısı. |
| MCP Sunucusu | `ankara-mcp` | `find_nearby_stops`, `get_stop_arrivals`, `get_dam_levels`, `get_market_prices`, `list_endpoints` ve `call_endpoint` araçları. |

## Hızlı Başlangıç

```typescript
import { AnkaraAPI, checkApiHealth, toGeoJSON } from "ankara-open-data-js";

const api = new AnkaraAPI({ cache: true, retry: true, timeoutMs: 10_000 });

// Kızılay çevresindeki yakın EGO durakları ve metro istasyonları
const yakin = await api.ego.getYakinDuraklar(39.9208, 32.8541, 500);
const geojson = toGeoJSON(yakin);

// Belirli bir duraktan geçen canlı otobüs ve varış süreleri
const otobusler = await api.ego.getDurakOtobusleri("10940");

// EGO hat arama, geçiş saatleri ve güncel duyurular
const hatlar = await api.ego.araHat("481");
const gecisler = await api.ego.getDurakGecisSaatleri("481", "10940");
const duyurular = await api.ego.getDuyurular();

// ASKİ baraj doluluk oranları ve ABB hal fiyatları
const barajlar = await api.aski.getBarajlar();
const hal = await api.abb.getHalFiyatlari({ type: "vegetable" });

// Upstream sağlık kontrolü (EGO + ASKİ + ABB)
const health = await checkApiHealth(api);
```

## Dokümantasyon

- [Uç Nokta Referansı](docs/ENDPOINTS.md)
- [CLI Kılavuzu](docs/CLI.md)
- [MCP Sunucusu Rehberi](docs/MCP.md)
- [Kod Örnekleri](docs/EXAMPLES.md)
- [Test Rehberi](tests/README.md)
- [Katkı Rehberi](CONTRIBUTING.md) · [Güvenlik Politikası](SECURITY.md) · [Yol Haritası](ROADMAP.md) · [Değişiklik Günlüğü](CHANGELOG.md)

## Geliştirme ve Test

```bash
make check             # build + typecheck + lint + test
npm run test:coverage  # Kapsam raporu ile çevrimdışı testler
npm run test:live      # Canlı Ankara EGO API entegrasyon testleri (LIVE_API_TESTS=1)
npm run site:build     # site/ dizinini yeniden üretir
```

## Lisans

[Apache-2.0](LICENSE). Ankara Büyükşehir Belediyesi ve EGO Genel Müdürlüğü ile resmi bağlantısı bulunmayan bağımsız açık kaynak projesidir.
