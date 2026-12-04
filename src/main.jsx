import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "maplibre-gl/dist/maplibre-gl.css";
import { App } from "./App";
import "../styles.css";

window.addEventListener("wheel", (event) => {
  const active = document.activeElement;
  if (active?.matches?.('input[type="number"]')) {
    active.blur();
    event.preventDefault();
  }
}, { capture: true, passive: false });

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);
