// Lecture et écriture de la liste sur le disque. Les règles sont dans site/core.js.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { InputError, SITES_PATH, formatList, parseList } from "../site/core.js";

const FILE = process.env.KEEPALIVE_FILE || fileURLToPath(new URL(`../${SITES_PATH}`, import.meta.url));

export const readList = (file = FILE) => parseList(readFileSync(file, "utf8"));

/** Applique un changement à la liste, puis l'enregistre. */
export function changeList(change, file = FILE) {
  const data = readList(file);
  const result = change(data);
  writeFileSync(file, formatList(data));
  return result;
}

/** Entrées du secret GitHub TARGETS (tableau JSON), pour ce qui ne doit pas être dans le repo. */
export function readSecretSites(raw = process.env.TARGETS) {
  if (!raw?.trim()) return [];
  try {
    const list = JSON.parse(raw);
    if (Array.isArray(list)) return list.map((s) => ({ ...s, secret: true }));
  } catch {}
  // Le contenu n'est jamais cité : c'est un secret.
  throw new InputError("Le secret TARGETS doit être un tableau JSON.");
}
