# Güvenlik Politikası

## Desteklenen sürümler

Güvenlik düzeltmeleri `main` dalına ve son sürüme uygulanır.

## Açık bildirimi

Güvenlik açığı için herkese açık issue açmayın. Etkilenen sürümü ve yeniden üretme adımlarını `atacanymc@gmail.com` adresine gönderin.

## Yerleşik kontroller

- `AnkaraClient.get`, `..` içeren veya `http:` ve `file:` gibi şema taşıyan yolları reddeder.
- CSV ayrıştırıcısı `__proto__`, `constructor` ve `prototype` başlıklarını atlar.
- `ankara-mcp` dahili özelliklere erişimi engeller ve yanıt boyutunu 64 KB ile sınırlar.

## Kullanıcının sorumluluğu

`getCSV`, `getText`, `postJson`, `postFormText` ve `fetchRaw` mutlak URL kabul eder ve adresi denetlemez. Bu metotlara kullanıcıdan gelen bir URL'yi doğrulamadan geçirmeyin.
