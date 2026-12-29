# Changelog

Bu proje [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) ve [Semantic Versioning](https://semver.org/) standartlarını izler.

## [0.2.0](https://github.com/AtaCanYmc/ankara-open-data-js/compare/v0.1.0...v0.2.0) (2026-12-29)


### Features

* add Ankara Open Data SDK, CLI, and MCP server for EGO, ASKI, and ABB ([9d00120](https://github.com/AtaCanYmc/ankara-open-data-js/commit/9d0012007a9704d1714e04d69f77331311ea4aa1))

## [0.1.0] - 2026-12-29

### Eklenenler

- `AnkaraAPI` ve `AnkaraClient` (EGO, ASKİ ve ABB).
- `api.ego`: `getDurakOtobusleri`, `getHatDurakOtobusleri`, `getHatOtobusleri`, `getHareketSaatleri`, `getDurakGecisSaatleri`, `getHatGuzergahVeSaatler`, `araHat`, `araDurak`, `getYakinDuraklar`, `getDuyurular`.
- `api.aski`: `getBarajDolulukOzeti`, `getBarajlar`, `getSuKesintileri`, `getKioskNoktalari`.
- `api.abb`: `getHalFiyatlari`, `getDuyurular`, `getHaberler`, `getIhaleler`, `getEtkinlikler`.
- `MemoryCache`, `RetryMiddleware`, `checkApiHealth`, `createMockClient`, `toGeoJSON`, `ankara-cli` ve `ankara-mcp`.
