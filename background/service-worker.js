const DEFAULT_SETTINGS = {
  bulkDeleteConfirmationRequired: true,
  deleteDelayMs: 600
};

chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === "install") {
    await chrome.storage.local.set({ ailyticsSettings: DEFAULT_SETTINGS });
  }
});

// Icon click -> tell the content script on the active tab to toggle the
// on-page panel. No native popup is registered in the manifest, so this
// fires instead of Chrome opening a popup window.
chrome.action.onClicked.addListener((tab) => {
  if (!tab?.id) return;
  chrome.tabs.sendMessage(tab.id, { type: "AILYTICS_TOGGLE_PANEL" }, () => {
    if (chrome.runtime.lastError) {
      // Happens if the tab isn't a ChatGPT page, or the content script
      // hasn't loaded yet (e.g. page still loading). Nothing to do.
      console.warn("[AIlytics] No content script on this tab:", chrome.runtime.lastError.message);
    }
  });
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "AILYTICS_GET_SETTINGS") {
    chrome.storage.local.get("ailyticsSettings").then((res) => {
      sendResponse(res.ailyticsSettings || DEFAULT_SETTINGS);
    });
    return true;
  }

  if (message?.type === "AILYTICS_UPDATE_BADGE") {
    const tabId = sender.tab?.id;
    const text = message.count > 0 ? String(message.count) : "";
    chrome.action.setBadgeText(tabId ? { text, tabId } : { text });
    chrome.action.setBadgeBackgroundColor(tabId ? { color: "#dc2626", tabId } : { color: "#dc2626" });
    return false;
  }

  return false;
});