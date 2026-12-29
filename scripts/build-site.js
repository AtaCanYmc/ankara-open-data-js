import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");
const docsDir = path.join(rootDir, "docs");
const siteDir = path.join(rootDir, "site");
const siteUrl = "https://atacanymc.github.io/ankara-open-data-js";
const repoUrl = "https://github.com/AtaCanYmc/ankara-open-data-js";
const packageVersion = JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf8")).version;

function escapeHtml(text) {
    return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function renderInline(text) {
    return escapeHtml(text)
        .replace(/`([^`]+)`/g, "<code>$1</code>")
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
}

function markdownToHtml(md) {
    const lines = md.replace(/\r\n/g, "\n").split("\n");
    const html = [];
    let i = 0;
    while (i < lines.length) {
        const line = lines[i];
        if (!line.trim()) {
            i += 1;
            continue;
        }
        if (line.startsWith("```")) {
            const code = [];
            i += 1;
            while (i < lines.length && !lines[i].startsWith("```")) {
                code.push(lines[i]);
                i += 1;
            }
            i += 1;
            html.push(`<pre><code>${escapeHtml(code.join("\n"))}</code></pre>`);
            continue;
        }
        const h = line.match(/^(#{1,4})\s+(.*)$/);
        if (h) {
            html.push(`<h${h[1].length}>${renderInline(h[2].trim())}</h${h[1].length}>`);
            i += 1;
            continue;
        }
        if (/^\s*[-*]\s+/.test(line)) {
            const items = [];
            while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
                items.push(`<li>${renderInline(lines[i].replace(/^\s*[-*]\s+/, ""))}</li>`);
                i += 1;
            }
            html.push(`<ul>${items.join("")}</ul>`);
            continue;
        }
        html.push(`<p>${renderInline(line.trim())}</p>`);
        i += 1;
    }
    return html.join("\n");
}

function renderLayout({ title, description, activePage, canonicalPath, content }) {
    return `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light dark">
  <title>${escapeHtml(title)} — ankara-open-data-js</title>
  <meta name="description" content="${escapeHtml(description)}">
  <link rel="canonical" href="${siteUrl}/${canonicalPath}">
  <link rel="icon" type="image/svg+xml" href="assets/logo.svg">
  <link rel="stylesheet" href="styles.css">
</head>
<body>
  <header class="site-header">
    <div class="container nav-wrapper">
      <a href="index.html" class="brand-link">
        <img src="assets/logo.svg" alt="ankara-open-data-js logo" width="32" height="32">
        <span>ankara-open-data-js</span>
        <span class="version-pill">v${packageVersion}</span><!-- x-release-please-version -->
      </a>
      <nav class="nav-menu">
        <a href="ENDPOINTS.html" class="nav-link ${activePage === "endpoints" ? "active" : ""}">Uç Noktalar</a>
        <a href="EXAMPLES.html" class="nav-link ${activePage === "examples" ? "active" : ""}">Örnekler</a>
        <a href="CLI.html" class="nav-link ${activePage === "cli" ? "active" : ""}">CLI</a>
        <a href="MCP.html" class="nav-link ${activePage === "mcp" ? "active" : ""}">MCP</a>
      </nav>
      <a href="${repoUrl}" class="btn-github" target="_blank" rel="noopener noreferrer">GitHub</a>
    </div>
  </header>
  <main>${content}</main>
  <footer class="site-footer">
    <div class="container footer-inner">
      <div><strong>ankara-open-data-js</strong> · Apache-2.0 Lisansı</div>
      <div class="footer-links">
        <a href="ENDPOINTS.html">Uç Noktalar</a>
        <a href="CLI.html">CLI</a>
        <a href="MCP.html">MCP</a>
        <a href="llms.txt">llms.txt</a>
      </div>
    </div>
  </footer>
</body>
</html>`;
}

const stylesCss = `:root {
  color-scheme: light dark;
  --bg: light-dark(#f8fafc, #140609);
  --surface: light-dark(#ffffff, #220b10);
  --elevated: light-dark(#f1f5f9, #331018);
  --border: light-dark(#e2e8f0, #521a26);
  --text: light-dark(#0f172a, #f8fafc);
  --muted: light-dark(#475569, #cbd5e1);
  --brand: light-dark(#e11d48, #fb7185);
}
* { box-sizing: border-box; }
html, body { margin: 0; max-width: 100%; overflow-x: clip; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: var(--bg); color: var(--text); line-height: 1.6; }
a { color: var(--brand); text-decoration: none; }
a:hover { text-decoration: underline; }
code, pre { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
code { background: var(--elevated); padding: 0.12rem 0.35rem; border-radius: 5px; font-size: 0.88em; overflow-wrap: anywhere; }
pre { background: #0d0406; color: #f8fafc; padding: 1rem 1.2rem; border-radius: 10px; overflow-x: auto; max-width: 100%; border: 1px solid var(--border); }
pre code { background: transparent; padding: 0; overflow-wrap: normal; }
.container { width: 100%; max-width: 1080px; margin: 0 auto; padding: 0 1.25rem; }
.site-header { border-bottom: 1px solid var(--border); background: var(--surface); }
.nav-wrapper { display: flex; justify-content: space-between; align-items: center; gap: 1rem; min-height: 62px; flex-wrap: wrap; padding: 0.5rem 0; }
.brand-link { display: inline-flex; align-items: center; gap: 0.55rem; font-weight: 800; color: var(--text); }
.version-pill { font-size: 0.72rem; font-family: ui-monospace, monospace; background: var(--elevated); color: var(--brand); padding: 0.14rem 0.45rem; border-radius: 999px; border: 1px solid var(--border); }
.nav-menu { display: flex; gap: 1rem; flex-wrap: wrap; }
.nav-link { color: var(--muted); font-weight: 600; font-size: 0.92rem; }
.nav-link.active, .nav-link:hover { color: var(--text); text-decoration: none; }
.btn-github { border: 1px solid var(--border); background: var(--elevated); color: var(--text); border-radius: 8px; padding: 0.42rem 0.8rem; font-size: 0.85rem; font-weight: 600; }
.hero { padding: 3rem 0 2.5rem; }
.hero-grid { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.95fr); gap: 1.75rem; align-items: center; }
.hero-grid > * { min-width: 0; }
.hero h1 { font-size: clamp(1.75rem, 3.5vw, 2.6rem); line-height: 1.15; margin: 0 0 0.9rem; }
.doc-article { padding: 2rem 0 3rem; max-width: 880px; }
.site-footer { padding: 1.8rem 0; border-top: 1px solid var(--border); font-size: 0.88rem; }
.footer-inner { display: flex; justify-content: space-between; gap: 1rem; flex-wrap: wrap; }
.footer-links { display: flex; gap: 1rem; flex-wrap: wrap; }
@media (max-width: 860px) { .hero-grid { grid-template-columns: minmax(0, 1fr); } }
`;

function main() {
    fs.mkdirSync(path.join(siteDir, "assets"), { recursive: true });
    fs.copyFileSync(path.join(rootDir, "assets", "logo.svg"), path.join(siteDir, "assets", "logo.svg"));
    fs.writeFileSync(path.join(siteDir, "styles.css"), stylesCss, "utf8");

    const indexContent = `
  <section class="hero">
    <div class="container hero-grid">
      <div>
        <h1>Ankara EGO, ASKİ ve ABB açık veri servisleri için TypeScript istemcisi, CLI ve MCP sunucusu.</h1>
        <p>Canlı otobüs/durak varış süreleri, güzergah ve geçiş saatleri, ASKİ baraj doluluk oranları, su kesintileri, Sumatik noktaları, Ankara Hal fiyatları, ihaleler ve etkinlikleri önbellek ve yeniden deneme korumasıyla kullanın.</p>
      </div>
      <pre><code>import { AnkaraAPI, toGeoJSON } from "ankara-open-data-js";

const api = new AnkaraAPI({ cache: true, retry: true });
const yakin = await api.ego.getYakinDuraklar(39.9208, 32.8541);
const barajlar = await api.aski.getBarajlar();
const hal = await api.abb.getHalFiyatlari({ type: "vegetable" });
const geojson = toGeoJSON(yakin);</code></pre>
    </div>
  </section>`;

    fs.writeFileSync(
        path.join(siteDir, "index.html"),
        renderLayout({ title: "Ana Sayfa", description: "Ankara Open Data JS SDK, CLI ve MCP", activePage: "home", canonicalPath: "", content: indexContent }),
        "utf8",
    );

    for (const page of [
        { file: "ENDPOINTS.md", out: "ENDPOINTS.html", title: "Uç Nokta Referansı", active: "endpoints" },
        { file: "EXAMPLES.md", out: "EXAMPLES.html", title: "Kod Örnekleri", active: "examples" },
        { file: "CLI.md", out: "CLI.html", title: "CLI Kılavuzu", active: "cli" },
        { file: "MCP.md", out: "MCP.html", title: "MCP Rehberi", active: "mcp" },
    ]) {
        const md = fs.readFileSync(path.join(docsDir, page.file), "utf8");
        const html = renderLayout({
            title: page.title,
            description: `${page.title} — ankara-open-data-js`,
            activePage: page.active,
            canonicalPath: page.out,
            content: `<div class="container"><article class="doc-article">${markdownToHtml(md)}</article></div>`,
        });
        fs.writeFileSync(path.join(siteDir, page.out), html, "utf8");
    }

    fs.writeFileSync(
        path.join(siteDir, "llms.txt"),
        `# ankara-open-data-js (v${packageVersion})\n- EGO API: https://egocptsrvand.ego.gov.tr/ & https://www.ego.gov.tr/\n- ASKI: https://www.aski.gov.tr/\n- ABB: https://www.ankara.bel.tr/\n- Repo: ${repoUrl}\n`,
        "utf8",
    );
    fs.writeFileSync(path.join(siteDir, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${siteUrl}/sitemap.xml\n`, "utf8");
    fs.writeFileSync(path.join(siteDir, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${siteUrl}/</loc></url>\n  <url><loc>${siteUrl}/ENDPOINTS.html</loc></url>\n  <url><loc>${siteUrl}/CLI.html</loc></url>\n  <url><loc>${siteUrl}/MCP.html</loc></url>\n  <url><loc>${siteUrl}/EXAMPLES.html</loc></url>\n</urlset>\n`, "utf8");
    console.log(`Site generated in ${siteDir} (v${packageVersion})`);
}

main();
