window.AIlytics = window.AIlytics || {};

// Thin wrapper around chrome.runtime messaging so content scripts don't
// call the chrome.* API directly everywhere. Also gives us one place to
// add platform-tagging later (e.g. { platform: 'chatgpt', ... }).
window.AIlytics.Messaging = (() => {
  function send(message) {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage(message, (response) => resolve(response));
    });
  }

  function onMessage(handler) {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      const result = handler(message, sender);
      if (result instanceof Promise) {
        result.then(sendResponse);
        return true;
      }
      if (result !== undefined) {
        sendResponse(result);
      }
      return false;
    });
  }

  return { send, onMessage };
})();