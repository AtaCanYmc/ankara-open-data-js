import { RequestOptions } from "../../client.js";
import { AnkaraError, ApiError } from "../errors/index.js";
import type { AnkaraAPI } from "../../index.js";

export type HealthStatus = "healthy" | "degraded" | "unhealthy";

export interface HealthProbe {
    name: string;
    run: (api: AnkaraAPI, options?: RequestOptions<any>) => Promise<unknown>;
    expectedFields?: string[];
    slowThresholdMs?: number;
}

export interface EndpointHealthResult {
    name: string;
    status: HealthStatus;
    latencyMs: number;
    recordCount: number | null;
    missingFields: string[];
    httpStatus?: number;
    errorCode?: string;
    errorMessage?: string;
}

export interface HealthReport {
    checkedAt: string;
    overallStatus: HealthStatus;
    totalProbes: number;
    healthy: number;
    degraded: number;
    unhealthy: number;
    results: EndpointHealthResult[];
}

export interface HealthCheckOptions {
    timeoutMs?: number;
    signal?: AbortSignal;
    slowThresholdMs?: number;
}

export const DEFAULT_HEALTH_PROBES: HealthProbe[] = [
    {
        name: "ego.araHat",
        run: (api, opts) => api.ego.araHat("481", opts),
        expectedFields: ["id", "kod", "ad"],
    },
    {
        name: "ego.getYakinDuraklar",
        run: (api, opts) => api.ego.getYakinDuraklar(39.9208, 32.8541, 500, opts),
        expectedFields: ["id", "kod", "ad", "lat", "lng"],
    },
    {
        name: "ego.getDuyurular",
        run: (api, opts) => api.ego.getDuyurular(opts),
        expectedFields: ["id", "baslik"],
    },
    {
        name: "aski.getBarajDolulukOzeti",
        run: (api, opts) => api.aski.getBarajDolulukOzeti(opts),
        expectedFields: ["aktifDolulukYuzde", "toplamDolulukYuzde", "success"],
    },
    {
        name: "abb.getDuyurular",
        run: (api, opts) => api.abb.getDuyurular(opts),
        expectedFields: ["baslik", "url"],
    },
];

export async function checkEndpointHealth(
    api: AnkaraAPI,
    probe: HealthProbe,
    options: HealthCheckOptions = {},
): Promise<EndpointHealthResult> {
    const slowThresholdMs = probe.slowThresholdMs ?? options.slowThresholdMs ?? 5000;
    const requestOptions: RequestOptions<any> = {
        cache: "no-cache",
        ...(options.timeoutMs !== undefined ? { timeoutMs: options.timeoutMs } : {}),
        ...(options.signal ? { signal: options.signal } : {}),
    };

    const startedAt = Date.now();
    try {
        const data = await probe.run(api, requestOptions);
        const latencyMs = Date.now() - startedAt;
        const isArr = Array.isArray(data);
        const first = isArr
            ? data[0] && typeof data[0] === "object"
                ? (data[0] as Record<string, unknown>)
                : null
            : data && typeof data === "object"
              ? (data as Record<string, unknown>)
              : null;
        const recordCount = isArr ? data.length : first ? 1 : 0;
        const missingFields = first && probe.expectedFields ? probe.expectedFields.filter((f) => !(f in first)) : [];
        const isDegraded = missingFields.length > 0 || latencyMs > slowThresholdMs;

        return {
            name: probe.name,
            status: isDegraded ? "degraded" : "healthy",
            latencyMs,
            recordCount,
            missingFields,
        };
    } catch (error) {
        const latencyMs = Date.now() - startedAt;
        return {
            name: probe.name,
            status: "unhealthy",
            latencyMs,
            recordCount: null,
            missingFields: [],
            ...(error instanceof ApiError ? { httpStatus: error.status } : {}),
            errorCode: error instanceof AnkaraError ? error.code : "ERROR",
            errorMessage: error instanceof Error ? error.message : String(error),
        };
    }
}

export async function checkApiHealth(
    api: AnkaraAPI,
    probes: HealthProbe[] = DEFAULT_HEALTH_PROBES,
    options: HealthCheckOptions = {},
): Promise<HealthReport> {
    const results = await Promise.all(probes.map((probe) => checkEndpointHealth(api, probe, options)));

    let healthy = 0;
    let degraded = 0;
    let unhealthy = 0;
    for (const r of results) {
        if (r.status === "healthy") healthy += 1;
        else if (r.status === "degraded") degraded += 1;
        else unhealthy += 1;
    }

    let overallStatus: HealthStatus = "healthy";
    if (unhealthy > 0 && healthy === 0 && degraded === 0) overallStatus = "unhealthy";
    else if (unhealthy > 0 || degraded > 0) overallStatus = "degraded";

    return {
        checkedAt: new Date().toISOString(),
        overallStatus,
        totalProbes: results.length,
        healthy,
        degraded,
        unhealthy,
        results,
    };
}
