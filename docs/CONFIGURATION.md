# Yapılandırma

`AnkaraAPI` ve `AnkaraClient` aynı seçenek nesnesini kabul eder. Önbellek, yeniden deneme ve zaman aşımı varsayılan olarak kapalıdır.

```ts
import { AnkaraAPI } from "ankara-open-data-js";

const api = new AnkaraAPI({
    cache: { defaultTtlMs: 60_000, maxItems: 300 },
    retry: { retries: 3, baseDelayMs: 300, maxDelayMs: 3_000 },
    timeoutMs: 8_000,
});
```

## İstemci seçenekleri

| Seçenek | Tip | Varsayılan | Açıklama |
| :--- | :--- | :--- | :--- |
| `cache` | `boolean`, `MemoryCacheOptions` veya `CacheProvider` | kapalı | `true` değeri bellek içi önbelleği açar. |
| `retry` | `boolean` veya `RetryConfig` | kapalı | `true` değeri varsayılan yeniden deneme ayarlarını kullanır. |
| `timeoutMs` | `number` | yok | Her deneme için süre sınırı. |
| `fetch` | `FetchLike` | global `fetch` | Proxy, izleme veya test için özel `fetch`. |
| `responseValidator` | `ResponseValidator` | yok | Tüm ham yanıtlara uygulanan doğrulayıcı. |
| `logger` | `AnkaraLogger` | yok | `debug`, `info`, `warn` ve `error` kancaları. |
| `interceptors` | `AnkaraInterceptors` | yok | `onRequest`, `onResponse` ve `onError` kancaları. |
| `baseUrl` | `string` | `https://egocptsrvand.ego.gov.tr/` | EGO JSON servisinin taban adresi. ASKİ, ABB ve `www.ego.gov.tr` adreslerini etkilemez. |

## İstek seçenekleri

Her uç nokta metodu son argüman olarak `RequestOptions` alır. Bu değerler istemci ayarını yalnızca o istek için değiştirir.

| Seçenek | Açıklama |
| :--- | :--- |
| `timeoutMs` | İsteğe özel süre sınırı. `0`, istemci varsayılanını kapatır. |
| `signal` | İsteği ve yeniden deneme beklemesini iptal eden `AbortSignal`. |
| `validate` | İsteğe özel yanıt doğrulayıcısı. |
| `cache` | `"default"`: önbelleği oku ve yaz. `"reload"`: okumadan yenile. `"no-cache"`: okuma ve yazma. |

## İstek hattı

```mermaid
flowchart LR
    Call["Metot çağrısı"] --> Cache{"Önbellekte var mı?"}
    Cache -->|"evet"| Parse["Ayrıştır"]
    Cache -->|"hayır"| Fetch["Süre sınırlı istek"]
    Fetch -->|"geçici hata"| Wait["Bekle ve yeniden dene"]
    Wait --> Fetch
    Fetch -->|"başarılı"| Validate["Doğrula"]
    Validate --> Store["Önbelleğe yaz"]
    Store --> Parse
    Parse --> Done["Tipli yanıt"]
    Fetch -->|"kalıcı hata"| Error["AnkaraError"]
```

Önbellek ve doğrulayıcı ham yanıt üzerinde çalışır. HTML kaynaklı metotlarda doğrulayıcıya sayfanın metni, JSON kaynaklı metotlarda EGO'nun `{ table: [...] }` zarfı gelir. Doğrulamadan geçmeyen yanıt önbelleğe yazılmaz.

## Önbellek

`MemoryCache` süreç belleğinde çalışır. Varsayılan ömür 5 dakika, varsayılan kapasite 500 kayıttır. Kapasite dolduğunda önce süresi geçen kayıtlar, sonra ilk eklenen kayıt silinir.

Otobüs konumu gibi anlık verilerde ömrü kısaltın veya istek bazında `cache: "reload"` kullanın:

```ts
import { AnkaraAPI } from "ankara-open-data-js";

const api = new AnkaraAPI({ cache: true });

const otobusler = await api.ego.getHatOtobusleri("481", { cache: "reload" });
api.clearCache();
```

Redis veya dosya sistemi gibi bir depo için `get`, `set`, `delete` ve `clear` metotlarını taşıyan bir `CacheProvider` verebilirsiniz.

## Yeniden deneme

| `RetryConfig` alanı | Varsayılan | Açıklama |
| :--- | :--- | :--- |
| `retries` | `3` | Yeniden deneme sayısı. `0` kapatır, üst sınır `10`. |
| `baseDelayMs` | `300` | Üstel geri çekilmenin ilk bekleme süresi. |
| `maxDelayMs` | `3000` | Denemeler arası bekleme tavanı. |
| `statusCodes` | `408, 429, 500, 502, 503, 504` | Yeniden denenecek HTTP kodları. |
| `jitter` | `true` | Beklemeyi rastgele kısaltarak eşzamanlı istemcileri ayırır. |
| `maxRetryAfterMs` | `60000` | Sunucunun `Retry-After` başlığı için bekleme tavanı. |

Zaman aşımı ve ağ hataları da yeniden denenir. İptal edilen istekler ve doğrulama hataları denenmez.

## Hata yönetimi

SDK hataları `AnkaraError` sınıfından türer ve `code` ile `url` alanlarını taşır.

| Sınıf | `code` | Ek alanlar | Neden |
| :--- | :--- | :--- | :--- |
| `ApiError` | `HTTP_CLIENT_ERROR`, `HTTP_SERVER_ERROR`, `API_ERROR` | `status`, `retryable`, `retryAfterMs` | Sunucu başarısız HTTP kodu döndürdü. |
| `TimeoutError` | `TIMEOUT` | `timeoutMs` | İstek süre sınırını aştı. |
| `NetworkError` | `NETWORK_ERROR` | | Bağlantı kurulamadı. |
| `AbortError` | `ABORTED` | | İstek `AbortSignal` ile iptal edildi. |
| `ValidationError` | `VALIDATION_ERROR` | `details` | Yanıt beklenen şemaya uymadı. |

```ts
import {
    AnkaraAPI,
    ApiError,
    TimeoutError,
    createObjectValidator,
    type EgoHat,
    type EgoTableEnvelope,
} from "ankara-open-data-js";

const api = new AnkaraAPI({ timeoutMs: 8_000, retry: true });
const zarf = createObjectValidator<EgoTableEnvelope<EgoHat>>({ table: { type: "array" } });

try {
    const hatlar = await api.ego.araHat("481", { validate: zarf });
    console.log(hatlar.length);
} catch (error) {
    if (error instanceof TimeoutError) {
        console.error(`${error.timeoutMs} ms içinde yanıt gelmedi`);
    } else if (error instanceof ApiError) {
        console.error(`HTTP ${error.status}`, error.url);
    } else {
        throw error;
    }
}
```
