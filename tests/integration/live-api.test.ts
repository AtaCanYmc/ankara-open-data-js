import { describe, expect, it } from "vitest";
import { AnkaraAPI, checkApiHealth } from "../../src/index.js";

const runLive = process.env.LIVE_API_TESTS === "1";

describe.skipIf(!runLive)("Ankara Canlı API Entegrasyon Testleri (EGO, ASKİ, ABB)", () => {
    const api = new AnkaraAPI({ timeoutMs: 15_000, retry: { retries: 2, baseDelayMs: 500 } });

    it("EGO canlı uç noktaları (hat, durak, yakın, geçiş saatleri, güzergah, duyuru) çalışır", async () => {
        const [hatlar, duraklar, yakin, duyurular, gecis, detay] = await Promise.all([
            api.ego.araHat("481"),
            api.ego.araDurak("KIZILAY"),
            api.ego.getYakinDuraklar(39.9208, 32.8541, 500),
            api.ego.getDuyurular(),
            api.ego.getDurakGecisSaatleri("481", "10940"),
            api.ego.getHatGuzergahVeSaatler("481"),
        ]);

        expect(hatlar.length).toBeGreaterThan(0);
        expect(duraklar.length).toBeGreaterThan(0);
        expect(yakin.length).toBeGreaterThan(0);
        expect(duyurular.length).toBeGreaterThan(0);
        expect(gecis.length).toBeGreaterThan(0);
        expect(detay.duraklar.length).toBeGreaterThan(0);
    });

    it("ASKİ canlı uç noktaları (baraj özeti, baraj raporu, kesintiler, kiosklar) çalışır", async () => {
        const [ozet, barajlar, kesintiler, kiosklar] = await Promise.all([
            api.aski.getBarajDolulukOzeti(),
            api.aski.getBarajlar(),
            api.aski.getSuKesintileri(),
            api.aski.getKioskNoktalari(),
        ]);

        expect(ozet.success).toBe(true);
        expect(ozet.toplamDolulukYuzde).toBeGreaterThan(0);
        expect(barajlar.barajlar.length).toBeGreaterThan(0);
        expect(Array.isArray(kesintiler)).toBe(true);
        expect(kiosklar.length).toBeGreaterThan(50);
    });

    it("ABB canlı uç noktaları (hal fiyatları, duyurular, haberler, ihaleler, etkinlikler) çalışır", async () => {
        const [hal, duyurular, haberler, ihaleler, etkinlikler] = await Promise.all([
            api.abb.getHalFiyatlari({ type: "vegetable" }),
            api.abb.getDuyurular(),
            api.abb.getHaberler(),
            api.abb.getIhaleler(),
            api.abb.getEtkinlikler(),
        ]);

        expect(hal.length).toBeGreaterThan(0);
        expect(duyurular.length).toBeGreaterThan(0);
        expect(haberler.length).toBeGreaterThan(0);
        expect(ihaleler.length).toBeGreaterThan(0);
        expect(etkinlikler.length).toBeGreaterThan(0);
    });

    it("checkApiHealth tüm canlı Ankara servislerinde sağlıklı rapor üretir", async () => {
        const report = await checkApiHealth(api, undefined, { timeoutMs: 15_000 });
        expect(report.totalProbes).toBe(5);
        expect(report.unhealthy).toBe(0);
    });
});
