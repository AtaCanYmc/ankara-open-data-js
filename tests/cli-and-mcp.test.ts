import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CLI_EXIT_CODES, createProgram, formatCsv } from "../src/cli/index.js";
import { AbortError, AnkaraAPI, TimeoutError, ValidationError, createMockClient } from "../src/index.js";
import { createMcpServer } from "../src/mcp/index.js";

const BARAJ_HTML = `
<table>
  <tr><th>Hacim</th><th><span id="LblHacim">1.000.000</span></th></tr>
  <tr><th>Tarih</th><th><span id="lblTarih1">01.01.2025</span></th><th><span id="lblTarih2">01.01.2026</span></th></tr>
  <tr><td>Yüzde</td><td></td><td><span id="LblYuzde2">% 40,00</span></td></tr>
  <tr><td>Aktif</td><td></td><td><span id="AktifYuzde2">% 30,00</span></td></tr>
</table>
<table><tr><th>D</th><th>S</th></tr></table>
<table><tr><th>D</th><th>S</th></tr></table>
<table>
  <tr><th>Baraj</th><th>Hacim</th><th>Su</th><th>%</th></tr>
  <tr><td>Çamlıdere Barajı</td><td>1.000.000</td><td>400.000</td><td>40,00</td></tr>
</table>`;

const KIOSK_HTML = `
<div class="col-lg-6">
  <h4 class="heading-primary">ÇANKAYA - SUMATİK - 1</h4>
  <ul>
    <li><strong>Adres: </strong>Kızılay</li>
    <li><strong>Haritada Göster: </strong><a href="http://maps.google.com/maps?q=loc:39.92,32.85">Git</a></li>
  </ul>
</div>`;

const HAL_HTML = `<table><tr><th>U</th><th>T</th><th>B</th><th>Min</th><th>Max</th><th>D</th></tr><tr><td>Elma</td><td>Meyve</td><td>kg</td><td>20,00</td><td>35,00</td><td>29.12.2026</td></tr></table>`;
const DUYURU_HTML = `<a href="/duyurular/a-1" class="announcement-list-item"><span class="date">29 Aralık 2026</span><span class="title">DUYURU</span></a>`;
const IHALE_HTML = `<div class="tender-list-item"><div class="info"><strong>Yol İşi</strong><div class="attributes"><div class="attribute"><label>İhale Tarihi:</label><span>10.01.2027</span></div><div class="attribute"><label>İhale Kayıt No:</label><span>2026/1</span></div></div></div><div class="button"><a href="/ihaleler/detay/1">Detay</a></div></div>`;
const ETKINLIK_HTML = `<a href="/etkinlik/e-1" class="event-list-item"><span class="category">Tiyatro</span><div class="info"><strong>Oyun</strong><div><i class="fal fa-calendar"></i><span>12 Ocak 2027</span></div><div><i class="fal fa-location-dot"></i><span>Gençlik Parkı</span></div></div></a>`;

describe("ankara-cli Kapsamlı Testleri", () => {
    afterEach(() => {
        vi.restoreAllMocks();
        process.exitCode = undefined;
    });

    it("formatCsv boş dizi, özel karakterler, virgül/tırnak ve nesne değerlerini doğru biçimler", () => {
        expect(formatCsv([])).toBe("");
        const csv = formatCsv([
            { a: 'hello, "world"', b: { k: 1 }, c: null },
            { a: "line1\nline2", b: undefined, c: 42 },
        ]);
        expect(csv).toContain('"hello, ""world"""');
        expect(csv).toContain('"line1\nline2"');
        expect(csv).toContain("42");
    });

    it("tüm CLI komutlarını table, json, csv ve ndjson biçimlerinde çalıştırır", async () => {
        const logs: string[] = [];
        vi.spyOn(console, "log").mockImplementation((m?: unknown) => logs.push(String(m ?? "")));
        vi.spyOn(console, "error").mockImplementation(() => {});

        const { client } = createMockClient([
            {
                match: "FNC=Otobusler",
                response: { json: { table: [{ hat_no: "481", sure: "5 dk", arac_no: "22-1" }] } },
            },
            { match: "FNC=HatAra", response: { json: { table: [{ id: "1", kod: "481", tur: "EGO", ad: "UYANIŞ" }] } } },
            {
                match: "FNC=Duraklar",
                response: { json: { table: [{ id: "2", kod: "10940", ad: "KIZILAY", konum: "Çankaya" }] } },
            },
            {
                match: "FNC=YakinDuraklar",
                response: { json: { table: [{ id: "2", kod: "M1", ad: "KIZILAY", lat: "39.92", lng: "32.85" }] } },
            },
            {
                match: "FNC=Duyurular",
                response: { json: { table: [{ id: "7", tarih: "29.12.2026", baslik: "Test Duyuru" }] } },
            },
            {
                match: "FNC=DuraktanGecisSaatleri",
                response: { json: { table: [{ tur: "HAFTA İÇİ", saat: "07", dakika: "15", detay: "" }] } },
            },
            {
                match: "aski.gov.tr/TR/Default.aspx/Counter1",
                response: { json: { d: { success: true, BarajDegeri: "30", SonucSu: "40" } } },
            },
            { match: "aski.gov.tr/TR/Baraj.aspx", response: { text: BARAJ_HTML } },
            { match: "aski.gov.tr/TR/Kesinti.aspx", response: { text: "</header>Kesinti Bulunamadı<footer>" } },
            { match: "aski.gov.tr/tr/KioksNoktalar.aspx", response: { text: KIOSK_HTML } },
            { match: "ankara.bel.tr/hal-fiyatlari", response: { text: HAL_HTML } },
            { match: "ankara.bel.tr/duyurular", response: { text: DUYURU_HTML } },
            { match: "ankara.bel.tr/ihaleler", response: { text: IHALE_HTML } },
            { match: "ankara.bel.tr/etkinlikler", response: { text: ETKINLIK_HTML } },
        ]);

        const run = (argv: string[]) => createProgram(() => client).parseAsync(["node", "ankara-cli", ...argv]);

        await run(["durak", "10940"]);
        await run(["durak-ara", "KIZILAY", "--format", "csv"]);
        await run(["gecis-saatleri", "481", "10940", "--format", "ndjson"]);
        await run(["duyurular", "--limit", "5"]);
        await run(["barajlar"]);
        await run(["barajlar", "--format", "csv"]);
        await run(["kesintiler"]);
        await run(["kiosklar", "ÇANKAYA", "--limit", "5"]);
        await run(["hal", "fruit", "--date", "29.12.2026"]);
        await run(["ihaleler", "--limit", "5"]);
        await run(["etkinlikler", "--limit", "5"]);
        await run(["--timeout", "5000", "health"]);
        await run(["health", "--format", "json"]);
        await run(["health", "--format", "csv"]);
        await run(["health", "--format", "ndjson"]);

        expect(process.exitCode).toBeUndefined();
        expect(logs.some((l) => l.includes("Çamlıdere Barajı"))).toBe(true);
        expect(logs.some((l) => l.includes("Elma"))).toBe(true);
        expect(logs.some((l) => l.includes("Overall Status:"))).toBe(true);
    });

    it("geçersiz argümanlarda çıkış kodu 2, upstream hatalarında çıkış kodu 1 set eder", async () => {
        vi.spyOn(console, "log").mockImplementation(() => {});
        vi.spyOn(console, "error").mockImplementation(() => {});

        const { client } = createMockClient([{ match: "action.asp", response: { status: 500, text: "err" } }]);
        const run = (argv: string[]) => createProgram(() => client).parseAsync(["node", "ankara-cli", ...argv]);

        await run(["--pretty", "--compact", "duyurular"]);
        expect(process.exitCode).toBe(CLI_EXIT_CODES.INVALID_ARGUMENTS);

        process.exitCode = undefined;
        await run(["--timeout", "abc", "duyurular"]);
        expect(process.exitCode).toBe(CLI_EXIT_CODES.INVALID_ARGUMENTS);

        process.exitCode = undefined;
        await run(["hal", "invalid-type"]);
        expect(process.exitCode).toBe(CLI_EXIT_CODES.INVALID_ARGUMENTS);

        process.exitCode = undefined;
        await run(["hal", "vegetable", "--date", "2026-12-29"]);
        expect(process.exitCode).toBe(CLI_EXIT_CODES.INVALID_ARGUMENTS);

        process.exitCode = undefined;
        await run(["duyurular"]);
        expect(process.exitCode).toBe(CLI_EXIT_CODES.UPSTREAM_ERROR);

        process.exitCode = undefined;
        await run(["health", "--format", "json"]);
        expect(process.exitCode).toBe(CLI_EXIT_CODES.UPSTREAM_ERROR);
    });
});

describe("ankara-mcp Kapsamlı Araç ve Hata Testleri", () => {
    it("tüm araçları listeler, çağırır ve hata kodlarını doğru eşler", async () => {
        const { fetch } = createMockClient([
            {
                match: "FNC=YakinDuraklar",
                response: { json: { table: [{ id: "1", kod: "M1", ad: "KIZILAY", lat: "39.92", lng: "32.85" }] } },
            },
            { match: "FNC=HatAra", response: { json: { table: [{ id: "426", kod: "481", ad: "UYANIŞ" }] } } },
            { match: "aski.gov.tr/TR/Baraj.aspx", response: { text: BARAJ_HTML } },
            { match: "ankara.bel.tr/hal-fiyatlari", response: { text: HAL_HTML } },
        ]);

        const api = new AnkaraAPI({ fetch });
        const [ct, st] = InMemoryTransport.createLinkedPair();
        const server = createMcpServer(api, { timeoutMs: 5000 });
        const mcpClient = new Client({ name: "test", version: "1.0.0" });
        await Promise.all([server.connect(st), mcpClient.connect(ct)]);

        try {
            const tools = await mcpClient.listTools();
            expect(tools.tools.map((t) => t.name)).toEqual([
                "find_nearby_stops",
                "get_stop_arrivals",
                "get_dam_levels",
                "get_market_prices",
                "list_endpoints",
                "call_endpoint",
            ]);

            const nearby = await mcpClient.callTool({
                name: "find_nearby_stops",
                arguments: { latitude: 39.9208, longitude: 32.8541, radius_meters: 99999 },
            });
            expect(nearby.isError).toBeFalsy();
            expect((nearby.structuredContent as any).radius_meters).toBe(5000);

            const listed = await mcpClient.callTool({ name: "list_endpoints", arguments: {} });
            expect(listed.isError).toBeFalsy();

            const called = await mcpClient.callTool({
                name: "call_endpoint",
                arguments: { namespace: "ego", endpoint_name: "araHat", args: ["481"] },
            });
            expect(called.isError).toBeFalsy();

            // Invalid market type
            const badMarket = await mcpClient.callTool({
                name: "get_market_prices",
                arguments: { type: "meat" },
            });
            expect(badMarket.isError).toBe(true);
            expect((badMarket.structuredContent as any).error.code).toBe("INVALID_ARGUMENTS");

            // Invalid coordinates
            const badCoords = await mcpClient.callTool({
                name: "find_nearby_stops",
                arguments: { latitude: 999, longitude: 32 },
            });
            expect(badCoords.isError).toBe(true);
            expect((badCoords.structuredContent as any).error.code).toBe("INVALID_ARGUMENTS");

            // Disallowed namespace / invalid method / non-array args / unknown tool
            const badNs = await mcpClient.callTool({
                name: "call_endpoint",
                arguments: { namespace: "__proto__", endpoint_name: "toString" },
            });
            expect((badNs.structuredContent as any).error.code).toBe("INVALID_ENDPOINT");

            const badMethod = await mcpClient.callTool({
                name: "call_endpoint",
                arguments: { namespace: "ego", endpoint_name: "nonexistent" },
            });
            expect((badMethod.structuredContent as any).error.code).toBe("INVALID_ENDPOINT");

            const badArgs = await mcpClient.callTool({
                name: "call_endpoint",
                arguments: { namespace: "ego", endpoint_name: "araHat", args: "not-array" },
            });
            expect((badArgs.structuredContent as any).error.code).toBe("INVALID_ARGUMENTS");

            const unknown = await mcpClient.callTool({ name: "does_not_exist", arguments: {} });
            expect((unknown.structuredContent as any).error.code).toBe("UNKNOWN_TOOL");
        } finally {
            await Promise.all([mcpClient.close(), server.close()]);
        }
    });

    it("TIMEOUT, REQUEST_CANCELLED, VALIDATION_ERROR ve RESPONSE_TOO_LARGE hatalarını eşler", async () => {
        const fakeApi = {
            ego: {
                getDurakOtobusleri: async (code: string) => {
                    if (code === "timeout") throw new TimeoutError(100);
                    if (code === "abort") throw new AbortError("cancelled");
                    if (code === "val") throw new ValidationError("bad schema");
                    if (code === "huge") return [{ data: "x".repeat(70_000) }];
                    return [];
                },
            },
        } as unknown as AnkaraAPI;

        const [ct, st] = InMemoryTransport.createLinkedPair();
        const server = createMcpServer(fakeApi);
        const mcpClient = new Client({ name: "test", version: "1.0.0" });
        await Promise.all([server.connect(st), mcpClient.connect(ct)]);

        try {
            const t = await mcpClient.callTool({ name: "get_stop_arrivals", arguments: { stop_code: "timeout" } });
            expect((t.structuredContent as any).error.code).toBe("TIMEOUT");

            const a = await mcpClient.callTool({ name: "get_stop_arrivals", arguments: { stop_code: "abort" } });
            expect((a.structuredContent as any).error.code).toBe("REQUEST_CANCELLED");

            const v = await mcpClient.callTool({ name: "get_stop_arrivals", arguments: { stop_code: "val" } });
            expect((v.structuredContent as any).error.code).toBe("VALIDATION_ERROR");

            const h = await mcpClient.callTool({ name: "get_stop_arrivals", arguments: { stop_code: "huge" } });
            expect((h.structuredContent as any).error.code).toBe("RESPONSE_TOO_LARGE");
        } finally {
            await Promise.all([mcpClient.close(), server.close()]);
        }
    });
});
