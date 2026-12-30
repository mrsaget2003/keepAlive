import assert from "node:assert/strict";
import { createServer } from "node:http";
import { after, before, beforeEach, test } from "node:test";
import { visit } from "../lib/ping.mjs";

const fast = { wakeWait: 1, second: 1 };
let server, base, hits;

before(async () => {
  server = createServer((req, res) => {
    hits.push(req);
    const code =
      req.url === "/absent" ? 404
      : req.url === "/reveil" && hits.length === 1 ? 503
      : req.url === "/tombe" && hits.length > 2 ? 500
      : 200;
    res.writeHead(code).end("ok");
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());
beforeEach(() => (hits = []));

test("fait le nombre de pings demandé", async () => {
  const r = await visit({ url: base, pings: 4 }, fast);
  assert.deepEqual([r.ok, r.answered, r.pings, hits.length], [true, 4, 4, 4]);
});
test("respecte l'intervalle", async () => {
  const start = performance.now();
  await visit({ url: base, pings: 3, gap: 2 }, { second: 50 });
  assert.ok(performance.now() - start >= 190);
});
test("laisse une seconde chance à un service qui démarre", async () => {
  const r = await visit({ url: `${base}/reveil`, pings: 2 }, fast);
  assert.deepEqual([r.ok, r.answered, hits.length], [true, 2, 3]);
});
test("n'insiste pas si le service ne répond pas", async () => {
  const r = await visit({ url: `${base}/absent`, pings: 10 }, fast);
  assert.equal(r.ok, false);
  assert.match(r.error, /404/);
  assert.equal(hits.length, 2);
});
test("signale un service qui tombe en cours de visite", async () => {
  const r = await visit({ url: `${base}/tombe`, pings: 4 }, fast);
  assert.deepEqual([r.ok, r.answered, r.pings], [false, 2, 4]);
});
test("une entrée invalide ne bloque rien", async () => {
  assert.match((await visit({ name: "x", url: "" }, fast)).error, /adresse/);
});
test("Supabase : lit la table avec la clé", async () => {
  const r = await visit({ type: "supabase", url: base, key: "sb_publishable_1", pings: 2 }, fast);
  assert.equal(r.ok, true);
  assert.equal(hits[0].url, "/rest/v1/keep_alive?select=id&limit=1");
  assert.equal(hits[0].headers.apikey, "sb_publishable_1");
});
