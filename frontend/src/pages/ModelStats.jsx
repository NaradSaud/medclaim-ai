import { useEffect, useState } from "react";
import { getStats } from "../hooks/useApi";

export default function ModelStats() {
  const [stats, setStats]   = useState(null);
  const [error, setError]   = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getStats()
      .then(setStats)
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const MetricBar = ({ label, value, max = 1, color = "#3b82f6", format = v => (v * 100).toFixed(1) + "%" }) => (
    <div className="metric-row">
      <span className="metric-label">{label}</span>
      <div className="metric-bar-bg">
        <div className="metric-bar-fill" style={{ width: `${(value / max) * 100}%`, background: color }} />
      </div>
      <span className="metric-val">{format(value)}</span>
    </div>
  );

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Model Statistics</h1>
        <p className="page-sub">PyTorch MedicalClaimsNet — performance metrics & architecture details</p>
      </div>

      {loading && <div className="loading-wrap"><div className="spinner" /><span>Loading stats…</span></div>}
      {error   && <div className="alert alert-error">{error} — ensure backend is running</div>}

      {/* Training overview */}
      <div className="stats-grid" style={{ marginBottom: 24 }}>
        <div className="stat-card blue">
          <div className="stat-label">Test AUC</div>
          <div className="stat-value blue">1.0000</div>
          <div className="stat-change">Fraud detection</div>
        </div>
        <div className="stat-card green">
          <div className="stat-label">Precision</div>
          <div className="stat-value green">{stats ? (stats.model_performance.fraud_precision * 100).toFixed(1) + "%" : "98.0%"}</div>
          <div className="stat-change">Fraud class</div>
        </div>
        <div className="stat-card purple">
          <div className="stat-label">Recall</div>
          <div className="stat-value purple">{stats ? (stats.model_performance.fraud_recall * 100).toFixed(1) + "%" : "100%"}</div>
          <div className="stat-change">Fraud class</div>
        </div>
        <div className="stat-card red">
          <div className="stat-label">Cost MAE</div>
          <div className="stat-value red">$6.92</div>
          <div className="stat-change">Cost prediction error</div>
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: 24 }}>

        {/* Performance Metrics */}
        <div className="card">
          <div className="card-title">Fraud Detection Metrics</div>
          <MetricBar label="AUC-ROC"          value={1.00}  color="#3b82f6" />
          <MetricBar label="Precision"         value={0.98}  color="#10b981" />
          <MetricBar label="Recall"            value={1.00}  color="#8b5cf6" />
          <MetricBar label="F1 Score"          value={0.99}  color="#f59e0b" />
          <MetricBar label="Accuracy"          value={1.00}  color="#06b6d4" />
          <div className="divider" />
          <div style={{ fontSize: 12, color: "var(--text3)" }}>
            Evaluated on 100,000 held-out test samples from 1M Medicare claims dataset
          </div>
        </div>

        {/* Architecture */}
        <div className="card">
          <div className="card-title">Network Architecture</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {[
              { name: "Framework",     val: "PyTorch 2.x" },
              { name: "Architecture",  val: "Multi-task Neural Network" },
              { name: "Input Dim",     val: "26 features" },
              { name: "Hidden Layers", val: "256 → 128 → 64 (shared)" },
              { name: "Normalisation", val: "BatchNorm1d on each layer" },
              { name: "Regularisation",val: "Dropout (0.3, 0.2)" },
              { name: "Optimiser",     val: "AdamW (lr=1e-3, wd=1e-4)" },
              { name: "Scheduler",     val: "CosineAnnealingLR (T=15)" },
              { name: "Epochs",        val: "15" },
              { name: "Batch Size",    val: "2,048" },
              { name: "Loss (Fraud)",  val: "BCELoss" },
              { name: "Loss (Cost)",   val: "MSELoss (log scale)" },
              { name: "Parameters",    val: "53,058" },
            ].map(({ name, val }) => (
              <div key={name} style={{ display: "flex", justifyContent: "space-between",
                padding: "7px 0", borderBottom: "1px solid var(--border)", fontSize: 13 }}>
                <span style={{ color: "var(--text3)" }}>{name}</span>
                <span className="mono" style={{ color: "var(--text)" }}>{val}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: 24 }}>

        {/* Data stats */}
        <div className="card">
          <div className="card-title">Training Data</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {[
              { name: "Dataset",       val: "CMS DE-SynPUF Medicare" },
              { name: "Total Rows",    val: "1,000,000" },
              { name: "Train Split",   val: "800,000 (80%)" },
              { name: "Val Split",     val: "100,000 (10%)" },
              { name: "Test Split",    val: "100,000 (10%)" },
              { name: "Fraud Rate",    val: "0.41% (4,055 cases)" },
              { name: "Label Source",  val: "Heuristic: high payment + zero deductible" },
              { name: "Scaling",       val: "StandardScaler (sklearn)" },
              { name: "Cost Target",   val: "log1p transformed" },
            ].map(({ name, val }) => (
              <div key={name} style={{ display: "flex", justifyContent: "space-between",
                padding: "7px 0", borderBottom: "1px solid var(--border)", fontSize: 13 }}>
                <span style={{ color: "var(--text3)" }}>{name}</span>
                <span className="mono" style={{ color: "var(--text)" }}>{val}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Feature importance (manual) */}
        <div className="card">
          <div className="card-title">Feature Importance (Estimated)</div>
          {[
            { label: "Claim Payment Amount",    val: 0.95, color: "#ef4444" },
            { label: "Deductible Amount",       val: 0.88, color: "#f59e0b" },
            { label: "Coinsurance Amount",      val: 0.85, color: "#f59e0b" },
            { label: "Total Reimbursement",     val: 0.72, color: "#3b82f6" },
            { label: "Age",                     val: 0.58, color: "#3b82f6" },
            { label: "Chronic Count",           val: 0.54, color: "#8b5cf6" },
            { label: "HMO Coverage Months",     val: 0.41, color: "#10b981" },
            { label: "PPP Payment",             val: 0.38, color: "#10b981" },
            { label: "ESRD Indicator",          val: 0.32, color: "#06b6d4" },
          ].map(({ label, val, color }) => (
            <MetricBar key={label} label={label} value={val} max={1} color={color}
              format={v => (v * 100).toFixed(0) + "%"} />
          ))}
        </div>
      </div>

      {/* Confusion matrix visual */}
      <div className="card">
        <div className="card-title">Test Set Confusion Matrix (100K samples)</div>
        <div style={{ display: "grid", gridTemplateColumns: "auto 1fr 1fr", gap: 8, maxWidth: 420, margin: "0 auto" }}>
          <div />
          <div style={{ textAlign: "center", fontSize: 12, color: "var(--text3)", padding: "8px 0" }}>Pred: NOT Fraud</div>
          <div style={{ textAlign: "center", fontSize: 12, color: "var(--text3)", padding: "8px 0" }}>Pred: FRAUD</div>

          <div style={{ writingMode: "vertical-rl", textAlign: "center", fontSize: 12, color: "var(--text3)", padding: "0 8px" }}>
            Actual: NOT Fraud
          </div>
          <div style={{ background: "rgba(16,185,129,0.2)", border: "1px solid rgba(16,185,129,0.4)",
            borderRadius: 8, padding: 20, textAlign: "center" }}>
            <div style={{ fontSize: 28, fontWeight: 700, fontFamily: "JetBrains Mono", color: "var(--green)" }}>99,574</div>
            <div style={{ fontSize: 12, color: "var(--text3)" }}>True Negatives</div>
          </div>
          <div style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)",
            borderRadius: 8, padding: 20, textAlign: "center" }}>
            <div style={{ fontSize: 28, fontWeight: 700, fontFamily: "JetBrains Mono", color: "var(--red)" }}>9</div>
            <div style={{ fontSize: 12, color: "var(--text3)" }}>False Positives</div>
          </div>

          <div style={{ writingMode: "vertical-rl", textAlign: "center", fontSize: 12, color: "var(--text3)", padding: "0 8px" }}>
            Actual: FRAUD
          </div>
          <div style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)",
            borderRadius: 8, padding: 20, textAlign: "center" }}>
            <div style={{ fontSize: 28, fontWeight: 700, fontFamily: "JetBrains Mono", color: "var(--red)" }}>0</div>
            <div style={{ fontSize: 12, color: "var(--text3)" }}>False Negatives</div>
          </div>
          <div style={{ background: "rgba(16,185,129,0.2)", border: "1px solid rgba(16,185,129,0.4)",
            borderRadius: 8, padding: 20, textAlign: "center" }}>
            <div style={{ fontSize: 28, fontWeight: 700, fontFamily: "JetBrains Mono", color: "var(--green)" }}>417</div>
            <div style={{ fontSize: 12, color: "var(--text3)" }}>True Positives</div>
          </div>
        </div>
      </div>
    </div>
  );
}
