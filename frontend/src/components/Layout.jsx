import React, { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useApi } from "../api.js";

const NAV = [
  { group: "Overview", links: [["/", "Dashboard", true]] },
  {
    group: "Predict",
    links: [
      ["/decision-tree", "Decision Tree"], ["/naive-bayes", "Naive Bayes"], ["/knn", "K-Nearest Neighbors"],
      ["/svm", "Support Vector Machine"], ["/predict-all", "Predict All (Compare)"], ["/kmeans", "K-Means Clustering"],
    ],
  },
  {
    group: "Model Metrics",
    links: [
      ["/decision-tree/metrics", "Decision Tree"], ["/naive-bayes/metrics", "Naive Bayes"], ["/knn/metrics", "K-Nearest Neighbors"],
      ["/svm/metrics", "Support Vector Machine"], ["/kmeans/metrics", "K-Means"],
    ],
  },
  { group: "Reinforcement Learning", links: [["/robot", "Warehouse Robot Game"], ["/robot/metrics", "Q-Learning Metrics"]] },
];

export default function Layout() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const health = useApi("/api/health");
  useEffect(() => setOpen(false), [location.pathname]);

  return (
    <div className="shell">
      <aside className={`sidebar ${open ? "open" : ""}`}>
        <div className="brand">
          <div className="logo">IQ</div>
          <div>
            <div className="brand-name">PurchaseIQ</div>
            <div className="brand-sub">Customer Purchase Intention</div>
          </div>
        </div>
        <nav>
          {NAV.map((section) => (
            <div key={section.group} className="nav-group">
              <div className="nav-title">{section.group}</div>
              {section.links.map(([to, label, end]) => (
                <NavLink key={to} to={to} end={end || false} className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}>
                  {label}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
      </aside>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}

      <div className="main">
        <header className="topbar">
          <button className="menu" onClick={() => setOpen(!open)} aria-label="Open menu">☰</button>
          <span className={`status ${health.error ? "bad" : health.data ? "good" : ""}`}>
            {health.error ? "API offline" : health.data ? `API online · ${health.data.data_source} data` : "Connecting…"}
          </span>
        </header>
        {health.error && (
          <div className="banner danger">
            Cannot reach the backend. Start it with <code>uvicorn main:app --reload</code> inside the <code>backend</code> folder.
          </div>
        )}
        <main className="content"><Outlet /></main>
      </div>
    </div>
  );
}
