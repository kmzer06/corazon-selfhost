import React from "react";
import ReactDOM from "react-dom/client";
import "./storage.js";       // must run before App
import App from "./App.jsx"; // this is your gymai.jsx, renamed

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode><App /></React.StrictMode>
);