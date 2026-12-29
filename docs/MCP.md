# MCP Sunucusu

`ankara-mcp`, Model Context Protocol istemcilerinin Ankara verisini stdio üzerinden sorgulamasını sağlar. API anahtarı gerekmez.

## İstemciye ekleme

Önce paketi [kaynaktan derleyin](index.md#kurulum). Ardından Claude Desktop için `claude_desktop_config.json`, Cursor için `.cursor/mcp.json` dosyasına ekleyin ve uygulamayı yeniden başlatın:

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

Claude Code için:

```bash
claude mcp add ankara-open-data -- node /mutlak/yol/ankara-open-data-js/dist/mcp/index.js
```

## Örnek sorular

- "10940 numaralı durağa hangi otobüsler yaklaşıyor?"
- "Ankara barajlarının doluluğu geçen yıla göre nasıl?"
- "Bugün halde armut kaç lira?"
- "Çankaya'daki Sumatik noktalarını listele."

## Araçlar

| Araç | Parametreler | Açıklama |
| :--- | :--- | :--- |
| `find_nearby_stops` | `latitude`, `longitude`, `radius_meters?` | Yakındaki en fazla 25 durak ve istasyon. Yarıçap 50 ile 5000 metre arasındadır, varsayılan 500. |
| `get_stop_arrivals` | `stop_code` | Duraktaki otobüsler ve varış süreleri. |
| `get_dam_levels` | yok | ASKİ günlük baraj raporu. |
| `get_market_prices` | `type?`, `date?` | Toptancı Hal fiyatları. `type` varsayılanı `vegetable`. |
| `list_endpoints` | yok | Çağrılabilir 19 metodun listesi. |
| `call_endpoint` | `namespace`, `endpoint_name`, `args?` | Bir metodu konumsal `args` dizisiyle çağırır. |

`call_endpoint` için örnek argümanlar:

```json
{ "namespace": "ego", "endpoint_name": "getDurakGecisSaatleri", "args": ["481", "10940"] }
```

## Hata kodları

| Kod | Neden |
| :--- | :--- |
| `INVALID_ARGUMENTS` | Eksik veya sınır dışı parametre |
| `INVALID_ENDPOINT` | Bilinmeyen ad alanı veya metot |
| `UNKNOWN_TOOL` | Tanımsız araç adı |
| `RESPONSE_TOO_LARGE` | Yanıt 64 KB sınırını aştı |
| `TIMEOUT`, `REQUEST_CANCELLED` | Süre doldu veya istemci isteği iptal etti |
| `VALIDATION_ERROR`, `UPSTREAM_ERROR` | Servis yanıtı geçersiz veya erişilemiyor |

Boş sorgulu `ego.araHat` tüm hatları döndürdüğü için 64 KB sınırına takılır. Sorguya bir hat kodu veya semt ekleyin.

## Erişim sınırları

`call_endpoint` yalnızca `ego`, `aski` ve `abb` ad alanlarındaki metotlara erişir. `client`, `cache`, `clearCache`, `__proto__`, `constructor` ve `prototype` engellenir.
