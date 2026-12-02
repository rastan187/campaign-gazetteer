import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";

const root = resolve("out");
const prefix = "/campaign-gazetteer";
const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".txt": "text/plain", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2" };
createServer(async (request, response) => {
  try {
    const url = new URL(request.url, "http://localhost");
    const pathname = decodeURIComponent(url.pathname);
    if (pathname === "/__preview/phone") {
      const page = url.searchParams.get("page") ?? "";
      const width = Number(url.searchParams.get("width") ?? 390);
      if (!["", "wiki/", "wiki/settlements/chasm-base-camp", "wiki/party-knowledge/prison-beneath-the-hills", "map/", "map/#entry=party-knowledge%2Fprison-beneath-the-hills", "house-rules/", "campaign-primer/", "characters/", "missing/"].includes(page) || ![320, 390, 768].includes(width)) throw new Error("Not found");
      response.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
      response.end(`<!doctype html><html lang="en"><title>Responsive layout preview</title><body style="margin:0;background:#222;display:flex;justify-content:center"><iframe title="${width} pixel preview" src="${prefix}/${page}" style="border:0;width:${width}px;height:844px;background:#f4eddb"></iframe></body></html>`);
      return;
    }
    if (pathname === "/" || pathname === prefix) { response.writeHead(302, { location: `${prefix}/` }); response.end(); return; }
    if (!pathname.startsWith(`${prefix}/`)) throw new Error("Not found");
    let path = resolve(root, `.${pathname.slice(prefix.length)}`);
    if (path !== root && !path.startsWith(root + sep)) throw new Error("Not found");
    try {
      if ((await stat(path)).isDirectory()) path = resolve(path, "index.html");
    } catch (error) {
      if (error.code !== "ENOENT" || !pathname.startsWith(`${prefix}/wiki/`) || extname(path)) throw error;
      path += ".html";
    }
    const body = await readFile(path);
    response.writeHead(200, { "content-type": mime[extname(path)] ?? "application/octet-stream", "cache-control": "no-store" });
    response.end(body);
  } catch {
    response.writeHead(404, { "content-type": "text/html; charset=utf-8" });
    response.end(await readFile(resolve(root, "404.html")));
  }
}).listen(Number(process.env.PREVIEW_PORT ?? 4173), "127.0.0.1", () => console.log(`Preview: http://127.0.0.1:${process.env.PREVIEW_PORT ?? 4173}${prefix}/`));
