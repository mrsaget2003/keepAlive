// Aperçu local de la page web : node keepalive.mjs web
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../site/", import.meta.url));
const ICON = fileURLToPath(new URL("../brand/icon.svg", import.meta.url));
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
};

export function serve(port = 4747) {
  const server = createServer(async (req, res) => {
    try {
      const { pathname } = new URL(req.url, "http://localhost");
      const path = normalize(decodeURIComponent(pathname)).replace(/^[\\/]+/, "") || "index.html";
      if (path.startsWith("..") || !TYPES[extname(path)]) throw new Error("introuvable");
      const body = await readFile(path === "icon.svg" ? ICON : join(ROOT, path));
      res.writeHead(200, { "content-type": TYPES[extname(path)], "cache-control": "no-store" }).end(body);
    } catch {
      res.writeHead(404).end("Introuvable");
    }
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => resolve(server));
  });
}
