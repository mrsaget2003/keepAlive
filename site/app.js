import { DEFAULTS, FREQUENCIES, InputError, addSite, frequencyLabel, isDue, isSupabase, removeSite, scheduleOf, updateSite, visitSeconds } from "./core.js";
import { connect, parseRepo } from "./github.js";
import { SERVICES, findService, serviceOf, verdict } from "./services.js";

const TEMPLATE = { owner: "mrsaget2003", name: "keepAlive" };
const STORE = "keepalive";
const DRAFTS = "keepalive-brouillon";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const plural = (n, one, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;
const duration = (s) => (s < 60 ? plural(s, "seconde") : [plural(Math.floor(s / 60), "minute"), s % 60 && `${s % 60} s`].filter(Boolean).join(" "));

function make(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}
const SVG = "http://www.w3.org/2000/svg";
function icon(name) {
  const svg = document.createElementNS(SVG, "svg");
  const use = document.createElementNS(SVG, "use");
  svg.setAttribute("class", "icone");
  svg.setAttribute("aria-hidden", "true");
  use.setAttribute("href", `icons.svg#${name}`);
  svg.append(use);
  return svg;
}
const makeEye = () => $("#oeil").content.firstElementChild.cloneNode(true);

// --- L'état -------------------------------------------------------------------

let hub = null; // connexion GitHub
let sites = []; // la liste enregistrée dans la copie
let status = {};
let reconnecting = false;
const waiting = new Map(); // nom -> date de la visite précédente

// Les services préparés avant la connexion. Même forme que data/sites.json, donc mêmes règles.
const drafts = { sites: JSON.parse(sessionStorage.getItem(DRAFTS) ?? "[]") };
const saveDrafts = () => sessionStorage.setItem(DRAFTS, JSON.stringify(drafts.sites));

const entries = () => [...drafts.sites.map((site) => ({ site, draft: true })), ...sites.map((site) => ({ site, draft: false }))];
const active = () => sites.filter((s) => s.enabled !== false);

const relative = new Intl.RelativeTimeFormat("fr", { numeric: "auto" });
function fromNow(time) {
  const minutes = Math.round((time - Date.now()) / 60_000);
  if (Math.abs(minutes) < 1) return "à l'instant";
  if (Math.abs(minutes) < 60) return relative.format(minutes, "minute");
  if (Math.abs(minutes) < 36 * 60) return relative.format(Math.round(minutes / 60), "hour");
  return relative.format(Math.round(minutes / 1440), "day");
}

const visitOf = (site) => {
  const last = status[site.name];
  return last?.url === site.url ? last : undefined;
};

function describe({ site, draft }) {
  if (draft) return ["dort", hub ? "Pas encore enregistré." : "Attend la connexion à GitHub."];
  if (site.enabled === false) return ["dort", "En pause."];
  if (waiting.has(site.name)) return ["visite", "Visite en cours, une minute environ."];
  const last = visitOf(site);
  if (!last) return ["dort", "Pas encore visité."];
  const next = Date.parse(last.at) + scheduleOf(site).every * 3_600_000;
  const when = `Visité ${fromNow(Date.parse(last.at))}, prochaine visite ${next > Date.now() ? fromNow(next) : "à la prochaine ronde"}.`;
  return last.ok ? ["ouvert", `Éveillé. ${when}`] : ["panne", `${last.error}. ${when}`];
}

/** L'état de toute la ronde : les grands yeux et une phrase. */
function summary() {
  if (reconnecting) return ["dort", "Lecture de ta liste…"];
  if (!entries().length) return ["dort", "Personne à réveiller pour l'instant."];
  if (!hub) return ["dort", `${plural(drafts.sites.length, "service prêt", "services prêts")}, pas encore en route.`];
  if (!active().length) return ["dort", "Tout le monde est en pause."];
  if (active().some((s) => waiting.has(s.name))) return ["visite", "Une visite est en cours."];
  const seen = active().map(visitOf).filter(Boolean);
  const down = seen.filter((v) => !v.ok).length;
  if (!seen.length) return ["dort", "La première ronde n'est pas encore passée."];
  if (down) return ["panne", `${plural(down, "service")} en panne sur ${active().length}.`];
  return ["ouvert", seen.length > 1 ? `Les ${seen.length} services visités sont éveillés.` : "Le service visité est éveillé."];
}

// --- Les écrans ----------------------------------------------------------------

const wide = matchMedia("(min-width: 60rem)");
let view = "ajouter";
let service = SERVICES[0];
let editing = null; // l'entrée ouverte dans « modifier »

const go = (hash) => (location.hash = hash);

function route() {
  const [name, ...rest] = location.hash.slice(1).split("/");
  let arg = rest.join("/");
  try {
    arg = decodeURIComponent(arg);
  } catch {
    arg = "";
  }
  const wasEditing = editing;
  view = ["ronde", "connexion", "infos", "modifier"].includes(name) ? name : "ajouter";
  editing = null;
  if (view === "modifier") {
    editing = entries().find((e) => e.site.name === arg);
    if (!editing) return location.replace("#ronde");
    fillForm(serviceOf(editing.site), editing.site);
  } else if (view === "ajouter") {
    const chosen = findService(arg);
    // Revenir sur le même service garde ce qui est déjà écrit.
    if (wasEditing || (chosen && chosen !== service)) fillForm(chosen ?? service);
    document.body.classList.toggle("choisi", Boolean(chosen));
  }
  if (view !== "ajouter") document.body.classList.remove("choisi");
  document.body.dataset.vue = view;
  for (const screen of $$("[data-ecran]")) screen.hidden = !screen.dataset.ecran.split(" ").includes(view);
  render();
}

addEventListener("hashchange", () => {
  const before = view;
  route();
  if (wide.matches && before === "ajouter" && view === "ajouter") return; // liste et réglages côte à côte
  scrollTo(0, 0);
  $(document.body.classList.contains("choisi") && !wide.matches ? "#service" : "#titre").focus({ preventScroll: true });
});

const TITLES = {
  ajouter: () => ["Garde tes services gratuits éveillés", "Choisis un service, règle son rythme, et ton GitHub passe le voir."],
  modifier: () => [`Modifier ${editing.site.name}`, ""],
  ronde: () => ["Ma ronde", summary()[1]],
  connexion: () => (hub ? ["GitHub est connecté", ""] : ["Connecte ton GitHub", drafts.sites.length ? `${plural(drafts.sites.length, "service attend", "services attendent")} sa première ronde.`.replace("attendent sa", "attendent leur") : "Deux étapes, une seule fois."]),
  infos: () => ["Comment ça marche", "Ta copie de keepAlive passe voir tes services, même quand ton ordinateur est éteint."],
};

function setText(node, text) {
  if (node.textContent !== text) node.textContent = text; // évite de répéter l'annonce vocale
}

function render() {
  const [title, text] = TITLES[view]();
  setText($("#titre"), title);
  setText($("#sous-titre"), text);
  for (const link of $$("nav a")) {
    const here = link.hash === `#${view}` || (view === "modifier" && link.hash === "#ronde");
    here ? link.setAttribute("aria-current", "page") : link.removeAttribute("aria-current");
  }
  $("#nombre").textContent = entries().length || "";
  $("#compte").textContent = hub ? hub.repo.split("/")[1] : "Connecter";

  if (view === "ajouter" || view === "modifier") drawForm();
  if (view === "ronde") drawRound();
  if (view === "connexion") drawLogin();
  drawWatcher();
}

// --- Le veilleur : ses yeux disent la réponse avant les mots ----------------------

const watcher = $("#veilleur");
function drawWatcher() {
  const state = {
    ajouter: () => verdict(service, every())[0],
    modifier: () => verdict(service, every())[0],
    ronde: () => summary()[0],
    connexion: () => (hub ? "ouvert" : "dort"),
    infos: () => "ouvert",
  }[view]();
  watcher.setAttribute("class", `veilleur ${state}`);
}
if (matchMedia("(prefers-reduced-motion: no-preference)").matches) {
  const pupils = $$(".pupille", watcher);
  const look = (x, y) => {
    for (const pupil of pupils) {
      const box = pupil.parentNode.getBoundingClientRect();
      const dx = x - (box.left + box.width / 2);
      const dy = y - (box.top + box.height / 2);
      const d = Math.hypot(dx, dy) || 1;
      pupil.style.transform = `translate(${(dx / d) * 13}px, ${(dy / d) * 5}px)`;
    }
  };
  addEventListener("pointermove", (e) => look(e.clientX, e.clientY), { passive: true });
  addEventListener("focusin", ({ target }) => {
    const box = target.getBoundingClientRect();
    look(box.left + box.width / 2, box.top + box.height / 2);
  });
}

// --- Choisir et régler -------------------------------------------------------------

const form = $("#reglages");
const every = () => Number(form.elements.every.value);

for (const s of SERVICES) {
  const text = make("span", {}, make("strong", { textContent: s.name }), make("small", { textContent: s.sleeps }));
  $("#services ul").append(make("li", {}, make("a", { href: `#ajouter/${s.id}` }, icon(s.icon), text, icon("chevron-right"))));
}
for (const [hours] of FREQUENCIES) {
  const label = hours < 24 ? `${hours} h` : plural(hours / 24, "jour");
  const input = make("input", { type: "radio", name: "every", value: hours });
  $(".frequences").append(make("label", {}, input, make("span", { textContent: label })));
}
$(".verdict").prepend(makeEye());

function fillForm(next, site) {
  service = next;
  form.reset();
  const { every: hours, pings, gap } = site ? scheduleOf(site) : { ...DEFAULTS, every: service.every };
  form.elements.every.value = hours;
  form.pings.value = pings;
  form.gap.value = gap;
  form.elements.name.value = site?.name ?? "";
  form.url.value = site?.url ?? "";
  $(".erreur", form).hidden = true;
}

function drawForm() {
  setText($("#service"), service.name);
  setText($("#note span"), service.note ?? "");
  const link = $("#note a");
  link.hidden = !service.link;
  if (service.link) [link.textContent, link.href] = service.link;
  $(".entete").hidden = Boolean(editing);
  $("[data-nom]").hidden = !editing;
  $('label[for="url"]').textContent = service.label;
  form.url.placeholder = service.example;
  $("[data-cle]").hidden = service.id !== "supabase" && !isSupabase(form.url.value);
  form.key.placeholder = editing?.site.key ? "Vide : garde la clé actuelle" : "sb_publishable_…";

  const pings = Number(form.pings.value) || 0;
  const seconds = pings > 0 ? visitSeconds({ pings, gap: Number(form.gap.value) || 0 }) : 0;
  const [state, text] = verdict(service, every());
  $(".verdict").className = `verdict ${state}`;
  setText($("#verdict"), text);
  setText($("#duree"), seconds ? `Chaque visite dure ${duration(seconds)}.` : "Chaque visite dure un instant.");

  $(".retour", form).hash = editing ? "ronde" : "ajouter";
  $(".retour span", form).textContent = editing ? "Ma ronde" : "Services";
  $("button.plein", form).textContent = editing ? "Enregistrer" : "Ajouter à ma ronde";
  for (const a of $$("#services a")) a.setAttribute("aria-current", a.hash === `#ajouter/${service.id}`);
}

form.addEventListener("input", () => {
  drawForm();
  drawWatcher();
});
for (const button of $$("[data-pas]")) {
  button.addEventListener("click", () => {
    const input = $("input", button.parentNode);
    const value = (Number(input.value) || 0) + Number(button.dataset.pas);
    input.value = Math.min(input.max, Math.max(input.min, value));
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

/** Affiche l'erreur dans le formulaire et bloque l'envoi pendant le travail. */
function onSubmit(target, work) {
  target.addEventListener("submit", async (event) => {
    event.preventDefault();
    const error = $(".erreur", target);
    const button = $("button.plein", target);
    error.hidden = true;
    button.disabled = true;
    try {
      await work(Object.fromEntries(new FormData(target)));
    } catch (err) {
      if (!(err instanceof InputError)) console.error(err);
      error.textContent = err instanceof InputError ? err.message : "Erreur inattendue. Recharge la page et réessaie.";
      error.hidden = false;
    } finally {
      button.disabled = false;
    }
  });
}

onSubmit(form, async ({ name, key, ...values }) => {
  if (editing) return saveEdit({ ...values, ...(name.trim() && { name }), ...(key && { key }) });
  const input = { ...values, key, ...(service.id === "supabase" && { type: "supabase" }) };
  const site = addSite({ sites: hub ? [] : drafts.sites }, input); // dit tout de suite ce qui ne va pas
  if (hub) {
    await change(`Ajoute ${site.name}`, (data) => addSite(data, input));
    watch([site.name]);
  } else {
    saveDrafts();
  }
  fillForm(service);
  notice();
  go("ronde");
});

async function saveEdit(changes) {
  const { site: before, draft } = editing;
  // Même adresse : le type reste, sinon il est deviné à nouveau.
  if (changes.url === before.url) changes.type = before.type;
  if (draft) {
    updateSite(drafts, before.name, changes);
    saveDrafts();
    if (hub) await sendDrafts();
  } else {
    const site = await change(`Modifie ${before.name}`, (data) => updateSite(data, before.name, changes));
    if (site.enabled !== false && isDue(site, status[site.name])) watch([site.name]);
  }
  go("ronde");
}

// --- Ma ronde ------------------------------------------------------------------------

function drawRound() {
  const all = entries();
  const list = $("#liste");
  // Les lignes sont réutilisées, pour que l'œil s'ouvre au lieu de sauter.
  while (list.children.length > all.length) list.lastElementChild.remove();
  while (list.children.length < all.length) {
    const row = $("#ligne").content.firstElementChild.cloneNode(true);
    row.prepend(makeEye());
    list.append(row);
  }
  all.forEach((entry, i) => {
    const { site, draft } = entry;
    const row = list.children[i];
    const [state, text] = describe(entry);
    const { every: hours, pings, gap } = scheduleOf(site);
    const paused = site.enabled === false;
    const address = site.url.replace(/^https?:\/\/|\/$/g, "");
    const rhythm = `Visite ${frequencyLabel(hours)}, ${plural(pings, "ping")}${pings > 1 && gap ? ` espacés de ${gap} s` : ""}.`;
    row.className = state;
    $("h2", row).textContent = site.name;
    $(".etat", row).textContent = text;
    $(".rythme", row).textContent = address === site.name ? rhythm : `${address}\n${rhythm}`;

    const button = (action) => $(`[data-action="${action}"]`, row);
    button("wake").hidden = draft || paused;
    button("wake").disabled = waiting.has(site.name);
    button("pause").hidden = draft;
    $("use", button("pause")).setAttribute("href", `icons.svg#${paused ? "play" : "pause"}`);
    for (const [action, label] of [["wake", "Réveiller"], ["pause", paused ? "Reprendre" : "Mettre en pause"], ["edit", "Modifier"], ["remove", "Retirer"]]) {
      button(action).setAttribute("aria-label", `${label} ${site.name}`);
      button(action).title = action === "wake" ? "" : label;
    }
  });
  $("#vide").hidden = all.length > 0 || reconnecting;
  $("#brancher").hidden = Boolean(hub) || !all.length || reconnecting;
  $("#tout").hidden = active().length < 2;
}

function notice(text, label, action) {
  const box = $("#avis");
  const button = $("button", box);
  box.hidden = !text;
  $("span", box).textContent = text ?? "";
  button.hidden = !label;
  button.textContent = label ?? "";
  button.onclick = action ?? null;
}

const actions = {
  async wake({ site }) {
    await hub.wake(site.name);
    watch([site.name]);
  },
  async pause({ site }) {
    const enabled = site.enabled === false;
    const next = await change(`${enabled ? "Reprend" : "Met en pause"} ${site.name}`, (data) => updateSite(data, site.name, { enabled }));
    if (enabled && isDue(next, status[next.name])) watch([next.name]);
  },
  edit: ({ site }) => go(`modifier/${encodeURIComponent(site.name)}`),
  async remove({ site, draft }, button) {
    const label = $("span", button);
    if (!label.textContent) {
      label.textContent = "Confirmer";
      button.addEventListener("blur", () => (label.textContent = ""), { once: true });
      button.focus(); // Safari ne donne pas le focus au clic
      return;
    }
    button.blur();
    if (draft) {
      removeSite(drafts, site.name);
      saveDrafts();
      render();
    } else {
      await change(`Retire ${site.name}`, (data) => removeSite(data, site.name));
    }
    $("#titre").focus({ preventScroll: true }); // la ligne n'existe plus
  },
};
$("#liste").addEventListener("click", async (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const entry = entries()[[...$("#liste").children].indexOf(button.closest("li"))];
  button.setAttribute("aria-busy", "true");
  try {
    await actions[button.dataset.action](entry, button);
  } catch (err) {
    notice(err.message);
  } finally {
    button.removeAttribute("aria-busy");
  }
});
$("#tout").addEventListener("click", async () => {
  try {
    await hub.wake("*");
    watch(active().map((s) => s.name));
  } catch (err) {
    notice(err.message);
  }
});

// --- GitHub ----------------------------------------------------------------------------

async function change(message, edit) {
  const { result, data } = await hub.change(message, edit);
  sites = data.sites;
  notice();
  render();
  return result;
}

/** Attend que le carnet change pour ces sites. */
let polling = false;
async function watch(names) {
  for (const name of names) waiting.set(name, status[name]?.at);
  render();
  if (polling) return;
  polling = true;
  const session = hub;
  const deadline = Date.now() + 10 * 60_000;
  try {
    while (waiting.size && hub === session && Date.now() < deadline) {
      await new Promise((done) => setTimeout(done, 5_000));
      const fresh = await session.readStatus().catch(() => null);
      if (!fresh || hub !== session) continue;
      status = fresh;
      for (const [name, before] of waiting) {
        const gone = !sites.some((s) => s.name === name && s.enabled !== false);
        if (gone || (status[name] && status[name].at !== before)) waiting.delete(name);
      }
      if (view === "ronde") render();
    }
  } finally {
    polling = false;
  }
  if (waiting.size && hub === session) {
    waiting.clear();
    notice("GitHub prend plus de temps que prévu.", "Voir la ronde", () => open(`${session.url}/actions`, "_blank", "noopener"));
    render();
  }
}

/** Enregistre les services préparés. Ceux qui sont refusés restent en attente, avec la raison. */
async function sendDrafts() {
  if (!drafts.sites.length) return;
  try {
    const { added, refused } = await change(`Ajoute ${drafts.sites.map((s) => s.name).join(", ")}`, (data) => {
      const outcome = { added: [], refused: [] };
      for (const site of drafts.sites) {
        try {
          outcome.added.push(addSite(data, site));
        } catch (err) {
          if (!(err instanceof InputError)) throw err;
          outcome.refused.push(err);
        }
      }
      if (!outcome.added.length) throw outcome.refused[0];
      return outcome;
    });
    drafts.sites = drafts.sites.filter((s) => !added.some((a) => a.name === s.name));
    saveDrafts();
    if (refused.length) notice(refused[0].message);
    watch(added.map((s) => s.name));
  } catch (err) {
    notice(err.message, "Réessayer", sendDrafts);
    render();
  }
}

async function start(repo, token) {
  const next = await connect(repo, token);
  const list = await next.readList();
  const log = await next.readStatus();
  hub = next;
  sites = list.sites;
  status = log;
  notice();
  // GitHub coupe parfois la ronde (copie récente, long silence) : le dire et proposer de la relancer.
  const running = await hub.isRoundActive().catch(() => true);
  if (!running) {
    notice("GitHub a mis la ronde en sommeil.", "La relancer", async () => {
      try {
        await hub.enableRound();
        notice("La ronde est relancée.");
      } catch (err) {
        notice(err.message);
      }
    });
  }
  render();
  return running;
}

function leave() {
  localStorage.removeItem(STORE);
  sessionStorage.removeItem(STORE);
  hub = null;
  sites = [];
  status = {};
  waiting.clear();
  notice();
  render();
}

const login = $("#acces");
const link = (path, params) => `https://github.com/${path}?${new URLSearchParams(params)}`;
$("#copier").href = link("new", {
  template_owner: TEMPLATE.owner,
  template_name: TEMPLATE.name,
  name: "mon-keepalive",
  visibility: "private",
});
$("#jeton").href = link("settings/personal-access-tokens/new", {
  name: "keepAlive",
  description: "Modifier ma liste et lancer la ronde",
  expires_in: 366,
  contents: "write",
  actions: "write",
});

function setStep(step) {
  login.dataset.etape = step;
  for (const part of $$("[data-etape]", login)) part.hidden = part.dataset.etape !== String(step);
  $("button.plein", login).textContent = step === 1 ? "Continuer" : "Se connecter";
}
function drawLogin() {
  const done = $("#branche");
  login.hidden = Boolean(hub);
  done.hidden = !hub;
  if (!hub) return;
  $("h2", done).textContent = hub.repo;
  $("a", done).href = hub.url;
}

onSubmit(login, async ({ repo, token, garder }) => {
  const session = { repo: parseRepo(repo), token: token.trim() };
  if (login.dataset.etape === "1") {
    setStep(2);
    login.elements.token.focus();
    return;
  }
  if (!session.token) throw new InputError("Il manque le jeton.");
  const running = await start(session.repo, session.token);
  (garder ? localStorage : sessionStorage).setItem(STORE, JSON.stringify(session));
  login.reset();
  setStep(1);
  if (running) await sendDrafts();
  else if (drafts.sites.length) {
    await hub.enableRound().catch(() => {}); // une copie neuve : la ronde doit tourner pour la première visite
    await sendDrafts();
  }
  go("ronde");
});
$("#etape-1").addEventListener("click", () => {
  setStep(1);
  $(".erreur", login).hidden = true;
  login.repo.focus();
});
$("#quitter").addEventListener("click", leave);

// --- Infos -------------------------------------------------------------------------------

for (const s of SERVICES.filter((s) => s.docs)) {
  const name = make("a", { href: s.docs, target: "_blank", rel: "noopener", textContent: s.name });
  const cell = make("th", { scope: "row" }, icon(s.icon), make("span", {}, name, make("small", { textContent: s.sleeps })));
  $("#delais").append(make("tr", {}, cell, make("td", { textContent: s.rhythm })));
}

// --- Départ --------------------------------------------------------------------------------

setStep(1);
fillForm(service);
const saved = localStorage.getItem(STORE) ?? sessionStorage.getItem(STORE);
reconnecting = Boolean(saved);
if (saved && !location.hash) history.replaceState(null, "", "#ronde");
route();
if (saved) {
  const { repo, token } = JSON.parse(saved);
  try {
    await start(repo, token);
  } catch (err) {
    // Jeton expiré ou repo disparu : on redemande, avec la raison.
    if (err.status !== 0) leave();
    login.repo.value = repo;
    setStep(2);
    $(".erreur", login).textContent = err.message;
    $(".erreur", login).hidden = false;
    go("connexion");
  } finally {
    reconnecting = false;
    render();
  }
}
