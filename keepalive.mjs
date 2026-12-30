#!/usr/bin/env node
import { appendFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { visitAll } from "./lib/ping.mjs";
import { changeList, readList, readSecretSites } from "./lib/sites.mjs";
import { createLog, mergeStatus, statusKey } from "./lib/status.mjs";
import { InputError, addSite, frequencyLabel, isDue, removeSite, scheduleOf, updateSite } from "./site/core.js";

const HELP = `keepAlive : garde tes services gratuits éveillés.

  node keepalive.mjs web                ouvre la page web en local
  node keepalive.mjs list               affiche la liste
  node keepalive.mjs add <adresse>      ajoute un site
  node keepalive.mjs set <nom>          change ses réglages
  node keepalive.mjs pause <nom>        arrête de le visiter, sans l'effacer
  node keepalive.mjs resume <nom>       recommence à le visiter
  node keepalive.mjs remove <nom>       retire le site
  node keepalive.mjs ping               visite tout, maintenant
  node keepalive.mjs round              la ronde de GitHub : seulement les sites dus

Réglages, pour add et set :
  --name <nom>   --key <clé Supabase>
  --every <6, 12, 24, 72 ou 168>   heures entre deux visites
  --pings <1 à 30>                 pings par visite
  --gap <0 à 60>                   secondes entre deux pings`;

const REMINDER = "Pour que GitHub en tienne compte, commite et pousse data/sites.json.";

function writeSummary(results) {
  if (!process.env.GITHUB_STEP_SUMMARY) return;
  const cell = (text) => String(text).replace(/\|/g, "\\|").replace(/\s+/g, " ");
  const rows = results.map(
    (r) => `| ${r.ok ? "Éveillé" : "**En panne**"} | ${cell(r.name)} | ${r.answered}/${r.pings} | ${cell(r.error ?? `${r.ms} ms`)} |`,
  );
  appendFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    ["## keepAlive", "", "| État | Site | Pings | Détail |", "| --- | --- | --- | --- |", ...rows, ""].join("\n"),
  );
}

async function visitAndReport(sites) {
  const results = (await visitAll(sites)).map((r, i) => {
    if (!sites[i].secret) return r;
    // Les journaux d'un repo public sont publics : un site secret n'y est jamais nommé.
    const { error } = r;
    return { ...r, name: `site secret ${i + 1}`, ...(error && { error: r.pings ? error : "entrée invalide dans TARGETS" }) };
  });
  for (const r of results) {
    console.log(r.ok ? `éveillé   ${r.name}  ${r.answered}/${r.pings} pings, ${r.ms} ms` : `EN PANNE  ${r.name}  ${r.error}`);
  }
  writeSummary(results);
  if (results.some((r) => !r.ok)) process.exitCode = 1;
  return results;
}

const allSites = () => [...readList().sites, ...readSecretSites()];
const isActive = (site) => site?.enabled !== false;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    name: { type: "string" },
    key: { type: "string" },
    every: { type: "string" },
    pings: { type: "string" },
    gap: { type: "string" },
    all: { type: "boolean" },
    help: { type: "boolean", short: "h" },
  },
});
const [command, ...rest] = positionals;
const target = rest.join(" ");
const { all, help, ...settings } = values;

const commands = {
  async ping() {
    const sites = allSites().filter(isActive);
    if (!sites.length) return console.log("Aucun site à visiter.");
    await visitAndReport(sites);
  },
  async round() {
    const sites = allSites();
    const log = createLog();
    const status = await log.read();
    // WAKE : un site demandé depuis la page web, ou « * » pour tous.
    const wake = process.env.WAKE?.trim() || (all ? "*" : "");
    const due = sites.filter(
      (s) => isActive(s) && (wake ? wake === "*" || s.name === wake : isDue(s, status.sites?.[statusKey(s)])),
    );
    if (!due.length) return console.log("Personne à réveiller pour l'instant.");
    const results = await visitAndReport(due);
    await log.write(mergeStatus(status, sites, new Map(due.map((s, i) => [s, results[i]]))));
  },
  list() {
    const { sites } = readList();
    if (!sites.length) return console.log("La liste est vide.");
    for (const s of sites) {
      const { every, pings, gap } = scheduleOf(s);
      console.log(`${isActive(s) ? "actif   " : "en pause"}  ${s.name}  ${s.url}  ${frequencyLabel(every)}, ${pings} pings, ${gap} s d'écart`);
    }
  },
  add() {
    const site = changeList((data) => addSite(data, { url: target, ...settings }));
    console.log(`Ajouté : ${site.name} (${site.url})`);
    if (site.type === "supabase") console.log("Exécute aussi supabase/supabase.sql dans le SQL Editor de ce projet.");
    console.log(REMINDER);
  },
  set() {
    console.log(`Modifié : ${changeList((data) => updateSite(data, target, settings)).name}\n${REMINDER}`);
  },
  pause() {
    console.log(`En pause : ${changeList((data) => updateSite(data, target, { enabled: false })).name}\n${REMINDER}`);
  },
  resume() {
    console.log(`Repris : ${changeList((data) => updateSite(data, target, { enabled: true })).name}\n${REMINDER}`);
  },
  remove() {
    console.log(`Retiré : ${changeList((data) => removeSite(data, target)).name}\n${REMINDER}`);
  },
  async web() {
    const { serve } = await import("./lib/serve.mjs");
    const server = await serve().catch((err) => {
      if (err.code !== "EADDRINUSE") throw err;
      throw new InputError("Le port 4747 est déjà pris. La page tourne peut-être déjà : http://localhost:4747");
    });
    console.log(`Page ouverte sur http://localhost:${server.address().port}\nCtrl+C pour l'arrêter.`);
  },
};

if (!command || help) {
  console.log(HELP);
} else if (!Object.hasOwn(commands, command)) {
  console.error(`Commande inconnue : ${command}\n\n${HELP}`);
  process.exitCode = 1;
} else {
  try {
    await commands[command]();
  } catch (err) {
    if (!(err instanceof InputError)) throw err;
    console.error(err.message);
    process.exitCode = 1;
  }
}
