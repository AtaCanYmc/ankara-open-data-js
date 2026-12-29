// site/ altındaki türetilmiş dosyaları üretir. index.html, styles.css ve app.js elle yazılır.
import fs from "node:fs";

const rootUrl = new URL("../", import.meta.url);
const siteUrl = "https://atacanymc.com.tr/ankara-open-data-js";
const repoUrl = "https://github.com/AtaCanYmc/ankara-open-data-js";

const docs = [
    ["", "Getting started", "source install and first request"],
    ["ENDPOINTS/", "Endpoint reference", "all 19 methods with their upstream URLs"],
    ["EXAMPLES/", "Code examples", "arrivals, GeoJSON, cancellation, health checks, mock tests"],
    ["CONFIGURATION/", "Configuration", "cache, retry, timeouts, validation, and error classes"],
    ["CLI/", "CLI", "ankara-cli commands, output formats, and exit codes"],
    ["MCP/", "MCP server", "client setup, tools, error codes, and limits"],
    ["TROUBLESHOOTING/", "Troubleshooting", "known problems and fixes"],
];

const write = (path, content) => fs.writeFileSync(new URL(path, rootUrl), content, "utf8");

for (const target of ["site/assets/logo.svg", "docs/assets/logo.svg"]) {
    fs.mkdirSync(new URL("./", new URL(target, rootUrl)), { recursive: true });
    fs.copyFileSync(new URL("assets/logo.svg", rootUrl), new URL(target, rootUrl));
}

// Eski HTML adresleri MkDocs sayfalarına yönlenir.
for (const page of ["CLI", "ENDPOINTS", "EXAMPLES", "MCP"]) {
    write(
        `site/${page}.html`,
        `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8">
  <title>Bu sayfa taşındı | ankara-open-data-js</title>
  <meta http-equiv="refresh" content="0; url=docs/${page}/">
  <link rel="canonical" href="${siteUrl}/docs/${page}/">
</head>
<body>
  <p>Bu sayfa taşındı: <a href="docs/${page}/">yeni adres</a></p>
</body>
</html>
`,
    );
}

write("site/robots.txt", `User-agent: *\nAllow: /\nSitemap: ${siteUrl}/sitemap.xml\n`);

const urls = ["/", ...docs.map(([path]) => `/docs/${path}`)];
write(
    "site/sitemap.xml",
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((url) => `  <url><loc>${siteUrl}${url}</loc></url>`).join("\n")}
</urlset>
`,
);

write(
    "site/llms.txt",
    `# ankara-open-data-js

> TypeScript/JavaScript client, CLI, and MCP server for Ankara public municipal services: EGO transit, ASKI water, and Ankara Metropolitan Municipality (ABB). 3 service namespaces, 19 methods, no API key. ESM only, Node.js 22.12 or later. Not published to npm yet; build from source. Docs are in Turkish; an English README is available.

## Documentation
${docs.map(([path, title, summary]) => `- [${title}](${siteUrl}/docs/${path}): ${summary}`).join("\n")}
- [English README](${repoUrl}/blob/main/README.en.md)

## Upstream sources
- EGO: https://egocptsrvand.ego.gov.tr/ (JSON) and https://www.ego.gov.tr/ (HTML)
- ASKI: https://www.aski.gov.tr/ (HTML and one JSON endpoint)
- ABB: https://www.ankara.bel.tr/ (HTML)
`,
);
