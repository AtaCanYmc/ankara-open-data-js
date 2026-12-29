# Kod Örnekleri

Örnekler ESM dosyalarında (`.mjs` veya `"type": "module"`) çalışır. Kurulum adımları [başlangıç](index.md#kurulum) sayfasındadır.

## Duraktaki otobüsler

EGO, yoldaki otobüslerle bilgi satırlarını aynı listede döndürür. Araç numarası olan satırlar gerçek otobüslerdir:

```ts
import { AnkaraAPI } from "ankara-open-data-js";

const api = new AnkaraAPI({ timeoutMs: 10_000, retry: true });

const satirlar = await api.ego.getDurakOtobusleri("10940");
const yoldakiler = satirlar.filter((s) => s.arac_no && s.arac_no !== "-");

for (const otobus of yoldakiler) {
    console.log(`${otobus.hat_no}: ${otobus.sure}`);
}
```

## Yakın durakları haritaya aktarma

```ts
import { writeFile } from "node:fs/promises";
import { AnkaraAPI, toGeoJSON } from "ankara-open-data-js";

const api = new AnkaraAPI();

const duraklar = await api.ego.getYakinDuraklar(39.9208, 32.8541, 500);
await writeFile("duraklar.geojson", JSON.stringify(toGeoJSON(duraklar)));
```

Aynı dönüşüm `getHatOtobusleri`, `araDurak` ve `getKioskNoktalari` sonuçlarında da çalışır.

## Hat güzergahı ve geçiş saatleri

```ts
import { AnkaraAPI } from "ankara-open-data-js";

const api = new AnkaraAPI({ cache: true });

const hat = await api.ego.getHatGuzergahVeSaatler("481");
console.log(hat.hatAdi, `${hat.duraklar.length} durak`);

const gecisler = await api.ego.getDurakGecisSaatleri("481", "10940");
const haftaIci = gecisler.filter((g) => g.tur === "HAFTA İÇİ").map((g) => `${g.saat}:${g.dakika}`);
console.log(haftaIci.join(", "));
```

## Baraj doluluğu

```ts
import { AnkaraAPI } from "ankara-open-data-js";

const api = new AnkaraAPI();

const rapor = await api.aski.getBarajlar();
const azalan = [...rapor.barajlar].sort((a, b) => (b.dolulukYuzde ?? 0) - (a.dolulukYuzde ?? 0));

for (const baraj of azalan) {
    console.log(`${baraj.ad}: %${baraj.dolulukYuzde ?? "-"}`);
}
```

## Hal fiyatları

```ts
import { AnkaraAPI } from "ankara-open-data-js";

const api = new AnkaraAPI();

const meyveler = await api.abb.getHalFiyatlari({ type: "fruit", date: "29.12.2026" });
const armutlar = meyveler.filter((u) => u.urunAdi.startsWith("Armut"));
console.table(armutlar);
```

## İsteği iptal etme

```ts
import { AnkaraAPI, isAbortError } from "ankara-open-data-js";

const api = new AnkaraAPI({ retry: true });
const denetleyici = new AbortController();
setTimeout(() => denetleyici.abort(), 2_000);

try {
    await api.abb.getIhaleler({ signal: denetleyici.signal });
} catch (error) {
    if (!isAbortError(error)) throw error;
    console.log("İstek iptal edildi");
}
```

## Sağlık kontrolü

```ts
import { AnkaraAPI, checkApiHealth } from "ankara-open-data-js";

const rapor = await checkApiHealth(new AnkaraAPI(), undefined, { timeoutMs: 10_000 });

console.log(rapor.overallStatus);
for (const sonuc of rapor.results) {
    console.log(sonuc.name, sonuc.status, `${sonuc.latencyMs} ms`, sonuc.missingFields);
}
```

Beş varsayılan prob EGO, ASKİ ve ABB'yi yoklar. Beklenen alanı eksik olan veya 5 saniyeyi aşan prob `degraded` olarak işaretlenir.

## Ağa çıkmadan test yazma

`createMockClient` global `fetch` değerine dokunmaz ve yapılan çağrıları kaydeder:

```ts
import { createMockClient, ego } from "ankara-open-data-js";

const { client, calls } = createMockClient([
    { match: "FNC=HatAra", response: { json: { table: [{ id: "426", kod: "481", ad: "UYANIŞ" }] } } },
]);

const hatlar = await ego(client).araHat("481");
console.log(hatlar[0].kod, calls.length);
```
