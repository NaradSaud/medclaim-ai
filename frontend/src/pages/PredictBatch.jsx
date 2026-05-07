import { useState, useRef } from "react";
import { predictBatch } from "../hooks/useApi";

const SAMPLE_CSV = `age,sex,race,claim_payment,deductible_amount,coinsurance_amount,total_reimb,chronic_count
65,2,1,190,0,60,3500,2
72,1,1,850,0,0,12000,4
58,2,2,45,20,10,800,1
80,1,1,1200,0,0,25000,6
67,2,1,220,40,30,4200,3
`;

export default function PredictBatch() {
  const [file, setFile]       = useState(null);
  const [drag, setDrag]       = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult]   = useState(null);
  const [error, setError]     = useState("");
  const fileRef = useRef();

  const handleFile = (f) => {
    if (!f || !f.name.endsWith(".csv")) {
      setError("Please upload a CSV file"); return;
    }
    setFile(f); setError(""); setResult(null);
  };

  const run = async () => {
    if (!file) { setError("No file selected"); return; }
    setLoading(true); setError(""); setResult(null);
    try {
      const r = await predictBatch(file);
      setResult(r);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const downloadSample = () => {
    const blob = new Blob([SAMPLE_CSV], { type: "text/csv" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href = url; a.download = "sample_claims.csv"; a.click();
  };

  const riskColor = { LOW: "var(--green)", MEDIUM: "var(--orange)", HIGH: "var(--red)", CRITICAL: "var(--purple)" };

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Batch Claims Analysis</h1>
        <p className="page-sub">Upload a CSV to analyse multiple claims at once</p>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: result ? "380px 1fr" : "1fr", gap: 24, alignItems: "start" }}>

        {/* Upload Panel */}
        <div>
          <div className="card" style={{ marginBottom: 16 }}>
            <div className="card-title">Upload Claims CSV</div>

            <div
              className={`upload-zone ${drag ? "drag" : ""}`}
              onClick={() => fileRef.current.click()}
              onDragOver={e => { e.preventDefault(); setDrag(true); }}
              onDragLeave={() => setDrag(false)}
              onDrop={e => { e.preventDefault(); setDrag(false); handleFile(e.dataTransfer.files[0]); }}
            >
              <div className="upload-icon">📋</div>
              {file ? (
                <>
                  <div className="upload-text" style={{ color: "var(--green)" }}>✓ {file.name}</div>
                  <div className="upload-sub">{(file.size / 1024).toFixed(1)} KB · Click to change</div>
                </>
              ) : (
                <>
                  <div className="upload-text">Drop CSV here or click to browse</div>
                  <div className="upload-sub">Supports .csv files only</div>
                </>
              )}
              <input ref={fileRef} type="file" accept=".csv" style={{ display: "none" }}
                onChange={e => handleFile(e.target.files[0])} />
            </div>

            {error && <div className="alert alert-error" style={{ marginTop: 12 }}>{error}</div>}

            <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
              <button className="btn btn-primary" onClick={run} disabled={!file || loading} style={{ flex: 1 }}>
                {loading ? "Processing…" : "▦ Analyse Batch"}
              </button>
            </div>
          </div>

          <div className="card">
            <div className="card-title">Required CSV Columns</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {[
                { col: "claim_payment",      req: true,  desc: "Line claim amount" },
                { col: "age",                req: true,  desc: "Patient age" },
                { col: "sex",                req: true,  desc: "1=Male, 2=Female" },
                { col: "race",               req: false, desc: "Race code 1-6" },
                { col: "deductible_amount",  req: false, desc: "Deductible paid" },
                { col: "coinsurance_amount", req: false, desc: "Coinsurance paid" },
                { col: "total_reimb",        req: false, desc: "Total reimbursement" },
                { col: "chronic_count",      req: false, desc: "Number of conditions" },
              ].map(c => (
                <div key={c.col} style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 12 }}>
                  <span className="mono" style={{ color: "var(--accent2)", width: 160 }}>{c.col}</span>
                  {c.req
                    ? <span style={{ color: "var(--red)", fontWeight: 700 }}>required</span>
                    : <span style={{ color: "var(--text3)" }}>optional</span>}
                </div>
              ))}
            </div>
            <button className="btn btn-outline" style={{ marginTop: 16, fontSize: 12, width: "100%" }}
              onClick={downloadSample}>⬇ Download Sample CSV</button>
          </div>
        </div>

        {/* Results */}
        {loading && (
          <div className="card">
            <div className="loading-wrap">
              <div className="spinner" />
              <div>Running batch inference…</div>
              <div style={{ fontSize: 12, color: "var(--text3)" }}>Processing {file?.name}</div>
            </div>
          </div>
        )}

        {result && !loading && (
          <div>
            {/* Summary KPIs */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16, marginBottom: 20 }}>
              <div className="stat-card blue">
                <div className="stat-label">Total Claims</div>
                <div className="stat-value blue">{result.total_claims}</div>
              </div>
              <div className="stat-card red">
                <div className="stat-label">Flagged Suspicious</div>
                <div className="stat-value red">{result.flagged_claims}</div>
              </div>
              <div className={`stat-card ${result.fraud_rate > 10 ? "red" : "green"}`}>
                <div className="stat-label">Fraud Rate</div>
                <div className={`stat-value ${result.fraud_rate > 10 ? "red" : "green"}`}>
                  {result.fraud_rate}%
                </div>
              </div>
            </div>

            {/* Risk distribution */}
            <div className="card" style={{ marginBottom: 16 }}>
              <div className="card-title">Risk Distribution</div>
              {(() => {
                const counts = { LOW: 0, MEDIUM: 0, HIGH: 0, CRITICAL: 0 };
                result.results.forEach(r => { if (r.fraud_risk_level) counts[r.fraud_risk_level]++; });
                const total = result.total_claims;
                return Object.entries(counts).map(([lvl, cnt]) => (
                  <div className="metric-row" key={lvl}>
                    <span className={`metric-label risk-badge risk-${lvl}`} style={{ width: "auto", padding: "2px 10px" }}>{lvl}</span>
                    <div className="metric-bar-bg">
                      <div className="metric-bar-fill"
                        style={{ width: `${(cnt/total)*100}%`, background: riskColor[lvl] }} />
                    </div>
                    <span className="metric-val">{cnt}</span>
                  </div>
                ));
              })()}
            </div>

            {/* Table */}
            <div className="card">
              <div className="card-title">Claim Results</div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Fraud Prob</th>
                      <th>Risk Level</th>
                      <th>Fraud Flag</th>
                      <th>Predicted Cost</th>
                      <th>Cost Category</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.results.map((r, i) => (
                      <tr key={i}>
                        <td className="mono text-muted">{i + 1}</td>
                        <td className="mono" style={{ color: r.fraud_flag ? "var(--red)" : "var(--green)" }}>
                          {r.error ? "—" : `${(r.fraud_probability * 100).toFixed(1)}%`}
                        </td>
                        <td>
                          {r.fraud_risk_level
                            ? <span className={`risk-badge risk-${r.fraud_risk_level}`}>{r.fraud_risk_level}</span>
                            : <span className="text-muted">—</span>}
                        </td>
                        <td>
                          {r.error ? <span className="text-muted">Error</span>
                            : r.fraud_flag
                              ? <span style={{ color: "var(--red)", fontWeight: 700 }}>⚠ YES</span>
                              : <span style={{ color: "var(--green)", fontWeight: 700 }}>✓ NO</span>}
                        </td>
                        <td className="mono text-blue">${r.predicted_cost?.toLocaleString() ?? "—"}</td>
                        <td>{r.cost_category ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
