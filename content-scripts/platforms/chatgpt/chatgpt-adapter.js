window.AIlytics = window.AIlytics || {};

(() => {
  const { DomUtils, Logger, PlatformInterface, ChatGPTSelectors } = window.AIlytics;

  class ChatGPTAdapter extends PlatformInterface {
    get name() {
      return "chatgpt";
    }

    matchesCurrentPage() {
      return /^https:\/\/(chatgpt\.com|chat\.openai\.com)/.test(window.location.href);
    }

    async getConversationListContainer() {
      return DomUtils.waitForElement(ChatGPTSelectors.historyContainer, { timeoutMs: 8000 });
    }

    getConversationItems(container) {
      return Array.from(container.querySelectorAll(ChatGPTSelectors.conversationItem));
    }

    getConversationId(itemEl) {
      const link = itemEl.querySelector(ChatGPTSelectors.conversationLink);
      if (!link) return null;
      const match = link.getAttribute("href")?.match(/\/c\/([a-zA-Z0-9-]+)/);
      return match ? match[1] : link.getAttribute("href");
    }

    getConversationTitle(itemEl) {
      const link = itemEl.querySelector(ChatGPTSelectors.conversationLink);
      return (link?.textContent || itemEl.textContent || "Untitled conversation").trim();
    }

    /**
     * Full UI-driven delete flow for one conversation item:
     * 1. Reveal + click its options ("...") button
     * 2. Click "Delete" in the resulting menu
     * 3. Click "Delete" in the confirmation dialog
     * 4. Wait for the item to disappear from the DOM
     */
    async deleteConversation(itemEl) {
      try {
        // The options button is often only rendered/visible on hover.
        itemEl.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));

        const optionsBtn = itemEl.querySelector(ChatGPTSelectors.optionsButton)
          || (await DomUtils.waitForElement(ChatGPTSelectors.optionsButton, { root: itemEl, timeoutMs: 2000 }));

        DomUtils.dispatchClick(optionsBtn);

        const menu = await DomUtils.waitForElement(ChatGPTSelectors.menuPopup, { root: document, timeoutMs: 3000 });
        const deleteMenuItem = DomUtils.findByText(menu, ChatGPTSelectors.deleteMenuItemText);
        if (!deleteMenuItem) throw new Error("Delete menu item not found");
        DomUtils.dispatchClick(deleteMenuItem);

        const dialog = await DomUtils.waitForElement(ChatGPTSelectors.confirmDialog, { root: document, timeoutMs: 3000 });
        const confirmBtn = DomUtils.findByText(dialog, ChatGPTSelectors.confirmButtonText);
        if (!confirmBtn) throw new Error("Confirm delete button not found");
        DomUtils.dispatchClick(confirmBtn);

        await DomUtils.waitForRemoval(itemEl, { timeoutMs: 6000 });
        return true;
      } catch (err) {
        Logger.warn("Failed to delete conversation:", err.message);
        return false;
      }
    }
  }

  window.AIlytics.ChatGPTAdapter = ChatGPTAdapter;
})();