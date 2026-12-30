// Le carnet des visites : un seul fichier, sur la branche « status ».
// Un commit unique, remplacé à chaque fois : l'historique du projet reste propre.
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { promisify } from "node:util";
import { STATUS_BRANCH, STATUS_FILE } from "../site/core.js";

const run = promisify(execFile);

/** Un site secret n'apparaît que sous une empreinte : ni son nom, ni son adresse. */
export const statusKey = (site) =>
  site.secret ? `secret-${createHash("sha256").update(JSON.stringify(site)).digest("hex").slice(0, 16)}` : site.name;

export function createLog(cwd = process.cwd()) {
  const git = async (args, input) => {
    const child = run("git", args, { cwd, timeout: 60_000 });
    if (input !== undefined) child.child.stdin.end(input);
    return (await child).stdout.trim();
  };

  async function read() {
    if (!(await git(["ls-remote", "origin", `refs/heads/${STATUS_BRANCH}`]))) return { sites: {} };
    await git(["fetch", "-q", "--depth", "1", "origin", STATUS_BRANCH]);
    try {
      return JSON.parse(await git(["show", `FETCH_HEAD:${STATUS_FILE}`]));
    } catch {
      return { sites: {} }; // carnet abîmé : on repart à neuf
    }
  }

  async function write(status) {
    const blob = await git(["hash-object", "-w", "--stdin"], `${JSON.stringify(status, null, 2)}\n`);
    const tree = await git(["mktree"], `100644 blob ${blob}\t${STATUS_FILE}\n`);
    const author = ["-c", "user.name=keepAlive", "-c", "user.email=keepalive@users.noreply.github.com"];
    const commit = await git([...author, "commit-tree", tree, "-m", "Carnet des visites"]);
    await git(["push", "-q", "--force", "origin", `${commit}:refs/heads/${STATUS_BRANCH}`]);
  }

  return { read, write };
}

/** Garde les visites des sites encore dans la liste, et ajoute les nouvelles. */
export function mergeStatus(previous, sites, visited, at = new Date().toISOString()) {
  const next = {};
  for (const site of sites) {
    const key = statusKey(site);
    const result = visited.get(site);
    if (!result) {
      if (previous.sites?.[key]) next[key] = previous.sites[key];
    } else if (site.secret) {
      next[key] = { at };
    } else {
      const { name, ...details } = result;
      next[key] = { at, url: site.url, ...details };
    }
  }
  return { at, sites: next };
}
