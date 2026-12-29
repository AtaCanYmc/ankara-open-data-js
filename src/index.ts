import { AnkaraClient, AnkaraClientOptions } from "./client.js";
import { CacheProvider } from "./common/cache/memoryCache.js";
import { abb } from "./endpoints/abb.js";
import { aski } from "./endpoints/aski.js";
import { ego } from "./endpoints/ego.js";

export class AnkaraAPI {
    private readonly client: AnkaraClient;

    public readonly ego;
    public readonly aski;
    public readonly abb;

    constructor(baseUrlOrOptions?: string | AnkaraClientOptions) {
        this.client = new AnkaraClient(baseUrlOrOptions);
        this.ego = ego(this.client);
        this.aski = aski(this.client);
        this.abb = abb(this.client);
    }

    get cache(): CacheProvider | undefined {
        return this.client.cache;
    }

    clearCache(): void {
        this.client.clearCache();
    }
}

export {
    AnkaraClient,
    AnkaraClientOptions,
    AnkaraLogger,
    RequestOptions,
    QueryParams,
    FetchLike,
    CacheMode,
    AnkaraRequestContext,
    AnkaraResponseContext,
    AnkaraErrorContext,
    AnkaraInterceptors,
    CsvRequestOptions,
} from "./client.js";
export { MemoryCache, MemoryCacheOptions, CacheProvider } from "./common/cache/memoryCache.js";
export {
    AnkaraError,
    ApiError,
    TimeoutError,
    NetworkError,
    AbortError,
    ValidationError,
    isAbortError,
} from "./common/errors/index.js";
export {
    RetryConfig,
    DEFAULT_RETRY_CONFIG,
    executeWithRetry,
    parseRetryAfter,
    calculateBackoff,
    isRetryableError,
} from "./common/retry/retryMiddleware.js";
export {
    checkApiHealth,
    checkEndpointHealth,
    DEFAULT_HEALTH_PROBES,
    HealthProbe,
    HealthReport,
    EndpointHealthResult,
    HealthStatus,
    HealthCheckOptions,
} from "./common/monitoring/healthCheck.js";
export {
    createMockClient,
    MockRoute,
    MockRouteMatcher,
    MockRouteResponse,
    MockClientResult,
} from "./common/testing/mockClient.js";
export {
    createObjectValidator,
    createArrayValidator,
    assertObject,
    assertArray,
    isPlainObject,
    ResponseValidator,
    FieldType,
    FieldRule,
    ObjectSchema,
} from "./common/utils/validation.js";
export { parseCsvLine, parseCsvRow, parseCsvRecords, coerceCsvCell, CsvParseOptions } from "./common/utils/csv.js";
export {
    toGeoJSON,
    toGeoJSONFeature,
    extractCoordinates,
    normalizeCoordinate,
    GeoJSONFeatureCollection,
    GeoJSONFeature,
    GeoJSONPoint,
    GeoJSONPosition,
} from "./common/utils/geojson.js";
export * from "./endpoints/ego.js";
export * from "./endpoints/aski.js";
export * from "./endpoints/abb.js";
export { PACKAGE_VERSION } from "./version.js";
