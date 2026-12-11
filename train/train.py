"""Train the used-car price model (Multiple Linear Regression).

TEMPLATE: your original training was done in Colab (Lab06.ipynb). This script
repeats the same idea so the project is reproducible. Adjust the column names
in the CONFIG block to match your own CSV.

Expected CSV (train/data/cars.csv):
    Model, Year, KM, CNG, Price_lakh
    Alto, 2018, 45000, 0, 21.5

Run from the project root:
    pip install -r train/requirements.txt
    python train/train.py
    python train/export_model.py
"""
from pathlib import Path

import joblib
import pandas as pd
from sklearn.linear_model import LinearRegression
from sklearn.metrics import r2_score
from sklearn.model_selection import train_test_split

# ---- CONFIG ---------------------------------------------------------
ROOT = Path(__file__).resolve().parent.parent
CSV = ROOT / "train" / "data" / "cars.csv"
OUT = ROOT / "model" / "car_price_model.pkl"
REFERENCE_YEAR = 2020
BASELINE = "Alto"
TARGET = "Price_lakh"
# ---------------------------------------------------------------------

df = pd.read_csv(CSV)
df["Age"] = REFERENCE_YEAR - df["Year"]
df["KM_k"] = df["KM"] / 1000

X = pd.get_dummies(df[["Age", "KM_k", "CNG", "Model"]], columns=["Model"], dtype=int)
X = X.drop(columns=[f"Model_{BASELINE}"])      # Alto becomes the baseline
y = df[TARGET]

X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
lr = LinearRegression().fit(X_train, y_train)
print("R2 on test set:", round(r2_score(y_test, lr.predict(X_test)), 3))

joblib.dump(
    {
        "model": lr,
        "feature_columns": list(X.columns),
        "age_reference_year": REFERENCE_YEAR,
        "target": TARGET,
        "baseline_model": BASELINE,
    },
    OUT,
)
print("Saved", OUT)
