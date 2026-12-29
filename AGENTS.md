# AGENTS.md

- `ankara-open-data-js` v0.2.0<!-- x-release-please-version -->: TypeScript ESM library + CLI (`ankara-cli`) + MCP server (`ankara-mcp`) wrapping Ankara public data services: EGO (`egocptsrvand.ego.gov.tr`, `ego.gov.tr`), ASKİ (`aski.gov.tr`), and ABB (`ankara.bel.tr`).
- Commands: `make check` (`build` + `typecheck` + `lint` + `test`), `npm run test:coverage`, `npm run test:live`, `npm run site:build`, `npm run docs:build` (strict MkDocs build of `docs/` into gitignored `site/docs/`; needs `pip install -r requirements-docs.txt`).
- Site: `site/index.html`, `site/styles.css`, and `site/app.js` are hand-written. `scripts/build-site.js` generates the redirect pages, `sitemap.xml`, `robots.txt`, `llms.txt`, and logo copies. Method lists in `site/index.html` and `docs/ENDPOINTS.md` must match `AnkaraAPI`; `tests/docs.test.ts` enforces this.
- Releases: managed by Release Please (`release-please-config.json`, `.release-please-manifest.json`); do not bump versions manually.
