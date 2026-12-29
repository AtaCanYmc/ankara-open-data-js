<p align="center">
  <a href="https://atacanymc.com.tr/ankara-open-data-js/">
    <img src="site/assets/og.png" alt="ankara-open-data-js: fill levels of Ankara's ten dams" width="860" />
  </a>
</p>

# ankara-open-data-js

[![CI](https://github.com/AtaCanYmc/ankara-open-data-js/actions/workflows/ci.yml/badge.svg)](https://github.com/AtaCanYmc/ankara-open-data-js/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/node-%3E%3D22.12-339933.svg)](https://nodejs.org)

TypeScript client, terminal tool, and MCP server for Ankara's public municipal services. Query EGO buses, ASKİ dams, water outages, wholesale market prices, and tenders from one package. No API key required.

[Website](https://atacanymc.com.tr/ankara-open-data-js/) | [Documentation (Turkish)](https://atacanymc.com.tr/ankara-open-data-js/docs/) | [Türkçe](README.md)

## Installation

The package is not on npm yet. Build it from source:

```bash
git clone https://github.com/AtaCanYmc/ankara-open-data-js.git
cd ankara-open-data-js
npm install
npm run build
```

Then run `npm install /absolute/path/ankara-open-data-js` in your own project. Node.js 22.12 or later is required. The package is ESM only and includes type definitions.

## Usage

### Library

```typescript
import { AnkaraAPI, toGeoJSON } from "ankara-open-data-js";

const api = new AnkaraAPI({ cache: true, retry: true, timeoutMs: 10_000 });

// Stops within 500 metres of Kızılay, as GeoJSON for a map
const stops = await api.ego.getYakinDuraklar(39.9208, 32.8541, 500);
const map = toGeoJSON(stops);

// Buses approaching stop 10940
const rows = await api.ego.getDurakOtobusleri("10940");
const onTheWay = rows.filter((r) => r.arac_no && r.arac_no !== "-");

// Dam levels and wholesale market prices
const dams = await api.aski.getBarajlar();
const vegetables = await api.abb.getHalFiyatlari({ type: "vegetable" });
```

Method and field names are Turkish because they follow the upstream services.

### CLI

```bash
node dist/cli/index.js hal vegetable --limit 4
```

```text
┌──────────────────────┬───────┬─────┬─────┬────────────┐
│ urun                 │ birim │ min │ max │ tarih      │
├──────────────────────┼───────┼─────┼─────┼────────────┤
│ Alabaş               │ kg    │ 25  │ 50  │ 29.12.2026 │
│ Bakla                │ kg    │ 90  │ 130 │ 29.12.2026 │
│ Balkabağı            │ kg    │ 10  │ 30  │ 29.12.2026 │
│ Balkabağı (Soyulmuş) │ kg    │ 45  │ 70  │ 29.12.2026 │
└──────────────────────┴───────┴─────┴─────┴────────────┘
```

Row separators are trimmed. After `npm link`, the same command is `ankara-cli hal vegetable --limit 4`. Output formats: `table`, `json`, `csv`, `ndjson`. See the [CLI guide](docs/CLI.md) for every command.

### MCP server

Add this to the configuration of Claude Desktop, Cursor, or another MCP client:

```json
{
  "mcpServers": {
    "ankara-open-data": {
      "command": "node",
      "args": ["/absolute/path/ankara-open-data-js/dist/mcp/index.js"]
    }
  }
}
```

## Services

| Namespace | Coverage | Source | Methods |
| :--- | :--- | :--- | ---: |
| `api.ego` | Arrivals, bus positions, lines, stops, timetables, announcements | `egocptsrvand.ego.gov.tr`, `www.ego.gov.tr` | 10 |
| `api.aski` | Dam levels, water outages, Sumatik and kiosk locations | `www.aski.gov.tr` | 4 |
| `api.abb` | Wholesale market prices, announcements, news, tenders, events | `www.ankara.bel.tr` | 5 |

The [endpoint reference](docs/ENDPOINTS.md) lists every signature and upstream URL.

> [!NOTE]
> Ankara Metropolitan Municipality has no public CKAN portal. Most ASKİ and ABB methods parse HTML pages and are affected when a page layout changes. The sources send no CORS headers, so call the methods from a server.

## Architecture

All three interfaces share one client. Caching, retries, timeouts, and validation work the same way for every source.

```mermaid
flowchart LR
    App["Your application"] --> API["AnkaraAPI"]
    MCP["ankara-mcp"] --> API
    CLI["ankara-cli"] --> Client["AnkaraClient"]
    API --> Client
    Client --> Core["Cache, retry, timeout, validation"]
    Core --> EGO["EGO: JSON and HTML"]
    Core --> ASKI["ASKİ: HTML and JSON"]
    Core --> ABB["ABB: HTML"]
```

## Documentation

The guides below are written in Turkish.

| Document | Contents |
| :--- | :--- |
| [Getting started](docs/index.md) | Installation, first request, choosing an interface |
| [Code examples](docs/EXAMPLES.md) | Arrivals, GeoJSON, cancellation, health checks, mock tests |
| [Configuration](docs/CONFIGURATION.md) | Client options, cache, retries, error classes |
| [CLI](docs/CLI.md) and [MCP](docs/MCP.md) | Commands, tools, limits |
| [Troubleshooting](docs/TROUBLESHOOTING.md) | Known problems and fixes |
| [Roadmap](ROADMAP.md) and [changelog](CHANGELOG.md) | Planned and completed work |

## Development

```bash
make check         # build, type check, lint, and offline tests
npm run test:live  # tests against the live EGO, ASKİ, and ABB services
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for contribution rules, [SECURITY.md](SECURITY.md) for security reports, and [tests/README.md](tests/README.md) for the test layout.

## License

[Apache-2.0](LICENSE). Independent project with no official affiliation with Ankara Metropolitan Municipality, EGO, or ASKİ.
