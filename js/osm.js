// OpenStreetMap-lekérdezés tartalékkal.
// 1. Overpass: több nyilvános szerver párhuzamosan, rövid időkorláttal (gyakran túlterheltek, 406/502/504).
// 2. Ha egyik sem válaszol: Nominatim kategóriakeresés a körzetre (lassabb, kevesebb találat, de megbízható).
const OVERPASS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter"
];

export async function overpass(query, { timeout = 9000, signal } = {}) {
  const ctrls = OVERPASS.map(() => new AbortController());
  const stop = () => ctrls.forEach(c => c.abort());
  signal?.addEventListener("abort", stop);
  const timer = setTimeout(stop, timeout);
  try {
    return await Promise.any(OVERPASS.map(async (ep, i) => {
      const res = await fetch(ep, { method: "POST", body: "data=" + encodeURIComponent(query),
        headers: { "Content-Type": "application/x-www-form-urlencoded" }, signal: ctrls[i].signal });
      if (!res.ok) throw new Error(String(res.status));
      const j = await res.json();
      if (!Array.isArray(j.elements)) throw new Error("bad");
      return j;
    })).then(j => { stop(); return j; });
  } catch { return null; }
  finally { clearTimeout(timer); signal?.removeEventListener("abort", stop); }
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
// Nominatim: kulcsszavas keresés egy négyzetben (a szolgáltatás kérése: legfeljebb 1 kérés/mp)
export async function nominatimNear(terms, lat, lon, radius, { signal } = {}) {
  const dLat = radius / 111320, dLon = radius / (111320 * Math.cos(lat * Math.PI / 180));
  const vb = [lon - dLon, lat + dLat, lon + dLon, lat - dLat].map(v => v.toFixed(5)).join(",");
  const out = [], seen = new Set();
  for (let i = 0; i < terms.length; i++) {
    if (signal?.aborted) break;
    if (i) await sleep(1100);
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=40&bounded=1&extratags=1&addressdetails=1&accept-language=hu&viewbox=${vb}&q=${encodeURIComponent(terms[i])}`, { signal });
      if (!res.ok) continue;
      for (const x of await res.json()) {
        const id = `${x.osm_type}${x.osm_id}`;
        if (seen.has(id)) continue; seen.add(id);
        const a = x.address || {};
        out.push({ id, lat: +x.lat, lon: +x.lon,
          tags: { ...(x.extratags || {}), [x.category]: x.type, name: x.name || "", "addr:street": a.road || a.pedestrian || a.square || "", "addr:housenumber": a.house_number || "" } });
      }
    } catch (e) { if (e.name === "AbortError") break; }
  }
  return out;
}

// Kategória → Nominatim kulcsszavak (a helykeresőhöz)
export const NOMINATIM_TERMS = {
  kolodko: ["Kolodko"], szobor: ["artwork", "sculpture", "memorial"], emlekmu: ["memorial", "monument"], muzeum: ["museum"],
  etterem: ["restaurant", "cafe"], kocsma: ["pub", "bar"], szinhaz: ["theatre"], park: ["park", "viewpoint"]
};
