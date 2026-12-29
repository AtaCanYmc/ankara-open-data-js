import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createProgram } from "../src/cli/index.js";
import { AnkaraAPI, AnkaraClient, TimeoutError, checkApiHealth, createMockClient, toGeoJSON } from "../src/index.js";
import { createMcpServer, getEndpoints } from "../src/mcp/index.js";

const SAMPLE_EGO_HAREKET_HTML = `
<table>
  <tr><td>Hat No</td><td>:</td><td>481</td></tr>
  <tr><td>Hat Adı</td><td>:</td><td>UYANIŞ-KIZILAY</td></tr>
  <tr><td>Kalkış Yeri</td><td>:</td><td>UYANIŞ MH.KE&#199;İ&#214;REN</td></tr>
  <tr><td>Varış Yeri</td><td>:</td><td>BALGAT</td></tr>
</table>
<table>
  <tr><th>Hafta içi</th><th>Cumartesi</th><th>Pazar</th></tr>
  <tr><td>06:20 - 06:50</td><td>06:30 - 07:00</td><td>07:00 - 07:30</td></tr>
</table>
<table>
  <tr><th>Sıra</th><th>Durak No</th><th>Durak Adı</th><th>Durak Adres</th></tr>
  <tr><td>1</td><td>40010</td><td>G&#220;LBABA CD.</td><td>Uyanış Mh.</td></tr>
  <tr><td>2</td><td>10940</td><td>KIZILAY</td><td>Atatürk Blv.</td></tr>
</table>`;

const SAMPLE_ASKI_BARAJ_HTML = `
<table>
  <tr><th>Barajların Toplam Hacmi</th><th><span id="LblHacim">1.454.666.000</span></th></tr>
  <tr><th>Tarih</th><th><span id="lblTarih1">28.12.2025</span></th><th><span id="lblTarih2">28.12.2026</span></th></tr>
  <tr><td>Su</td><td><span id="LblSuMiktari1">197.396.000 m3</span></td><td><span id="LblSuMiktari2">570.837.000 m3</span></td></tr>
  <tr><td>İvedik</td><td></td><td><span id="LblIvedik2">1.337.737 m3</span></td></tr>
  <tr><td>Verilen</td><td></td><td><span id="LblSehreVerilen2">1.468.200 m3</span></td></tr>
  <tr><td>Gelen</td><td></td><td><span id="LblBarajGelen2">10.942.495 m3</span></td></tr>
  <tr><td>Yüzde</td><td></td><td><span id="LblYuzde2">% 39,24</span></td></tr>
  <tr><td>Aktif</td><td></td><td><span id="AktifMiktar2">419.130.000 m3</span></td></tr>
  <tr><td>Aktif %</td><td></td><td><span id="AktifYuzde2">% 32,17</span></td></tr>
</table>
<table><tr><th>Dönem</th><th>Su</th></tr><tr><td>Ocak-2025</td><td>23.485.595</td></tr></table>
<table><tr><th>Dönem</th><th>Su</th></tr><tr><td>Ocak-2026</td><td>55.762.949</td></tr></table>
<table>
  <tr><th>Baraj Adı</th><th>Toplam Hacim</th><th>SU Miktarı</th><th>SU Yüzdesi</th></tr>
  <tr><td>Çamlıdere Barajı --&gt; İvedik Arıtma Tesisine Aktarım</td><td>1.108.276.000</td><td>391.593.000</td><td>35,33</td></tr>
  <tr><td>Çubuk 2 Barajı --&gt; Pursaklar</td><td>22,961,000</td><td>14.263.000</td><td>62,12</td></tr>
</table>`;

const SAMPLE_ASKI_KESINTI_HTML = `
</header>
<section class="toggle active"><label>ÇANKAYA - Su Kesintisi</label><div class="toggle-content">Arıza nedeniyle 14:00'e kadar kesinti.</div></section>
<footer>`;

const SAMPLE_ASKI_KIOSK_HTML = `
<div class="col-lg-6">
  <h4 class="heading-primary">ÇANKAYA - SUMATİK - 1001 - Kızılay</h4>
  <ul>
    <li><strong>Adres: </strong>Kızılay Meydanı Çankaya/Ankara</li>
    <li><strong>Haritada Göster: </strong><a href="http://maps.google.com/maps?q=loc:39.9208,32.8541">Haritaya Git</a></li>
  </ul>
</div>
<div class="col-lg-6">
  <h4 class="heading-primary">ALTINDAĞ - SUMATİK - 3004 - Ulus</h4>
  <ul>
    <li><strong>Adres: </strong>Ulus Altındağ/Ankara</li>
    <li><strong>Haritada Göster: </strong><a href="http://maps.google.com/maps?q=loc:39.9453,32.8488">Haritaya Git</a></li>
  </ul>
</div>`;

const SAMPLE_ABB_HAL_HTML = `
<table>
  <tr><th>Ürün Adı</th><th>Ürün Türü</th><th>Birim</th><th>En Düşük</th><th>En Yüksek</th><th>Tarih</th></tr>
  <tr><td>Domates</td><td>Sebze</td><td>kg</td><td>25,50</td><td>45,00</td><td>29.12.2026</td></tr>
</table>`;

const SAMPLE_ABB_DUYURU_HTML = `
<a href="/duyurular/duyuru-1456" class="announcement-list-item circle-animate-light">
  <span class="date">25 Aralık 2026</span>
  <span class="title">YENİ DUYURU</span>
</a>`;

const SAMPLE_ABB_HABER_HTML = `
<a class="news-item" href="/haberler/abb-haber-1">
  <img src="/assets/images/1x1.png" data-src="https://s.ankara.bel.tr/haber.jpg" />
  <div class="info"><span>29 Aralık 2026</span><strong>ABB HABER BAŞLIĞI</strong></div>
</a>`;

const SAMPLE_ABB_IHALE_HTML = `
<div class="tender-list-item">
  <div class="info">
    <strong>Bakım Onarım Yapım İşi</strong>
    <div class="attributes">
      <div class="attribute"><label>İhale Tarihi:</label><span>18.01.2027 10:30</span></div>
      <div class="attribute"><label>İhale Kayıt No:</label><span>2026/2635895</span></div>
      <div class="attribute"><label>İlgili Birim:</label><span>Fen İşleri</span></div>
    </div>
  </div>
  <div class="button"><a href="/ihaleler/detay/4213">İhale Detayı</a></div>
</div>`;

const SAMPLE_ABB_ETKINLIK_HTML = `
<a href="/etkinlik/konser-183" class="event-list-item">
  <div class="image"><img src="https://s.ankara.bel.tr/konser.jpg" /></div>
  <span class="category">Konser</span>
  <div class="info">
    <strong>Başkent Konseri</strong>
    <div><i class="fal fa-calendar"></i><span>10 Mayıs 2026 15:00</span></div>
    <div><i class="fal fa-location-dot"></i><span>Gençlik Parkı</span></div>
  </div>
</a>`;

describe("AnkaraAPI (EGO, ASKİ, ABB), Güvenlik, CLI ve MCP Testleri", () => {
    afterEach(() => {
        vi.restoreAllMocks();
        process.exitCode = undefined;
    });

    it("tüm EGO, ASKİ ve ABB servis metotlarını doğru ayrıştırır ve health check sağlıklı döner", async () => {
        const { fetch } = createMockClient([
            { match: "FNC=Otobusler", response: { json: { table: [{ hat_no: "481", sure: "5 dk" }] } } },
            {
                match: (url) => url.includes("FNC=Otobus") && url.includes("DURAK="),
                response: { json: { table: [{ hat_no: "481", sure: "4 dk" }] } },
            },
            {
                match: (url) => url.includes("FNC=Otobus") && !url.includes("DURAK="),
                response: {
                    json: {
                        table: [{ arac_no: "22-412", plaka_no: "06 CZK 588", lat: "39.9338", lng: "32.8537" }],
                    },
                },
            },
            { match: "FNC=HareketSaatleri", response: { json: { table: [{ hat_no: "481", sure: "22:00" }] } } },
            { match: "FNC=HatAra", response: { json: { table: [{ id: "426", kod: "481", ad: "UYANIŞ-KIZILAY" }] } } },
            {
                match: "FNC=Duraklar",
                response: { json: { table: [{ id: "1", kod: "10940", ad: "KIZILAY", lat: "39.92", lng: "32.85" }] } },
            },
            {
                match: "FNC=YakinDuraklar",
                response: { json: { table: [{ id: "2", kod: "M1", ad: "KIZILAY", lat: "39.9207", lng: "32.8541" }] } },
            },
            { match: "FNC=Duyurular", response: { json: { table: [{ id: "7789", baslik: "Yeni hat duyurusu" }] } } },
            {
                match: "FNC=DuraktanGecisSaatleri",
                response: { json: { table: [{ tur: "HAFTA İÇİ", saat: "06", dakika: "40", detay: "" }] } },
            },
            { match: "ego.gov.tr/tr/hareketsaatleri", response: { text: SAMPLE_EGO_HAREKET_HTML } },
            {
                match: "aski.gov.tr/TR/Default.aspx/Counter1",
                response: { json: { d: { success: true, BarajDegeri: "32.17", SonucSu: "39.24" } } },
            },
            { match: "aski.gov.tr/TR/Baraj.aspx", response: { text: SAMPLE_ASKI_BARAJ_HTML } },
            { match: "aski.gov.tr/TR/Kesinti.aspx", response: { text: SAMPLE_ASKI_KESINTI_HTML } },
            { match: "aski.gov.tr/tr/KioksNoktalar.aspx", response: { text: SAMPLE_ASKI_KIOSK_HTML } },
            { match: "ankara.bel.tr/hal-fiyatlari", response: { text: SAMPLE_ABB_HAL_HTML } },
            { match: "ankara.bel.tr/duyurular", response: { text: SAMPLE_ABB_DUYURU_HTML } },
            { match: "ankara.bel.tr/haberler", response: { text: SAMPLE_ABB_HABER_HTML } },
            { match: "ankara.bel.tr/ihaleler", response: { text: SAMPLE_ABB_IHALE_HTML } },
            { match: "ankara.bel.tr/etkinlikler", response: { text: SAMPLE_ABB_ETKINLIK_HTML } },
        ]);

        const api = new AnkaraAPI({ fetch });

        // EGO (10 methods)
        expect((await api.ego.getDurakOtobusleri(10940))[0].hat_no).toBe("481");
        expect((await api.ego.getHatDurakOtobusleri("481", 10940))[0].sure).toBe("4 dk");
        expect((await api.ego.getHareketSaatleri("481"))[0].sure).toBe("22:00");
        expect((await api.ego.araHat("481"))[0].kod).toBe("481");
        const stops = await api.ego.araDurak("KIZILAY");
        expect(toGeoJSON(stops).features[0].geometry.coordinates).toEqual([32.85, 39.92]);
        expect((await api.ego.getYakinDuraklar(39.9208, 32.8541))[0].kod).toBe("M1");
        expect((await api.ego.getDuyurular())[0].id).toBe("7789");
        const liveBuses = await api.ego.getHatOtobusleri("481");
        expect(liveBuses[0].plaka_no).toBe("06 CZK 588");
        expect(toGeoJSON(liveBuses).features[0].geometry.coordinates).toEqual([32.8537, 39.9338]);
        expect((await api.ego.getDurakGecisSaatleri("481", 10940))[0].saat).toBe("06");
        const hatDetay = await api.ego.getHatGuzergahVeSaatler("481");
        expect(hatDetay.hatAdi).toBe("UYANIŞ-KIZILAY");
        expect(hatDetay.kalkisYeri).toContain("KEÇİÖREN");
        expect(hatDetay.duraklar).toHaveLength(2);
        expect(hatDetay.duraklar[0].durakAdi).toBe("GÜLBABA CD.");

        // ASKİ (4 methods)
        const barajOzet = await api.aski.getBarajDolulukOzeti();
        expect(barajOzet).toEqual({ aktifDolulukYuzde: 32.17, toplamDolulukYuzde: 39.24, success: true });
        const barajlar = await api.aski.getBarajlar();
        expect(barajlar.toplamHacimM3).toBe(1454666000);
        expect(barajlar.toplamSuMiktariM3).toBe(570837000);
        expect(barajlar.toplamDolulukYuzde).toBe(39.24);
        expect(barajlar.barajlar).toHaveLength(2);
        expect(barajlar.barajlar[0].ad).toBe("Çamlıdere Barajı");
        expect(barajlar.barajlar[1].toplamHacimM3).toBe(22961000);
        expect(barajlar.aylikGelenSu.buYil[0].suMiktariM3).toBe(55762949);
        expect((await api.aski.getSuKesintileri())[0].baslik).toContain("ÇANKAYA");
        const kiosks = await api.aski.getKioskNoktalari("çankaya");
        expect(kiosks).toHaveLength(1);
        expect(toGeoJSON(kiosks).features[0].geometry.coordinates).toEqual([32.8541, 39.9208]);
        expect(await api.aski.getKioskNoktalari()).toHaveLength(2);

        // ABB (5 methods)
        const hal = await api.abb.getHalFiyatlari({ type: "vegetable", date: "29.12.2026" });
        expect(hal[0]).toMatchObject({ urunAdi: "Domates", enDusukFiyat: 25.5, enYuksekFiyat: 45 });
        expect((await api.abb.getDuyurular())[0]).toMatchObject({
            baslik: "YENİ DUYURU",
            url: "https://www.ankara.bel.tr/duyurular/duyuru-1456",
        });
        expect((await api.abb.getHaberler())[0].gorselUrl).toBe("https://s.ankara.bel.tr/haber.jpg");
        expect((await api.abb.getIhaleler())[0]).toMatchObject({
            ihaleKayitNo: "2026/2635895",
            ilgiliBirim: "Fen İşleri",
        });
        expect((await api.abb.getEtkinlikler())[0]).toMatchObject({
            baslik: "Başkent Konseri",
            kategori: "Konser",
            mekan: "Gençlik Parkı",
        });

        // Health check across all 3 sources
        const report = await checkApiHealth(api);
        expect(report.overallStatus).toBe("healthy");
        expect(report.healthy).toBe(5);
    });

    it("SSRF/path traversal ve zaman aşımı koruması çalışır", async () => {
        const client = new AnkaraClient({ fetch: vi.fn() });
        await expect(client.get("../secret")).rejects.toThrow("Geçersiz veya güvensiz");
        await expect(client.get("http://evil.example/a")).rejects.toThrow("Geçersiz veya güvensiz");

        const { client: slow } = createMockClient([{ match: "action.asp", response: { delayMs: 150, json: {} } }], {
            timeoutMs: 25,
        });
        await expect(slow.get("hibrit/action.asp")).rejects.toBeInstanceOf(TimeoutError);
    });

    it("ankara-cli ve ankara-mcp tüm yeni kaynaklarla uçtan uca çalışır", async () => {
        const logs: string[] = [];
        vi.spyOn(console, "log").mockImplementation((m?: unknown) => logs.push(String(m ?? "")));
        const { client, fetch } = createMockClient([
            { match: "FNC=HatAra", response: { json: { table: [{ id: "426", kod: "481", ad: "UYANIŞ" }] } } },
            { match: "FNC=Otobusler", response: { json: { table: [{ hat_no: "481", sure: "3 dk" }] } } },
            { match: "aski.gov.tr/TR/Baraj.aspx", response: { text: SAMPLE_ASKI_BARAJ_HTML } },
            { match: "ankara.bel.tr/hal-fiyatlari", response: { text: SAMPLE_ABB_HAL_HTML } },
        ]);

        const program = createProgram(() => client);
        await program.parseAsync(["node", "ankara-cli", "--compact", "hat-ara", "481", "--format", "json"]);
        expect(JSON.parse(logs[0])[0].kod).toBe("481");

        await program.parseAsync(["node", "ankara-cli", "--compact", "barajlar", "--format", "json"]);
        expect(JSON.parse(logs[1]).toplamDolulukYuzde).toBe(39.24);

        await program.parseAsync([
            "node",
            "ankara-cli",
            "--compact",
            "hal",
            "vegetable",
            "--date",
            "29.12.2026",
            "--format",
            "json",
        ]);
        expect(JSON.parse(logs[2])[0].urunAdi).toBe("Domates");

        const api = new AnkaraAPI({ fetch });
        const endpoints = getEndpoints(api);
        expect(endpoints).toContain("ego.getDurakOtobusleri");
        expect(endpoints).toContain("ego.getDurakGecisSaatleri");
        expect(endpoints).toContain("aski.getBarajlar");
        expect(endpoints).toContain("abb.getHalFiyatlari");

        const [ct, st] = InMemoryTransport.createLinkedPair();
        const server = createMcpServer(api);
        const mcpClient = new Client({ name: "test", version: "1.0.0" });
        await Promise.all([server.connect(st), mcpClient.connect(ct)]);
        try {
            const res = await mcpClient.callTool({ name: "get_stop_arrivals", arguments: { stop_code: "10940" } });
            expect(res.isError).toBeFalsy();
            expect((res.structuredContent as any).count).toBe(1);

            const damRes = await mcpClient.callTool({ name: "get_dam_levels", arguments: {} });
            expect(damRes.isError).toBeFalsy();
            expect((damRes.structuredContent as any).toplamDolulukYuzde).toBe(39.24);

            const halRes = await mcpClient.callTool({
                name: "get_market_prices",
                arguments: { type: "vegetable", date: "29.12.2026" },
            });
            expect(halRes.isError).toBeFalsy();
            expect((halRes.structuredContent as any).count).toBe(1);
        } finally {
            await Promise.all([mcpClient.close(), server.close()]);
        }
    });
});
