window.AIlytics = window.AIlytics || {};

(() => {
  const { Logger, DomUtils, BulkDeleteUI, Messaging } = window.AIlytics;

  class BulkDeleteController {
    constructor(adapter) {
      this.adapter = adapter;
      this.isBulkModeActive = false;
      this.isPanelVisible = false;
      this.deleteInProgress = false;
      this.selectedIds = new Set();
      this.itemsById = new Map();
      this.deleteDelayMs = 600;
      this.ui = new BulkDeleteUI();
    }

    async init() {
      const settings = await Messaging.send({ type: "AILYTICS_GET_SETTINGS" });
      if (settings?.deleteDelayMs) this.deleteDelayMs = settings.deleteDelayMs;

      const container = await this.adapter.getConversationListContainer();

      this.observer = new MutationObserver(() => {
        if (this.isBulkModeActive) this.refreshCheckboxes();
      });
      this.observer.observe(container, { childList: true, subtree: true });

      this.registerMessageHandlers();
    }

    registerMessageHandlers() {
      // Only message coming from outside now is the icon-click toggle from
      // the background script. Everything else (select/delete) is wired
      // directly to panel button callbacks — no messaging round-trip needed
      // since the panel lives in this same content script.
      Messaging.onMessage((message) => {
        if (message?.type === "AILYTICS_TOGGLE_PANEL") {
          this.togglePanel();
          return { ok: true };
        }
        return undefined;
      });
    }

    getState() {
      return {
        bulkModeActive: this.isBulkModeActive,
        selectedCount: this.selectedIds.size,
        totalItems: this.itemsById.size,
        deleteInProgress: this.deleteInProgress
      };
    }

    syncPanel() {
      if (this.isPanelVisible) this.ui.updatePanelState(this.getState());
    }

    notifyBadge(count) {
      Messaging.send({ type: "AILYTICS_UPDATE_BADGE", count });
    }

    // --- Panel visibility ------------------------------------------------

    togglePanel() {
      if (this.isPanelVisible) this.closePanel();
      else this.openPanel();
    }

    openPanel() {
      if (this.isPanelVisible) return;
      this.isPanelVisible = true;
      this.ui.mountPanel({
        onClose: () => this.closePanel(),
        onToggleBulkMode: () => this.handleToggleBulkModeFromPanel(),
        onSelectAll: () => this.handleSelectAllFromPanel(),
        onDeselectAll: () => this.handleDeselectAllFromPanel(),
        onDeleteSelected: () => this.handleDeleteSelected()
      });
      this.syncPanel();
    }

    closePanel() {
      this.isPanelVisible = false;
      this.ui.unmountPanel();
      // Selection state itself is preserved (checkboxes stay on the page);
      // closing the panel only hides the control surface, not your picks.
    }

    // --- Bulk mode / selection --------------------------------------------

    async handleToggleBulkModeFromPanel() {
      if (this.isBulkModeActive) await this.disableBulkMode();
      else await this.enableBulkMode();
      this.syncPanel();
    }

    handleSelectAllFromPanel() {
      this.selectAll();
      this.syncPanel();
    }

    handleDeselectAllFromPanel() {
      this.deselectAll();
      this.syncPanel();
    }

    async enableBulkMode() {
      if (!this.isBulkModeActive) {
        this.isBulkModeActive = true;
        await this.refreshCheckboxes();
      }
      return this.getState();
    }

    disableBulkMode() {
      this.isBulkModeActive = false;
      this.ui.removeAllCheckboxes();
      this.selectedIds.clear();
      this.itemsById.clear();
      this.notifyBadge(0);
      return this.getState();
    }

    async refreshCheckboxes() {
      const container = await this.adapter.getConversationListContainer();
      const items = this.adapter.getConversationItems(container);

      const currentIds = new Set();
      for (const itemEl of items) {
        const id = this.adapter.getConversationId(itemEl);
        if (!id) continue;
        currentIds.add(id);
        this.itemsById.set(id, itemEl);

        this.ui.addCheckboxToItem(itemEl, id, (conversationId, checked) => {
          if (checked) this.selectedIds.add(conversationId);
          else this.selectedIds.delete(conversationId);
          this.notifyBadge(this.selectedIds.size);
          this.syncPanel();
        });

        this.ui.setItemChecked(id, this.selectedIds.has(id));
      }

      for (const id of [...this.selectedIds]) {
        if (!currentIds.has(id)) this.selectedIds.delete(id);
      }
      this.syncPanel();
    }

    selectAll() {
      for (const id of this.itemsById.keys()) {
        this.selectedIds.add(id);
        this.ui.setItemChecked(id, true);
      }
      this.notifyBadge(this.selectedIds.size);
    }

    deselectAll() {
      for (const id of this.itemsById.keys()) {
        this.ui.setItemChecked(id, false);
      }
      this.selectedIds.clear();
      this.notifyBadge(0);
    }

    // --- Deletion ----------------------------------------------------------

    async handleDeleteSelected() {
      const idsToDelete = [...this.selectedIds];
      if (idsToDelete.length === 0) return;

      const confirmed = this.ui.confirmDeletion(idsToDelete.length);
      if (!confirmed) return;

      this.deleteInProgress = true;
      this.syncPanel();
      this.ui.showProgressModal(idsToDelete.length);

      let successCount = 0;
      let failCount = 0;

      for (let i = 0; i < idsToDelete.length; i++) {
        const id = idsToDelete[i];
        const itemEl = this.itemsById.get(id);
        const targetEl = itemEl?.isConnected ? itemEl : this.findItemById(id);

        if (!targetEl) {
          Logger.warn(`Conversation ${id} no longer found in DOM; skipping.`);
          failCount++;
        } else {
          const ok = await this.adapter.deleteConversation(targetEl);
          if (ok) successCount++;
          else failCount++;
        }

        this.selectedIds.delete(id);
        this.ui.updateProgress(i + 1, idsToDelete.length);
        this.notifyBadge(this.selectedIds.size);
        this.syncPanel();
        await DomUtils.sleep(this.deleteDelayMs);
      }

      this.deleteInProgress = false;
      this.ui.showFinalSummary({ successCount, failCount });
      await this.refreshCheckboxes();
      this.syncPanel();
    }

    findItemById(id) {
      const container = document.querySelector(window.AIlytics.ChatGPTSelectors.historyContainer);
      if (!container) return null;
      return this.adapter
        .getConversationItems(container)
        .find((el) => this.adapter.getConversationId(el) === id) || null;
    }
  }

  window.AIlytics.BulkDeleteController = BulkDeleteController;
})();