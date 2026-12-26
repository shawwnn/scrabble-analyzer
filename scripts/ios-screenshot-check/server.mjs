import { build, preview } from "vite";
import { appendFileSync, createReadStream, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { tmpdir } from "node:os";

const output = join(tmpdir(), "scrabble-ios-production-results.jsonl");
const buildDirectory = mkdtempSync(join(tmpdir(), "scrabble-ios-build-"));
process.on("exit", () => rmSync(buildDirectory, { recursive: true, force: true }));
writeFileSync(output, "");
const config = {
  configFile: false,
  publicDir: false,
  worker: { format: "es" },
  build: { outDir: buildDirectory, rollupOptions: { input: resolve("scripts/ios-screenshot-check/index.html") } },
  plugins: [{ name: "local-ios-check", configurePreviewServer(server) {
    server.middlewares.use((req, res, next) => {
      const path = new URL(req.url, "http://localhost").pathname;
      if (/^\/screenshot-json\/(splits\.json|wildcards\.json|\d+-board-rack-(?:screenshot\.jpg|json\.json))$/.test(path)) {
        res.setHeader("Content-Type", path.endsWith(".jpg") ? "image/jpeg" : "application/json");
        createReadStream(join(process.cwd(), path)).on("error", () => { res.statusCode = 404; res.end(); }).pipe(res);
        return;
      }
      if (path !== "/__ios-check-result") { next(); return; }
      if (req.method !== "POST") { res.statusCode = 405; res.end(); return; }
      let body = "";
      req.on("data", chunk => { body += chunk; if (body.length > 1000000) req.destroy(); });
      req.on("end", () => {
        try { appendFileSync(output, JSON.stringify(JSON.parse(body)) + "\n"); res.end("ok"); }
        catch { res.statusCode = 400; res.end(); }
      });
    });
  } }],
};
await build(config);
const server = await preview({ ...config, preview: { host: "127.0.0.1", port: 8081, strictPort: true } });
server.printUrls();
console.log(`Open http://127.0.0.1:8081/scripts/ios-screenshot-check/index.html`);
console.log(`Results: ${output}`);
