// Règles communes à la page web et au robot de ping : aucune dépendance, ni navigateur ni Node.

/** Erreur causée par une saisie : son message s'affiche tel quel. */
export class InputError extends Error {}

const HOUR = 3_600_000;

/** Fréquences possibles, en heures. Le robot passe toutes les 6 heures. */
export const FREQUENCIES = [
  [6, "toutes les 6 heures"],
  [12, "toutes les 12 heures"],
  [24, "tous les jours"],
  [72, "tous les 3 jours"],
  [168, "toutes les semaines"],
];
export const DEFAULTS = { every: 72, pings: 10, gap: 5 };
export const LIMITS = { pings: 30, gap: 60, seconds: 300 };

export const SITES_PATH = "data/sites.json";
export const STATUS_BRANCH = "status";
export const STATUS_FILE = "status.json";

export const scheduleOf = (site) => ({
  every: site.every ?? DEFAULTS.every,
  pings: site.pings ?? DEFAULTS.pings,
  gap: site.gap ?? DEFAULTS.gap,
});
export const visitSeconds = ({ pings, gap }) => (pings - 1) * gap;
export const frequencyLabel = (every) => FREQUENCIES.find(([h]) => h === every)?.[1] ?? `toutes les ${every} heures`;

function parseUrl(raw) {
  const text = String(raw ?? "").trim();
  if (!text) throw new InputError("Il manque l'adresse du site.");
  let url;
  try {
    url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    throw new InputError(`Adresse invalide : ${text}`);
  }
  if (!["http:", "https:"].includes(url.protocol)) {
    throw new InputError("L'adresse doit commencer par http:// ou https://");
  }
  // Adresse du dashboard Supabase collée telle quelle : on retrouve celle du projet.
  const project = url.hostname === "supabase.com" && url.pathname.match(/^\/dashboard\/project\/([a-z]+)/);
  return project ? new URL(`https://${project[1]}.supabase.co`) : url;
}

export function isSupabase(raw) {
  try {
    return parseUrl(raw).hostname.endsWith(".supabase.co");
  } catch {
    return false;
  }
}

function isSecretKey(key) {
  if (key.startsWith("sb_secret_")) return true;
  try {
    const payload = key.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(payload)).role === "service_role";
  } catch {
    return false;
  }
}

function whole(value, fallback, min, max, message) {
  if (value === undefined || value === "") return fallback;
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) throw new InputError(message);
  return n;
}

function cleanSchedule(input) {
  const every = Number(input.every ?? DEFAULTS.every);
  if (!FREQUENCIES.some(([h]) => h === every)) {
    throw new InputError(`Fréquence inconnue. Choisis ${FREQUENCIES.map(([h]) => h).join(", ")} heures.`);
  }
  const pings = whole(input.pings, DEFAULTS.pings, 1, LIMITS.pings, `Choisis entre 1 et ${LIMITS.pings} pings.`);
  const gap = whole(input.gap, DEFAULTS.gap, 0, LIMITS.gap, `L'intervalle va de 0 à ${LIMITS.gap} secondes.`);
  if (visitSeconds({ pings, gap }) > LIMITS.seconds) {
    throw new InputError("Une visite dure 5 minutes au plus. Baisse le nombre de pings ou l'intervalle.");
  }
  return { every, pings, gap };
}

/** Valide une entrée et complète ce qui peut être deviné. */
export function cleanSite(input) {
  const url = parseUrl(input.url);
  const type = input.type || (url.hostname.endsWith(".supabase.co") ? "supabase" : "http");
  if (!["http", "supabase"].includes(type)) {
    throw new InputError(`Type inconnu : ${type}. Utilise "http" ou "supabase".`);
  }
  const site = { name: String(input.name ?? "").trim() || url.hostname.replace(/^www\./, ""), type };

  if (type === "supabase") {
    const key = String(input.key ?? "").trim();
    if (!key) throw new InputError("Supabase demande la clé publishable (ou anon) du projet.");
    if (isSecretKey(key)) {
      throw new InputError("C'est la clé secrète, qui donne tous les droits. Utilise la clé publishable (ou anon).");
    }
    site.url = url.origin;
    site.key = key;
  } else {
    site.url = url.href;
  }
  Object.assign(site, cleanSchedule(input));
  if (input.enabled === false) site.enabled = false;
  return site;
}

// --- La liste. `data` est le contenu de data/sites.json ; chaque fonction le modifie sur place.

const same = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();

export function parseList(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch (err) {
    throw new InputError(`${SITES_PATH} est illisible : ${err.message}`);
  }
  if (!Array.isArray(data?.sites)) throw new InputError(`${SITES_PATH} doit contenir une liste "sites".`);
  return data;
}
export const formatList = (data) => `${JSON.stringify(data, null, 2)}\n`;

function indexOf(data, name) {
  const index = data.sites.findIndex((s) => same(s.name, name));
  if (index < 0) throw new InputError(`Aucun site nommé « ${name} ».`);
  return index;
}
function checkName(data, site, except = -1) {
  if (data.sites.some((s, i) => i !== except && same(s.name, site.name))) {
    throw new InputError(`« ${site.name} » est déjà dans la liste. Choisis un autre nom.`);
  }
}

export function addSite(data, input) {
  const site = cleanSite(input);
  checkName(data, site);
  data.sites.push(site);
  return site;
}
export function updateSite(data, name, changes) {
  const index = indexOf(data, name);
  const merged = { ...data.sites[index], ...changes };
  if (changes.url && !changes.type) delete merged.type; // nouvelle adresse : type à redeviner
  const site = cleanSite(merged);
  checkName(data, site, index);
  data.sites[index] = site;
  return site;
}
export const removeSite = (data, name) => data.sites.splice(indexOf(data, name), 1)[0];

/** Un site est dû si sa dernière visite est assez vieille. Le planificateur de GitHub a du retard : on tolère 3 h. */
export function isDue(site, last, now = Date.now()) {
  if (!last || (last.url && last.url !== site.url)) return true;
  return now - Date.parse(last.at) >= (scheduleOf(site).every - 3) * HOUR;
}
