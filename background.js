// Pixel Peek - background service worker

async function startPicker(tabId) {
  await chrome.scripting.executeScript({
    target: { tabId },
    files: ["content.js"]
  });
}

// Keyboard shortcut: Alt+Shift+C
chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "start-picker") return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) return;
  try {
    await startPicker(tab.id);
  } catch (e) {
    console.warn("Pixel Peek can't run on this page:", e.message);
  }
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  // The content script asks for a screenshot of the visible area
  if (msg && msg.type === "capture") {
    const windowId = sender.tab ? sender.tab.windowId : chrome.windows.WINDOW_ID_CURRENT;
    chrome.tabs
      .captureVisibleTab(windowId, { format: "png" })
      .then((dataUrl) => sendResponse({ dataUrl }))
      .catch((e) => sendResponse({ error: e.message || String(e) }));
    return true; // async response
  }
  return false;
});
