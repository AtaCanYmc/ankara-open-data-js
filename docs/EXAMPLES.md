# Kod Örnekleri

```ts
import { AnkaraAPI, toGeoJSON } from "ankara-open-data-js";

const api = new AnkaraAPI({ cache: true, retry: true });

// EGO: Yakın duraklar ve GeoJSON dönüşümü
const duraklar = await api.ego.getYakinDuraklar(39.9208, 32.8541, 500);
console.log(toGeoJSON(duraklar));

// EGO: Canlı otobüs konumları, durak geçiş saatleri ve güzergah
const otobusler = await api.ego.getHatOtobusleri("481");
const gecisler = await api.ego.getDurakGecisSaatleri("481", "10940");
const detay = await api.ego.getHatGuzergahVeSaatler("481");

// ASKİ: Baraj doluluk oranları, su kesintileri ve Sumatik/Kiosk noktaları
const barajlar = await api.aski.getBarajlar();
const kesintiler = await api.aski.getSuKesintileri();
const kioskGeo = toGeoJSON(await api.aski.getKioskNoktalari("ÇANKAYA"));

// ABB: Günlük hal fiyatları, ihaleler ve etkinlikler
const sebzeler = await api.abb.getHalFiyatlari({ type: "vegetable" });
const ihaleler = await api.abb.getIhaleler();
const etkinlikler = await api.abb.getEtkinlikler();
```
