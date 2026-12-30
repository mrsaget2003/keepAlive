import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { FREQUENCIES, cleanSite } from "../site/core.js";
import { SERVICES, findService, serviceOf, verdict } from "../site/services.js";

const state = (id, every) => verdict(findService(id), every)[0];

test("le verdict ne promet rien de trop", () => {
  assert.equal(state("supabase", 24), "ouvert");
  assert.equal(state("supabase", 72), "mi-clos");
  assert.equal(state("supabase", 168), "dort");
  assert.equal(state("mongodb", 168), "ouvert");
  assert.equal(state("huggingface", 72), "dort");
  assert.equal(state("streamlit", 6), "mi-clos");
  for (const [hours] of FREQUENCIES) assert.equal(state("render", hours), "dort");
});
test("retrouve le service d'un site", () => {
  assert.equal(serviceOf(cleanSite({ url: "https://x.hf.space" })).id, "huggingface");
  assert.equal(serviceOf({ type: "supabase", url: "https://db.exemple.com" }).id, "supabase");
  assert.equal(serviceOf(cleanSite({ url: "exemple.com/health" })).id, "autre");
});
test("chaque service a une fréquence possible, et chaque icône existe", async () => {
  const site = new URL("../site/", import.meta.url);
  const [sprite, html] = await Promise.all(["icons.svg", "index.html"].map((f) => readFile(new URL(f, site), "utf8")));
  const used = [...html.matchAll(/icons\.svg#([\w-]+)/g)].map((m) => m[1]);
  for (const s of SERVICES) assert.ok(FREQUENCIES.some(([h]) => h === s.every), s.id);
  for (const name of new Set([...used, ...SERVICES.map((s) => s.icon), "play", "pause"])) {
    assert.ok(sprite.includes(`id="${name}"`), `icône absente : ${name}`);
  }
});
