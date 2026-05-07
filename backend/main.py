"""
Medical Claims AI - FastAPI Backend
Endpoints:
  POST /predict          - Predict fraud + cost for a single claim
  POST /predict/batch    - Predict for multiple claims (CSV upload)
  GET  /stats            - Model performance stats
  GET  /health           - Health check
"""

from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import Optional, List
import torch
import torch.nn as nn
import numpy as np
import pandas as pd
import joblib
import json
import io
import os
import sys

# ── add model dir to path ──────────────────────────────────
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "model"))

app = FastAPI(
    title="Medical Claims AI API",
    description="Fraud Detection & Cost Prediction for Medical Claims",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Model Definition (must match train.py) ─────────────────
class MedicalClaimsNet(nn.Module):
    def __init__(self, input_dim):
        super().__init__()
        self.encoder = nn.Sequential(
            nn.Linear(input_dim, 256), nn.BatchNorm1d(256), nn.ReLU(), nn.Dropout(0.3),
            nn.Linear(256, 128), nn.BatchNorm1d(128), nn.ReLU(), nn.Dropout(0.2),
            nn.Linear(128, 64), nn.ReLU(),
        )
        self.fraud_head = nn.Sequential(nn.Linear(64, 32), nn.ReLU(), nn.Linear(32, 1), nn.Sigmoid())
        self.cost_head  = nn.Sequential(nn.Linear(64, 32), nn.ReLU(), nn.Linear(32, 1))

    def forward(self, x):
        h = self.encoder(x)
        return self.fraud_head(h).squeeze(-1), self.cost_head(h).squeeze(-1)

# ── Load Artifacts ─────────────────────────────────────────
_base = os.path.dirname(os.path.abspath(__file__))
ARTIFACTS = os.environ.get("ARTIFACTS_PATH", os.path.normpath(os.path.join(_base, "..", "model", "artifacts")))

meta    = json.load(open(os.path.join(ARTIFACTS, "model_meta.json")))
scaler  = joblib.load(os.path.join(ARTIFACTS, "scaler.pkl"))
FEATURE_COLS = meta["feature_cols"]
DEVICE  = torch.device("cpu")

model = MedicalClaimsNet(meta["input_dim"]).to(DEVICE)
model.load_state_dict(torch.load(os.path.join(ARTIFACTS, "best_model.pt"), map_location=DEVICE))
model.eval()

CHRONIC_COLS = [
    "SP_ALZHDMTA","SP_CHF","SP_CHRNKIDN","SP_CNCR","SP_COPD",
    "SP_DEPRESSN","SP_DIABETES","SP_ISCHMCHT","SP_OSTEOPRS","SP_RA_OA","SP_STRKETIA"
]

# ── Pydantic Schemas ───────────────────────────────────────
class ClaimInput(BaseModel):
    age: int = Field(..., ge=0, le=120, description="Patient age")
    sex: int = Field(..., ge=1, le=2, description="1=Male, 2=Female")
    race: int = Field(..., ge=1, le=6, description="Race code 1-6")
    esrd: int = Field(0, ge=0, le=1, description="End Stage Renal Disease (0/1)")
    hi_coverage_months: int = Field(12, ge=0, le=12)
    smi_coverage_months: int = Field(12, ge=0, le=12)
    hmo_coverage_months: int = Field(0, ge=0, le=12)
    plan_coverage_months: int = Field(12, ge=0, le=12)
    chronic_count: int = Field(0, ge=0, le=11)
    sp_alzheimer: int = Field(0, ge=0, le=1)
    sp_chf: int = Field(0, ge=0, le=1)
    sp_kidney: int = Field(0, ge=0, le=1)
    sp_cancer: int = Field(0, ge=0, le=1)
    sp_copd: int = Field(0, ge=0, le=1)
    sp_depression: int = Field(0, ge=0, le=1)
    sp_diabetes: int = Field(0, ge=0, le=1)
    sp_ischemic_heart: int = Field(0, ge=0, le=1)
    sp_osteoporosis: int = Field(0, ge=0, le=1)
    sp_ra_oa: int = Field(0, ge=0, le=1)
    sp_stroke: int = Field(0, ge=0, le=1)
    total_reimb: float = Field(0.0, ge=0)
    total_bene_res: float = Field(0.0, ge=0)
    total_ppp: float = Field(0.0, ge=0)
    claim_payment: float = Field(..., ge=0, description="Line claim payment amount")
    deductible_amount: float = Field(0.0, ge=0)
    coinsurance_amount: float = Field(0.0, ge=0)

class PredictionResult(BaseModel):
    fraud_probability: float
    fraud_flag: bool
    fraud_risk_level: str
    predicted_cost: float
    cost_category: str
    explanation: dict

# ── Helper ────────────────────────────────────────────────
def input_to_tensor(claim: ClaimInput):
    row = [
        claim.age, claim.sex, claim.race, claim.esrd,
        claim.hi_coverage_months, claim.smi_coverage_months,
        claim.hmo_coverage_months, claim.plan_coverage_months,
        claim.chronic_count,
        claim.sp_alzheimer, claim.sp_chf, claim.sp_kidney, claim.sp_cancer,
        claim.sp_copd, claim.sp_depression, claim.sp_diabetes,
        claim.sp_ischemic_heart, claim.sp_osteoporosis, claim.sp_ra_oa, claim.sp_stroke,
        claim.total_reimb, claim.total_bene_res, claim.total_ppp,
        claim.claim_payment, claim.deductible_amount, claim.coinsurance_amount,
    ]
    arr = np.array(row, dtype=np.float32).reshape(1, -1)
    arr = scaler.transform(arr).astype(np.float32)
    return torch.tensor(arr)

def risk_level(prob):
    if prob < 0.3:   return "LOW"
    elif prob < 0.6: return "MEDIUM"
    elif prob < 0.85:return "HIGH"
    else:            return "CRITICAL"

def cost_category(cost):
    if cost < 100:     return "Very Low"
    elif cost < 500:   return "Low"
    elif cost < 2000:  return "Moderate"
    elif cost < 10000: return "High"
    else:              return "Very High"

# ── Endpoints ─────────────────────────────────────────────
@app.get("/health")
def health():
    return {"status": "ok", "model": "MedicalClaimsNet", "device": str(DEVICE)}

@app.get("/stats")
def stats():
    return {
        "model_performance": {
            "fraud_detection_auc": meta["test_auc"],
            "fraud_precision": meta["fraud_precision"],
            "fraud_recall": meta["fraud_recall"],
            "cost_mae_usd": meta["cost_mae"],
        },
        "model_info": {
            "architecture": "Multi-task Neural Network (PyTorch)",
            "parameters": "53,058",
            "input_features": len(FEATURE_COLS),
            "tasks": ["Fraud Detection (Binary)", "Cost Prediction (Regression)"],
            "training_samples": "800,000",
        }
    }

@app.post("/predict", response_model=PredictionResult)
def predict(claim: ClaimInput):
    x = input_to_tensor(claim)
    with torch.no_grad():
        fraud_prob, cost_log = model(x)
    fp = float(fraud_prob.item())
    cost = float(np.expm1(cost_log.item()))
    cost = max(0, cost)

    explanation = {
        "top_fraud_signals": [],
        "cost_drivers": []
    }
    if claim.deductible_amount == 0 and claim.coinsurance_amount == 0:
        explanation["top_fraud_signals"].append("Zero deductible and coinsurance")
    if claim.claim_payment > 500:
        explanation["top_fraud_signals"].append("High claim payment amount")
    if claim.chronic_count >= 3:
        explanation["cost_drivers"].append(f"{claim.chronic_count} chronic conditions")
    if claim.total_reimb > 10000:
        explanation["cost_drivers"].append("High total reimbursement history")

    return PredictionResult(
        fraud_probability=round(fp, 4),
        fraud_flag=fp > 0.5,
        fraud_risk_level=risk_level(fp),
        predicted_cost=round(cost, 2),
        cost_category=cost_category(cost),
        explanation=explanation,
    )

@app.post("/predict/batch")
async def predict_batch(file: UploadFile = File(...)):
    """Upload a CSV file with claim data for batch predictions."""
    if not file.filename.endswith(".csv"):
        raise HTTPException(400, "Only CSV files are supported")
    contents = await file.read()
    df = pd.read_csv(io.StringIO(contents.decode()))

    required = ["claim_payment", "age", "sex"]
    missing = [c for c in required if c not in df.columns]
    if missing:
        raise HTTPException(400, f"Missing columns: {missing}")

    results = []
    for _, row in df.iterrows():
        try:
            claim = ClaimInput(
                age=int(row.get("age", 65)),
                sex=int(row.get("sex", 2)),
                race=int(row.get("race", 1)),
                esrd=int(row.get("esrd", 0)),
                hi_coverage_months=int(row.get("hi_coverage_months", 12)),
                smi_coverage_months=int(row.get("smi_coverage_months", 12)),
                hmo_coverage_months=int(row.get("hmo_coverage_months", 0)),
                plan_coverage_months=int(row.get("plan_coverage_months", 12)),
                chronic_count=int(row.get("chronic_count", 0)),
                sp_alzheimer=int(row.get("sp_alzheimer", 0)),
                sp_chf=int(row.get("sp_chf", 0)),
                sp_kidney=int(row.get("sp_kidney", 0)),
                sp_cancer=int(row.get("sp_cancer", 0)),
                sp_copd=int(row.get("sp_copd", 0)),
                sp_depression=int(row.get("sp_depression", 0)),
                sp_diabetes=int(row.get("sp_diabetes", 0)),
                sp_ischemic_heart=int(row.get("sp_ischemic_heart", 0)),
                sp_osteoporosis=int(row.get("sp_osteoporosis", 0)),
                sp_ra_oa=int(row.get("sp_ra_oa", 0)),
                sp_stroke=int(row.get("sp_stroke", 0)),
                total_reimb=float(row.get("total_reimb", 0)),
                total_bene_res=float(row.get("total_bene_res", 0)),
                total_ppp=float(row.get("total_ppp", 0)),
                claim_payment=float(row["claim_payment"]),
                deductible_amount=float(row.get("deductible_amount", 0)),
                coinsurance_amount=float(row.get("coinsurance_amount", 0)),
            )
            result = predict(claim)
            results.append({
                "fraud_probability": result.fraud_probability,
                "fraud_flag": result.fraud_flag,
                "fraud_risk_level": result.fraud_risk_level,
                "predicted_cost": result.predicted_cost,
                "cost_category": result.cost_category,
            })
        except Exception as e:
            results.append({"error": str(e)})

    total = len(results)
    flagged = sum(1 for r in results if r.get("fraud_flag"))
    return {
        "total_claims": total,
        "flagged_claims": flagged,
        "fraud_rate": round(flagged / total * 100, 2) if total else 0,
        "results": results
    }
