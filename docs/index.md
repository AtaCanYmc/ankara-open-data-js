# Başlangıç

`ankara-open-data-js`, Ankara'nın kamuya açık belediye servisleri için bir TypeScript istemcisidir. EGO ulaşım, ASKİ su ve Ankara Büyükşehir Belediyesi (ABB) verilerini tek arayüzde toplar. Aynı paket `ankara-cli` terminal aracını ve `ankara-mcp` MCP sunucusunu da içerir. API anahtarı gerekmez.

## Kurulum

Node.js 22.12 veya üzeri gerekir. Paket henüz npm'de yayımlanmadı, bu yüzden kaynaktan derlenir:

```bash
git clone https://github.com/AtaCanYmc/ankara-open-data-js.git
cd ankara-open-data-js
npm install
npm run build
```

Kendi projenize yerel paket olarak ekleyin:

```bash
npm install /mutlak/yol/ankara-open-data-js
```

Paket yalnızca ESM olarak dağıtılır, tip tanımları dahildir.

## İlk istek

Projenizde `baraj.mjs` adlı bir dosya oluşturun:

```ts
import { AnkaraAPI } from "ankara-open-data-js";

const api = new AnkaraAPI({ cache: true, retry: true, timeoutMs: 10_000 });

const rapor = await api.aski.getBarajlar();
console.log(`${rapor.tarih}: toplam %${rapor.toplamDolulukYuzde}, aktif %${rapor.aktifDolulukYuzde}`);
```

```bash
node baraj.mjs
```

```text
28.12.2026: toplam %39.24, aktif %32.17
```

Çıktı 29 Aralık 2026'da alınmıştır. ASKİ raporu günlük yenilediği için sizde farklı görünür.

## Hangi arayüzü kullanmalı?

| İhtiyaç | Arayüz | Sonraki adım |
| :--- | :--- | :--- |
| Uygulama veya betik içinde tipli veri | `AnkaraAPI` | [Kod örnekleri](EXAMPLES.md) |
| Terminalde hızlı sorgu, CSV veya NDJSON dışa aktarımı | `ankara-cli` | [CLI kılavuzu](CLI.md) |
| Claude Desktop, Cursor ve diğer MCP istemcilerinden erişim | `ankara-mcp` | [MCP sunucusu](MCP.md) |

## Servisler

| Ad alanı | Kaynak | Yanıt biçimi | Metot |
| :--- | :--- | :--- | ---: |
| `api.ego` | EGO otobüs, durak, hat ve duyuru servisleri | JSON, bir metot HTML | 10 |
| `api.aski` | ASKİ baraj, kesinti ve Sumatik sayfaları | HTML, bir metot JSON | 4 |
| `api.abb` | ABB hal fiyatı, duyuru, haber, ihale ve etkinlik sayfaları | HTML | 5 |

Ankara Büyükşehir Belediyesi'nin herkese açık bir CKAN portalı yoktur. HTML kaynaklı metotlar belediye sayfalarını ayrıştırır ve sayfa yapısı değişirse etkilenir. Ayrıntılar [veri kaynakları](ENDPOINTS.md#veri-kaynakları) bölümündedir.
