import { fileURLToPath, pathToFileURL } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
    AbortError,
    AnkaraError,
    ApiError,
    MemoryCache,
    NetworkError,
    TimeoutError,
    ValidationError,
    assertArray,
    assertObject,
    calculateBackoff,
    coerceCsvCell,
    createArrayValidator,
    createMockClient,
    createObjectValidator,
    executeWithRetry,
    extractCoordinates,
    isAbortError,
    isPlainObject,
    isRetryableError,
    normalizeCoordinate,
    parseCsvLine,
    parseCsvRecords,
    parseCsvRow,
    parseRetryAfter,
    toGeoJSON,
    toGeoJSONFeature,
} from "../src/index.js";
import { isEntrypoint } from "../src/common/utils/entrypoint.js";
import {
    decodeHtmlEntities,
    parseHtmlTableRows,
    parseTurkishNumber,
    resolveUrl,
    stripHtml,
} from "../src/common/utils/html.js";

describe("MemoryCache", () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it("temel get/set/has/delete/clear/size işlemlerini ve TTL süresini yönetir", () => {
        vi.useFakeTimers();
        const cache = new MemoryCache({ defaultTtlMs: 100, maxItems: 3 });

        cache.set("a", 1);
        expect(cache.get<number>("a")).toBe(1);
        expect(cache.has("a")).toBe(true);
        expect(cache.size()).toBe(1);

        vi.advanceTimersByTime(150);
        expect(cache.get("a")).toBeUndefined();
        expect(cache.has("a")).toBe(false);
        expect(cache.size()).toBe(0);

        cache.set("b", 2, 500);
        expect(cache.delete("b")).toBe(true);
        expect(cache.delete("missing")).toBe(false);
        cache.set("c", 3);
        cache.clear();
        expect(cache.size()).toBe(0);
    });

    it("kapasite dolduğunda önce süresi dolan kayıtları, sonra en eski kaydı temizler", () => {
        vi.useFakeTimers();
        const cache = new MemoryCache({ defaultTtlMs: 1000, maxItems: 2 });

        cache.set("live", "stay", 5000);
        cache.set("short", "expire", 50);
        vi.advanceTimersByTime(100);

        // short süresi dolduğu için live silinmemeli
        cache.set("new", "fresh", 5000);
        expect(cache.get("live")).toBe("stay");
        expect(cache.get("new")).toBe("fresh");
        expect(cache.get("short")).toBeUndefined();

        // İkisi de canlıyken 3. kayıt gelirse en eski (live) atılır
        cache.set("third", "val", 5000);
        expect(cache.get("live")).toBeUndefined();
        expect(cache.get("new")).toBe("fresh");
        expect(cache.get("third")).toBe("val");
    });

    it("geçersiz yapıcı seçeneklerinde güvenli varsayılanlara döner", () => {
        const cache = new MemoryCache({ defaultTtlMs: -1, maxItems: 0 });
        cache.set("k", "v", -10);
        expect(cache.get("k")).toBe("v");
    });
});

describe("Errors", () => {
    it("tüm hata sınıflarını ve isAbortError yardımcı fonksiyonunu doğrular", () => {
        const base = new AnkaraError("genel", { code: "CUSTOM", url: "https://x" });
        expect(base.code).toBe("CUSTOM");
        expect(base.name).toBe("AnkaraError");

        const clientErr = new ApiError("bad", { status: 404, url: "https://x" });
        expect(clientErr.isClientError).toBe(true);
        expect(clientErr.isServerError).toBe(false);
        expect(clientErr.retryable).toBe(false);
        expect(clientErr.code).toBe("HTTP_CLIENT_ERROR");

        const rateErr = new ApiError("limit", { status: 429, retryAfterMs: 2000 });
        expect(rateErr.retryable).toBe(true);
        expect(rateErr.retryAfterMs).toBe(2000);

        const serverErr = new ApiError("srv", { status: 503 });
        expect(serverErr.isServerError).toBe(true);
        expect(serverErr.retryable).toBe(true);
        expect(serverErr.code).toBe("HTTP_SERVER_ERROR");

        const weirdErr = new ApiError("redirect", { status: 302, retryable: false });
        expect(weirdErr.code).toBe("API_ERROR");

        const timeout = new TimeoutError(500, { url: "https://x" });
        expect(timeout.timeoutMs).toBe(500);
        expect(timeout.code).toBe("TIMEOUT");

        const net = new NetworkError("conn reset");
        expect(net.code).toBe("NETWORK_ERROR");

        const abort = new AbortError();
        expect(abort.code).toBe("ABORTED");
        expect(isAbortError(abort)).toBe(true);
        expect(isAbortError({ name: "AbortError" })).toBe(true);
        expect(isAbortError({ code: "ABORT_ERR" })).toBe(true);
        expect(isAbortError(null)).toBe(false);
        expect(isAbortError(new Error("other"))).toBe(false);

        const val = new ValidationError("invalid", ["a: missing"]);
        expect(val.details).toEqual(["a: missing"]);
    });
});

describe("Retry Middleware", () => {
    it("parseRetryAfter saniye, HTTP-date ve geçersiz değerleri doğru ayrıştırır", () => {
        const now = Date.parse("2026-12-29T12:00:00Z");
        expect(parseRetryAfter("12", now)).toBe(12_000);
        expect(parseRetryAfter("0", now)).toBe(0);
        expect(parseRetryAfter("Tue, 29 Dec 2026 12:00:30 GMT", now)).toBe(30_000);
        expect(parseRetryAfter("Tue, 29 Dec 2026 11:59:00 GMT", now)).toBe(0);
        expect(parseRetryAfter("", now)).toBeUndefined();
        expect(parseRetryAfter("12345-678", now)).toBeUndefined();
        expect(parseRetryAfter("not-a-date", now)).toBeUndefined();
        expect(parseRetryAfter(null, now)).toBeUndefined();
    });

    it("calculateBackoff jitter açık/kapalı durumda sınırlar içinde kalır", () => {
        expect(calculateBackoff(1, { baseDelayMs: 100, maxDelayMs: 1000, jitter: false })).toBe(100);
        expect(calculateBackoff(3, { baseDelayMs: 100, maxDelayMs: 1000, jitter: false })).toBe(400);
        expect(calculateBackoff(10, { baseDelayMs: 100, maxDelayMs: 500, jitter: false })).toBe(500);

        vi.spyOn(Math, "random").mockReturnValue(0.5);
        expect(calculateBackoff(2, { baseDelayMs: 100, maxDelayMs: 1000, jitter: true })).toBe(100);
        vi.restoreAllMocks();
    });

    it("isRetryableError hata türlerini doğru sınıflandırır", () => {
        const codes = [408, 429, 500, 502, 503, 504];
        expect(isRetryableError(null, codes)).toBe(false);
        expect(isRetryableError(new AbortError(), codes)).toBe(false);
        expect(isRetryableError(new ValidationError("bad"), codes)).toBe(false);
        expect(isRetryableError(new ApiError("bad", { status: 400 }), codes)).toBe(false);
        expect(isRetryableError(new ApiError("srv", { status: 503 }), codes)).toBe(true);
        expect(isRetryableError(new TimeoutError(100), codes)).toBe(true);
        expect(isRetryableError(new NetworkError("fail"), codes)).toBe(true);
        expect(isRetryableError({ status: 429 }, codes)).toBe(true);
        expect(isRetryableError(new Error("HTTP 502 Bad Gateway"), codes)).toBe(true);
        expect(isRetryableError(new Error("ECONNRESET"), codes)).toBe(true);
        expect(isRetryableError(new Error("some logic bug"), codes)).toBe(false);
    });

    it("executeWithRetry yeniden deneme, Retry-After ve AbortSignal davranışlarını yönetir", async () => {
        // customConfig === false
        expect(await executeWithRetry(async () => "ok", false)).toBe("ok");
        // retries === 0
        expect(await executeWithRetry(async () => "ok0", { retries: 0 })).toBe("ok0");

        // Retry after transient ApiError
        let attempts = 0;
        const result = await executeWithRetry(
            async () => {
                attempts += 1;
                if (attempts < 3) {
                    throw new ApiError("rate", { status: 429, retryAfterMs: 5 });
                }
                return "recovered";
            },
            { retries: 3, baseDelayMs: 1, maxDelayMs: 10, jitter: false, maxRetryAfterMs: 10 },
        );
        expect(result).toBe("recovered");
        expect(attempts).toBe(3);

        // Pre-aborted signal
        const preAbort = new AbortController();
        preAbort.abort("cancelled");
        await expect(executeWithRetry(async () => "x", true, preAbort.signal)).rejects.toBeInstanceOf(AbortError);

        // Abort during sleep
        const midAbort = new AbortController();
        setTimeout(() => midAbort.abort("stop"), 15);
        await expect(
            executeWithRetry(
                async () => {
                    throw new NetworkError("down");
                },
                { retries: 2, baseDelayMs: 200, maxDelayMs: 200, jitter: false },
                midAbort.signal,
            ),
        ).rejects.toBeInstanceOf(AbortError);
    });
});

describe("Validation", () => {
    it("nesne ve dizi şemalarını tüm tiplerle doğrular", () => {
        expect(isPlainObject({})).toBe(true);
        expect(isPlainObject([])).toBe(false);
        expect(isPlainObject(null)).toBe(false);

        expect(assertObject({ a: 1 })).toEqual({ a: 1 });
        expect(() => assertObject("str")).toThrow(ValidationError);
        expect(assertArray([1])).toEqual([1]);
        expect(() => assertArray({})).toThrow(ValidationError);

        const validateObj = createObjectValidator({
            name: { type: "string" },
            count: { type: "number" },
            active: { type: "boolean" },
            tags: { type: "array" },
            meta: { type: "object", nullable: true },
            opt: { type: ["string", "number"], optional: true },
        });

        expect(validateObj({ name: "x", count: 2, active: true, tags: [], meta: null, opt: "ok" })).toMatchObject({
            name: "x",
        });

        expect(() => validateObj({ name: 123, count: Number.NaN, active: "no", tags: {}, meta: "bad" })).toThrow(
            ValidationError,
        );
        expect(() => validateObj({ name: "x", count: 1, active: true, tags: [] })).toThrow("meta: zorunlu alan eksik");
        expect(() => validateObj({ name: null, count: 1, active: true, tags: [], meta: null })).toThrow(
            "name: null olamaz",
        );

        const validateArr = createArrayValidator({ id: { type: "string" } });
        expect(validateArr([{ id: "1" }])).toEqual([{ id: "1" }]);
        expect(() => validateArr(["not-obj", { id: 42 }])).toThrow(ValidationError);
    });
});

describe("CSV", () => {
    it("tırnak, kaçış karakteri, BOM, sayı dönüşümü ve prototype pollution korumasını doğrular", () => {
        expect(parseCsvLine(' "a;b" ; "c""d" ; 42 \r', ";")).toEqual(["a;b", 'c"d', "42"]);
        expect(coerceCsvCell("42")).toBe(42);
        expect(coerceCsvCell("42", { parseNumbers: false })).toBe("42");
        expect(coerceCsvCell("abc")).toBe("abc");
        expect(coerceCsvCell("")).toBe("");

        const row = parseCsvRow<Record<string, unknown>>(
            "10940;KIZILAY;evil;1",
            ["kod", "ad", "__proto__", "constructor"],
            ";",
            { stringColumns: ["kod"] },
        );
        expect(row).toEqual({ kod: "10940", ad: "KIZILAY" });
        expect(Object.prototype.hasOwnProperty.call(row, "__proto__")).toBe(false);

        const records = parseCsvRecords<{ ad: string; fiyat: number }>("\uFEFF\n\nad;fiyat\nDomates;25.5\n\nBiber;30");
        expect(records).toEqual([
            { ad: "Domates", fiyat: 25.5 },
            { ad: "Biber", fiyat: 30 },
        ]);
        expect(parseCsvRecords("   \n  ")).toEqual([]);
    });
});

describe("GeoJSON", () => {
    it("tüm koordinat biçimlerini, WKT POINT'i ve EGO table zarfını dönüştürür", () => {
        expect(normalizeCoordinate("39,92")).toBe(39.92);
        expect(normalizeCoordinate("bad")).toBeNull();
        expect(normalizeCoordinate(Number.NaN)).toBeNull();
        expect(normalizeCoordinate(undefined)).toBeNull();

        expect(extractCoordinates(null)).toBeNull();
        expect(extractCoordinates({ ENLEM: "39.92", BOYLAM: "32.85" })).toEqual([32.85, 39.92]);
        expect(extractCoordinates({ location: "POINT(32.85 39.92)" })).toEqual([32.85, 39.92]);
        expect(extractCoordinates({ location: "POINT(200 95)" })).toBeNull();
        expect(extractCoordinates({ lat: 95, lng: 32 })).toBeNull();

        expect(toGeoJSONFeature({ id: "k1", lat: 39.92, lng: 32.85 })?.id).toBe("k1");
        expect(toGeoJSONFeature({ ad: "koordinatsız" })).toBeNull();

        expect(toGeoJSON({ records: [{ lat: 39.9, lng: 32.8 }] }).features).toHaveLength(1);
        expect(toGeoJSON({ Data: [{ lat: 39.9, lng: 32.8 }] }).features).toHaveLength(1);
        expect(toGeoJSON({ table: [{ lat: 39.9, lng: 32.8 }] }).features).toHaveLength(1);
        expect(toGeoJSON("invalid").features).toEqual([]);
    });
});

describe("HTML Utils & Entrypoint & MockClient", () => {
    it("HTML varlıkları, tablo ayrıştırma ve Türkçe sayı dönüşümü (m3 regresyonu dahil)", () => {
        expect(decodeHtmlEntities("&#199;&#xD6;&ouml;&amp;&unknown;")).toBe("ÇÖö&&unknown;");
        expect(stripHtml("<b>  Merhaba &nbsp; Dünya  </b>")).toBe("Merhaba Dünya");
        expect(parseHtmlTableRows("<table><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></table>")).toEqual(
            [
                ["A", "B"],
                ["1", "2"],
            ],
        );

        // Regresyon: "570.837.000 m3" içindeki "3" sayıya eklenmemeli!
        expect(parseTurkishNumber("570.837.000 m3")).toBe(570837000);
        expect(parseTurkishNumber("1.454.666.000")).toBe(1454666000);
        expect(parseTurkishNumber("22,961,000")).toBe(22961000);
        expect(parseTurkishNumber("% 39,24")).toBe(39.24);
        expect(parseTurkishNumber("12.50")).toBe(12.5);
        expect(parseTurkishNumber("1.234")).toBe(1234);
        expect(parseTurkishNumber("-5,5")).toBe(-5.5);
        expect(parseTurkishNumber("m3")).toBeNull();
        expect(parseTurkishNumber(undefined)).toBeNull();

        expect(resolveUrl("https://www.ankara.bel.tr", "/duyurular/1")).toBe("https://www.ankara.bel.tr/duyurular/1");
        expect(resolveUrl("https://www.ankara.bel.tr", "https://s.ankara.bel.tr/a.jpg")).toBe(
            "https://s.ankara.bel.tr/a.jpg",
        );
    });

    it("isEntrypoint yol karşılaştırmasını doğru yapar", () => {
        const selfPath = fileURLToPath(import.meta.url);
        expect(isEntrypoint(pathToFileURL(selfPath).href, selfPath)).toBe(true);
        expect(isEntrypoint(import.meta.url, "")).toBe(false);
        expect(isEntrypoint(import.meta.url, "/nonexistent/path/file.js")).toBe(false);
    });

    it("createMockClient RegExp, function matcher, hata enjeksiyonu, abort ve resetCalls destekler", async () => {
        const { fetch, calls, resetCalls } = createMockClient([
            { match: /regex-route/, response: () => ({ json: { ok: true } }) },
            { match: "err-route", response: { error: new Error("boom") } },
            { match: "slow-route", response: { delayMs: 200, json: {} } },
        ]);

        const okRes = await fetch("https://example.test/regex-route");
        expect(await okRes.json()).toEqual({ ok: true });
        expect(calls).toHaveLength(1);

        const notFound = await fetch("https://example.test/unknown");
        expect(notFound.status).toBe(404);

        await expect(fetch("https://example.test/err-route")).rejects.toThrow("boom");

        const ac = new AbortController();
        setTimeout(() => ac.abort(), 10);
        await expect(fetch("https://example.test/slow-route", { signal: ac.signal })).rejects.toMatchObject({
            name: "AbortError",
        });

        const preAborted = new AbortController();
        preAborted.abort();
        await expect(fetch("https://example.test/slow-route", { signal: preAborted.signal })).rejects.toMatchObject({
            name: "AbortError",
        });

        resetCalls();
        expect(calls).toHaveLength(0);
    });
});
