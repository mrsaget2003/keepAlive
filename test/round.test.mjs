// La ronde complète, avec un vrai repo git et un faux GitHub local.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const run = promisify(execFile);
const CLI = fileURLToPath(new URL("../keepalive.mjs", import.meta.url));

test("visite les sites dus, tient le carnet, puis attend", async () => {
  let hits = 0;
  const server = createServer((req, res) => res.writeHead((hits++, 200)).end());
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  const url = `http://127.0.0.1:${server.address().port}/`;

  const dir = mkdtempSync(join(tmpdir(), "keepalive-"));
  const [remote, work] = [join(dir, "remote"), join(dir, "work")];
  mkdirSync(work);
  await run("git", ["init", "-q", "--bare", remote]);
  await run("git", ["init", "-q", "-b", "main", work]);
  await run("git", ["-C", work, "remote", "add", "origin", remote]);
  const file = join(dir, "sites.json");
  writeFileSync(file, JSON.stringify({ sites: [
    { name: "Éveillé", url, pings: 2, gap: 0 },
    { name: "Pause", url, enabled: false },
  ] }));

  const round = (extra = {}) =>
    run(process.execPath, [CLI, "round"], { cwd: work, env: { ...process.env, KEEPALIVE_FILE: file, TARGETS: "", WAKE: "", ...extra } });
  const log = async () => JSON.parse((await run("git", ["-C", remote, "show", "status:status.json"])).stdout);

  await round();
  assert.equal(hits, 2);
  const first = await log();
  assert.deepEqual(Object.keys(first.sites), ["Éveillé"]);
  assert.deepEqual([first.sites["Éveillé"].ok, first.sites["Éveillé"].answered], [true, 2]);

  assert.match((await round()).stdout, /Personne à réveiller/);
  assert.equal(hits, 2);

  await round({ WAKE: "Éveillé" });
  assert.equal(hits, 4);
  assert.notEqual((await log()).at, first.at);
  const commits = (await run("git", ["-C", remote, "rev-list", "--count", "status"])).stdout.trim();
  assert.equal(commits, "1", "le carnet ne garde pas d'historique");
  server.close();
});
