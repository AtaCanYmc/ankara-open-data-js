import { describe, expect, it, vi } from "vitest";
import {
    AbortError,
    AnkaraAPI,
    AnkaraClient,
    ApiError,
    MemoryCache,
    NetworkError,
    ValidationError,
    checkApiHealth,
    checkEndpointHealth,
    createMockClient,
    createObjectValidator,
} from "../src/index.js";

describe("AnkaraClient Yaşam Döngüsü, Önbellek, Hata ve İstek Yöntemleri", () => {
    it("sonunda / olmayan baseUrl değerini normalize eder (regresyon)", async () => {
        const calls: string[] = [];
        const client = new AnkaraClient({
            baseUrl: "https://egocptsrvand.ego.gov.tr",
            fetch: async (url) => {
                calls.push(url);
                return new Response(JSON.stringify({ ok: true }), { status: 200 });
            },
        });
        await client.get("hibrit/action.asp?X=1", { FNC: "Duyurular", EMPTY: undefined, NIL: null });
        expect(calls[0]).toBe("https://egocptsrvand.ego.gov.tr/hibrit/action.asp?X=1&FNC=Duyurular");

        const strClient = new AnkaraClient("https://example.test");
        expect(strClient.cache).toBeUndefined();
    });

    it("cache: true, MemoryCacheOptions, özel CacheProvider ve cache modlarını (default/no-cache/reload) yönetir", async () => {
        const { fetch, calls } = createMockClient([
            { match: "action.asp", response: { json: { table: [{ id: "1" }] } } },
        ]);

        const api = new AnkaraAPI({ fetch, cache: true });
        expect(api.cache).toBeInstanceOf(MemoryCache);
        await api.ego.getDuyurular();
        await api.ego.getDuyurular(); // cache hit
        expect(calls).toHaveLength(1);

        await api.ego.getDuyurular({ cache: "no-cache" });
        expect(calls).toHaveLength(2);

        await api.ego.getDuyurular({ cache: "reload" });
        expect(calls).toHaveLength(3);

        api.clearCache();
        await api.ego.getDuyurular();
        expect(calls).toHaveLength(4);

        // Options object and custom provider
        const optClient = new AnkaraClient({ fetch, cache: { defaultTtlMs: 1000 } });
        expect(optClient.cache).toBeInstanceOf(MemoryCache);

        const customStore = new Map<string, unknown>();
        const customClient = new AnkaraClient({
            fetch,
            cache: {
                get: (k) => customStore.get(k) as any,
                set: (k, v) => {
                    customStore.set(k, v);
                },
                delete: (k) => customStore.delete(k),
                clear: () => customStore.clear(),
            },
        });
        await customClient.get("hibrit/action.asp");
        expect(customStore.size).toBe(1);
    });

    it("logger, interceptors, responseValidator ve retry mekanizmalarını çalıştırır", async () => {
        const events: string[] = [];
        let failOnce = true;

        const client = new AnkaraClient({
            retry: { retries: 1, baseDelayMs: 1, maxDelayMs: 5, jitter: false },
            responseValidator: createObjectValidator({ ok: { type: "boolean" } }),
            logger: {
                debug: () => events.push("debug"),
                info: () => events.push("info"),
                error: () => events.push("error"),
            },
            interceptors: {
                onRequest: () => {
                    events.push("req");
                },
                onResponse: (ctx) => {
                    events.push(ctx.fromCache ? "res-cache" : "res");
                },
                onError: () => {
                    events.push("err");
                },
            },
            fetch: async () => {
                if (failOnce) {
                    failOnce = false;
                    return new Response("err", { status: 503, headers: { "retry-after": "0" } });
                }
                return new Response(JSON.stringify({ ok: true }), { status: 200 });
            },
        });

        expect(await client.get("ok")).toEqual({ ok: true });
        expect(events).toContain("req");
        expect(events).toContain("res");

        // Validation failure
        const badClient = new AnkaraClient({
            responseValidator: createObjectValidator({ ok: { type: "boolean" } }),
            interceptors: {
                onError: () => {
                    events.push("val-err");
                },
            },
            fetch: async () => new Response(JSON.stringify({ ok: "not-bool" }), { status: 200 }),
        });
        await expect(badClient.get("bad")).rejects.toBeInstanceOf(ValidationError);
        expect(events).toContain("val-err");
    });

    it("getCSV, getText, postJson ve postFormText başarı ve HTTP hata durumlarını işler", async () => {
        const { client } = createMockClient([
            { match: "/ok.csv", response: { text: "a;b\n1;2" } },
            { match: "/err.csv", response: { status: 500, text: "fail" } },
            { match: "/ok.html", response: { text: "<p>ok</p>" } },
            { match: "/err.html", response: { status: 404, text: "not found" } },
            { match: "/ok-json", response: { json: { d: { success: true } } } },
            { match: "/err-json", response: { status: 502, text: "bad gw" } },
            { match: "/ok-form", response: { text: "<table></table>" } },
            { match: "/err-form", response: { status: 400, text: "bad req" } },
        ]);

        expect(await client.getCSV("https://example.test/ok.csv")).toEqual([{ a: 1, b: 2 }]);
        await expect(client.getCSV("https://example.test/err.csv")).rejects.toBeInstanceOf(ApiError);

        expect(await client.getText("https://example.test/ok.html")).toBe("<p>ok</p>");
        await expect(client.getText("https://example.test/err.html")).rejects.toBeInstanceOf(ApiError);

        expect(await client.postJson("https://example.test/ok-json", { a: 1 })).toEqual({ d: { success: true } });
        await expect(client.postJson("https://example.test/err-json")).rejects.toBeInstanceOf(ApiError);

        expect(await client.postFormText("https://example.test/ok-form", { b: "2", a: "1" })).toBe("<table></table>");
        await expect(client.postFormText("https://example.test/err-form", {})).rejects.toBeInstanceOf(ApiError);
    });

    it("AbortSignal, timeoutMs: 0 ve ağ hatalarını doğru hata sınıflarına çevirir", async () => {
        const netClient = new AnkaraClient({
            timeoutMs: 0,
            fetch: async () => {
                throw new TypeError("fetch failed");
            },
        });
        await expect(netClient.get("x")).rejects.toBeInstanceOf(NetworkError);

        const preAborted = new AbortController();
        preAborted.abort("cancel");
        await expect(netClient.get("x", undefined, { signal: preAborted.signal })).rejects.toBeInstanceOf(AbortError);

        const midAbort = new AbortController();
        const slowClient = new AnkaraClient({
            fetch: (_url, init) =>
                new Promise((_resolve, reject) => {
                    init?.signal?.addEventListener("abort", () =>
                        reject(Object.assign(new Error("aborted"), { name: "AbortError" })),
                    );
                }),
        });
        setTimeout(() => midAbort.abort(), 10);
        await expect(slowClient.get("x", undefined, { signal: midAbort.signal })).rejects.toBeInstanceOf(AbortError);
    });
});

describe("Health Check", () => {
    it("healthy, degraded (eksik alan / yavaş) ve unhealthy durumlarını doğru raporlar", async () => {
        const api = new AnkaraAPI({ fetch: vi.fn() });

        const ok = await checkEndpointHealth(api, {
            name: "obj-probe",
            run: async () => ({ a: 1, b: 2 }),
            expectedFields: ["a", "b"],
        });
        expect(ok.status).toBe("healthy");
        expect(ok.recordCount).toBe(1);

        const missing = await checkEndpointHealth(api, {
            name: "missing-probe",
            run: async () => [{ a: 1 }],
            expectedFields: ["a", "missingField"],
        });
        expect(missing.status).toBe("degraded");
        expect(missing.missingFields).toEqual(["missingField"]);

        const failing = await checkEndpointHealth(api, {
            name: "fail-probe",
            run: async () => {
                throw new ApiError("down", { status: 503 });
            },
        });
        expect(failing.status).toBe("unhealthy");
        expect(failing.httpStatus).toBe(503);
        expect(failing.errorCode).toBe("HTTP_SERVER_ERROR");

        const reportDegraded = await checkApiHealth(api, [
            { name: "ok", run: async () => [{ id: 1 }], expectedFields: ["id"] },
            { name: "bad", run: async () => Promise.reject("raw string error") },
        ]);
        expect(reportDegraded.overallStatus).toBe("degraded");
        expect(reportDegraded.healthy).toBe(1);
        expect(reportDegraded.unhealthy).toBe(1);

        const reportUnhealthy = await checkApiHealth(api, [
            { name: "bad", run: async () => Promise.reject(new NetworkError("down")) },
        ]);
        expect(reportUnhealthy.overallStatus).toBe("unhealthy");
    });
});
