# Sorun Giderme

## `npm install ankara-open-data-js` 404 döndürüyor

Paket henüz npm'de yayımlanmadı. [Kaynaktan kurulum](index.md#kurulum) adımlarını izleyin.

## `Cannot find module .../dist/index.js`

`dist/` depoda tutulmaz. Depo dizininde `npm run build` çalıştırın.

## Tarayıcıda CORS hatası

EGO, ASKİ ve ABB kaynakları CORS başlığı döndürmez. Metotları Node.js tarafında çağırın ve sonucu kendi API'nizden sunun.

## `require() of ES Module` veya `ERR_REQUIRE_ESM`

Paket yalnızca ESM olarak dağıtılır. Dosya uzantısını `.mjs` yapın veya `package.json` dosyanıza `"type": "module"` ekleyin. CommonJS içinden dinamik `import()` kullanabilirsiniz.

## Sonuç boş dönüyor

Boş dizi her zaman hata değildir. Aktif su kesintisi olmayabilir veya hal o gün fiyat yayımlamamış olabilir.

HTML kaynaklı metotlar sayfa yapısı değiştiğinde de boş dizi döndürür. Kaynak sayfada veri görünüyorsa [sorun bildirin](https://github.com/AtaCanYmc/ankara-open-data-js/issues) ve metot adını, argümanları ve tarihi ekleyin. Sayfa adresleri [uç nokta referansındadır](ENDPOINTS.md).

## `TimeoutError` veya HTTP 5xx

Belediye servisleri yoğun saatlerde yavaşlayabilir. `timeoutMs` değerini artırın, `retry: true` ile yeniden denemeyi ve `cache: true` ile önbelleği açın. Ayrıntılar [yapılandırma](CONFIGURATION.md) sayfasındadır.

## Servis çalışıyor mu?

```bash
ankara-cli health
```

Komut beş probu çalıştırır, gecikme ve kayıt sayısını gösterir. `--format json` çıktısı eksik alanları ve hata kodlarını da içerir.
