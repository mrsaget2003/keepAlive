import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { addSite, cleanSite, isDue, parseList, removeSite, updateSite } from "../site/core.js";
import { readSecretSites } from "../lib/sites.mjs";
import { mergeStatus, statusKey } from "../lib/status.mjs";

const jwt = (role) => `x.${Buffer.from(JSON.stringify({ role })).toString("base64url")}.x`;
const planned = { every: 72, pings: 10, gap: 5 };

describe("validation", () => {
  test("une adresse suffit", () => {
    assert.deepEqual(cleanSite({ url: "www.exemple.com/health" }), {
      name: "exemple.com",
      type: "http",
      url: "https://www.exemple.com/health",
      ...planned,
    });
  });
  test("reconnaît Supabase, même depuis l'adresse du dashboard", () => {
    for (const url of ["https://abc.supabase.co/rest/v1/", "https://supabase.com/dashboard/project/abc/settings"]) {
      const site = cleanSite({ url, key: jwt("anon") });
      assert.equal(site.type, "supabase");
      assert.equal(site.url, "https://abc.supabase.co");
    }
  });
  test("refuse les clés secrètes et les clés manquantes", () => {
    const url = "https://abc.supabase.co";
    assert.throws(() => cleanSite({ url, key: jwt("service_role") }), /clé secrète/);
    assert.throws(() => cleanSite({ url, key: "sb_secret_123" }), /clé secrète/);
    assert.throws(() => cleanSite({ url }), /publishable/);
  });
  test("refuse les adresses invalides", () => {
    for (const url of ["", "ftp://a.b", "http://", "pas une adresse"]) assert.throws(() => cleanSite({ url }));
  });
  test("vérifie fréquence, nombre et intervalle", () => {
    const ok = cleanSite({ url: "a.com", every: "24", pings: "3", gap: "0" });
    assert.deepEqual([ok.every, ok.pings, ok.gap], [24, 3, 0]);
    for (const bad of [{ every: 5 }, { pings: 0 }, { pings: 31 }, { pings: 1.5 }, { gap: 61 }, { gap: -1 }, { pings: 30, gap: 60 }]) {
      assert.throws(() => cleanSite({ url: "a.com", ...bad }), undefined, JSON.stringify(bad));
    }
  });
});

describe("liste", () => {
  test("ajoute, modifie, met en pause, retire", () => {
    const data = { sites: [] };
    addSite(data, { url: "a.com", name: "A" });
    assert.throws(() => addSite(data, { url: "b.com", name: "a" }), /déjà dans la liste/);
    assert.equal(updateSite(data, "a", { enabled: false }).enabled, false);
    updateSite(data, "A", { enabled: true, name: "B", every: 24 });
    assert.deepEqual(data.sites, [{ name: "B", type: "http", url: "https://a.com/", ...planned, every: 24 }]);
    removeSite(data, "B");
    assert.deepEqual(data.sites, []);
    assert.throws(() => removeSite(data, "B"), /Aucun site/);
  });
  test("changer l'adresse redevine le type et oublie la clé", () => {
    const data = { sites: [] };
    addSite(data, { url: "https://abc.supabase.co", name: "A", key: "sb_publishable_1" });
    const site = updateSite(data, "A", { url: "a.com" });
    assert.equal(site.type, "http");
    assert.equal("key" in site, false);
  });
  test("signale un fichier illisible", () => {
    assert.throws(() => parseList("{"), /illisible/);
    assert.throws(() => parseList("[]"), /liste/);
  });
  test("un secret TARGETS mal formé n'est pas recopié dans l'erreur", () => {
    assert.deepEqual(readSecretSites(""), []);
    assert.throws(() => readSecretSites("motdepasse"), (e) => !e.message.includes("motdepasse"));
  });
});

describe("ronde", () => {
  const now = Date.parse("2026-12-30T12:00:00Z");
  const ago = (hours) => ({ at: new Date(now - hours * 3_600_000).toISOString(), url: "https://a.com/" });
  const site = { name: "A", url: "https://a.com/", every: 72 };

  test("ne visite que les sites dus", () => {
    assert.equal(isDue(site, undefined, now), true);
    assert.equal(isDue(site, ago(60), now), false);
    assert.equal(isDue(site, ago(70), now), true, "un léger retard ne décale pas la visite de 6 h");
    assert.equal(isDue({ ...site, every: 6 }, ago(5), now), true);
    assert.equal(isDue({ ...site, url: "https://b.com/" }, ago(1), now), true, "nouvelle adresse");
  });
  test("le carnet oublie les sites retirés et cache les secrets", () => {
    const secret = { name: "Cachée", url: "https://cachee.com", secret: true };
    const old = { sites: { A: ago(1), Parti: ago(1) } };
    const next = mergeStatus(old, [site, secret], new Map([[secret, { name: "Cachée", ok: false, error: "cachee.com" }]]));
    assert.deepEqual(Object.keys(next.sites), ["A", statusKey(secret)]);
    assert.doesNotMatch(JSON.stringify(next), /cach/i);
  });
});
