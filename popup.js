// Pixel Peek - popup
const $ = (s) => document.querySelector(s);
const pickBtn = $("#pick");
const formatSel = $("#format");
const historyEl = $("#history");
const emptyEl = $("#empty");
const errorEl = $("#error");
const toastEl = $("#toast");

let format = "hex";

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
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

function formatHex(hex) {
  const c = hexToRgb(hex);
  if (format === "rgb") return `rgb(${c.r}, ${c.g}, ${c.b})`;
  if (format === "hsl") return toHsl(c);
  return hex;
}

let toastTimer;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), 1200);
}

function renderHistory(history) {
  historyEl.innerHTML = "";
  emptyEl.hidden = history.length > 0;
  $("#clear").hidden = history.length === 0;
  for (const hex of history) {
    const b = document.createElement("button");
    b.style.background = hex;
    b.title = `${formatHex(hex)} — click to copy`;
    b.setAttribute("aria-label", hex);
    b.addEventListener("click", async () => {
      const text = formatHex(hex);
      await navigator.clipboard.writeText(text);
      toast(`${text} copied`);
    });
    historyEl.appendChild(b);
  }
}

function load() {
  chrome.storage.local.get({ format: "hex", history: [] }, (v) => {
    format = v.format;
    formatSel.value = format;
    renderHistory(v.history);
  });
}

formatSel.addEventListener("change", () => {
  format = formatSel.value;
  chrome.storage.local.set({ format });
  load();
});

$("#clear").addEventListener("click", () => {
  chrome.storage.local.set({ history: [] }, load);
});

pickBtn.addEventListener("click", async () => {
  errorEl.hidden = true;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) return;
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["content.js"]
    });
    window.close();
  } catch (e) {
    errorEl.textContent =
      "Colors can't be picked on this page (protected pages like chrome:// or the Chrome Web Store). Try a regular web page.";
    errorEl.hidden = false;
  }
});

load();
