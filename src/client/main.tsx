import React from "react";
import ReactDOM from "react-dom/client";
import { initLogCapture } from "@shared/logger";
import { installBrowserBridge } from "./api";
import { App } from "./App";
import { MotionProvider } from "./components/MotionProvider";
import { initializeLocale } from "./i18n";
import "./styles.css";
import "./desktopShell.css";
import "./homeUtility.css";

installBrowserBridge();

// Initialize log capture for the browser renderer.
initLogCapture("renderer");
void initializeLocale();

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  const registerServiceWorker = (): void => {
    void navigator.serviceWorker.register("/sw.js").catch((error: unknown) => {
      console.warn("[PWA] Service worker registration failed:", error);
    });
  };
  if (document.readyState === "complete") registerServiceWorker();
  else window.addEventListener("load", registerServiceWorker, { once: true });
}

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <MotionProvider>
      <App />
    </MotionProvider>
  </React.StrictMode>,
);
