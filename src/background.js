import { MruManager } from "./mruManager.js";
import { getPopupLimit, setPopupLimit, applyLimit } from "./settings.js";

const manager = new MruManager(chrome);

chrome.tabs.onActivated.addListener((info) => manager.onActivated(info));
chrome.commands.onCommand.addListener((command) => {
  if (command === "toggle-switcher") return toggleOverlay();
  return manager.onCommand(command);
});
chrome.tabs.onRemoved.addListener((tabId, removeInfo) => manager.onRemoved(tabId, removeInfo));
chrome.tabs.onDetached.addListener((tabId, detachInfo) => manager.onDetached(tabId, detachInfo));

// Inject the centered overlay into the active tab. Re-injection toggles it closed.
async function toggleOverlay() {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (!tab?.id) return;
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["src/overlay.js"] });
  } catch (e) {
    // Restricted pages (edge://, chrome://, web store, PDF viewer, etc.) forbid injection.
    console.warn("MRU overlay cannot be shown on this page:", e?.message);
  }
}

chrome.runtime.onInstalled.addListener(() => manager.seed());
chrome.runtime.onStartup.addListener(() => manager.seed());

// Popup requests the MRU list for the window it lives in.
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === "getMruList") {
    (async () => {
      const win = await chrome.windows.getLastFocused({ populate: true });
      const { tabIds } = await manager.getOrderedTabIds(win.id);
      const byId = new Map((win.tabs || []).map((t) => [t.id, t]));
      const limit = await getPopupLimit(chrome);
      const items = applyLimit(
        tabIds
          .map((id) => byId.get(id))
          .filter(Boolean)
          .map((t) => ({
            id: t.id,
            title: t.title || t.url || "(untitled)",
            url: t.url || "",
            favIconUrl: t.favIconUrl || "",
            active: !!t.active,
          })),
        limit
      );
      sendResponse({ items, limit });
    })();
    return true; // keep the message channel open for the async response.
  }
  if (msg?.type === "setPopupLimit") {
    (async () => {
      const limit = await setPopupLimit(chrome, msg.limit);
      sendResponse({ limit });
    })();
    return true;
  }
  if (msg?.type === "activateTab") {
    (async () => {
      try {
        await chrome.tabs.update(msg.tabId, { active: true });
      } catch (e) {
        // Tab may have closed; ignore.
      }
      sendResponse({ ok: true });
    })();
    return true;
  }
  return false;
});

