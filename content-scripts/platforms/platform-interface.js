window.AIlytics = window.AIlytics || {};

/**
 * Base contract every platform adapter (ChatGPT, later Gemini/Claude, etc.)
 * must implement. Keeping this explicit makes it obvious what "adding a new
 * platform" requires, and lets the controller/UI code stay platform-agnostic.
 */
window.AIlytics.PlatformInterface = class PlatformInterface {
  get name() {
    throw new Error("Not implemented: name");
  }

  /** Returns true if the current page belongs to this platform. */
  matchesCurrentPage() {
    throw new Error("Not implemented: matchesCurrentPage");
  }

  /** Returns the container element that lists conversations (sidebar, etc.) */
  async getConversationListContainer() {
    throw new Error("Not implemented: getConversationListContainer");
  }

  /** Returns an array of conversation "item" elements currently rendered. */
  getConversationItems(container) {
    throw new Error("Not implemented: getConversationItems");
  }

  /** Returns a stable id string for a conversation item. */
  getConversationId(itemEl) {
    throw new Error("Not implemented: getConversationId");
  }

  /** Returns a human-readable title for a conversation item. */
  getConversationTitle(itemEl) {
    throw new Error("Not implemented: getConversationTitle");
  }

  /**
   * Drives the platform's own UI to delete a single conversation.
   * Must resolve to true on success, false on failure. Must never
   * make any network request itself — UI-driven only.
   */
  async deleteConversation(itemEl) {
    throw new Error("Not implemented: deleteConversation");
  }
};