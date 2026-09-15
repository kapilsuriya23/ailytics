window.AIlytics = window.AIlytics || {};

// ⚠️ Single source of truth for ChatGPT DOM hooks.
// If ChatGPT changes its markup, this is the only file that should need edits.
window.AIlytics.ChatGPTSelectors = {
  // Sidebar container that holds the conversation history list.
  historyContainer: 'nav[aria-label="Chat history"], nav[aria-label*="history" i]',

  // Individual conversation row within the sidebar.
  conversationItem: '[data-testid^="history-item"], li:has(a[href^="/c/"])',

  // Anchor tag inside a conversation item — href contains the conversation id.
  conversationLink: 'a[href^="/c/"]',

  // The per-item "..." options trigger button (usually appears on hover/focus).
  optionsButton: 'button[aria-haspopup="menu"], button[data-testid$="-options"]',

  // Menu content that pops up after clicking the options button.
  // ChatGPT renders menus in a portal, so this is queried against `document`.
  menuPopup: '[role="menu"]',

  // Text label used to find "Delete" inside the popup menu.
  deleteMenuItemText: "Delete",

  // Confirmation dialog shown after choosing "Delete".
  confirmDialog: '[role="dialog"]',

  // Text label of the destructive confirm button inside the dialog.
  confirmButtonText: "Delete",

  // Text label of the cancel button inside the dialog (used only for safety checks).
  cancelButtonText: "Cancel"
};