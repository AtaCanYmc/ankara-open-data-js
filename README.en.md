<p align="center">
  <img src="assets/logo.svg" alt="ankara-open-data-js logo" width="160" height="160" />
</p>

# ankara-open-data-js

TypeScript and JavaScript client library, CLI tool, and Model Context Protocol (MCP) server for Ankara public data services — EGO transit (`egocptsrvand.ego.gov.tr`, `ego.gov.tr`), ASKİ dams/outages/kiosks (`aski.gov.tr`), and ABB wholesale market prices/tenders/events/announcements (`ankara.bel.tr`).

[Türkçe](README.md) | [English](README.en.md) | [Website](https://atacanymc.github.io/ankara-open-data-js/)

## Quick Start

```typescript
import { AnkaraAPI, checkApiHealth, toGeoJSON } from "ankara-open-data-js";

const api = new AnkaraAPI({ cache: true, retry: true, timeoutMs: 10_000 });
const nearby = await api.ego.getYakinDuraklar(39.9208, 32.8541, 500);
const geojson = toGeoJSON(nearby);
const arrivals = await api.ego.getDurakOtobusleri("10940");
const dams = await api.aski.getBarajlar();
const marketPrices = await api.abb.getHalFiyatlari({ type: "vegetable" });
const health = await checkApiHealth(api);
```

## Documentation

- [Endpoints](docs/ENDPOINTS.md) · [CLI](docs/CLI.md) · [MCP](docs/MCP.md) · [Examples](docs/EXAMPLES.md) · [Tests](tests/README.md)
- [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Roadmap](ROADMAP.md) · [Changelog](CHANGELOG.md)

## License

[Apache-2.0](LICENSE). Independent open-source project not officially affiliated with Ankara Metropolitan Municipality or EGO.
