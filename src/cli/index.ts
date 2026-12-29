#!/usr/bin/env node
import { Command, Option } from "commander";
import Table from "cli-table3";
import pc from "picocolors";
import { AnkaraClient, RequestOptions } from "../client.js";
import { checkApiHealth } from "../common/monitoring/healthCheck.js";
import { isEntrypoint } from "../common/utils/entrypoint.js";
import { AbbHalUrunTuru, abb } from "../endpoints/abb.js";
import { aski } from "../endpoints/aski.js";
import { ego } from "../endpoints/ego.js";
import { AnkaraAPI } from "../index.js";
import { PACKAGE_VERSION } from "../version.js";

export type OutputFormat = "table" | "json" | "csv" | "ndjson";

export const CLI_EXIT_CODES = {
    SUCCESS: 0,
    UPSTREAM_ERROR: 1,
    INVALID_ARGUMENTS: 2,
} as const;

class CliUsageError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "CliUsageError";
    }
}

function formatValue(val: unknown): string {
    const raw = typeof val === "object" && val !== null ? JSON.stringify(val) : String(val ?? "");
    const singleLine = raw.replace(/[\r\n\t]+/g, " ");
    return singleLine.length > 44 ? `${singleLine.slice(0, 41)}...` : singleLine;
}

function escapeCsvCell(value: unknown): string {
    if (value === null || value === undefined) return "";
    const raw = typeof value === "object" ? JSON.stringify(value) : String(value);
    return /[",\r\n]/.test(raw) ? `"${raw.replace(/"/g, '""')}"` : raw;
}

export function formatCsv(items: Record<string, unknown>[]): string {
    if (items.length === 0) return "";
    const keySet = new Set<string>();
    for (const item of items) {
        if (item && typeof item === "object") {
            for (const key of Object.keys(item)) keySet.add(key);
        }
    }
    const headers = Array.from(keySet);
    const lines = [headers.map(escapeCsvCell).join(",")];
    for (const item of items) {
        lines.push(headers.map((h) => escapeCsvCell(item?.[h])).join(","));
    }
    return lines.join("\n");
}

function parseInteger(value: string, option: string): number {
    if (!/^\d+$/.test(value)) {
        throw new CliUsageError(`${option} pozitif bir tam sayı olmalıdır.`);
    }
    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed) || parsed < 1) {
        throw new CliUsageError(`${option} pozitif bir tam sayı olmalıdır.`);
    }
    return parsed;
}

function printJson(value: unknown, compact: boolean): void {
    console.log(compact ? JSON.stringify(value) : JSON.stringify(value, null, 2));
}

function printTable(items: Record<string, any>[], emptyMessage: string): void {
    if (items.length === 0) {
        console.log(pc.yellow(emptyMessage));
        return;
    }
    const keysToShow = Object.keys(items[0]).slice(0, 6);
    const table = new Table({
        head: keysToShow.map((k) => pc.bold(pc.yellow(k))),
        style: { head: [], border: ["red"] },
    });
    for (const item of items) {
        table.push(keysToShow.map((k) => formatValue(item[k])));
    }
    console.log(table.toString());
}

function outputFormatOption(): Option {
    return new Option("-f, --format <format>", "Çıktı biçimi")
        .choices(["table", "json", "csv", "ndjson"])
        .default("table");
}

function handleCommandError(error: unknown): void {
    const code = error instanceof CliUsageError ? CLI_EXIT_CODES.INVALID_ARGUMENTS : CLI_EXIT_CODES.UPSTREAM_ERROR;
    const message = error instanceof Error ? error.message : String(error);
    console.error(pc.bold(pc.red("Hata: ")) + pc.red(message));
    process.exitCode = code;
}

function printOutput(items: Record<string, any>[], format: OutputFormat, compact: boolean, emptyMessage: string): void {
    if (format === "json") return printJson(items, compact);
    if (format === "csv") {
        console.log(formatCsv(items));
        return;
    }
    if (format === "ndjson") {
        for (const item of items) console.log(JSON.stringify(item));
        return;
    }
    printTable(items, emptyMessage);
}

export function createProgram(
    clientFactory: () => AnkaraClient = () => new AnkaraClient(),
    signal?: AbortSignal,
): Command {
    const program = new Command();

    program
        .name("ankara-cli")
        .description("Ankara Open Data (EGO, ASKİ, ABB) CLI")
        .version(PACKAGE_VERSION)
        .option("--timeout <ms>", "İstek zaman aşımı süresi (milisaniye)")
        .option("--pretty", "JSON çıktısını girintili biçimlendir")
        .option("--compact", "JSON çıktısını tek satır biçimde yazdır");

    const getRequestOptions = (): RequestOptions<any> | undefined => {
        const rawTimeout = program.opts<{ timeout?: string }>().timeout;
        const timeoutMs = rawTimeout !== undefined ? parseInteger(rawTimeout, "--timeout") : undefined;
        if (timeoutMs === undefined && !signal) return undefined;
        return {
            ...(timeoutMs !== undefined ? { timeoutMs } : {}),
            ...(signal ? { signal } : {}),
        };
    };

    const isCompactJson = (): boolean => {
        const opts = program.opts<{ pretty?: boolean; compact?: boolean }>();
        if (opts.pretty && opts.compact) {
            throw new CliUsageError("--pretty ve --compact seçenekleri aynı anda kullanılamaz.");
        }
        return opts.compact === true;
    };

    program
        .command("durak")
        .description("Belirli bir EGO durağından geçen anlık otobüs ve varış sürelerini gösterir.")
        .argument("<durak_no>", "EGO durak numarası (örn. 10940)")
        .addOption(outputFormatOption())
        .action(async (durakNo: string, options: { format: OutputFormat }) => {
            try {
                const compact = isCompactJson();
                const items = await ego(clientFactory()).getDurakOtobusleri(durakNo, getRequestOptions());
                printOutput(
                    options.format === "table"
                        ? items.map((x) => ({ hat: x.hat_no ?? x.hat_kod, sure: x.sure, arac: x.arac_no }))
                        : items,
                    options.format,
                    compact,
                    "Bu durak için aktif otobüs bilgisi bulunamadı.",
                );
            } catch (error) {
                handleCommandError(error);
            }
        });

    program
        .command("hat-ara")
        .description("EGO hatlarını kod veya adına göre arar.")
        .argument("[query]", "Arama terimi (örn. 481 veya KIZILAY)", "")
        .option("-l, --limit <number>", "Kayıt limiti", "15")
        .addOption(outputFormatOption())
        .action(async (query: string, options: { limit: string; format: OutputFormat }) => {
            try {
                const compact = isCompactJson();
                const limit = parseInteger(options.limit, "--limit");
                const items = (await ego(clientFactory()).araHat(query, getRequestOptions())).slice(0, limit);
                printOutput(
                    options.format === "table" ? items.map((x) => ({ kod: x.kod, tur: x.tur, ad: x.ad })) : items,
                    options.format,
                    compact,
                    "Eşleşen EGO hattı bulunamadı.",
                );
            } catch (error) {
                handleCommandError(error);
            }
        });

    program
        .command("durak-ara")
        .description("EGO duraklarını ad veya semte göre arar.")
        .argument("<query>", "Arama terimi (örn. KIZILAY)")
        .option("-l, --limit <number>", "Kayıt limiti", "15")
        .addOption(outputFormatOption())
        .action(async (query: string, options: { limit: string; format: OutputFormat }) => {
            try {
                const compact = isCompactJson();
                const limit = parseInteger(options.limit, "--limit");
                const items = (await ego(clientFactory()).araDurak(query, getRequestOptions())).slice(0, limit);
                printOutput(
                    options.format === "table" ? items.map((x) => ({ kod: x.kod, ad: x.ad, konum: x.konum })) : items,
                    options.format,
                    compact,
                    "Eşleşen durak bulunamadı.",
                );
            } catch (error) {
                handleCommandError(error);
            }
        });

    program
        .command("duyurular")
        .description("Güncel EGO duyurularını listeler.")
        .option("-l, --limit <number>", "Kayıt limiti", "10")
        .addOption(outputFormatOption())
        .action(async (options: { limit: string; format: OutputFormat }) => {
            try {
                const compact = isCompactJson();
                const limit = parseInteger(options.limit, "--limit");
                const items = (await ego(clientFactory()).getDuyurular(getRequestOptions())).slice(0, limit);
                printOutput(
                    options.format === "table" ? items.map((x) => ({ tarih: x.tarih, baslik: x.baslik })) : items,
                    options.format,
                    compact,
                    "Güncel duyuru bulunamadı.",
                );
            } catch (error) {
                handleCommandError(error);
            }
        });

    program
        .command("gecis-saatleri")
        .description("Belirli bir EGO hattının duraktan planlanan geçiş saatlerini gösterir.")
        .argument("<hat_kodu>", "EGO hat kodu (örn. 481)")
        .argument("<durak_no>", "EGO durak numarası (örn. 10940)")
        .addOption(outputFormatOption())
        .action(async (hatKodu: string, durakNo: string, options: { format: OutputFormat }) => {
            try {
                const compact = isCompactJson();
                const items = await ego(clientFactory()).getDurakGecisSaatleri(hatKodu, durakNo, getRequestOptions());
                printOutput(
                    options.format === "table"
                        ? items.map((x) => ({ tur: x.tur, saat: `${x.saat}:${x.dakika}`, detay: x.detay ?? "" }))
                        : items,
                    options.format,
                    compact,
                    "Bu hat ve durak için geçiş saati bulunamadı.",
                );
            } catch (error) {
                handleCommandError(error);
            }
        });

    program
        .command("barajlar")
        .description("ASKİ Ankara baraj doluluk oranlarını ve hacimlerini gösterir.")
        .addOption(outputFormatOption())
        .action(async (options: { format: OutputFormat }) => {
            try {
                const compact = isCompactJson();
                const report = await aski(clientFactory()).getBarajlar(getRequestOptions());
                if (options.format === "json") {
                    printJson(report, compact);
                    return;
                }
                if (options.format === "table") {
                    console.log(
                        `${pc.bold("Tarih:")} ${report.tarih ?? "-"} | ${pc.bold("Toplam:")} %${report.toplamDolulukYuzde ?? "-"} | ${pc.bold("Aktif:")} %${report.aktifDolulukYuzde ?? "-"}\n`,
                    );
                }
                printOutput(
                    options.format === "table"
                        ? report.barajlar.map((b) => ({
                              baraj: b.ad,
                              doluluk: b.dolulukYuzde !== null ? `%${b.dolulukYuzde}` : "-",
                              suM3: b.suMiktariM3 ?? "-",
                              hacimM3: b.toplamHacimM3 ?? "-",
                          }))
                        : report.barajlar,
                    options.format,
                    compact,
                    "Baraj verisi bulunamadı.",
                );
            } catch (error) {
                handleCommandError(error);
            }
        });

    program
        .command("kesintiler")
        .description("ASKİ güncel su kesintisi ve arıza bildirimlerini listeler.")
        .addOption(outputFormatOption())
        .action(async (options: { format: OutputFormat }) => {
            try {
                const compact = isCompactJson();
                const items = await aski(clientFactory()).getSuKesintileri(getRequestOptions());
                printOutput(items, options.format, compact, "Kayıtlı aktif su kesintisi bulunamadı.");
            } catch (error) {
                handleCommandError(error);
            }
        });

    program
        .command("kiosklar")
        .description("ASKİ Sumatik/Kiosk noktalarını listeler.")
        .argument("[ilce]", "İlçe filtresi (örn. ÇANKAYA)")
        .option("-l, --limit <number>", "Kayıt limiti", "20")
        .addOption(outputFormatOption())
        .action(async (ilce: string | undefined, options: { limit: string; format: OutputFormat }) => {
            try {
                const compact = isCompactJson();
                const limit = parseInteger(options.limit, "--limit");
                const items = (await aski(clientFactory()).getKioskNoktalari(ilce, getRequestOptions())).slice(
                    0,
                    limit,
                );
                printOutput(
                    options.format === "table" ? items.map((x) => ({ ilce: x.ilce, ad: x.ad, adres: x.adres })) : items,
                    options.format,
                    compact,
                    "Eşleşen ASKİ kiosk noktası bulunamadı.",
                );
            } catch (error) {
                handleCommandError(error);
            }
        });

    program
        .command("hal")
        .description("Ankara Toptancı Hal günlük fiyatlarını listeler.")
        .argument("[tur]", "Ürün türü: vegetable | fruit | imported | fish", "vegetable")
        .option("-d, --date <DD.MM.YYYY>", "Fiyat tarihi (DD.MM.YYYY)")
        .option("-l, --limit <number>", "Kayıt limiti", "25")
        .addOption(outputFormatOption())
        .action(async (tur: string, options: { date?: string; limit: string; format: OutputFormat }) => {
            try {
                const compact = isCompactJson();
                const allowed: AbbHalUrunTuru[] = ["vegetable", "fruit", "imported", "fish"];
                if (!allowed.includes(tur as AbbHalUrunTuru)) {
                    throw new CliUsageError(`Ürün türü şunlardan biri olmalıdır: ${allowed.join(", ")}`);
                }
                if (options.date !== undefined && !/^\d{2}\.\d{2}\.\d{4}$/.test(options.date)) {
                    throw new CliUsageError("--date DD.MM.YYYY biçiminde olmalıdır (örn. 29.12.2026).");
                }
                const limit = parseInteger(options.limit, "--limit");
                const items = (
                    await abb(clientFactory()).getHalFiyatlari(
                        { type: tur as AbbHalUrunTuru, ...(options.date ? { date: options.date } : {}) },
                        getRequestOptions(),
                    )
                ).slice(0, limit);
                printOutput(
                    options.format === "table"
                        ? items.map((x) => ({
                              urun: x.urunAdi,
                              birim: x.birim,
                              min: x.enDusukFiyat ?? "-",
                              max: x.enYuksekFiyat ?? "-",
                              tarih: x.tarih,
                          }))
                        : items,
                    options.format,
                    compact,
                    "Belirtilen tarih/tür için hal fiyatı bulunamadı.",
                );
            } catch (error) {
                handleCommandError(error);
            }
        });

    program
        .command("ihaleler")
        .description("Ankara Büyükşehir Belediyesi açık ihale ilanlarını listeler.")
        .option("-l, --limit <number>", "Kayıt limiti", "15")
        .addOption(outputFormatOption())
        .action(async (options: { limit: string; format: OutputFormat }) => {
            try {
                const compact = isCompactJson();
                const limit = parseInteger(options.limit, "--limit");
                const items = (await abb(clientFactory()).getIhaleler(getRequestOptions())).slice(0, limit);
                printOutput(
                    options.format === "table"
                        ? items.map((x) => ({
                              tarih: x.ihaleTarihi ?? "-",
                              kayitNo: x.ihaleKayitNo ?? "-",
                              baslik: x.baslik,
                          }))
                        : items,
                    options.format,
                    compact,
                    "Açık ihale ilanı bulunamadı.",
                );
            } catch (error) {
                handleCommandError(error);
            }
        });

    program
        .command("etkinlikler")
        .description("Ankara Büyükşehir Belediyesi kültür ve şehir etkinliklerini listeler.")
        .option("-l, --limit <number>", "Kayıt limiti", "15")
        .addOption(outputFormatOption())
        .action(async (options: { limit: string; format: OutputFormat }) => {
            try {
                const compact = isCompactJson();
                const limit = parseInteger(options.limit, "--limit");
                const items = (await abb(clientFactory()).getEtkinlikler(getRequestOptions())).slice(0, limit);
                printOutput(
                    options.format === "table"
                        ? items.map((x) => ({
                              kategori: x.kategori ?? "-",
                              tarih: x.tarih ?? "-",
                              baslik: x.baslik,
                              mekan: x.mekan ?? "-",
                          }))
                        : items,
                    options.format,
                    compact,
                    "Etkinlik bulunamadı.",
                );
            } catch (error) {
                handleCommandError(error);
            }
        });

    program
        .command("health")
        .description("EGO, ASKİ ve ABB servislerinin erişilebilirliğini ve gecikmesini kontrol eder.")
        .addOption(outputFormatOption())
        .action(async (options: { format: OutputFormat }) => {
            try {
                const compact = isCompactJson();
                const requestOptions = getRequestOptions();
                const client = clientFactory();
                const api = new AnkaraAPI({
                    fetch: (url, init) => client.fetchRaw(url, init),
                    ...(requestOptions?.timeoutMs !== undefined ? { timeoutMs: requestOptions.timeoutMs } : {}),
                });
                const report = await checkApiHealth(api, undefined, {
                    timeoutMs: requestOptions?.timeoutMs ?? 10_000,
                    signal: requestOptions?.signal,
                });
                if (options.format === "json") printJson(report, compact);
                else if (options.format === "csv") {
                    console.log(
                        formatCsv(
                            report.results.map((r) => ({
                                name: r.name,
                                status: r.status,
                                latencyMs: r.latencyMs,
                                recordCount: r.recordCount ?? "",
                            })),
                        ),
                    );
                } else if (options.format === "ndjson") {
                    for (const r of report.results) console.log(JSON.stringify(r));
                } else {
                    console.log(`${pc.bold("Overall Status:")} ${report.overallStatus} (${report.checkedAt})\n`);
                    printTable(
                        report.results.map((r) => ({
                            probe: r.name,
                            status: r.status,
                            latencyMs: r.latencyMs,
                            records: r.recordCount ?? "-",
                        })),
                        "Prob bulunamadı.",
                    );
                }
                if (report.overallStatus === "unhealthy") process.exitCode = CLI_EXIT_CODES.UPSTREAM_ERROR;
            } catch (error) {
                handleCommandError(error);
            }
        });

    return program;
}

if (isEntrypoint(import.meta.url)) {
    createProgram().parseAsync(process.argv);
}
