const NAMED_ENTITIES: Record<string, string> = {
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'",
    nbsp: " ",
    ouml: "ö",
    Ouml: "Ö",
    uuml: "ü",
    Uuml: "Ü",
    ccedil: "ç",
    Ccedil: "Ç",
    rsquo: "’",
    lsquo: "‘",
    rdquo: "”",
    ldquo: "“",
    ndash: "–",
    mdash: "—",
};

/** HTML karakter varlıklarını (sayısal ve yaygın isimli) UTF-8 metne çözer. */
export function decodeHtmlEntities(input: string): string {
    return input
        .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
        .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
        .replace(/&([a-zA-Z]+);/g, (full, name) => NAMED_ENTITIES[name] ?? full);
}

/** HTML etiketlerini temizler, varlıkları çözer ve boşlukları sıkıştırır. */
export function stripHtml(input: string): string {
    return decodeHtmlEntities(input.replace(/<[^>]+>/g, " "))
        .replace(/\s+/g, " ")
        .trim();
}

/** Bir HTML `<table>` içeriğini satır/hücre matrisine çevirir. */
export function parseHtmlTableRows(tableHtml: string): string[][] {
    const rows: string[][] = [];
    for (const rowMatch of tableHtml.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
        const cells = [...rowMatch[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((c) => stripHtml(c[1]));
        if (cells.length > 0) rows.push(cells);
    }
    return rows;
}

/** Türkçe biçimli sayıları ("1.454.666.000", "39,24", "% 32,17", "570.837.000 m3") sayıya çevirir. */
export function parseTurkishNumber(raw: string | undefined): number | null {
    if (!raw) return null;
    const match = raw.match(/(?:^|[^a-zA-ZçğıöşüÇĞİÖŞÜ])([+-]?\d[\d.,]*)/);
    if (!match) return null;
    const cleaned = match[1];

    // Binlik ayırıcı noktaları ve ondalık virgülü normalize et (örn. "1.454.666.000", "39,24", "22,961,000")
    let normalized = cleaned;
    const commaCount = (cleaned.match(/,/g) || []).length;
    const dotCount = (cleaned.match(/\./g) || []).length;

    if (commaCount > 1 && dotCount === 0) {
        normalized = cleaned.replace(/,/g, "");
    } else if (commaCount === 1) {
        normalized = cleaned.replace(/\./g, "").replace(",", ".");
    } else if (dotCount > 1) {
        normalized = cleaned.replace(/\./g, "");
    } else if (dotCount === 1 && /\.\d{3}$/.test(cleaned)) {
        normalized = cleaned.replace(/\./g, "");
    }

    const num = Number(normalized);
    return Number.isFinite(num) ? num : null;
}

/** Göreli URL'leri verilen taban adres ile tam URL'ye dönüştürür. */
export function resolveUrl(baseUrl: string, href: string): string {
    if (/^https?:\/\//i.test(href)) return href;
    return new URL(href, baseUrl).toString();
}
