// Shared logger namespace. All content scripts attach to window.AIlytics
// so they can be loaded as plain classic scripts (no bundler needed for MVP).
window.AIlytics = window.AIlytics || {};

window.AIlytics.Logger = (() => {
  const PREFIX = "[AIlytics]";
  return {
    info: (...args) => console.info(PREFIX, ...args),
    warn: (...args) => console.warn(PREFIX, ...args),
    error: (...args) => console.error(PREFIX, ...args)
  };
})();