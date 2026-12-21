// Supabase beállítások.
// 1. ajánlott: a Netlify-on add meg őket egyszer (Site configuration → Build & deploy →
//    Post processing → Snippet injection, "Before </head>"):
//      <script>window.KV_CONFIG = { SUPABASE_URL: "https://xxxx.supabase.co", SUPABASE_ANON_KEY: "..." };</script>
//    Így a kulcsok a Netlify-ban maradnak, és egy új feltöltés sem írja felül őket.
// 2. vagy: írd be őket ide lent az idézőjelek közé.
// Ha egyik sincs megadva, az alkalmazás DEMÓ módban fut (minden adat csak az adott böngészőben).
const injected = (typeof window !== "undefined" && window.KV_CONFIG) || {};

export const CONFIG = {
  SUPABASE_URL: injected.SUPABASE_URL || "https://nhoiezlqulyfqvaksmkk.supabase.co",       // pl. "https://abcdefgh.supabase.co"
  SUPABASE_ANON_KEY: injected.SUPABASE_ANON_KEY || "sb_publishable_gISz5kRn4OsDfrN0IeVsfg_lrlQlVBS",  // anon / publishable kulcs
  AI_ENDPOINT: injected.AI_ENDPOINT || "/.netlify/functions/generate-quiz"
};

export const DEMO = !CONFIG.SUPABASE_URL || !CONFIG.SUPABASE_ANON_KEY;
