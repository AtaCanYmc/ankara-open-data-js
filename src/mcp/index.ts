#!/usr/bin/env node
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { RequestOptions } from "../client.js";
import { isAbortError, TimeoutError, ValidationError } from "../common/errors/index.js";
import { isEntrypoint } from "../common/utils/entrypoint.js";
import { AnkaraAPI } from "../index.js";
import { PACKAGE_VERSION } from "../version.js";

const DISALLOWED_PROPERTIES = new Set(["__proto__", "constructor", "prototype", "client", "cache", "clearCache"]);
const MAX_RESPONSE_BYTES = 64 * 1024;

type ToolArguments = Record<string, unknown>;

class ToolError extends Error {
    constructor(
        readonly code: string,
        message: string,
    ) {
        super(message);
    }
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getArguments(value: unknown): ToolArguments {
    if (value === undefined) return {};
    if (!isRecord(value)) throw new ToolError("INVALID_ARGUMENTS", "Araç argümanları bir JSON nesnesi olmalıdır.");
    return value;
}

function requiredString(args: ToolArguments, name: string): string {
    const value = args[name];
    if (typeof value !== "string" || value.trim() === "" || value.length > 500) {
        throw new ToolError("INVALID_ARGUMENTS", `'${name}' boş olmayan bir metin olmalıdır.`);
    }
    return value.trim();
}

function requiredNumber(args: ToolArguments, name: string, min: number, max: number): number {
    const value = args[name];
    if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
        throw new ToolError("INVALID_ARGUMENTS", `'${name}' ${min} ile ${max} arasında geçerli bir sayı olmalıdır.`);
    }
    return value;
}

function jsonResponse(value: unknown, isError = false) {
    const text = JSON.stringify(value, null, 2);
    const response = {
        content: [{ type: "text" as const, text }],
        ...(isRecord(value) ? { structuredContent: value } : {}),
        ...(isError ? { isError: true } : {}),
    };
    if (Buffer.byteLength(JSON.stringify(response), "utf8") > MAX_RESPONSE_BYTES) {
        throw new ToolError("RESPONSE_TOO_LARGE", "Yanıt 64 KB sınırını aşıyor.");
    }
    return response;
}

function errorResponse(error: unknown) {
    let code = "UPSTREAM_ERROR";
    if (error instanceof ToolError) code = error.code;
    else if (error instanceof TimeoutError) code = "TIMEOUT";
    else if (isAbortError(error)) code = "REQUEST_CANCELLED";
    else if (error instanceof ValidationError) code = "VALIDATION_ERROR";
    const message = (error instanceof Error ? error.message : "Bilinmeyen hata.").slice(0, 1000);
    return jsonResponse({ error: { code, message } }, true);
}

export function getEndpoints(api: AnkaraAPI): string[] {
    const endpoints: string[] = [];
    for (const [namespace, service] of Object.entries(api)) {
        if (
            typeof service === "object" &&
            service !== null &&
            !DISALLOWED_PROPERTIES.has(namespace) &&
            Object.prototype.hasOwnProperty.call(api, namespace)
        ) {
            for (const methodName of Object.keys(service)) {
                if (!DISALLOWED_PROPERTIES.has(methodName) && typeof (service as any)[methodName] === "function") {
                    endpoints.push(`${namespace}.${methodName}`);
                }
            }
        }
    }
    return endpoints;
}

export function createMcpServer(api: AnkaraAPI = new AnkaraAPI(), options: { timeoutMs?: number } = {}): Server {
    const server = new Server(
        { name: "ankara-open-data-mcp", version: PACKAGE_VERSION },
        { capabilities: { tools: {} } },
    );

    server.setRequestHandler(ListToolsRequestSchema, async () => ({
        tools: [
            {
                name: "find_nearby_stops",
                description:
                    "Verilen enlem/boylam çevresindeki Ankara EGO duraklarını ve metro istasyonlarını döndürür.",
                inputSchema: {
                    type: "object",
                    properties: {
                        latitude: { type: "number", minimum: -90, maximum: 90 },
                        longitude: { type: "number", minimum: -180, maximum: 180 },
                        radius_meters: { type: "integer", minimum: 50, maximum: 5000, default: 500 },
                    },
                    required: ["latitude", "longitude"],
                },
            },
            {
                name: "get_stop_arrivals",
                description: "Belirli bir EGO durağı için anlık otobüs varış sürelerini döndürür.",
                inputSchema: {
                    type: "object",
                    properties: {
                        stop_code: { type: "string", minLength: 1, maxLength: 32 },
                    },
                    required: ["stop_code"],
                },
            },
            {
                name: "get_dam_levels",
                description: "ASKİ Ankara baraj doluluk özetini ve 10 barajın güncel doluluk raporunu döndürür.",
                inputSchema: { type: "object", properties: {} },
            },
            {
                name: "get_market_prices",
                description: "Ankara Toptancı Hal günlük meyve, sebze, ithal ürün veya balık fiyatlarını döndürür.",
                inputSchema: {
                    type: "object",
                    properties: {
                        type: {
                            type: "string",
                            enum: ["vegetable", "fruit", "imported", "fish"],
                            default: "vegetable",
                        },
                        date: { type: "string", description: "DD.MM.YYYY biçiminde tarih (opsiyonel)" },
                    },
                },
            },
            {
                name: "list_endpoints",
                description: "Çağrılabilir tüm Ankara (ego, aski, abb) servis metotlarını listeler.",
                inputSchema: { type: "object", properties: {} },
            },
            {
                name: "call_endpoint",
                description:
                    "Belirli bir servis metodunu (ör. ego.araHat, aski.getBarajlar, abb.getHalFiyatlari) çağırır.",
                inputSchema: {
                    type: "object",
                    properties: {
                        namespace: { type: "string" },
                        endpoint_name: { type: "string" },
                        args: { type: "array", items: {} },
                    },
                    required: ["namespace", "endpoint_name"],
                },
            },
        ],
    }));

    server.setRequestHandler(CallToolRequestSchema, async (request, extra) => {
        try {
            const args = getArguments(request.params.arguments);
            const requestOptions: RequestOptions<any> | undefined =
                options.timeoutMs !== undefined || extra?.signal
                    ? {
                          ...(options.timeoutMs !== undefined ? { timeoutMs: options.timeoutMs } : {}),
                          ...(extra?.signal ? { signal: extra.signal } : {}),
                      }
                    : undefined;

            switch (request.params.name) {
                case "find_nearby_stops": {
                    const lat = requiredNumber(args, "latitude", -90, 90);
                    const lng = requiredNumber(args, "longitude", -180, 180);
                    const radius =
                        typeof args.radius_meters === "number" && Number.isFinite(args.radius_meters)
                            ? Math.min(5000, Math.max(50, Math.floor(args.radius_meters)))
                            : 500;
                    const stops = (await api.ego.getYakinDuraklar(lat, lng, radius, requestOptions)).slice(0, 25);
                    return jsonResponse({ latitude: lat, longitude: lng, radius_meters: radius, stops });
                }
                case "get_stop_arrivals": {
                    const stopCode = requiredString(args, "stop_code");
                    const arrivals = await api.ego.getDurakOtobusleri(stopCode, requestOptions);
                    return jsonResponse({ stop_code: stopCode, count: arrivals.length, arrivals });
                }
                case "get_dam_levels": {
                    const report = await api.aski.getBarajlar(requestOptions);
                    return jsonResponse(report);
                }
                case "get_market_prices": {
                    const rawType = typeof args.type === "string" ? args.type : "vegetable";
                    if (!["vegetable", "fruit", "imported", "fish"].includes(rawType)) {
                        throw new ToolError(
                            "INVALID_ARGUMENTS",
                            "'type' yalnızca vegetable, fruit, imported veya fish olabilir.",
                        );
                    }
                    const date = typeof args.date === "string" && args.date.trim() ? args.date.trim() : undefined;
                    const items = await api.abb.getHalFiyatlari(
                        { type: rawType as "vegetable" | "fruit" | "imported" | "fish", ...(date ? { date } : {}) },
                        requestOptions,
                    );
                    return jsonResponse({ type: rawType, date: date ?? null, count: items.length, items });
                }
                case "list_endpoints":
                    return jsonResponse(getEndpoints(api));
                case "call_endpoint": {
                    const namespace = requiredString(args, "namespace");
                    const endpointName = requiredString(args, "endpoint_name");
                    const endpointArgs = args.args ?? [];
                    if (!Array.isArray(endpointArgs)) {
                        throw new ToolError("INVALID_ARGUMENTS", "'args' bir dizi olmalıdır.");
                    }
                    if (DISALLOWED_PROPERTIES.has(namespace) || !Object.prototype.hasOwnProperty.call(api, namespace)) {
                        throw new ToolError("INVALID_ENDPOINT", `'${namespace}' ad alanı geçersiz.`);
                    }
                    const service = (api as any)[namespace];
                    if (
                        !service ||
                        typeof service !== "object" ||
                        DISALLOWED_PROPERTIES.has(endpointName) ||
                        !Object.prototype.hasOwnProperty.call(service, endpointName) ||
                        typeof service[endpointName] !== "function"
                    ) {
                        throw new ToolError("INVALID_ENDPOINT", `'${endpointName}' metodu bulunamadı.`);
                    }
                    return jsonResponse(await service[endpointName](...endpointArgs));
                }
                default:
                    throw new ToolError("UNKNOWN_TOOL", `'${request.params.name}' aracı bulunamadı.`);
            }
        } catch (error) {
            return errorResponse(error);
        }
    });

    return server;
}

async function main() {
    const transport = new StdioServerTransport();
    await createMcpServer().connect(transport);
    console.error("Ankara Açık Veri MCP Sunucusu stdio üzerinden başlatıldı.");
}

if (isEntrypoint(import.meta.url)) {
    main().catch((error) => {
        console.error("MCP Sunucusu başlatılırken hata oluştu:", error);
        process.exit(1);
    });
}
