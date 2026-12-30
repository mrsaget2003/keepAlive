// Les services proposés dans la page. Délais relevés dans la documentation de chacun, le 30 décembre 2026.
import { DEFAULTS } from "./core.js";

const HEALTH = {
  label: "Page de ton app qui lit la base",
  example: "mon-app.com/health",
  note: "Une base ne se visite pas directement. Donne l'adresse d'une page de ton application qui la lit.",
};

/** `limit` : heures sans visite avant le sommeil. `every` : fréquence proposée au départ. */
export const SERVICES = [
  {
    id: "supabase", name: "Supabase", icon: "database", limit: 168, every: DEFAULTS.every,
    sleeps: "S'endort après 7 jours trop calmes", rhythm: "1 jour conseillé, 3 jours probable",
    label: "Adresse du projet", example: "mon-projet.supabase.co",
    note: "À faire une fois : exécute le fichier supabase.sql dans SQL Editor.",
    link: ["Ouvrir supabase.sql", "https://github.com/mrsaget2003/keepAlive/blob/main/supabase/supabase.sql"],
    docs: "https://supabase.com/docs/guides/platform/free-project-pausing",
  },
  {
    id: "mongodb", name: "MongoDB Atlas", icon: "leaf", limit: 720, every: DEFAULTS.every, ...HEALTH,
    sleeps: "S'endort après 30 jours sans connexion", rhythm: "7 jours suffisent",
    docs: "https://www.mongodb.com/docs/atlas/pause-terminate-cluster/",
  },
  {
    id: "upstash", name: "Upstash Redis", icon: "memory", limit: 720, every: DEFAULTS.every, ...HEALTH,
    sleeps: "Supprimé après 30 jours environ", rhythm: "7 jours suffisent",
    docs: "https://upstash.com/docs/redis/help/faq",
  },
  {
    id: "huggingface", name: "Hugging Face", icon: "hugging-face", limit: 48, every: 24, host: ".hf.space",
    sleeps: "S'endort après 48 heures", rhythm: "1 jour",
    label: "Adresse du Space", example: "moi-mon-space.hf.space",
    docs: "https://huggingface.co/docs/huggingface_hub/en/guides/manage-spaces",
  },
  {
    id: "streamlit", name: "Streamlit", icon: "chart-simple", limit: 12, every: 6, host: ".streamlit.app",
    sleeps: "S'endort après 12 heures", rhythm: "6 heures, sans certitude",
    label: "Adresse de l'app", example: "mon-app.streamlit.app",
    docs: "https://docs.streamlit.io/deploy/streamlit-community-cloud/manage-your-app",
  },
  {
    id: "render", name: "Render", icon: "server", limit: 0.25, every: DEFAULTS.every, host: ".onrender.com",
    sleeps: "S'endort après 15 minutes", rhythm: "Aucun ne suffit",
    label: "Adresse du service", example: "mon-api.onrender.com",
    docs: "https://render.com/docs/free",
  },
  {
    id: "autre", name: "Un autre site ou une API", icon: "globe", limit: Infinity, every: DEFAULTS.every,
    sleeps: "N'importe quelle adresse publique",
    label: "Adresse", example: "mon-site.com",
  },
];

export const findService = (id) => SERVICES.find((s) => s.id === id);

/** Le service d'un site déjà dans la liste, d'après son type et son adresse. */
export function serviceOf(site) {
  if (site.type === "supabase") return findService("supabase");
  const { hostname } = new URL(site.url);
  return SERVICES.find((s) => s.host && hostname.endsWith(s.host)) ?? findService("autre");
}

/** Ce que donne une fréquence : l'état de l'œil et la phrase qui l'explique. */
export function verdict({ id, limit }, every) {
  if (id === "autre") return ["ouvert", "Vérifie quand ton service s'endort, et choisis un rythme plus court."];
  if (id === "render") return ["dort", "Il se rendort 15 minutes après chaque visite. keepAlive ne peut pas le garder éveillé."];
  if (every >= limit) return ["dort", "Trop espacé : il s'endort entre deux visites."];
  // Supabase demande « quelques requêtes par jour » : au-delà d'un jour, rien n'est sûr.
  if (id === "supabase" && every > 24) return ["mi-clos", "Probable, pas garanti : Supabase demande quelques requêtes par jour."];
  if (id === "streamlit") return ["mi-clos", "Sans certitude : une simple requête ne suffit peut-être pas à Streamlit."];
  return ["ouvert", id === "supabase" ? "À ce rythme, il devrait rester éveillé." : "À ce rythme, il reste éveillé."];
}
