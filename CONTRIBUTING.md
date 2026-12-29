# Katkı Rehberi

## Geliştirme ortamı

Node.js 22.12 veya üzeri gerekir.

```bash
npm install
make check
```

`make check` sırasıyla `build`, `typecheck`, `lint` ve çevrimdışı `test` adımlarını çalıştırır.

## Dal ve commit kuralları

- Dal adları: `feat/<kisa-ad>`, `fix/<kisa-ad>`, `docs/<kisa-ad>`, `chore/<kisa-ad>`.
- Commit mesajları Conventional Commits biçimindedir, örneğin `fix(aski): kesinti tablosu ayrıştırması düzeltildi`.
- Sürüm numarasını elle değiştirmeyin. Release Please, `main` dalındaki commit mesajlarından üretir.

## Yeni metot ekleme

1. Metodu `src/endpoints/` altındaki ilgili modüle ekleyin. Yeni bir kaynak için ayrı modül açıp `src/index.ts` içindeki `AnkaraAPI` sınıfına bağlayın.
2. `createMockClient` ile çevrimdışı test yazın. HTML kaynaklarda sayfadan alınmış küçük bir örnek kullanın.
3. Canlı servise karşı `tests/integration/live-api.test.ts` dosyasına bir kontrol ekleyin.
4. Metodu [docs/ENDPOINTS.md](docs/ENDPOINTS.md) ve `site/index.html` listelerine yazın. `tests/docs.test.ts` eksikleri yakalar.

## Dokümantasyon ve site

`docs/` MkDocs ile derlenir. `site/index.html`, `site/styles.css` ve `site/app.js` elle yazılır. Yönlendirme sayfaları, `sitemap.xml`, `robots.txt`, `llms.txt` ve logo kopyaları `npm run site:build` ile üretilir.

```bash
pip install -r requirements-docs.txt
npm run docs:serve   # docs/ için canlı önizleme
npm run docs:build   # site/docs/ dizinine katı derleme
npm run site:serve   # tanıtım sayfası ve derlenen dokümanlar, http://localhost:8080
```

## Pull request kontrol listesi

- `make check` hatasız tamamlandı.
- Upstream davranışına dokunan değişikliklerde `npm run test:live` çalıştırıldı.
- Değişen davranış ilgili dokümanlara işlendi.
