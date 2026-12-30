// Tout ce que la page demande à GitHub. Le jeton ne part que vers api.github.com.
import { InputError, SITES_PATH, STATUS_BRANCH, STATUS_FILE, formatList, parseList } from "./core.js";

const WORKFLOW = "keepalive.yml";

const encode = (text) => btoa(Array.from(new TextEncoder().encode(text), (b) => String.fromCharCode(b)).join(""));
const decode = (base64) =>
  new TextDecoder().decode(Uint8Array.from(atob(base64.replace(/\s/g, "")), (c) => c.charCodeAt(0)));

class ApiError extends InputError {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

/** Accepte « toi/repo » ou l'adresse complète du repo. */
export function parseRepo(text) {
  const match = String(text).trim().match(/^(?:https?:\/\/github\.com\/)?([\w-]+)\/([\w.-]+?)(?:\.git)?\/?$/i);
  if (!match) throw new InputError("Écris ton repo comme ceci : ton-compte/mon-keepalive");
  return `${match[1]}/${match[2]}`;
}

export async function connect(repo, token) {
  async function api(method, path, body) {
    let res;
    try {
      res = await fetch(`https://api.github.com/repos/${repo}${path}`, {
        method,
        cache: "no-store",
        headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json" },
        body: body && JSON.stringify(body),
      });
    } catch {
      throw new ApiError("GitHub ne répond pas. Vérifie ta connexion internet.", 0);
    }
    if (res.ok) return res.status === 204 ? null : res.json().catch(() => null);
    const messages = {
      401: "GitHub refuse ce jeton. Il est mal copié ou expiré.",
      403: "Ce jeton n'a pas les droits. Il lui faut Contents et Actions en « Read and write ».",
      404: "Introuvable. Vérifie le nom du repo, et que le jeton lui donne accès.",
    };
    throw new ApiError(messages[res.status] ?? `GitHub a répondu par une erreur ${res.status}.`, res.status);
  }

  const info = await api("GET", "");
  const file = `/contents/${SITES_PATH}`;

  async function readList() {
    try {
      const { content, sha } = await api("GET", `${file}?ref=${encodeURIComponent(info.default_branch)}`);
      return { data: parseList(decode(content)), sha };
    } catch (err) {
      if (err.status !== 404) throw err;
      throw new InputError(`${repo} n'a pas de fichier ${SITES_PATH}. Est-ce bien une copie de keepAlive ?`);
    }
  }

  return {
    repo,
    url: info.html_url,
    isPrivate: info.private,
    readList: async () => (await readList()).data,

    /** Relit la liste, applique le changement, l'enregistre. Recommence si elle a bougé entre-temps. */
    async change(message, edit) {
      for (let attempt = 1; ; attempt++) {
        const { data, sha } = await readList();
        const result = edit(data);
        if (!info.private && data.sites.some((s) => s.key)) {
          throw new InputError(`${repo} est public : la clé Supabase serait visible par tous. Passe-le en privé dans Settings, General, Danger Zone.`);
        }
        try {
          await api("PUT", file, { message, sha, content: encode(formatList(data)), branch: info.default_branch });
          return { result, data };
        } catch (err) {
          if (err.status !== 409 || attempt === 3) throw err;
        }
      }
    },

    async readStatus() {
      try {
        const { content } = await api("GET", `/contents/${STATUS_FILE}?ref=${STATUS_BRANCH}`);
        return JSON.parse(decode(content)).sites ?? {};
      } catch (err) {
        if (err.status === 404) return {}; // aucune ronde pour l'instant
        throw err;
      }
    },

    wake: (site = "*") =>
      api("POST", `/actions/workflows/${WORKFLOW}/dispatches`, { ref: info.default_branch, inputs: { site } }),
    isRoundActive: async () => (await api("GET", `/actions/workflows/${WORKFLOW}`)).state === "active",
    enableRound: () => api("PUT", `/actions/workflows/${WORKFLOW}/enable`),
  };
}
