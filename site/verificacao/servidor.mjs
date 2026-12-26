// Serve a pasta out/ no mesmo caminho do GitHub Pages, com gzip.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const raiz = fileURLToPath(new URL("../out/", import.meta.url));
const BASE = "/tempo-de-leito";
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".txt": "text/plain" };

export const servir = (porta) =>
  new Promise((pronto) => {
    const s = createServer(async (req, res) => {
      const caminho = decodeURIComponent(new URL(req.url, "http://x").pathname);
      let arquivo = normalize(join(raiz, caminho.slice(BASE.length)));
      if (!caminho.startsWith(BASE + "/") || !arquivo.startsWith(normalize(raiz))) return res.writeHead(404).end();
      if (caminho.endsWith("/")) arquivo = join(arquivo, "index.html");
      try {
        const corpo = await readFile(arquivo), tipo = TIPOS[extname(arquivo)] ?? "application/octet-stream";
        const comprime = /text|json|svg/.test(tipo);
        res.writeHead(200, { "content-type": tipo, "cache-control": "max-age=600", ...(comprime && { "content-encoding": "gzip" }) });
        res.end(comprime ? gzipSync(corpo) : corpo);
      } catch { res.writeHead(404).end(); }
    }).listen(porta, "127.0.0.1", () => pronto({ url: `http://127.0.0.1:${porta}${BASE}/`, fechar: () => s.close() }));
  });
if (process.argv[2] === "servir") console.log((await servir(4173)).url);
