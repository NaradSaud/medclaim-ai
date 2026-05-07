import { useEffect, useState } from "react";
import { healthCheck, getStats } from "../hooks/useApi";

const DEMO_ACTIVITY = [
  { id: "CLM-004821", time: "2 min ago", risk: "CRITICAL", cost: "$1,240", status: "Flagged" },
  { id: "CLM-004820", time: "5 min ago", risk: "LOW",      cost: "$89",    status: "Approved" },
  { id: "CLM-004819", time: "11 min ago",risk: "HIGH",     cost: "$620",   status: "Review" },
  { id: "CLM-004818", time: "18 min ago",risk: "LOW",      cost: "$210",   status: "Approved" },
  { id: "CLM-004817", time: "22 min ago",risk: "MEDIUM",   cost: "$450",   status: "Review" },
  { id: "CLM-004816", time: "31 min ago",risk: "LOW",      cost: "$130",   status: "Approved" },
];

const RISK_COLOR = { LOW: "green", MEDIUM: "orange", HIGH: "red", CRITICAL: "purple" };

export default function Dashboard({ setPage }) {
  const [backendOk, setBackendOk] = useState(null);
  const [stats, setStats]         = useState(null);

  useEffect(() => {
    healthCheck()
      .then(() => setBackendOk(true))
      .catch(() => setBackendOk(false));
    getStats()
      .then(setStats)
      .catch(() => {});
  }, []);

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Medical Claims AI Dashboard</h1>
        <p className="page-sub">Real-time fraud detection & cost prediction powered by PyTorch</p>
      </div>

      {/* Backend status */}
      {backendOk === false && (
        <div className="alert alert-error" style={{ marginBottom: 20 }}>
          ⚠️ Backend offline — start FastAPI server: <span className="mono">uvicorn main:app --reload</span>
        </div>
      )}
      {backendOk === true && (
        <div className="alert alert-success" style={{ marginBottom: 20 }}>
          ✅ Backend connected — PyTorch model loaded and ready
        </div>
      )}

      {/* KPI Cards */}
      <div className="stats-grid">
        <div className="stat-card blue">
          <div className="stat-label">Model AUC Score</div>
          <div className="stat-value blue">1.000</div>
          <div className="stat-change">Fraud Detection Performance</div>
        </div>
        <div className="stat-card green">
          <div className="stat-label">Cost Prediction MAE</div>
          <div className="stat-value green">$6.92</div>
          <div className="stat-change">Mean Absolute Error</div>
        </div>
        <div className="stat-card red">
          <div className="stat-label">Training Samples</div>
          <div className="stat-value red">800K</div>
          <div className="stat-change">From 1M Medicare Claims</div>
        </div>
        <div className="stat-card purple">
          <div className="stat-label">Model Parameters</div>
          <div className="stat-value purple">53K</div>
          <div className="stat-change">Multi-task Neural Net</div>
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: 24 }}>

        {/* Architecture overview */}
        <div className="card">
          <div className="card-title">Model Architecture</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {[
              { layer: "Input Layer",    detail: "26 features", color: "#3b82f6" },
              { layer: "Dense 256 + BN", detail: "ReLU + Dropout 0.3", color: "#6366f1" },
              { layer: "Dense 128 + BN", detail: "ReLU + Dropout 0.2", color: "#8b5cf6" },
              { layer: "Dense 64",       detail: "Shared encoder", color: "#a855f7" },
              { layer: "Fraud Head",     detail: "Binary → Sigmoid", color: "#ef4444" },
              { layer: "Cost Head",      detail: "Regression → log(cost)", color: "#10b981" },
            ].map((l, i) => (
              <div key={i} style={{
                display: "flex", alignItems: "center", gap: 12,
                padding: "8px 12px", background: "var(--bg3)",
                borderRadius: 8, borderLeft: `3px solid ${l.color}`
              }}>
                <span style={{ fontSize: 13, color: "var(--text)", fontWeight: 600, flex: 1 }}>{l.layer}</span>
                <span style={{ fontSize: 12, color: "var(--text3)" }}>{l.detail}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Feature categories */}
        <div className="card">
          <div className="card-title">Input Features (26 Total)</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {[
              { cat: "Demographics",       count: 4,  items: "Age, Sex, Race, ESRD",               color: "#3b82f6" },
              { cat: "Coverage",           count: 4,  items: "HI, SMI, HMO, Plan months",          color: "#10b981" },
              { cat: "Chronic Conditions", count: 12, items: "11 conditions + total count",         color: "#f59e0b" },
              { cat: "Financial History",  count: 3,  items: "Total reimb, benefit, ppp",           color: "#8b5cf6" },
              { cat: "Claim Details",      count: 3,  items: "Payment, deductible, coinsurance",    color: "#ef4444" },
            ].map((f, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <div style={{
                  width: 36, height: 36, borderRadius: 8,
                  background: `${f.color}22`, border: `1px solid ${f.color}44`,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 14, fontWeight: 700, color: f.color, flexShrink: 0
                }}>{f.count}</div>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text)" }}>{f.cat}</div>
                  <div style={{ fontSize: 12, color: "var(--text3)" }}>{f.items}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent activity */}
      <div className="card" style={{ marginBottom: 24 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <div className="card-title" style={{ margin: 0 }}>Recent Claims Activity</div>
          <button className="btn btn-outline" style={{ fontSize: 12, padding: "6px 14px" }}
            onClick={() => setPage("predict")}>+ New Claim</button>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Claim ID</th>
                <th>Time</th>
                <th>Risk Level</th>
                <th>Predicted Cost</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {DEMO_ACTIVITY.map((row) => (
                <tr key={row.id}>
                  <td className="mono" style={{ color: "var(--text)" }}>{row.id}</td>
                  <td>{row.time}</td>
                  <td>
                    <span className={`risk-badge risk-${row.risk}`}>{row.risk}</span>
                  </td>
                  <td className="mono text-blue">{row.cost}</td>
                  <td>
                    <span style={{
                      color: row.status === "Approved" ? "var(--green)"
                           : row.status === "Flagged"  ? "var(--red)"
                           : "var(--orange)",
                      fontWeight: 600, fontSize: 13
                    }}>{row.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Quick actions */}
      <div className="grid-3">
        {[
          { title: "Predict Single Claim", sub: "Enter claim details for instant fraud + cost prediction", icon: "◈", page: "predict", color: "#3b82f6" },
          { title: "Batch Analysis",       sub: "Upload CSV to analyse thousands of claims at once",       icon: "▦", page: "batch",   color: "#10b981" },
          { title: "Model Statistics",     sub: "View AUC, MAE, precision/recall and training history",   icon: "◎", page: "stats",   color: "#8b5cf6" },
        ].map((a) => (
          <div key={a.page} className="card" style={{ cursor: "pointer", transition: "border-color 0.2s" }}
            onClick={() => setPage(a.page)}
            onMouseEnter={e => e.currentTarget.style.borderColor = a.color}
            onMouseLeave={e => e.currentTarget.style.borderColor = ""}>
            <div style={{ fontSize: 28, marginBottom: 10, color: a.color }}>{a.icon}</div>
            <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 6 }}>{a.title}</div>
            <div style={{ fontSize: 13, color: "var(--text3)" }}>{a.sub}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
