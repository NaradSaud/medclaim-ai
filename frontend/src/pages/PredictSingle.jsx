import { useState } from "react";
import { predictClaim } from "../hooks/useApi";

const INITIAL = {
  age: 65, sex: 2, race: 1, esrd: 0,
  hi_coverage_months: 12, smi_coverage_months: 12,
  hmo_coverage_months: 0, plan_coverage_months: 12,
  chronic_count: 2,
  sp_alzheimer: 0, sp_chf: 1, sp_kidney: 0, sp_cancer: 0,
  sp_copd: 0, sp_depression: 1, sp_diabetes: 0,
  sp_ischemic_heart: 0, sp_osteoporosis: 0, sp_ra_oa: 0, sp_stroke: 0,
  total_reimb: 3500, total_bene_res: 800, total_ppp: 0,
  claim_payment: 190, deductible_amount: 0, coinsurance_amount: 60,
};

const CHRONIC_FIELDS = [
  { key: "sp_alzheimer",     label: "Alzheimer's" },
  { key: "sp_chf",           label: "Heart Failure" },
  { key: "sp_kidney",        label: "Kidney Disease" },
  { key: "sp_cancer",        label: "Cancer" },
  { key: "sp_copd",          label: "COPD" },
  { key: "sp_depression",    label: "Depression" },
  { key: "sp_diabetes",      label: "Diabetes" },
  { key: "sp_ischemic_heart",label: "Ischemic Heart" },
  { key: "sp_osteoporosis",  label: "Osteoporosis" },
  { key: "sp_ra_oa",         label: "Arthritis (RA/OA)" },
  { key: "sp_stroke",        label: "Stroke / TIA" },
];

export default function PredictSingle() {
  const [form, setForm]     = useState(INITIAL);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError]   = useState("");

  const set = (k, v) => {
    setForm(f => {
      const updated = { ...f, [k]: v };
      // Auto-update chronic count
      const count = CHRONIC_FIELDS.filter(cf => updated[cf.key] === 1).length;
      return { ...updated, chronic_count: count };
    });
  };

  const submit = async () => {
    setLoading(true); setError(""); setResult(null);
    try {
      const res = await predictClaim(form);
      setResult(res);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const reset = () => { setForm(INITIAL); setResult(null); setError(""); };

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Predict Single Claim</h1>
        <p className="page-sub">Enter patient & claim details to get instant fraud detection and cost prediction</p>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: result ? "1fr 420px" : "1fr", gap: 24 }}>

        {/* FORM */}
        <div className="card">

          {/* Demographics */}
          <div className="form-section">
            <div className="form-section-title">Patient Demographics</div>
            <div className="form-grid">
              <div className="form-group">
                <label>Age</label>
                <input type="number" min="0" max="120" value={form.age}
                  onChange={e => set("age", +e.target.value)} />
              </div>
              <div className="form-group">
                <label>Sex</label>
                <select value={form.sex} onChange={e => set("sex", +e.target.value)}>
                  <option value={1}>Male</option>
                  <option value={2}>Female</option>
                </select>
              </div>
              <div className="form-group">
                <label>Race Code</label>
                <select value={form.race} onChange={e => set("race", +e.target.value)}>
                  <option value={1}>White (1)</option>
                  <option value={2}>Black (2)</option>
                  <option value={3}>Others (3)</option>
                  <option value={4}>Asian (4)</option>
                  <option value={5}>Hispanic (5)</option>
                  <option value={6}>North American Native (6)</option>
                </select>
              </div>
              <div className="form-group">
                <label>ESRD (End-Stage Renal)</label>
                <div className="toggle-group">
                  {[["No", 0], ["Yes", 1]].map(([l, v]) => (
                    <button key={v} className={`toggle-btn ${form.esrd === v ? "active" : ""}`}
                      onClick={() => set("esrd", v)}>{l}</button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Coverage */}
          <div className="form-section">
            <div className="form-section-title">Coverage Months (0–12)</div>
            <div className="form-grid">
              {[
                ["hi_coverage_months",   "Hospital Insurance"],
                ["smi_coverage_months",  "Supplementary Medical"],
                ["hmo_coverage_months",  "HMO Coverage"],
                ["plan_coverage_months", "Plan Coverage"],
              ].map(([k, label]) => (
                <div className="form-group" key={k}>
                  <label>{label}</label>
                  <input type="number" min="0" max="12" value={form[k]}
                    onChange={e => set(k, +e.target.value)} />
                </div>
              ))}
            </div>
          </div>

          {/* Chronic Conditions */}
          <div className="form-section">
            <div className="form-section-title">
              Chronic Conditions
              <span className="tag">{form.chronic_count} active</span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
              {CHRONIC_FIELDS.map(({ key, label }) => (
                <button key={key}
                  className={`toggle-btn ${form[key] === 1 ? "active" : ""}`}
                  style={{ fontSize: 12, padding: "7px 8px" }}
                  onClick={() => set(key, form[key] === 1 ? 0 : 1)}>
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Financial */}
          <div className="form-section">
            <div className="form-section-title">Financial History ($)</div>
            <div className="form-grid">
              <div className="form-group">
                <label>Total Reimbursement</label>
                <input type="number" min="0" value={form.total_reimb}
                  onChange={e => set("total_reimb", +e.target.value)} />
              </div>
              <div className="form-group">
                <label>Beneficiary Responsibility</label>
                <input type="number" min="0" value={form.total_bene_res}
                  onChange={e => set("total_bene_res", +e.target.value)} />
              </div>
              <div className="form-group">
                <label>PPP Payment</label>
                <input type="number" min="0" value={form.total_ppp}
                  onChange={e => set("total_ppp", +e.target.value)} />
              </div>
            </div>
          </div>

          {/* Claim Details */}
          <div className="form-section">
            <div className="form-section-title">Claim Line Details ($)</div>
            <div className="form-grid">
              <div className="form-group">
                <label>Claim Payment Amount ★</label>
                <input type="number" min="0" value={form.claim_payment}
                  onChange={e => set("claim_payment", +e.target.value)} />
              </div>
              <div className="form-group">
                <label>Deductible Amount</label>
                <input type="number" min="0" value={form.deductible_amount}
                  onChange={e => set("deductible_amount", +e.target.value)} />
              </div>
              <div className="form-group">
                <label>Coinsurance Amount</label>
                <input type="number" min="0" value={form.coinsurance_amount}
                  onChange={e => set("coinsurance_amount", +e.target.value)} />
              </div>
            </div>
          </div>

          {error && <div className="alert alert-error">{error}</div>}

          <div style={{ display: "flex", gap: 12 }}>
            <button className="btn btn-primary" onClick={submit} disabled={loading}>
              {loading ? "Analysing…" : "◈ Run Prediction"}
            </button>
            <button className="btn btn-outline" onClick={reset}>Reset</button>
          </div>
        </div>

        {/* RESULT */}
        {loading && (
          <div className="card">
            <div className="loading-wrap">
              <div className="spinner" />
              <div>Running PyTorch inference…</div>
            </div>
          </div>
        )}

        {result && !loading && (
          <div className="result-panel">
            <div className="result-header">
              <span className="result-title">Prediction Result</span>
              <span className={`risk-badge risk-${result.fraud_risk_level}`}>
                {result.fraud_risk_level} RISK
              </span>
            </div>

            <div className="result-grid">
              {/* Fraud */}
              <div className="result-block">
                <div className="result-block-label">Fraud Probability</div>
                <div className={`result-block-value ${result.fraud_flag ? "fraud" : "safe"}`}>
                  {(result.fraud_probability * 100).toFixed(1)}%
                </div>
                <div className="prob-bar-wrap" style={{ marginTop: 8 }}>
                  <div className={`prob-bar ${result.fraud_flag ? "fraud" : "safe"}`}
                    style={{ width: `${result.fraud_probability * 100}%` }} />
                </div>
                <div style={{ marginTop: 8, fontSize: 12, color: result.fraud_flag ? "var(--red)" : "var(--green)", fontWeight: 600 }}>
                  {result.fraud_flag ? "⚠ SUSPICIOUS — Review Required" : "✓ Claim appears legitimate"}
                </div>
              </div>

              {/* Cost */}
              <div className="result-block">
                <div className="result-block-label">Predicted Cost</div>
                <div className="result-block-value cost">
                  ${result.predicted_cost.toLocaleString()}
                </div>
                <div style={{ marginTop: 8 }}>
                  <span className="tag">{result.cost_category}</span>
                </div>
              </div>
            </div>

            {/* Explanation */}
            {(result.explanation.top_fraud_signals?.length > 0 ||
              result.explanation.cost_drivers?.length > 0) && (
              <div>
                <div className="divider" />
                {result.explanation.top_fraud_signals?.length > 0 && (
                  <div style={{ marginBottom: 12 }}>
                    <div style={{ fontSize: 12, color: "var(--red)", fontWeight: 600,
                      textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8 }}>
                      Fraud Signals Detected
                    </div>
                    <ul className="explanation-list">
                      {result.explanation.top_fraud_signals.map((s, i) => (
                        <li key={i} className="explanation-item"
                          style={{ color: "var(--red)" }}>{s}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {result.explanation.cost_drivers?.length > 0 && (
                  <div>
                    <div style={{ fontSize: 12, color: "var(--accent2)", fontWeight: 600,
                      textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8 }}>
                      Cost Drivers
                    </div>
                    <ul className="explanation-list">
                      {result.explanation.cost_drivers.map((s, i) => (
                        <li key={i} className="explanation-item">{s}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            <div className="divider" />
            <div style={{ fontSize: 12, color: "var(--text3)" }}>
              Model: MedicalClaimsNet (PyTorch) · Multi-task Neural Network
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
