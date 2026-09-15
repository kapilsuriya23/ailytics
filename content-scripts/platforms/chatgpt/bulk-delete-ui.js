window.AIlytics = window.AIlytics || {};

(() => {
  const CLS = {
    checkbox: "ailytics-select-checkbox",
    panel: "ailytics-panel",
    overlay: "ailytics-overlay",
    modal: "ailytics-modal"
  };

  class BulkDeleteUI {
    constructor() {
      this.panelEl = null;
      this.panelRefs = null;
    }

    // --- Per-item checkboxes -------------------------------------------------

    addCheckboxToItem(itemEl, conversationId, onChange) {
      if (itemEl.querySelector(`.${CLS.checkbox}`)) return;

      itemEl.classList.add("ailytics-checkbox-host");

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.className = CLS.checkbox;
      checkbox.dataset.conversationId = conversationId;
      checkbox.addEventListener("click", (e) => e.stopPropagation());
      checkbox.addEventListener("change", (e) => {
        e.stopPropagation();
        onChange(conversationId, checkbox.checked);
      });

      itemEl.prepend(checkbox);
    }

    removeAllCheckboxes() {
      document.querySelectorAll(`.${CLS.checkbox}`).forEach((el) => el.remove());
      document.querySelectorAll(".ailytics-checkbox-host").forEach((el) => {
        el.classList.remove("ailytics-checkbox-host");
      });
    }

    setItemChecked(conversationId, checked) {
      const cb = document.querySelector(`.${CLS.checkbox}[data-conversation-id="${CSS.escape(conversationId)}"]`);
      if (cb) cb.checked = checked;
    }

    // --- Floating in-page panel (replaces the native browser popup) --------
    // This is plain DOM we control, so unlike chrome.action's popup it does
    // NOT get force-closed by Chrome when the user clicks elsewhere on the
    // page. It only goes away when we remove it ourselves: on the panel's
    // own close button, or when the content script re-initializes (page
    // reload / navigation away from ChatGPT).

    isPanelMounted() {
      return !!this.panelEl;
    }

    mountPanel(callbacks) {
      if (this.panelEl) return;

      const panel = document.createElement("div");
      panel.className = CLS.panel;
      panel.innerHTML = `
        <div class="ailytics-panel-header">
          <span class="ailytics-panel-title">AIlytics</span>
          <button type="button" class="ailytics-panel-close" aria-label="Close">✕</button>
        </div>
        <p class="ailytics-panel-subtitle">AI usage &amp; conversation manager</p>

        <button type="button" class="ailytics-card" id="ailytics-toggle-bulk-btn">
          <span class="card-icon">☑️</span>
          <span class="card-text">
            <span class="card-title" id="ailytics-toggle-title">Select Bulk Chats</span>
            <span class="card-desc" id="ailytics-toggle-desc">Show checkboxes on every chat so you can pick which ones to delete.</span>
          </span>
        </button>

        <div class="ailytics-selection-info" id="ailytics-selection-info" style="display:none;">
          <span id="ailytics-selected-count">0 selected</span>
          <button type="button" class="ailytics-link-btn" id="ailytics-select-all-link">Select all</button>
          <button type="button" class="ailytics-link-btn" id="ailytics-clear-link">Clear</button>
        </div>

        <button type="button" class="ailytics-card danger" id="ailytics-delete-btn" disabled>
          <span class="card-icon">🗑️</span>
          <span class="card-text">
            <span class="card-title">Bulk Delete Selected</span>
            <span class="card-desc">Permanently deletes the chats you selected, one by one.</span>
          </span>
        </button>

        <p class="ailytics-panel-hint" id="ailytics-progress-hint" style="display:none;">
          Deletion running — watch progress below.
        </p>
      `;

      document.body.appendChild(panel);
      this.panelEl = panel;

      const refs = {
        toggleBtn: panel.querySelector("#ailytics-toggle-bulk-btn"),
        toggleTitle: panel.querySelector("#ailytics-toggle-title"),
        toggleDesc: panel.querySelector("#ailytics-toggle-desc"),
        selectionInfo: panel.querySelector("#ailytics-selection-info"),
        selectedCount: panel.querySelector("#ailytics-selected-count"),
        selectAllLink: panel.querySelector("#ailytics-select-all-link"),
        clearLink: panel.querySelector("#ailytics-clear-link"),
        deleteBtn: panel.querySelector("#ailytics-delete-btn"),
        progressHint: panel.querySelector("#ailytics-progress-hint"),
        closeBtn: panel.querySelector(".ailytics-panel-close")
      };
      this.panelRefs = refs;

      refs.closeBtn.addEventListener("click", () => callbacks.onClose());
      refs.toggleBtn.addEventListener("click", () => callbacks.onToggleBulkMode());
      refs.selectAllLink.addEventListener("click", () => callbacks.onSelectAll());
      refs.clearLink.addEventListener("click", () => callbacks.onDeselectAll());
      refs.deleteBtn.addEventListener("click", () => callbacks.onDeleteSelected());
    }

    unmountPanel() {
      this.panelEl?.remove();
      this.panelEl = null;
      this.panelRefs = null;
    }

    updatePanelState(state) {
      const r = this.panelRefs;
      if (!r) return;

      if (state.deleteInProgress) {
        r.toggleDesc.textContent = "Deletion running…";
        r.deleteBtn.disabled = true;
        r.progressHint.style.display = "block";
      } else {
        r.progressHint.style.display = "none";
      }

      if (state.bulkModeActive) {
        r.toggleTitle.textContent = "Exit Bulk Select Mode";
        if (!state.deleteInProgress) {
          r.toggleDesc.textContent = `Checkboxes are showing on ${state.totalItems} chat(s).`;
        }
        r.selectionInfo.style.display = "flex";
        r.selectedCount.textContent = `${state.selectedCount} selected`;
        if (!state.deleteInProgress) r.deleteBtn.disabled = state.selectedCount === 0;
      } else {
        r.toggleTitle.textContent = "Select Bulk Chats";
        r.toggleDesc.textContent = "Show checkboxes on every chat so you can pick which ones to delete.";
        r.selectionInfo.style.display = "none";
        if (!state.deleteInProgress) r.deleteBtn.disabled = true;
      }
    }

    // --- Confirmation + progress ---------------------------------------------

    confirmDeletion(count) {
      return window.confirm(
        `AIlytics: You are about to permanently delete ${count} conversation${count === 1 ? "" : "s"} from ChatGPT.\n\nThis cannot be undone. Continue?`
      );
    }

    showProgressModal(total) {
      const overlay = document.createElement("div");
      overlay.className = CLS.overlay;
      overlay.innerHTML = `
        <div class="${CLS.modal}">
          <h3>Deleting conversations…</h3>
          <div class="ailytics-progress-bar">
            <div class="ailytics-progress-fill" style="width:0%"></div>
          </div>
          <p class="ailytics-progress-text">0 / ${total}</p>
          <button type="button" class="ailytics-modal-close" style="display:none;">Close</button>
        </div>
      `;
      document.body.appendChild(overlay);

      this.progressOverlay = overlay;
      this.progressFill = overlay.querySelector(".ailytics-progress-fill");
      this.progressText = overlay.querySelector(".ailytics-progress-text");
      this.progressClose = overlay.querySelector(".ailytics-modal-close");
      this.progressClose.addEventListener("click", () => overlay.remove());
    }

    updateProgress(done, total) {
      if (!this.progressFill) return;
      const pct = total === 0 ? 100 : Math.round((done / total) * 100);
      this.progressFill.style.width = `${pct}%`;
      this.progressText.textContent = `${done} / ${total}`;
    }

    showFinalSummary({ successCount, failCount }) {
      if (!this.progressOverlay) return;
      const heading = this.progressOverlay.querySelector("h3");
      heading.textContent = "Done";
      this.progressText.textContent = `✅ ${successCount} deleted   ❌ ${failCount} failed`;
      this.progressClose.style.display = "inline-block";
    }
  }

  window.AIlytics.BulkDeleteUI = BulkDeleteUI;
})();