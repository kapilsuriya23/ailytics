const $ = (id) => document.getElementById(id);
let activeTabId = null;
let pollTimer = null;

function sendToContent(message) {
  return new Promise((resolve) => {
    if (!activeTabId) return resolve(null);
    chrome.tabs.sendMessage(activeTabId, message, (response) => {
      if (chrome.runtime.lastError) {
        resolve(null);
      } else {
        resolve(response);
      }
    });
  });
}

function renderState(state) {
  const toggleTitle = $("toggle-bulk-title");
  const toggleDesc = $("toggle-bulk-desc");
  const selectionInfo = $("selection-info");
  const countLabel = $("selected-count-label");
  const deleteBtn = $("bulk-delete-btn");
  const progressNote = $("delete-in-progress-note");

  if (!state) {
    toggleTitle.textContent = "Select Bulk Chats";
    toggleDesc.textContent = "Show checkboxes on every chat so you can pick which ones to delete.";
    selectionInfo.style.display = "none";
    deleteBtn.disabled = true;
    progressNote.style.display = "none";
    return;
  }

  if (state.deleteInProgress) {
    toggleDesc.textContent = "Deletion running…";
    deleteBtn.disabled = true;
    progressNote.style.display = "block";
  } else {
    progressNote.style.display = "none";
  }

  if (state.bulkModeActive) {
    toggleTitle.textContent = "Exit Bulk Select Mode";
    if (!state.deleteInProgress) {
      toggleDesc.textContent = `Checkboxes are showing on ${state.totalItems} chat(s).`;
    }
    selectionInfo.style.display = "flex";
    countLabel.textContent = `${state.selectedCount} selected`;
    if (!state.deleteInProgress) deleteBtn.disabled = state.selectedCount === 0;
  } else {
    toggleTitle.textContent = "Select Bulk Chats";
    toggleDesc.textContent = "Show checkboxes on every chat so you can pick which ones to delete.";
    selectionInfo.style.display = "none";
    if (!state.deleteInProgress) deleteBtn.disabled = true;
  }
}

async function refreshState() {
  const state = await sendToContent({ type: "AILYTICS_GET_STATE" });
  renderState(state);
  return state;
}

function startPolling() {
  stopPolling();
  // Keeps the popup's counts/progress live while it stays open across
  // the whole select -> delete workflow, since it's no longer closing
  // and reopening between actions.
  pollTimer = setInterval(refreshState, 800);
}

function stopPolling() {
  if (pollTimer) clearInterval(pollTimer);
  pollTimer = null;
}

async function init() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const statusEl = $("status");
  const chatgptPanel = $("chatgpt-panel");
  const unsupportedPanel = $("unsupported-panel");

  $("close-popup-btn").addEventListener("click", () => window.close());

  const isChatGPT = tab?.url && /^https:\/\/(chatgpt\.com|chat\.openai\.com)/.test(tab.url);

  if (!isChatGPT) {
    statusEl.textContent = "⚪ Not on a supported AI platform";
    unsupportedPanel.style.display = "block";
    return;
  }

  activeTabId = tab.id;
  statusEl.textContent = "✅ ChatGPT";
  chatgptPanel.style.display = "block";

  const state = await refreshState();
  if (!state) {
    statusEl.textContent = "⚠️ Refresh the ChatGPT tab, then reopen this popup";
  } else {
    startPolling();
  }

  $("toggle-bulk-btn").addEventListener("click", async () => {
    const current = await sendToContent({ type: "AILYTICS_GET_STATE" });
    const response = await sendToContent({
      type: current?.bulkModeActive ? "AILYTICS_DISABLE_BULK_MODE" : "AILYTICS_ENABLE_BULK_MODE"
    });
    renderState(response);
  });

  $("select-all-link").addEventListener("click", async () => {
    renderState(await sendToContent({ type: "AILYTICS_SELECT_ALL" }));
  });

  $("clear-selection-link").addEventListener("click", async () => {
    renderState(await sendToContent({ type: "AILYTICS_DESELECT_ALL" }));
  });

  $("bulk-delete-btn").addEventListener("click", async () => {
    // No window.close() here anymore — popup stays open, confirm dialog
    // and progress happen on the ChatGPT page, and the poll loop above
    // keeps this popup's UI in sync until the user closes it manually.
    await sendToContent({ type: "AILYTICS_DELETE_SELECTED" });
    renderState(await refreshState());
  });
}

window.addEventListener("unload", stopPolling);

init();