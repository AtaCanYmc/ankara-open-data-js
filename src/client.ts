import { CacheProvider, MemoryCache, MemoryCacheOptions } from "./common/cache/memoryCache.js";
import { AbortError, AnkaraError, ApiError, isAbortError, NetworkError, TimeoutError } from "./common/errors/index.js";
import { executeWithRetry, parseRetryAfter, RetryConfig } from "./common/retry/retryMiddleware.js";
import { CsvParseOptions, parseCsvRecords } from "./common/utils/csv.js";
import { ResponseValidator } from "./common/utils/validation.js";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export type CacheMode = "default" | "no-cache" | "reload";

export type QueryParams = Record<string, string | number | boolean | null | undefined>;

export interface AnkaraLogger {
    debug?: (message: string, meta?: Record<string, unknown>) => void;
    info?: (message: string, meta?: Record<string, unknown>) => void;
    warn?: (message: string, meta?: Record<string, unknown>) => void;
    error?: (message: string, meta?: Record<string, unknown>) => void;
}

export interface AnkaraRequestContext {
    url: string;
    operation: "get" | "csv" | "text" | "post-json" | "post-form";
    cacheKey?: string;
}

export interface AnkaraResponseContext extends AnkaraRequestContext {
    durationMs: number;
    fromCache: boolean;
}

export interface AnkaraErrorContext extends AnkaraRequestContext {
    durationMs: number;
    error: unknown;
}

export interface AnkaraInterceptors {
    onRequest?: (ctx: AnkaraRequestContext) => void | Promise<void>;
    onResponse?: (ctx: AnkaraResponseContext) => void | Promise<void>;
    onError?: (ctx: AnkaraErrorContext) => void | Promise<void>;
}

export interface RequestOptions<T = unknown> {
    timeoutMs?: number;
    signal?: AbortSignal;
    validate?: ResponseValidator<T>;
    cache?: CacheMode;
}

export interface CsvRequestOptions<T = unknown> extends RequestOptions<T>, CsvParseOptions {}

export interface AnkaraClientOptions {
    /** Ankara EGO servis taban adresi. Varsayılan: https://egocptsrvand.ego.gov.tr/ */
    baseUrl?: string;
    cache?: boolean | MemoryCacheOptions | CacheProvider;
    retry?: boolean | RetryConfig;
    timeoutMs?: number;
    fetch?: FetchLike;
    responseValidator?: ResponseValidator<any>;
    logger?: AnkaraLogger;
    interceptors?: AnkaraInterceptors;
}

const DEFAULT_BASE_URL = "https://egocptsrvand.ego.gov.tr/";

function createHttpApiError(res: Response, message: string, url: string): ApiError {
    const retryAfterHeader = typeof res.headers?.get === "function" ? res.headers.get("retry-after") : null;
    const retryAfterMs = parseRetryAfter(retryAfterHeader);
    return new ApiError(message, {
        status: res.status,
        retryAfterMs,
        url,
    });
}

function assertSafeRelativePath(path: string, label: string): string {
    const normalized = path.replace(/^\/+/, "");
    if (normalized.includes("..") || /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(normalized)) {
        throw new Error(`Geçersiz veya güvensiz ${label}: ${path}`);
    }
    return normalized;
}

export class AnkaraClient {
    private readonly baseUrl: string;
    private readonly cacheProvider?: CacheProvider;
    private readonly retryConfig?: boolean | RetryConfig;
    private readonly defaultTimeoutMs?: number;
    private readonly customFetch?: FetchLike;
    private readonly responseValidator?: ResponseValidator<any>;
    private readonly logger?: AnkaraLogger;
    private readonly interceptors?: AnkaraInterceptors;

    constructor(baseUrlOrOptions: string | AnkaraClientOptions = DEFAULT_BASE_URL) {
        if (typeof baseUrlOrOptions === "object" && baseUrlOrOptions !== null) {
            const rawBaseUrl = baseUrlOrOptions.baseUrl ?? DEFAULT_BASE_URL;
            this.baseUrl = rawBaseUrl.endsWith("/") ? rawBaseUrl : `${rawBaseUrl}/`;
            this.retryConfig = baseUrlOrOptions.retry;
            this.defaultTimeoutMs = baseUrlOrOptions.timeoutMs;
            this.customFetch = baseUrlOrOptions.fetch;
            this.responseValidator = baseUrlOrOptions.responseValidator;
            this.logger = baseUrlOrOptions.logger;
            this.interceptors = baseUrlOrOptions.interceptors;

            if (baseUrlOrOptions.cache === true) {
                this.cacheProvider = new MemoryCache();
            } else if (typeof baseUrlOrOptions.cache === "object" && baseUrlOrOptions.cache !== null) {
                if ("get" in baseUrlOrOptions.cache) {
                    this.cacheProvider = baseUrlOrOptions.cache as CacheProvider;
                } else {
                    this.cacheProvider = new MemoryCache(baseUrlOrOptions.cache);
                }
            }
        } else {
            this.baseUrl = baseUrlOrOptions.endsWith("/") ? baseUrlOrOptions : `${baseUrlOrOptions}/`;
        }
    }

    get cache(): CacheProvider | undefined {
        return this.cacheProvider;
    }

    clearCache(): void {
        this.cacheProvider?.clear();
    }

    private resolveTimeout(options?: RequestOptions<any>): number | undefined {
        const candidate = options?.timeoutMs !== undefined ? options.timeoutMs : this.defaultTimeoutMs;
        if (candidate === 0) return undefined;
        if (typeof candidate === "number" && Number.isFinite(candidate) && candidate > 0) return candidate;
        return undefined;
    }

    private validateResponse<T>(data: unknown, url: string, options?: RequestOptions<T>): T {
        const validator = options?.validate ?? this.responseValidator;
        return validator ? validator(data, { url }) : (data as T);
    }

    private async runWithLifecycle<T>(
        ctx: AnkaraRequestContext,
        options: RequestOptions<T> | undefined,
        fetcher: () => Promise<T>,
    ): Promise<T> {
        const cacheMode: CacheMode = options?.cache ?? "default";
        const startedAt = Date.now();

        this.logger?.debug?.("İstek başlatıldı", { operation: ctx.operation, url: ctx.url, cacheMode });
        await this.interceptors?.onRequest?.(ctx);

        try {
            if (this.cacheProvider && ctx.cacheKey && cacheMode === "default") {
                const cached = await this.cacheProvider.get<T>(ctx.cacheKey);
                if (cached !== undefined) {
                    const durationMs = Date.now() - startedAt;
                    await this.interceptors?.onResponse?.({ ...ctx, durationMs, fromCache: true });
                    return cached;
                }
            }

            const result = this.retryConfig
                ? await executeWithRetry(fetcher, this.retryConfig, options?.signal)
                : await fetcher();

            if (this.cacheProvider && ctx.cacheKey && cacheMode !== "no-cache") {
                await this.cacheProvider.set(ctx.cacheKey, result);
            }

            const durationMs = Date.now() - startedAt;
            this.logger?.info?.("İstek tamamlandı", { operation: ctx.operation, url: ctx.url, durationMs });
            await this.interceptors?.onResponse?.({ ...ctx, durationMs, fromCache: false });
            return result;
        } catch (error) {
            const durationMs = Date.now() - startedAt;
            this.logger?.error?.("İstek başarısız", {
                operation: ctx.operation,
                url: ctx.url,
                durationMs,
                error: error instanceof Error ? error.message : String(error),
            });
            await this.interceptors?.onError?.({ ...ctx, durationMs, error });
            throw error;
        }
    }

    async fetchRaw(url: string, init?: RequestInit, options?: RequestOptions<any>): Promise<Response> {
        const timeoutMs = this.resolveTimeout(options);
        const externalSignal = options?.signal ?? init?.signal ?? undefined;

        if (externalSignal?.aborted) {
            throw new AbortError("İstek iptal edildi", { url, cause: externalSignal.reason });
        }

        const fetchFn: FetchLike =
            this.customFetch ?? ((input, reqInit) => (reqInit === undefined ? fetch(input) : fetch(input, reqInit)));

        if (!timeoutMs && !externalSignal) {
            try {
                return init ? await fetchFn(url, init) : await fetchFn(url);
            } catch (error) {
                if (error instanceof AnkaraError) throw error;
                if (isAbortError(error)) throw new AbortError("İstek iptal edildi", { url, cause: error });
                throw new NetworkError(error instanceof Error ? error.message : String(error), { url, cause: error });
            }
        }

        const controller = new AbortController();
        let timedOut = false;
        let timer: ReturnType<typeof setTimeout> | undefined;
        const onExternalAbort = () => controller.abort(externalSignal?.reason);

        if (externalSignal) externalSignal.addEventListener("abort", onExternalAbort, { once: true });
        if (timeoutMs) {
            timer = setTimeout(() => {
                timedOut = true;
                controller.abort();
            }, timeoutMs);
        }

        try {
            return await fetchFn(url, { ...(init ?? {}), signal: controller.signal });
        } catch (error) {
            if (timedOut && timeoutMs) throw new TimeoutError(timeoutMs, { url, cause: error });
            if (externalSignal?.aborted || isAbortError(error)) {
                throw new AbortError("İstek iptal edildi", { url, cause: error });
            }
            if (error instanceof AnkaraError) throw error;
            throw new NetworkError(error instanceof Error ? error.message : String(error), { url, cause: error });
        } finally {
            if (timer !== undefined) clearTimeout(timer);
            if (externalSignal) externalSignal.removeEventListener("abort", onExternalAbort);
        }
    }

    async get<T = any>(path: string, params?: QueryParams, options?: RequestOptions<T>): Promise<T> {
        const normalizedPath = assertSafeRelativePath(path, "istek yolu");
        const query = new URLSearchParams();
        if (params) {
            for (const key of Object.keys(params).sort()) {
                const value = params[key];
                if (value !== undefined && value !== null) {
                    query.append(key, String(value));
                }
            }
        }
        const qs = query.toString();
        const url = qs
            ? `${this.baseUrl}${normalizedPath}${normalizedPath.includes("?") ? "&" : "?"}${qs}`
            : `${this.baseUrl}${normalizedPath}`;
        const cacheKey = `GET:${url}`;

        return this.runWithLifecycle({ url, operation: "get", cacheKey }, options, async () => {
            const res = await this.fetchRaw(url, undefined, options);
            if (!res.ok) {
                throw createHttpApiError(res, `API response error: ${res.status}`, url);
            }
            const data = await res.json();
            return this.validateResponse<T>(data, url, options);
        });
    }

    async getCSV<T = Record<string, string>>(
        url: string,
        delimiter = ";",
        options?: CsvRequestOptions<T[]>,
    ): Promise<T[]> {
        const cacheKey = `CSV:${url}`;
        return this.runWithLifecycle({ url, operation: "csv", cacheKey }, options, async () => {
            const res = await this.fetchRaw(url, undefined, options);
            if (!res.ok) {
                throw createHttpApiError(res, `CSV API response error: ${res.status}`, url);
            }
            const text = await res.text();
            const parsed = parseCsvRecords<T>(text, delimiter, options);
            return this.validateResponse<T[]>(parsed, url, options);
        });
    }

    async getText(url: string, options?: RequestOptions<string>): Promise<string> {
        const cacheKey = `TEXT:${url}`;
        return this.runWithLifecycle({ url, operation: "text", cacheKey }, options, async () => {
            const res = await this.fetchRaw(url, undefined, options);
            if (!res.ok) {
                throw createHttpApiError(res, `HTTP response error: ${res.status}`, url);
            }
            const text = await res.text();
            return this.validateResponse<string>(text, url, options);
        });
    }

    async postJson<T = any>(url: string, body: unknown = {}, options?: RequestOptions<T>): Promise<T> {
        const payload = JSON.stringify(body);
        const cacheKey = `POST_JSON:${url}:${payload}`;
        return this.runWithLifecycle({ url, operation: "post-json", cacheKey }, options, async () => {
            const res = await this.fetchRaw(
                url,
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json; charset=utf-8" },
                    body: payload,
                },
                options,
            );
            if (!res.ok) {
                throw createHttpApiError(res, `API response error: ${res.status}`, url);
            }
            const data = await res.json();
            return this.validateResponse<T>(data, url, options);
        });
    }

    async postFormText(url: string, form: Record<string, string>, options?: RequestOptions<string>): Promise<string> {
        const params = new URLSearchParams();
        for (const key of Object.keys(form).sort()) {
            params.append(key, form[key]);
        }
        const encoded = params.toString();
        const cacheKey = `POST_FORM:${url}:${encoded}`;
        return this.runWithLifecycle({ url, operation: "post-form", cacheKey }, options, async () => {
            const res = await this.fetchRaw(
                url,
                {
                    method: "POST",
                    headers: { "Content-Type": "application/x-www-form-urlencoded" },
                    body: encoded,
                },
                options,
            );
            if (!res.ok) {
                throw createHttpApiError(res, `HTTP response error: ${res.status}`, url);
            }
            const text = await res.text();
            return this.validateResponse<string>(text, url, options);
        });
    }
}
