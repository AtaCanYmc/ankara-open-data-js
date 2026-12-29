# Test Rehberi

```bash
npm test               # çevrimdışı birim testleri
npm run test:watch     # izleme modu
npm run test:coverage  # kapsam raporu ile çevrimdışı testler
npm run test:live      # canlı EGO, ASKİ ve ABB testleri (LIVE_API_TESTS=1)
```

| Dosya | Kapsam |
| :--- | :--- |
| `api.test.ts` | EGO, ASKİ ve ABB metotları ile HTML ayrıştırma |
| `client-and-health.test.ts` | `AnkaraClient`, önbellek modları, zaman aşımı, sağlık kontrolü |
| `cli-and-mcp.test.ts` | `ankara-cli` komutları ve `ankara-mcp` araçları |
| `common.test.ts` | Önbellek, yeniden deneme, CSV, GeoJSON, doğrulama, mock istemci |
| `docs.test.ts` | Metot listelerinin `AnkaraAPI` ile eşleşmesi |
| `integration/live-api.test.ts` | Gerçek servislere istek atar, yalnızca `LIVE_API_TESTS=1` ile çalışır |

Çevrimdışı testlerde global `fetch` yerine `createMockClient` kullanın.
