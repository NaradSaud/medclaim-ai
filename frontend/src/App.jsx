import { useState } from "react";
import Dashboard from "./pages/Dashboard";
import PredictSingle from "./pages/PredictSingle";
import PredictBatch from "./pages/PredictBatch";
import ModelStats from "./pages/ModelStats";
import "./index.css";

const NAV = [
  { id: "dashboard", label: "Dashboard", icon: "⬡" },
  { id: "predict", label: "Predict Claim", icon: "◈" },
  { id: "batch", label: "Batch Analysis", icon: "▦" },
  { id: "stats", label: "Model Stats", icon: "◎" },
];

export default function App() {
  const [page, setPage] = useState("dashboard");

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <span className="brand-icon">✚</span>
          <div>
            <div className="brand-title">MedClaim AI</div>
            <div className="brand-sub">Fraud · Cost · Insight</div>
          </div>
        </div>
        <nav className="sidebar-nav">
          {NAV.map((n) => (
            <button
              key={n.id}
              className={`nav-item ${page === n.id ? "active" : ""}`}
              onClick={() => setPage(n.id)}
            >
              <span className="nav-icon">{n.icon}</span>
              <span>{n.label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="model-badge">
            <span className="badge-dot" />
            PyTorch Model Active
          </div>
          <div className="model-badge-sub">AUC 1.00 · MAE $6.92</div>
        </div>
      </aside>

      <main className="main-content">
        {page === "dashboard" && <Dashboard setPage={setPage} />}
        {page === "predict"   && <PredictSingle />}
        {page === "batch"     && <PredictBatch />}
        {page === "stats"     && <ModelStats />}
      </main>
    </div>
  );
}
