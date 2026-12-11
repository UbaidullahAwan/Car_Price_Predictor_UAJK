"""Convert model/car_price_model.pkl -> model/model.json

Why: the web app only needs the intercept and coefficients of the linear
regression. Exporting them to JSON means the deployed app does NOT need
scikit-learn (keeps the Vercel bundle tiny and avoids version problems).

Run from the project root:
    pip install -r train/requirements.txt
    python train/export_model.py
"""
import json
from pathlib import Path

import joblib

ROOT = Path(__file__).resolve().parent.parent
PKL = ROOT / "model" / "car_price_model.pkl"
OUT = ROOT / "model" / "model.json"

bundle = joblib.load(PKL)
lr = bundle["model"]
columns = list(bundle["feature_columns"])

data = {
    "target": bundle["target"],                      # Price_lakh
    "age_reference_year": bundle["age_reference_year"],
    "baseline_model": bundle["baseline_model"],      # Alto (all model flags = 0)
    "intercept": float(lr.intercept_),
    "coefficients": {c: float(w) for c, w in zip(columns, lr.coef_)},
}

OUT.write_text(json.dumps(data, indent=2))
print(f"Saved {OUT.relative_to(ROOT)}")
