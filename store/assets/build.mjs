// Builds the Chrome Web Store screenshot: node store/assets/build.mjs
// Renders the real popup.html (with stubbed chrome APIs and sample history) in headless Chrome.
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { tmpdir } from "node:os";

const here = dirname(fileURLToPath(import.meta.url));
const ext = resolve(here, "..", "..");
const outDir = resolve(here, "..", "images");
const work = join(tmpdir(), "pixel-peek-build");
rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });
mkdirSync(outDir, { recursive: true });

const CHROME = [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
].find(existsSync);
if (!CHROME) throw new Error("Chrome not found");

const url = (p) => pathToFileURL(p).href;

function shoot(htmlPath, outPng, w, h) {
  const r = spawnSync(CHROME, [
    "--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run",
    "--force-device-scale-factor=1", `--window-size=${w},${h}`,
    "--virtual-time-budget=3000", "--allow-file-access-from-files",
    `--user-data-dir=${join(work, "profile")}`,
    `--screenshot=${outPng}`, url(htmlPath),
  ], { encoding: "utf8", timeout: 60000 });
  if (!existsSync(outPng)) throw new Error("Screenshot failed: " + r.stderr);
  console.log("✓", outPng);
}

// Real popup with sample history and the tips section open
const history = ["#E0663D", "#2E7D6B", "#E9B949", "#5B4CC4", "#F06CA0", "#FFD36B",
                 "#1C3F66", "#B6487A", "#2B2118", "#F0E4D3", "#3F3A7A", "#F59E5B"];
const stub = `
<script>
  window.chrome = { storage: { local: {
    get: (d, cb) => cb(Object.assign({}, d, { format: "hex", history: ${JSON.stringify(history)} })),
    set: (v, cb) => cb && cb()
  } }, tabs: { query: async () => [] } };
</script>`;
const popupPath = join(work, "popup.html");
writeFileSync(popupPath, readFileSync(join(ext, "popup.html"), "utf8")
  .replace("<head>", `<head><base href="${url(ext)}/">`)
  .replace('<script src="popup.js">', stub + '<script src="popup.js">')
  .replace('<details class="help">', '<details class="help" open>'));

const scenePath = join(work, "screenshot-1.html");
writeFileSync(scenePath, `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
  *{box-sizing:border-box;margin:0}
  html,body{width:1280px;height:800px;overflow:hidden}
  body{font-family:"Segoe UI",system-ui,sans-serif;background:linear-gradient(135deg,#16181d,#2a2d36)}
  .chip{padding:8px 14px;border-radius:999px;background:rgba(255,255,255,.08)}
</style></head><body>
  <div style="position:absolute;left:96px;top:150px;width:580px;color:#fff">
    <img src="${url(join(ext, "icons/icon128.png"))}" width="72" height="72">
    <h1 style="font-size:54px;line-height:1.05;letter-spacing:-.03em;margin-top:28px">Every color you pick,<br>one click away.</h1>
    <p style="font-size:20px;line-height:1.55;color:#b9bec8;margin-top:22px">Your last 30 colors are saved. Click any of them to copy it again as HEX, RGB or HSL.</p>
    <div style="display:flex;gap:10px;margin-top:34px;font-size:15px;color:#d8dbe2">
      <span class="chip">Alt + Shift + C</span>
      <span class="chip">No data collected</span>
    </div>
  </div>
  <div style="position:absolute;right:120px;top:155px;width:290px;height:490px;border-radius:14px;overflow:hidden;
              box-shadow:0 30px 80px rgba(0,0,0,.5),0 0 0 1px rgba(255,255,255,.1)">
    <iframe src="${url(popupPath)}" width="290" height="490" style="border:0;display:block"></iframe>
  </div>
</body></html>`);

shoot(scenePath, join(outDir, "screenshot-1.png"), 1280, 800);
try { rmSync(work, { recursive: true, force: true }); } catch (_) {}
