import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "./index.css";
import App from "./App";
import { PerformanceProvider } from "./lib/perfContext";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <PerformanceProvider>
        <App />
      </PerformanceProvider>
    </BrowserRouter>
  </StrictMode>
);
