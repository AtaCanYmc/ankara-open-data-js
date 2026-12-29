import { AnkaraClient, RequestOptions } from "../client.js";
import { parseHtmlTableRows, parseTurkishNumber, resolveUrl, stripHtml } from "../common/utils/html.js";

const ABB_BASE_URL = "https://www.ankara.bel.tr";

export type AbbHalUrunTuru = "vegetable" | "fruit" | "imported" | "fish";

export interface AbbHalFiyatSecenekleri {
    /** Ürün kategorisi. Varsayılan: "vegetable" */
    type?: AbbHalUrunTuru;
    /** DD.MM.YYYY biçiminde tarih. Varsayılan: bugünün tarihi (Türkiye saati). */
    date?: string;
}

export interface AbbHalFiyati {
    urunAdi: string;
    urunTuru: string;
    birim: string;
    enDusukFiyat: number | null;
    enYuksekFiyat: number | null;
    tarih: string;
}

export interface AbbDuyuru {
    baslik: string;
    tarih: string;
    url: string;
}

export interface AbbHaber {
    baslik: string;
    tarih: string;
    url: string;
    gorselUrl?: string;
}

export interface AbbIhale {
    baslik: string;
    ihaleTarihi?: string;
    ihaleKayitNo?: string;
    ilgiliBirim?: string;
    url: string;
}

export interface AbbEtkinlik {
    baslik: string;
    kategori?: string;
    tarih?: string;
    mekan?: string;
    url: string;
    gorselUrl?: string;
}

function formatTodayTr(): string {
    const parts = new Intl.DateTimeFormat("tr-TR", {
        timeZone: "Europe/Istanbul",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
    }).formatToParts(new Date());
    const day = parts.find((p) => p.type === "day")?.value ?? "01";
    const month = parts.find((p) => p.type === "month")?.value ?? "01";
    const year = parts.find((p) => p.type === "year")?.value ?? "2026";
    return `${day}.${month}.${year}`;
}

function parseHalTable(html: string): AbbHalFiyati[] {
    const tableMatch = html.match(/<table[\s\S]*?<\/table>/i);
    if (!tableMatch) return [];
    const rows = parseHtmlTableRows(tableMatch[0]);
    return rows
        .slice(1)
        .filter((r) => r.length >= 6 && r[0])
        .map((r) => ({
            urunAdi: r[0],
            urunTuru: r[1],
            birim: r[2],
            enDusukFiyat: parseTurkishNumber(r[3]),
            enYuksekFiyat: parseTurkishNumber(r[4]),
            tarih: r[5],
        }));
}

function parseAnnouncements(html: string): AbbDuyuru[] {
    const items: AbbDuyuru[] = [];
    const regex =
        /<a[^>]+href=["'](\/duyurular\/[^"']+)["'][^>]*class="[^"]*announcement-list-item[^"]*"[^>]*>([\s\S]*?)<\/a>/gi;
    for (const m of html.matchAll(regex)) {
        const dateMatch = m[2].match(/<span class="date">([\s\S]*?)<\/span>/i);
        const titleMatch = m[2].match(/<span class="title">([\s\S]*?)<\/span>/i);
        const baslik = titleMatch ? stripHtml(titleMatch[1]) : stripHtml(m[2]);
        if (!baslik) continue;
        items.push({
            baslik,
            tarih: dateMatch ? stripHtml(dateMatch[1]) : "",
            url: resolveUrl(ABB_BASE_URL, m[1]),
        });
    }
    return items;
}

function parseNews(html: string): AbbHaber[] {
    const items: AbbHaber[] = [];
    const regex = /<a[^>]+class="[^"]*news-item[^"]*"[^>]+href=["'](\/haberler\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    for (const m of html.matchAll(regex)) {
        const body = m[2];
        const dateMatch = body.match(/<div class="info">[\s\S]*?<span>([\s\S]*?)<\/span>/i);
        const titleMatch = body.match(/<strong>([\s\S]*?)<\/strong>/i);
        const imgMatch = body.match(/data-src=["']([^"']+)["']/i) ?? body.match(/<img[^>]+src=["']([^"']+)["']/i);
        const baslik = titleMatch ? stripHtml(titleMatch[1]) : stripHtml(body);
        if (!baslik) continue;
        items.push({
            baslik,
            tarih: dateMatch ? stripHtml(dateMatch[1]) : "",
            url: resolveUrl(ABB_BASE_URL, m[1]),
            ...(imgMatch ? { gorselUrl: resolveUrl(ABB_BASE_URL, imgMatch[1]) } : {}),
        });
    }
    return items;
}

function parseTenders(html: string): AbbIhale[] {
    const items: AbbIhale[] = [];
    const chunks = html.split(/<div class="tender-list-item">/i).slice(1);
    for (const chunk of chunks) {
        const titleMatch = chunk.match(/<strong[^>]*>([\s\S]*?)<\/strong>/i);
        const linkMatch = chunk.match(/href=["'](\/ihaleler\/detay\/[^"']+)["']/i);
        if (!titleMatch || !linkMatch) continue;

        const attrs: Record<string, string> = {};
        for (const attr of chunk.matchAll(
            /<div class="attribute">\s*<label>([\s\S]*?)<\/label>\s*<span>([\s\S]*?)<\/span>/gi,
        )) {
            attrs[stripHtml(attr[1]).replace(/:$/, "").trim()] = stripHtml(attr[2]);
        }

        items.push({
            baslik: stripHtml(titleMatch[1]),
            ...(attrs["İhale Tarihi"] ? { ihaleTarihi: attrs["İhale Tarihi"] } : {}),
            ...(attrs["İhale Kayıt No"] ? { ihaleKayitNo: attrs["İhale Kayıt No"] } : {}),
            ...(attrs["İlgili Birim"] ? { ilgiliBirim: attrs["İlgili Birim"] } : {}),
            url: resolveUrl(ABB_BASE_URL, linkMatch[1]),
        });
    }
    return items;
}

function parseEvents(html: string): AbbEtkinlik[] {
    const items: AbbEtkinlik[] = [];
    const regex =
        /<a[^>]+href=["'](\/etkinlik\/[^"']+)["'][^>]*class="[^"]*event-list-item[^"]*"[^>]*>([\s\S]*?)<\/a>/gi;
    for (const m of html.matchAll(regex)) {
        const body = m[2];
        const titleMatch = body.match(/<strong>([\s\S]*?)<\/strong>/i);
        const categoryMatch = body.match(/<span class="category">([\s\S]*?)<\/span>/i);
        const dateMatch = body.match(/fa-calendar[^>]*><\/i>\s*<span>([\s\S]*?)<\/span>/i);
        const venueMatch = body.match(/fa-location-dot[^>]*><\/i>\s*<span>([\s\S]*?)<\/span>/i);
        const imgMatch = body.match(/<img[^>]+src=["']([^"']+)["']/i);
        const baslik = titleMatch ? stripHtml(titleMatch[1]) : stripHtml(body);
        if (!baslik) continue;
        items.push({
            baslik,
            ...(categoryMatch ? { kategori: stripHtml(categoryMatch[1]) } : {}),
            ...(dateMatch ? { tarih: stripHtml(dateMatch[1]) } : {}),
            ...(venueMatch ? { mekan: stripHtml(venueMatch[1]) } : {}),
            url: resolveUrl(ABB_BASE_URL, m[1]),
            ...(imgMatch ? { gorselUrl: resolveUrl(ABB_BASE_URL, imgMatch[1]) } : {}),
        });
    }
    return items;
}

export function abb(client: AnkaraClient) {
    return {
        /** Ankara Toptancı Hal günlük meyve, sebze, ithal ürün ve balık fiyatlarını döndürür. */
        async getHalFiyatlari(
            options: AbbHalFiyatSecenekleri = {},
            requestOptions?: RequestOptions<string>,
        ): Promise<AbbHalFiyati[]> {
            const type = options.type ?? "vegetable";
            const date = options.date ?? formatTodayTr();
            const html = await client.postFormText(`${ABB_BASE_URL}/hal-fiyatlari`, { date, type }, requestOptions);
            return parseHalTable(html);
        },

        /** Ankara Büyükşehir Belediyesi güncel duyurularını listeler. */
        async getDuyurular(requestOptions?: RequestOptions<string>): Promise<AbbDuyuru[]> {
            const html = await client.getText(`${ABB_BASE_URL}/duyurular`, requestOptions);
            return parseAnnouncements(html);
        },

        /** Ankara Büyükşehir Belediyesi güncel haberlerini listeler. */
        async getHaberler(requestOptions?: RequestOptions<string>): Promise<AbbHaber[]> {
            const html = await client.getText(`${ABB_BASE_URL}/haberler`, requestOptions);
            return parseNews(html);
        },

        /** Ankara Büyükşehir Belediyesi açık ihale ilanlarını listeler. */
        async getIhaleler(requestOptions?: RequestOptions<string>): Promise<AbbIhale[]> {
            const html = await client.getText(`${ABB_BASE_URL}/ihaleler`, requestOptions);
            return parseTenders(html);
        },

        /** Ankara Büyükşehir Belediyesi kültür, sanat ve şehir etkinliklerini listeler. */
        async getEtkinlikler(requestOptions?: RequestOptions<string>): Promise<AbbEtkinlik[]> {
            const html = await client.getText(`${ABB_BASE_URL}/etkinlikler`, requestOptions);
            return parseEvents(html);
        },
    };
}
