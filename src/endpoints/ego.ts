import { AnkaraClient, RequestOptions } from "../client.js";
import { parseHtmlTableRows } from "../common/utils/html.js";

const EGO_WEB_BASE_URL = "https://www.ego.gov.tr";

export interface EgoTableEnvelope<T> {
    table?: T[];
}

export interface EgoHat {
    id: string;
    tur?: string;
    kod: string;
    ad: string;
    sure?: string;
    [key: string]: unknown;
}

export interface EgoDurak {
    id: string;
    kod: string;
    ad: string;
    konum?: string;
    lat?: string;
    lng?: string;
    mesafe?: string | number;
    [key: string]: unknown;
}

export interface EgoOtobusVaris {
    arac_no?: string;
    plaka_no?: string;
    lat?: string;
    lng?: string;
    hiz?: string;
    durak_no?: string;
    onceki_durak_no?: string;
    konum_tarihi?: string;
    aci?: string;
    sure?: string;
    detay?: string;
    hat_kod?: string;
    hat_no?: string;
    hat_kisa?: string;
    hat_ad?: string;
    [key: string]: unknown;
}

export interface EgoGecisSaati {
    tur: string;
    saat: string;
    dakika: string;
    detay?: string;
    [key: string]: unknown;
}

export interface EgoGuzergahDurak {
    sira: number;
    durakNo: string;
    durakAdi: string;
    adres: string;
}

export interface EgoHatDetay {
    hatNo: string;
    hatAdi: string;
    kalkisYeri: string;
    varisYeri: string;
    hareketSaatleri: {
        haftaIci: string;
        cumartesi: string;
        pazar: string;
    };
    duraklar: EgoGuzergahDurak[];
}

export interface EgoDuyuru {
    id: string;
    baslik: string;
    tarih?: string;
    [key: string]: unknown;
}

function unwrapTable<T>(res: EgoTableEnvelope<T> | T[]): T[] {
    if (Array.isArray(res)) return res;
    return Array.isArray(res?.table) ? res.table : [];
}

export function ego(client: AnkaraClient) {
    return {
        /** Belirli bir EGO durağından geçen anlık otobüs ve varış sürelerini döndürür. */
        async getDurakOtobusleri(
            durakNo: string | number,
            requestOptions?: RequestOptions<EgoTableEnvelope<EgoOtobusVaris>>,
        ): Promise<EgoOtobusVaris[]> {
            const res = await client.get<EgoTableEnvelope<EgoOtobusVaris>>(
                "mblSrv14/service.asp",
                { FNC: "Otobusler", VER: "3.1.0", LAN: "tr", DURAK: String(durakNo) },
                requestOptions,
            );
            return unwrapTable(res);
        },

        /** Belirli bir hat ve durak için canlı otobüs varış (ETA) bilgisini döndürür. */
        async getHatDurakOtobusleri(
            hatKodu: string,
            durakNo: string | number,
            requestOptions?: RequestOptions<EgoTableEnvelope<EgoOtobusVaris>>,
        ): Promise<EgoOtobusVaris[]> {
            const res = await client.get<EgoTableEnvelope<EgoOtobusVaris>>(
                "mblSrv14/service.asp",
                { FNC: "Otobus", VER: "3.1.0", LAN: "tr", HAT: hatKodu, DURAK: String(durakNo) },
                requestOptions,
            );
            return unwrapTable(res);
        },

        /** Belirli bir EGO hattının hareket saatlerini döndürür. */
        async getHareketSaatleri(
            hatKodu: string,
            requestOptions?: RequestOptions<EgoTableEnvelope<EgoOtobusVaris>>,
        ): Promise<EgoOtobusVaris[]> {
            const res = await client.get<EgoTableEnvelope<EgoOtobusVaris>>(
                "mblSrv14/service.asp",
                { FNC: "HareketSaatleri", VER: "3.1.0", LAN: "tr", HAT: hatKodu },
                requestOptions,
            );
            return unwrapTable(res);
        },

        /** EGO hatlarını hat kodu veya adına göre arar (boş verilirse tüm hatlar). */
        async araHat(query = "", requestOptions?: RequestOptions<EgoTableEnvelope<EgoHat>>): Promise<EgoHat[]> {
            const res = await client.get<EgoTableEnvelope<EgoHat>>(
                "hibrit/action.asp",
                { FNC: "HatAra", QUERY: query },
                requestOptions,
            );
            return unwrapTable(res);
        },

        /** EGO duraklarını ad veya semt adına göre arar. */
        async araDurak(
            query: string,
            requestOptions?: RequestOptions<EgoTableEnvelope<EgoDurak>>,
        ): Promise<EgoDurak[]> {
            const res = await client.get<EgoTableEnvelope<EgoDurak>>(
                "hibrit/action.asp",
                { FNC: "Duraklar", QUERY: query },
                requestOptions,
            );
            return unwrapTable(res);
        },

        /** Verilen enlem/boylam çevresindeki EGO duraklarını ve metro istasyonlarını döndürür. */
        async getYakinDuraklar(
            lat: number,
            lng: number,
            mesafeMetre = 500,
            requestOptions?: RequestOptions<EgoTableEnvelope<EgoDurak>>,
        ): Promise<EgoDurak[]> {
            const res = await client.get<EgoTableEnvelope<EgoDurak>>(
                "hibrit/action.asp",
                { FNC: "YakinDuraklar", LAT: lat, LNG: lng, MSF: mesafeMetre },
                requestOptions,
            );
            return unwrapTable(res);
        },

        /** Güncel EGO ulaşım duyurularını listeler. */
        async getDuyurular(requestOptions?: RequestOptions<EgoTableEnvelope<EgoDuyuru>>): Promise<EgoDuyuru[]> {
            const res = await client.get<EgoTableEnvelope<EgoDuyuru>>(
                "hibrit/action.asp",
                { FNC: "Duyurular" },
                requestOptions,
            );
            return unwrapTable(res);
        },

        /** Belirli bir EGO hattındaki tüm aktif otobüslerin canlı GPS konum, hız ve trafik bilgilerini döndürür (`toGeoJSON` uyumlu). */
        async getHatOtobusleri(
            hatKodu: string,
            requestOptions?: RequestOptions<EgoTableEnvelope<EgoOtobusVaris>>,
        ): Promise<EgoOtobusVaris[]> {
            const res = await client.get<EgoTableEnvelope<EgoOtobusVaris>>(
                "mblSrv14/service.asp",
                { FNC: "Otobus", VER: "3.1.0", LAN: "tr", HAT: hatKodu },
                requestOptions,
            );
            return unwrapTable(res);
        },

        /** Belirli bir hattın belirtilen duraktan planlanan geçiş saatlerini (hafta içi / hafta sonu) döndürür. */
        async getDurakGecisSaatleri(
            hatKodu: string,
            durakNo: string | number,
            requestOptions?: RequestOptions<EgoTableEnvelope<EgoGecisSaati>>,
        ): Promise<EgoGecisSaati[]> {
            const res = await client.get<EgoTableEnvelope<EgoGecisSaati>>(
                "hibrit/action.asp",
                { FNC: "DuraktanGecisSaatleri", HAT: hatKodu, DURAK: String(durakNo) },
                requestOptions,
            );
            return unwrapTable(res);
        },

        /** EGO resmi web sayfasından bir hattın hareket saatlerini (hafta içi/cumartesi/pazar) ve sıralı durak güzergahını döndürür. */
        async getHatGuzergahVeSaatler(hatKodu: string, requestOptions?: RequestOptions<string>): Promise<EgoHatDetay> {
            const url = `${EGO_WEB_BASE_URL}/tr/hareketsaatleri?hat_no=${encodeURIComponent(hatKodu)}`;
            const html = await client.getText(url, requestOptions);
            const tables = [...html.matchAll(/<table[\s\S]*?<\/table>/gi)].map((m) => parseHtmlTableRows(m[0]));

            const infoMap = new Map<string, string>();
            for (const row of tables[0] ?? []) {
                if (row.length >= 3) infoMap.set(row[0].toLocaleLowerCase("tr-TR"), row[2]);
            }

            const scheduleRow = tables[1]?.[1] ?? [];
            const duraklar: EgoGuzergahDurak[] = (tables[2] ?? [])
                .slice(1)
                .filter((r) => r.length >= 4 && r[1])
                .map((r, idx) => ({
                    sira: Number.parseInt(r[0], 10) || idx + 1,
                    durakNo: r[1],
                    durakAdi: r[2],
                    adres: r[3],
                }));

            return {
                hatNo: infoMap.get("hat no") ?? hatKodu,
                hatAdi: infoMap.get("hat adı") ?? "",
                kalkisYeri: infoMap.get("kalkış yeri") ?? "",
                varisYeri: infoMap.get("varış yeri") ?? "",
                hareketSaatleri: {
                    haftaIci: scheduleRow[0] ?? "",
                    cumartesi: scheduleRow[1] ?? "",
                    pazar: scheduleRow[2] ?? "",
                },
                duraklar,
            };
        },
    };
}
