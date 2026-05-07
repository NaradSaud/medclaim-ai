"""
Medical Claims - PyTorch Model Training
Tasks:
  1. Fraud Detection (binary classification) - is a claim suspicious?
  2. Total Cost Prediction (regression)
"""

import pandas as pd
import numpy as np
import torch
import torch.nn as nn
from torch.utils.data import DataLoader, TensorDataset
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import classification_report, roc_auc_score, mean_absolute_error
import joblib
import json
import os

DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")
print(f"Using device: {DEVICE}")

# ─────────────────────────────────────────
# 1. LOAD & PREPROCESS
# ─────────────────────────────────────────
print("Loading data...")
df = pd.read_csv("/mnt/user-data/uploads/MedicalClaimsSynthetic1M.csv")
print(f"Loaded {len(df):,} rows")

# Compute age from birth date
current_year = 2009  # dataset era
df["BIRTH_YEAR"] = df["BENE_BIRTH_DT"].astype(str).str[:4].astype(int)
df["AGE"] = current_year - df["BIRTH_YEAR"]

# Total reimbursements
df["TOTAL_REIMB"] = df["MEDREIMB_IP"] + df["MEDREIMB_OP"] + df["MEDREIMB_CAR"]
df["TOTAL_BENE_RES"] = df["BENRES_IP"] + df["BENRES_OP"] + df["BENRES_CAR"]
df["TOTAL_PPP"] = df["PPPYMT_IP"] + df["PPPYMT_OP"] + df["PPPYMT_CAR"]
df["TOTAL_PAYMENT"] = df["LINE_NCH_PMT_AMT_1"]

# Fraud label: claims with unusually high payment relative to coinsurance/deductible
# (heuristic for synthetic data — in real data you'd have a label column)
payment_threshold = df["LINE_NCH_PMT_AMT_1"].quantile(0.95)
zero_deductible = df["LINE_BENE_PTB_DDCTBL_AMT_1"] == 0
zero_coinsurance = df["LINE_COINSRNC_AMT_1"] == 0
high_payment = df["LINE_NCH_PMT_AMT_1"] > payment_threshold
df["FRAUD_LABEL"] = ((high_payment) & (zero_deductible) & (zero_coinsurance)).astype(int)

print(f"Fraud cases: {df['FRAUD_LABEL'].sum():,} / {len(df):,} ({df['FRAUD_LABEL'].mean()*100:.2f}%)")

# Chronic condition count
chronic_cols = ["SP_ALZHDMTA","SP_CHF","SP_CHRNKIDN","SP_CNCR","SP_COPD",
                "SP_DEPRESSN","SP_DIABETES","SP_ISCHMCHT","SP_OSTEOPRS","SP_RA_OA","SP_STRKETIA"]
# In dataset: 1=Yes, 2=No
for c in chronic_cols:
    df[c] = (df[c] == 1).astype(int)
df["CHRONIC_COUNT"] = df[chronic_cols].sum(axis=1)

# ESRD indicator
df["ESRD"] = (df["BENE_ESRD_IND"] == "Y").astype(int)

# Coverage months
coverage_cols = ["BENE_HI_CVRAGE_TOT_MONS","BENE_SMI_CVRAGE_TOT_MONS",
                 "BENE_HMO_CVRAGE_TOT_MONS","PLAN_CVRG_MOS_NUM"]

FEATURE_COLS = [
    "AGE", "BENE_SEX_IDENT_CD", "BENE_RACE_CD", "ESRD",
    "BENE_HI_CVRAGE_TOT_MONS","BENE_SMI_CVRAGE_TOT_MONS",
    "BENE_HMO_CVRAGE_TOT_MONS","PLAN_CVRG_MOS_NUM",
    "CHRONIC_COUNT",
] + chronic_cols + [
    "TOTAL_REIMB","TOTAL_BENE_RES","TOTAL_PPP",
    "LINE_NCH_PMT_AMT_1","LINE_BENE_PTB_DDCTBL_AMT_1","LINE_COINSRNC_AMT_1",
]

df_clean = df[FEATURE_COLS + ["FRAUD_LABEL","TOTAL_PAYMENT"]].dropna()
print(f"Clean rows: {len(df_clean):,}")

X = df_clean[FEATURE_COLS].values.astype(np.float32)
y_fraud = df_clean["FRAUD_LABEL"].values.astype(np.float32)
y_cost  = df_clean["TOTAL_PAYMENT"].values.astype(np.float32)

# Save feature names
os.makedirs("artifacts", exist_ok=True)
with open("artifacts/feature_cols.json", "w") as f:
    json.dump(FEATURE_COLS, f)

# Scale
scaler = StandardScaler()
X_scaled = scaler.fit_transform(X).astype(np.float32)
joblib.dump(scaler, "artifacts/scaler.pkl")

# Log-scale cost for regression
y_cost_log = np.log1p(y_cost)

# Train/val/test split
X_tr, X_tmp, yf_tr, yf_tmp, yc_tr, yc_tmp = train_test_split(
    X_scaled, y_fraud, y_cost_log, test_size=0.2, random_state=42, stratify=y_fraud)
X_val, X_test, yf_val, yf_test, yc_val, yc_test = train_test_split(
    X_tmp, yf_tmp, yc_tmp, test_size=0.5, random_state=42)

print(f"Train: {len(X_tr):,} | Val: {len(X_val):,} | Test: {len(X_test):,}")

def make_loader(X, yf, yc, batch=2048, shuffle=True):
    ds = TensorDataset(
        torch.tensor(X), torch.tensor(yf), torch.tensor(yc))
    return DataLoader(ds, batch_size=batch, shuffle=shuffle)

tr_loader = make_loader(X_tr, yf_tr, yc_tr)
val_loader = make_loader(X_val, yf_val, yc_val, shuffle=False)

# ─────────────────────────────────────────
# 2. MODEL DEFINITION
# ─────────────────────────────────────────
class MedicalClaimsNet(nn.Module):
    """
    Multi-task network:
      - Shared encoder
      - Fraud detection head (binary)
      - Cost prediction head (regression)
    """
    def __init__(self, input_dim):
        super().__init__()
        self.encoder = nn.Sequential(
            nn.Linear(input_dim, 256),
            nn.BatchNorm1d(256),
            nn.ReLU(),
            nn.Dropout(0.3),
            nn.Linear(256, 128),
            nn.BatchNorm1d(128),
            nn.ReLU(),
            nn.Dropout(0.2),
            nn.Linear(128, 64),
            nn.ReLU(),
        )
        self.fraud_head = nn.Sequential(
            nn.Linear(64, 32),
            nn.ReLU(),
            nn.Linear(32, 1),
            nn.Sigmoid()
        )
        self.cost_head = nn.Sequential(
            nn.Linear(64, 32),
            nn.ReLU(),
            nn.Linear(32, 1)
        )

    def forward(self, x):
        h = self.encoder(x)
        fraud_prob = self.fraud_head(h).squeeze(-1)
        cost_pred  = self.cost_head(h).squeeze(-1)
        return fraud_prob, cost_pred

INPUT_DIM = X_scaled.shape[1]
model = MedicalClaimsNet(INPUT_DIM).to(DEVICE)
print(f"\nModel parameters: {sum(p.numel() for p in model.parameters()):,}")

# ─────────────────────────────────────────
# 3. TRAINING
# ─────────────────────────────────────────
# Class weights for imbalanced fraud labels
pos_weight = torch.tensor([(y_fraud == 0).sum() / max((y_fraud == 1).sum(), 1)]).to(DEVICE)
fraud_criterion = nn.BCELoss()
cost_criterion  = nn.MSELoss()
optimizer = torch.optim.AdamW(model.parameters(), lr=1e-3, weight_decay=1e-4)
scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=15)

EPOCHS = 15
best_val_loss = float("inf")
history = {"train_loss": [], "val_loss": [], "train_fraud_auc": [], "val_fraud_auc": []}

print("\nTraining...")
for epoch in range(EPOCHS):
    model.train()
    tr_loss = 0
    for Xb, yf_b, yc_b in tr_loader:
        Xb, yf_b, yc_b = Xb.to(DEVICE), yf_b.to(DEVICE), yc_b.to(DEVICE)
        optimizer.zero_grad()
        fp, cp = model(Xb)
        loss = fraud_criterion(fp, yf_b) + 0.3 * cost_criterion(cp, yc_b)
        loss.backward()
        optimizer.step()
        tr_loss += loss.item()
    scheduler.step()

    # Validation
    model.eval()
    val_loss = 0
    all_fp, all_yf = [], []
    with torch.no_grad():
        for Xb, yf_b, yc_b in val_loader:
            Xb, yf_b, yc_b = Xb.to(DEVICE), yf_b.to(DEVICE), yc_b.to(DEVICE)
            fp, cp = model(Xb)
            loss = fraud_criterion(fp, yf_b) + 0.3 * cost_criterion(cp, yc_b)
            val_loss += loss.item()
            all_fp.extend(fp.cpu().numpy())
            all_yf.extend(yf_b.cpu().numpy())

    tr_loss /= len(tr_loader)
    val_loss /= len(val_loader)
    try:
        auc = roc_auc_score(all_yf, all_fp)
    except:
        auc = 0.5

    history["train_loss"].append(tr_loss)
    history["val_loss"].append(val_loss)
    history["val_fraud_auc"].append(auc)

    if val_loss < best_val_loss:
        best_val_loss = val_loss
        torch.save(model.state_dict(), "artifacts/best_model.pt")

    print(f"Epoch {epoch+1:02d}/{EPOCHS} | Train Loss: {tr_loss:.4f} | Val Loss: {val_loss:.4f} | Val AUC: {auc:.4f}")

# ─────────────────────────────────────────
# 4. EVALUATION
# ─────────────────────────────────────────
print("\nEvaluating on test set...")
model.load_state_dict(torch.load("artifacts/best_model.pt", map_location=DEVICE))
model.eval()

X_test_t = torch.tensor(X_test).to(DEVICE)
with torch.no_grad():
    fp_test, cp_test = model(X_test_t)

fp_np = fp_test.cpu().numpy()
cp_np = cp_test.cpu().numpy()

# Fraud
auc_test = roc_auc_score(yf_test, fp_np)
preds_binary = (fp_np > 0.5).astype(int)
report = classification_report(yf_test, preds_binary, output_dict=True)
print(f"Test AUC: {auc_test:.4f}")
print(classification_report(yf_test, preds_binary))

# Cost
mae = mean_absolute_error(np.expm1(yc_test), np.expm1(cp_np))
print(f"Cost MAE (original scale): ${mae:.2f}")

# Save metadata
meta = {
    "input_dim": INPUT_DIM,
    "feature_cols": FEATURE_COLS,
    "test_auc": round(auc_test, 4),
    "cost_mae": round(float(mae), 2),
    "fraud_precision": round(report["1"]["precision"], 4),
    "fraud_recall": round(report["1"]["recall"], 4),
    "history": history
}
with open("artifacts/model_meta.json", "w") as f:
    json.dump(meta, f, indent=2)

print("\n✅ Training complete. Artifacts saved to artifacts/")
