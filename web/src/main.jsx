import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { AccountRoleProvider } from "./auth/AccountRoleContext.jsx";
import App from "./App.jsx";
import AnalyticsTracker from "./components/AnalyticsTracker.jsx";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <AccountRoleProvider>
        <AnalyticsTracker />
        <App />
      </AccountRoleProvider>
    </BrowserRouter>
  </React.StrictMode>
);
