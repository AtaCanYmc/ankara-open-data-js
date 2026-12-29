# Changelog

Bu proje [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) ve [Semantic Versioning](https://semver.org/) standartlarını izler.

## [0.1.0] - 2026-12-29

### Eklenenler

- `AnkaraAPI` ve `AnkaraClient` (EGO, ASKİ ve ABB).
- `api.ego`: `getDurakOtobusleri`, `getHatDurakOtobusleri`, `getHatOtobusleri`, `getHareketSaatleri`, `getDurakGecisSaatleri`, `getHatGuzergahVeSaatler`, `araHat`, `araDurak`, `getYakinDuraklar`, `getDuyurular`.
- `api.aski`: `getBarajDolulukOzeti`, `getBarajlar`, `getSuKesintileri`, `getKioskNoktalari`.
- `api.abb`: `getHalFiyatlari`, `getDuyurular`, `getHaberler`, `getIhaleler`, `getEtkinlikler`.
- `MemoryCache`, `RetryMiddleware`, `checkApiHealth`, `createMockClient`, `toGeoJSON`, `ankara-cli` ve `ankara-mcp`.
