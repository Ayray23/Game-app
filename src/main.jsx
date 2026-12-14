import React from "react";
import { BrowserRouter } from "react-router-dom";
import { createRoot } from "react-dom/client";
import "./index.css";
import "./App.css";
import App from "./App.jsx";

createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>
);
if(import.meta.env.PROD && 'serviceWorker' in navigator){
  navigator.serviceWorker.register('/xo-worker.js').catch(()=>console.warn('Offline play unavailable'))
}
