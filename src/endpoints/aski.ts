import { AnkaraClient, RequestOptions } from "../client.js";
import { parseHtmlTableRows, parseTurkishNumber, stripHtml } from "../common/utils/html.js";

const ASKI_BASE_URL = "https://www.aski.gov.tr";

export interface AskiBarajOzet {
    aktifDolulukYuzde: number;
    toplamDolulukYuzde: number;
    success: boolean;
}

export interface AskiBarajDetay {
    ad: string;
    aktarim?: string;
    toplamHacimM3: number | null;
    suMiktariM3: number | null;
    dolulukYuzde: number | null;
}

export interface AskiAylikSu {
    donem: string;
    suMiktariM3: number | null;
}

export interface AskiBarajRaporu {
    tarih: string | null;
    oncekiYilTarih: string | null;
    toplamHacimM3: number | null;
    toplamSuMiktariM3: number | null;
    aktifSuMiktariM3: number | null;
    toplamDolulukYuzde: number | null;
    aktifDolulukYuzde: number | null;
    sehreVerilenSuM3: number | null;
    barajlaraGelenSuM3: number | null;
    ivedikSuM3: number | null;
    barajlar: AskiBarajDetay[];
    aylikGelenSu: {
        oncekiYil: AskiAylikSu[];
        buYil: AskiAylikSu[];
    };
}

export interface AskiSuKesintisi {
    baslik: string;
    detay: string;
}

export interface AskiKiosk {
    ilce: string;
    ad: string;
    adres: string;
    lat: number | null;
    lng: number | null;
    haritaUrl?: string;
}

export interface AskiCounterEnvelope {
    d?:
        | {
              success?: boolean;
              BarajDegeri?: string | number;
              SonucSu?: string | number;
          }
        | string;
}

function extractSpanValue(html: string, id: string): string | undefined {
    const match = html.match(new RegExp(`<span[^>]*id=["']${id}["'][^>]*>([\\s\\S]*?)<\\/span>`, "i"));
    return match ? stripHtml(match[1]) : undefined;
}

function parseMonthlyTable(tableHtml: string | undefined): AskiAylikSu[] {
    if (!tableHtml) return [];
    const rows = parseHtmlTableRows(tableHtml);
    return rows
        .slice(1)
        .filter((r) => r.length >= 2 && r[0])
        .map((r) => ({
            donem: r[0],
            suMiktariM3: parseTurkishNumber(r[r.length - 1]),
        }));
}

function parseDamDetailsTable(tableHtml: string | undefined): AskiBarajDetay[] {
    if (!tableHtml) return [];
    const rows = parseHtmlTableRows(tableHtml);
    return rows
        .slice(1)
        .filter((r) => r.length >= 4 && r[0])
        .map((r) => {
            const [rawName, aktarim] = r[0].split(/\s*-->\s*/);
            return {
                ad: rawName.trim(),
                ...(aktarim ? { aktarim: aktarim.trim() } : {}),
                toplamHacimM3: parseTurkishNumber(r[1]),
                suMiktariM3: parseTurkishNumber(r[2]),
                dolulukYuzde: parseTurkishNumber(r[3]),
            };
        });
}

function parseWaterOutages(html: string): AskiSuKesintisi[] {
    const headerEnd = html.indexOf("</header>");
    const footerStart = html.indexOf("<footer");
    const body = html.slice(headerEnd > -1 ? headerEnd + 9 : 0, footerStart > -1 ? footerStart : html.length);

    if (/Kesinti\s+Bulunamad/i.test(body)) return [];

    const items: AskiSuKesintisi[] = [];
    for (const m of body.matchAll(/<section[^>]*class="[^"]*toggle[^"]*"[^>]*>([\s\S]*?)<\/section>/gi)) {
        const titleMatch = m[1].match(/<(?:a|label|h[1-6])[^>]*>([\s\S]*?)<\/(?:a|label|h[1-6])>/i);
        const baslik = titleMatch ? stripHtml(titleMatch[1]) : "Su Kesintisi";
        const detay = stripHtml(m[1].replace(titleMatch?.[0] ?? "", ""));
        if (detay) items.push({ baslik, detay });
    }
    if (items.length > 0) return items;

    for (const tableMatch of body.matchAll(/<table[\s\S]*?<\/table>/gi)) {
        const rows = parseHtmlTableRows(tableMatch[0]);
        for (const row of rows.slice(1)) {
            if (row.length >= 2) {
                items.push({ baslik: row[0], detay: row.slice(1).join(" | ") });
            }
        }
    }
    return items;
}

function parseKiosks(html: string): AskiKiosk[] {
    const kiosks: AskiKiosk[] = [];
    for (const block of html.matchAll(/<div class="col-lg-6">([\s\S]*?)<\/div>/gi)) {
        const content = block[1];
        const headingMatch = content.match(/<h4[^>]*>([\s\S]*?)<\/h4>/i);
        if (!headingMatch) continue;

        const ad = stripHtml(headingMatch[1]);
        const ilce = ad.split("-")[0]?.trim() || "";
        const adresMatch = content.match(/<strong>\s*Adres:\s*<\/strong>([\s\S]*?)<\/li>/i);
        const adres = adresMatch ? stripHtml(adresMatch[1]) : "";
        const mapMatch = content.match(
            /href=["'](https?:\/\/maps\.google\.com\/maps\?q=loc:([+-]?\d+(?:\.\d+)?),([+-]?\d+(?:\.\d+)?))["']/i,
        );

        kiosks.push({
            ilce,
            ad,
            adres,
            lat: mapMatch ? Number(mapMatch[2]) : null,
            lng: mapMatch ? Number(mapMatch[3]) : null,
            ...(mapMatch ? { haritaUrl: mapMatch[1] } : {}),
        });
    }
    return kiosks;
}

export function aski(client: AnkaraClient) {
    return {
        /** ASKİ resmi JSON servisinden Ankara barajlarının aktif ve toplam doluluk yüzdesini döndürür. */
        async getBarajDolulukOzeti(requestOptions?: RequestOptions<AskiCounterEnvelope>): Promise<AskiBarajOzet> {
            const res = await client.postJson<AskiCounterEnvelope>(
                `${ASKI_BASE_URL}/TR/Default.aspx/Counter1`,
                {},
                requestOptions,
            );
            let raw: { success?: boolean; BarajDegeri?: string | number; SonucSu?: string | number } | undefined;
            if (typeof res?.d === "string") {
                try {
                    raw = JSON.parse(res.d);
                } catch {
                    raw = undefined;
                }
            } else {
                raw = res?.d;
            }
            return {
                aktifDolulukYuzde: parseTurkishNumber(String(raw?.BarajDegeri ?? "")) ?? 0,
                toplamDolulukYuzde: parseTurkishNumber(String(raw?.SonucSu ?? "")) ?? 0,
                success: Boolean(raw?.success),
            };
        },

        /** ASKİ baraj doluluk raporunu (günlük özet, 10 barajın detayı ve aylık gelen su miktarları) döndürür. */
        async getBarajlar(requestOptions?: RequestOptions<string>): Promise<AskiBarajRaporu> {
            const html = await client.getText(`${ASKI_BASE_URL}/TR/Baraj.aspx`, requestOptions);
            const tables = [...html.matchAll(/<table[\s\S]*?<\/table>/gi)].map((m) => m[0]);

            return {
                tarih: extractSpanValue(html, "lblTarih2") ?? null,
                oncekiYilTarih: extractSpanValue(html, "lblTarih1") ?? null,
                toplamHacimM3: parseTurkishNumber(extractSpanValue(html, "LblHacim")),
                toplamSuMiktariM3: parseTurkishNumber(extractSpanValue(html, "LblSuMiktari2")),
                aktifSuMiktariM3: parseTurkishNumber(extractSpanValue(html, "AktifMiktar2")),
                toplamDolulukYuzde: parseTurkishNumber(extractSpanValue(html, "LblYuzde2")),
                aktifDolulukYuzde: parseTurkishNumber(extractSpanValue(html, "AktifYuzde2")),
                sehreVerilenSuM3: parseTurkishNumber(extractSpanValue(html, "LblSehreVerilen2")),
                barajlaraGelenSuM3: parseTurkishNumber(extractSpanValue(html, "LblBarajGelen2")),
                ivedikSuM3: parseTurkishNumber(extractSpanValue(html, "LblIvedik2")),
                barajlar: parseDamDetailsTable(tables[3]),
                aylikGelenSu: {
                    oncekiYil: parseMonthlyTable(tables[1]),
                    buYil: parseMonthlyTable(tables[2]),
                },
            };
        },

        /** ASKİ güncel su kesintisi ve arıza bildirimlerini listeler (aktif kesinti yoksa boş dizi). */
        async getSuKesintileri(requestOptions?: RequestOptions<string>): Promise<AskiSuKesintisi[]> {
            const html = await client.getText(`${ASKI_BASE_URL}/TR/Kesinti.aspx`, requestOptions);
            return parseWaterOutages(html);
        },

        /** ASKİ Sumatik/Kiosk noktalarını koordinatlarıyla döndürür (`toGeoJSON` uyumlu). */
        async getKioskNoktalari(ilce?: string, requestOptions?: RequestOptions<string>): Promise<AskiKiosk[]> {
            const html = await client.getText(`${ASKI_BASE_URL}/tr/KioksNoktalar.aspx`, requestOptions);
            const all = parseKiosks(html);
            if (!ilce?.trim()) return all;
            const needle = ilce.trim().toLocaleUpperCase("tr-TR");
            return all.filter((k) => k.ilce.toLocaleUpperCase("tr-TR").includes(needle));
        },
    };
}
