(() => {
  const { Logger, ChatGPTAdapter, BulkDeleteController } = window.AIlytics;

  async function bootstrap() {
    const adapter = new ChatGPTAdapter();

    if (!adapter.matchesCurrentPage()) {
      Logger.info("Not a ChatGPT page — AIlytics idle.");
      return;
    }

    Logger.info("ChatGPT detected. Initializing bulk delete feature…");

    try {
      const controller = new BulkDeleteController(adapter);
      await controller.init();
      Logger.info("AIlytics bulk delete ready.");
    } catch (err) {
      Logger.error("Failed to initialize AIlytics:", err);
    }
  }

  if (document.readyState === "complete" || document.readyState === "interactive") {
    bootstrap();
  } else {
    document.addEventListener("DOMContentLoaded", bootstrap);
  }
})();