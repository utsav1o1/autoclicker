// content/main.js
// Ties toolbar, target manager, and engine together

(async () => {
  // Prevent double injection
  if (window.ACMainInitialized) return;
  window.ACMainInitialized = true;

  console.log("[AC] Initializing Direct-Manipulation AutoClicker");

  // Initialize Core Services
  const tm = new window.ACTargetManager();
  await tm.init();

  const engine = new window.ACEngine(tm);

  const toolbar = new window.ACToolbar();

  // Wire toolbar callbacks
  toolbar.onPlay = () => {
    const started = engine.start();
    if (started) {
      toolbar.setPlayingState(true);
    } else {
      alert("Add at least one target before playing!");
    }
  };

  toolbar.onPause = () => {
    engine.stop();
    toolbar.setPlayingState(false);
  };

  toolbar.onAddClick = () => {
    tm.addClickTarget();
  };

  toolbar.onAddSwipe = () => {
    tm.addSwipeTarget();
  };

  toolbar.onRemoveLast = () => {
    tm.removeLastTarget();
  };

  toolbar.onSettings = () => {
    if (confirm("Clear all targets from the screen?")) {
      tm.clearAll();
    }
  };

  toolbar.onClose = () => {
    tm.clearAll();
  };

  await toolbar.init();

  // Load existing targets
  try {
    const data = await window.ACStorage.get(["acTargets"]);
    if (data.acTargets) {
      tm.loadTargets(data.acTargets);
    }
  } catch (e) {
    console.warn(e);
  }

  // Global listeners
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.type === "AC_STOP_SIGNAL") {
      engine.stop();
      toolbar.setPlayingState(false);
    } else if (request.type === "AC_SHOW_TOOLBAR") {
      toolbar.show();
    }
  });

  // SPA Observer (keep UI alive)
  const observer = new MutationObserver(() => {
    if (!document.querySelector("[data-ac-toolbar]")) {
      toolbar.init().catch(console.error);
    }
    if (!document.querySelector("[data-ac-targets]")) {
      tm.init()
        .then(() => tm.render())
        .catch(console.error);
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });
})();
