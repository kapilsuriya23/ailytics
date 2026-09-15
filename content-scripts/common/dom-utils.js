window.AIlytics = window.AIlytics || {};

window.AIlytics.DomUtils = (() => {
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  /**
   * Polls for an element matching `selector` (optionally scoped to `root`)
   * until found or `timeoutMs` elapses.
   */
  function waitForElement(selector, { root = document, timeoutMs = 5000, intervalMs = 100 } = {}) {
    return new Promise((resolve, reject) => {
      const existing = root.querySelector(selector);
      if (existing) return resolve(existing);

      const start = Date.now();
      const timer = setInterval(() => {
        const el = root.querySelector(selector);
        if (el) {
          clearInterval(timer);
          resolve(el);
        } else if (Date.now() - start > timeoutMs) {
          clearInterval(timer);
          reject(new Error(`Timed out waiting for selector: ${selector}`));
        }
      }, intervalMs);
    });
  }

  /**
   * Waits until an element is removed from the DOM (or is no longer visible).
   */
  function waitForRemoval(el, { timeoutMs = 5000, intervalMs = 100 } = {}) {
    return new Promise((resolve, reject) => {
      const start = Date.now();
      const timer = setInterval(() => {
        if (!el.isConnected) {
          clearInterval(timer);
          resolve();
        } else if (Date.now() - start > timeoutMs) {
          clearInterval(timer);
          reject(new Error("Timed out waiting for element removal"));
        }
      }, intervalMs);
    });
  }

  /**
   * Finds a clickable element (button / [role=menuitem] / [role=button])
   * within `root` whose visible text matches `text` (case-insensitive,
   * trimmed). Necessary because ChatGPT's class names are hashed/unstable
   * but its visible copy ("Delete", "Cancel", etc.) is a reasonably stable
   * anchor.
   */
  function findByText(root, text, selectorList = ['button', '[role="menuitem"]', '[role="button"]']) {
    const candidates = root.querySelectorAll(selectorList.join(","));
    const target = text.trim().toLowerCase();
    for (const el of candidates) {
      if (el.textContent && el.textContent.trim().toLowerCase() === target) {
        return el;
      }
    }
    return null;
  }

  function dispatchClick(el) {
    if (!el) return false;
    el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window }));
    return true;
  }

  return { sleep, waitForElement, waitForRemoval, findByText, dispatchClick };
})();