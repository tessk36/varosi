// Városi felfedező – napi Supabase-ping, hogy az ingyenes projekt ne szüneteljen.
// Netlify ütemezett függvény: naponta egyszer fut (csak Git-es vagy CLI-s telepítéssel kerül fel,
// a fogd-és-vidd feltöltés nem telepít függvényt).
// A Supabase címét és publishable kulcsát a SUPABASE_URL és SUPABASE_ANON_KEY környezeti változóból veszi,
// ha nincsenek megadva, a js/config.js értékeiből.
// Kézi próba: Netlify → Functions → keepalive → „Run now”, vagy `netlify functions:invoke keepalive`.
import { CONFIG } from "../../js/config.js";

export default async () => {
  const url = (process.env.SUPABASE_URL || CONFIG.SUPABASE_URL || "").replace(/\/+$/, "");
  const key = process.env.SUPABASE_ANON_KEY || CONFIG.SUPABASE_ANON_KEY || "";
  if (!url || !key) {
    console.log("keepalive: nincs Supabase beállítva (demó mód), kihagyva.");
    return new Response("skip", { status: 200 });
  }
  const headers = { apikey: key, "Content-Type": "application/json" };
  if (key.startsWith("eyJ")) headers.Authorization = `Bearer ${key}`;
  try {
    const res = await fetch(`${new URL(url).origin}/rest/v1/rpc/ping`, { method: "POST", headers, body: "{}" });
    const body = await res.text();
    console.log(`keepalive: ${res.status} ${body.slice(0, 200)}`);
    return new Response(body, { status: res.ok ? 200 : 502 });
  } catch (e) {
    console.log(`keepalive hiba: ${e.message}`);
    return new Response("error", { status: 502 });
  }
};

export const config = { schedule: "@daily" };
