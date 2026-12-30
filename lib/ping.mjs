// Le ping lui-même.
import { setTimeout as sleep } from "node:timers/promises";
import { cleanSite } from "../site/core.js";

function explain(site, status) {
  if (site.type === "supabase") {
    if (status === 401 || status === 403) return `HTTP ${status} : clé refusée, ou supabase.sql pas encore exécuté`;
    if (status === 404) return "HTTP 404 : table keep_alive absente, exécute supabase.sql";
    if (status === 540) return "HTTP 540 : projet en pause, restaure-le dans le dashboard Supabase";
  } else {
    if (status === 401 || status === 403) return `HTTP ${status} : page protégée, choisis une adresse publique`;
    if (status === 404) return "HTTP 404 : le service répond, mais cette page n'existe pas";
  }
  return `HTTP ${status}`;
}

function explainFailure(site, err) {
  if (err.name === "TimeoutError") return "Aucune réponse à temps";
  const code = err.cause?.code;
  if (code === "ENOTFOUND") {
    return site.type === "supabase"
      ? "Adresse introuvable : projet supprimé ou en pause"
      : "Adresse introuvable, vérifie l'URL";
  }
  if (code === "ECONNREFUSED") return "Connexion refusée";
  return code ? `${err.message} (${code})` : err.message;
}

/** Un ping. Renvoie null si le service a répondu, sinon la raison. */
async function hit(site, timeout) {
  const supabase = site.type === "supabase";
  const url = supabase ? `${site.url}/rest/v1/keep_alive?select=id&limit=1` : site.url;
  const headers = { "user-agent": "keepAlive", ...(supabase && { apikey: site.key }) };
  try {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(timeout) });
    await res.body?.cancel();
    return res.ok ? null : explain(site, res.status);
  } catch (err) {
    return explainFailure(site, err);
  }
}

/**
 * Une visite : réveille le service, puis fait le nombre de pings demandé.
 * Ne lève jamais : un site cassé ne doit pas empêcher de visiter les autres.
 */
export async function visit(input, { wakeWait = 5_000, timeout = 60_000, second = 1_000 } = {}) {
  const name = input?.name || input?.url || "(sans nom)";
  let site;
  try {
    site = cleanSite(input ?? {});
  } catch (err) {
    return { name, ok: false, ms: 0, answered: 0, pings: 0, error: err.message };
  }

  let answered = 0;
  let error = null;
  let ms = 0;
  for (let i = 0; i < site.pings; i++) {
    if (i > 0) await sleep(site.gap * second);
    let start = performance.now();
    error = await hit(site, timeout);
    if (error && i === 0) {
      await sleep(wakeWait); // laisse le temps à un service endormi de démarrer
      start = performance.now();
      error = await hit(site, timeout);
      if (error) break; // il ne répond pas : inutile d'insister
    }
    ms = Math.round(performance.now() - start);
    if (!error) answered++;
  }
  // C'est le dernier ping qui dit si le service est éveillé.
  return { name: site.name, ok: !error, ms, answered, pings: site.pings, ...(error && { error }) };
}

export const visitAll = (sites, options) => Promise.all(sites.map((s) => visit(s, options)));
