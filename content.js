// Pixel Peek - on-page magnifier
// Takes a screenshot of the visible area and reads the pixel under the cursor.
(() => {
  // Injected again while active: close it (toggle)
  if (window.__pixelPeek) {
    window.__pixelPeek.stop();
    return;
  }

  const GRID = 11; // pixels shown in the magnifier (odd number)
  const ZOOM = 11; // zoom factor per pixel
  const LOUPE = GRID * ZOOM; // 121px
  const HALF = Math.floor(GRID / 2);
  const FORMATS = ["hex", "rgb", "hsl"];

  const state = {
    x: -1,
    y: -1,
    ready: false,
    capturing: false,
    format: "hex",
    color: null, // {r,g,b}
    done: false,
    scrollTimer: null,
    rafPending: false
  };

  // ---------- DOM (Shadow DOM, isolated from page styles) ----------
  const host = document.createElement("div");
  host.setAttribute("data-pixel-peek", "");
  host.style.cssText =
    "all:initial;position:fixed;inset:0;z-index:2147483647;cursor:crosshair;";
  const root = host.attachShadow({ mode: "open" });

  root.innerHTML = `
    <style>
      :host { all: initial; }
      .overlay { position: fixed; inset: 0; cursor: crosshair; background: transparent; }
      .loupe {
        position: fixed; left: 0; top: 0; pointer-events: none;
        display: none; flex-direction: column; align-items: stretch;
        background: #16181d; border-radius: 12px; padding: 6px;
        box-shadow: 0 8px 28px rgba(0,0,0,.35), 0 0 0 1px rgba(255,255,255,.08);
        font: 12px/1.3 ui-monospace, "SF Mono", Consolas, monospace; color: #f2f2f2;
      }
      canvas.zoom {
        width: ${LOUPE}px; height: ${LOUPE}px; border-radius: 8px;
        image-rendering: pixelated; display: block;
      }
      .info { display: flex; align-items: center; gap: 8px; padding: 7px 2px 2px; }
      .sw { width: 18px; height: 18px; border-radius: 5px; flex: none;
            box-shadow: inset 0 0 0 1px rgba(255,255,255,.25); }
      .code { font-weight: 600; font-size: 13px; white-space: nowrap; }
      .hint { color: #9aa0aa; font-size: 10.5px; padding: 2px 2px 0;
              font-family: system-ui, -apple-system, "Segoe UI", sans-serif; }
      .toast {
        position: fixed; left: 50%; bottom: 28px; transform: translateX(-50%) translateY(12px);
        background: #16181d; color: #fff; padding: 10px 16px; border-radius: 10px;
        font: 13px/1.3 system-ui, -apple-system, "Segoe UI", sans-serif;
        box-shadow: 0 8px 28px rgba(0,0,0,.35); display: flex; gap: 10px; align-items: center;
        opacity: 0; transition: opacity .15s, transform .15s; pointer-events: none;
      }
      .toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }
      .toast .sw { width: 16px; height: 16px; }
      .toast b { font-family: ui-monospace, Consolas, monospace; }
    </style>
    <div class="overlay"></div>
    <div class="loupe">
      <canvas class="zoom" width="${LOUPE}" height="${LOUPE}"></canvas>
      <div class="info"><span class="sw"></span><span class="code">…</span></div>
      <div class="hint">Click: copy · F: format · Esc: exit</div>
    </div>
    <div class="toast"><span class="sw"></span><span class="msg"></span></div>
  `;

  const overlay = root.querySelector(".overlay");
  const loupe = root.querySelector(".loupe");
  const zoomCanvas = root.querySelector("canvas.zoom");
  const zoomCtx = zoomCanvas.getContext("2d");
  const swatch = root.querySelector(".info .sw");
  const codeEl = root.querySelector(".code");
  const toast = root.querySelector(".toast");
  const toastSw = toast.querySelector(".sw");
  const toastMsg = toast.querySelector(".msg");

  // Screenshot canvas and small sample canvas
  const shot = document.createElement("canvas");
  const shotCtx = shot.getContext("2d", { willReadFrequently: true });
  const small = document.createElement("canvas");
  small.width = GRID;
  small.height = GRID;
  const smallCtx = small.getContext("2d");

  (document.documentElement || document.body).appendChild(host);

  // ---------- Helpers ----------
  const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const hex2 = (n) => n.toString(16).padStart(2, "0");

  function toHex({ r, g, b }) {
    return ("#" + hex2(r) + hex2(g) + hex2(b)).toUpperCase();
  }

  function toHsl({ r, g, b }) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return `hsl(${Math.round(h)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`;
  }

  function formatColor(c, fmt = state.format) {
    if (fmt === "rgb") return `rgb(${c.r}, ${c.g}, ${c.b})`;
    if (fmt === "hsl") return toHsl(c);
    return toHex(c);
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (_) {
      // Clipboard API may be missing on http pages: legacy fallback
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.cssText = "position:fixed;top:-1000px;opacity:0;";
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand("copy"); } catch (_) {}
      ta.remove();
      return ok;
    }
  }

  let toastTimer = null;
  function showToast(msg, color) {
    toastMsg.innerHTML = msg;
    toastSw.style.display = color ? "" : "none";
    if (color) toastSw.style.background = color;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 1400);
  }

  function escapeHtml(s) {
    return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }

  // ---------- Screenshot ----------
  async function capture(retry = 0) {
    if (state.done) return;
    state.capturing = true;
    state.ready = false;
    host.style.visibility = "hidden"; // keep the magnifier out of the screenshot
    await nextFrame();
    await nextFrame();
    let res;
    try {
      res = await chrome.runtime.sendMessage({ type: "capture" });
    } catch (e) {
      res = { error: e.message };
    }
    if (state.done) return;
    host.style.visibility = "visible";

    if (!res || res.error || !res.dataUrl) {
      const err = (res && res.error) || "unknown error";
      // Chrome allows ~2 captures per second; retry on quota errors
      if (retry < 4 && /MAX_CAPTURE|quota|per second/i.test(err)) {
        await wait(600);
        return capture(retry + 1);
      }
      state.capturing = false;
      showToast("Couldn't capture the page: " + escapeHtml(err));
      setTimeout(stop, 2200);
      return;
    }

    const img = new Image();
    img.src = res.dataUrl;
    try {
      await img.decode();
    } catch (_) {
      state.capturing = false;
      return;
    }
    shot.width = img.naturalWidth;
    shot.height = img.naturalHeight;
    shotCtx.drawImage(img, 0, 0);
    state.capturing = false;
    state.ready = true;
    render();
  }

  // ---------- Drawing ----------
  function scheduleRender() {
    if (state.rafPending) return;
    state.rafPending = true;
    requestAnimationFrame(() => {
      state.rafPending = false;
      render();
    });
  }

  function render() {
    if (state.done) return;
    if (state.x < 0) {
      loupe.style.display = "none";
      return;
    }
    loupe.style.display = "flex";
    positionLoupe();

    if (!state.ready) {
      zoomCtx.fillStyle = "#24272e";
      zoomCtx.fillRect(0, 0, LOUPE, LOUPE);
      codeEl.textContent = "Loading…";
      swatch.style.background = "transparent";
      state.color = null;
      return;
    }

    // Screenshot pixels per CSS pixel (covers zoom and high-DPI screens)
    const scale = shot.width / window.innerWidth;
    const px = Math.floor(state.x * scale);
    const py = Math.floor(state.y * scale);

    const data = shotCtx.getImageData(px - HALF, py - HALF, GRID, GRID);
    smallCtx.putImageData(data, 0, 0);

    zoomCtx.imageSmoothingEnabled = false;
    zoomCtx.fillStyle = "#24272e";
    zoomCtx.fillRect(0, 0, LOUPE, LOUPE);
    zoomCtx.drawImage(small, 0, 0, GRID, GRID, 0, 0, LOUPE, LOUPE);

    // Grid
    zoomCtx.strokeStyle = "rgba(0,0,0,.12)";
    zoomCtx.lineWidth = 1;
    zoomCtx.beginPath();
    for (let i = 1; i < GRID; i++) {
      const p = i * ZOOM + 0.5;
      zoomCtx.moveTo(p, 0); zoomCtx.lineTo(p, LOUPE);
      zoomCtx.moveTo(0, p); zoomCtx.lineTo(LOUPE, p);
    }
    zoomCtx.stroke();

    // Selected center pixel
    const i = (HALF * GRID + HALF) * 4;
    const c = { r: data.data[i], g: data.data[i + 1], b: data.data[i + 2] };
    state.color = c;
    const lum = 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
    const o = HALF * ZOOM;
    zoomCtx.lineWidth = 2;
    zoomCtx.strokeStyle = lum > 140 ? "#000" : "#fff";
    zoomCtx.strokeRect(o, o, ZOOM, ZOOM);

    swatch.style.background = toHex(c);
    codeEl.textContent = formatColor(c);
  }

  function positionLoupe() {
    const w = loupe.offsetWidth || LOUPE + 12;
    const h = loupe.offsetHeight || LOUPE + 60;
    const gap = 22;
    let left = state.x + gap;
    let top = state.y + gap;
    if (left + w > window.innerWidth - 4) left = state.x - gap - w;
    if (top + h > window.innerHeight - 4) top = state.y - gap - h;
    loupe.style.transform = `translate(${Math.max(4, left)}px, ${Math.max(4, top)}px)`;
  }

  // ---------- Picking ----------
  async function pick(keepGoing) {
    if (!state.ready || !state.color) return;
    const c = state.color;
    const text = formatColor(c);
    const hex = toHex(c);
    const ok = await copyText(text);

    chrome.storage.local.get({ history: [] }, (v) => {
      const history = [hex, ...v.history.filter((x) => x !== hex)].slice(0, 30);
      chrome.storage.local.set({ history });
    });

    showToast(
      ok ? `<b>${escapeHtml(text)}</b> copied` : `Couldn't copy: <b>${escapeHtml(text)}</b>`,
      hex
    );

    if (!keepGoing) {
      // Hide the magnifier, show the toast briefly, then close
      state.done = true;
      loupe.style.display = "none";
      overlay.style.display = "none";
      host.style.pointerEvents = "none";
      host.style.cursor = "auto";
      removeListeners();
      setTimeout(cleanup, 1300);
    }
  }

  // ---------- Events ----------
  function onMove(e) {
    state.x = e.clientX;
    state.y = e.clientY;
    scheduleRender();
  }

  function onDown(e) {
    e.preventDefault();
    e.stopPropagation();
  }

  function onClick(e) {
    e.preventDefault();
    e.stopPropagation();
    state.x = e.clientX;
    state.y = e.clientY;
    render();
    pick(e.shiftKey);
  }

  function onKey(e) {
    let handled = true;
    switch (e.key) {
      case "Escape":
        stop();
        break;
      case "f":
      case "F": {
        state.format = FORMATS[(FORMATS.indexOf(state.format) + 1) % FORMATS.length];
        chrome.storage.local.set({ format: state.format });
        render();
        break;
      }
      case "Enter":
        pick(e.shiftKey);
        break;
      case "ArrowLeft": state.x = Math.max(0, state.x - 1); render(); break;
      case "ArrowRight": state.x = Math.min(window.innerWidth - 1, state.x + 1); render(); break;
      case "ArrowUp": state.y = Math.max(0, state.y - 1); render(); break;
      case "ArrowDown": state.y = Math.min(window.innerHeight - 1, state.y + 1); render(); break;
      default:
        handled = false;
    }
    if (handled) {
      e.preventDefault();
      e.stopPropagation();
    }
  }

  // Scrolling or resizing makes the screenshot stale: recapture after a short delay
  function onViewportChange() {
    if (state.done) return;
    state.ready = false;
    render();
    clearTimeout(state.scrollTimer);
    state.scrollTimer = setTimeout(() => {
      if (!state.capturing) capture();
      else state.scrollTimer = setTimeout(onViewportChange, 300);
    }, 250);
  }

  function onLeave() {
    state.x = -1;
    render();
  }

  overlay.addEventListener("mousemove", onMove);
  overlay.addEventListener("mousedown", onDown);
  overlay.addEventListener("click", onClick);
  overlay.addEventListener("mouseleave", onLeave);
  overlay.addEventListener("contextmenu", (e) => { e.preventDefault(); stop(); });
  window.addEventListener("keydown", onKey, true);
  window.addEventListener("scroll", onViewportChange, true);
  window.addEventListener("resize", onViewportChange);

  function removeListeners() {
    window.removeEventListener("keydown", onKey, true);
    window.removeEventListener("scroll", onViewportChange, true);
    window.removeEventListener("resize", onViewportChange);
    clearTimeout(state.scrollTimer);
  }

  function cleanup() {
    host.remove();
    delete window.__pixelPeek;
  }

  function stop() {
    state.done = true;
    removeListeners();
    cleanup();
  }

  window.__pixelPeek = { stop };

  // Preferred format (read once the DOM is ready)
  chrome.storage.local.get({ format: "hex" }, (v) => {
    if (FORMATS.includes(v.format)) state.format = v.format;
    render();
  });

  capture();
})();
