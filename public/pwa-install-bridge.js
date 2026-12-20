(function () {
  "use strict";

  // Run from the document head so Chromium's install event is captured
  // before the React application and its lazy-loaded components start.
  window.__OPENNOW_INSTALL_PROMPT = null;

  window.addEventListener("beforeinstallprompt", function (event) {
    event.preventDefault();
    window.__OPENNOW_INSTALL_PROMPT = event;
    window.dispatchEvent(new Event("opennow-pwa-install-ready"));
  });

  window.addEventListener("appinstalled", function () {
    window.__OPENNOW_INSTALL_PROMPT = null;
  });
})();
