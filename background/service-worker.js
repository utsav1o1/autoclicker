// background/service-worker.js

chrome.runtime.onInstalled.addListener(() => {
  console.log("Direct-Manipulation AutoClicker installed.");
});

// A safety net to ensure the timer works even if content script interval is throttled
// or script execution gets suspended.
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === "SET_EXT_ALARM") {
    const delay = Math.max(0.1, request.durationMs / 60000); // alarm uses minutes
    chrome.alarms.create("acGlobalStop", { delayInMinutes: delay });
    sendResponse({ status: "OK" });
  } else if (request.type === "CLEAR_EXT_ALARM") {
    chrome.alarms.clear("acGlobalStop");
    sendResponse({ status: "OK" });
  }
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "acGlobalStop") {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs.length > 0) {
        chrome.tabs
          .sendMessage(tabs[0].id, { type: "AC_STOP_SIGNAL" })
          .catch((err) => {
            console.warn("Failed to send stop signal to active tab:", err);
          });
      }
    });
  }
});

chrome.action.onClicked.addListener((tab) => {
  chrome.tabs.sendMessage(tab.id, { type: "AC_SHOW_TOOLBAR" }).catch((err) => {
    // If content script isn't loaded yet, we might need to inject it or just ignore
    console.warn("Could not send SHOW_TOOLBAR message:", err);
  });
});
