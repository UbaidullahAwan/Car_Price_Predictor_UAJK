"""Loads model/model.json and turns inputs into a price. No scikit-learn needed."""
from __future__ import annotations

import json
from pathlib import Path

MODEL_PATH = Path(__file__).resolve().parent.parent / "model" / "model.json"

LABELS = {
    "Age": "Car age (years)",
    "KM_k": "Mileage (thousand km)",
    "CNG": "CNG kit (1 = yes)",
}
AGE_RANGE = list(range(0, 21))                 # 0..20 years
KM_RANGE = list(range(0, 300_001, 10_000))     # 0..300,000 km


class Predictor:
    def __init__(self, path: Path = MODEL_PATH):
        data = json.loads(path.read_text())
        self.intercept = data["intercept"]
        self.coef = data["coefficients"]
        self.baseline = data["baseline_model"]
        self.models = [self.baseline] + sorted(
            c[len("Model_"):] for c in self.coef if c.startswith("Model_")
        )

    # ---- core maths ----
    def model_effect(self, model: str) -> float:
        return 0.0 if model == self.baseline else self.coef[f"Model_{model}"]

    def predict(self, model: str, age: float, km: float, cng: bool) -> float:
        """Raw predicted price in lakh PKR (can go below zero for extreme inputs)."""
        return (
            self.intercept
            + self.coef["Age"] * age
            + self.coef["KM_k"] * (km / 1000)
            + self.coef["CNG"] * (1 if cng else 0)
            + self.model_effect(model)
        )

    def shown(self, model: str, age: float, km: float, cng: bool) -> float:
        return round(max(self.predict(model, age, km, cng), 0), 2)

    # ---- explanation helpers ----
    def feature_rows(self, model: str, age: float, km: float, cng: bool):
        values = {"Age": age, "KM_k": km / 1000, "CNG": 1.0 if cng else 0.0}
        for name in self.coef:
            if name.startswith("Model_"):
                values[name] = 1.0 if name[len("Model_"):] == model else 0.0
        rows = []
        for name, coef in self.coef.items():
            label = LABELS.get(name) or "Car model: " + name[len("Model_"):]
            rows.append(
                {
                    "feature": name,
                    "label": label,
                    "value": round(values[name], 3),
                    "coef": coef,
                    "contribution": round(values[name] * coef, 4),
                }
            )
        return rows

    def waterfall(self, model: str, age: float, km: float, cng: bool):
        return [
            {"label": "Base price", "value": self.intercept},
            {"label": "Model: " + model, "value": self.model_effect(model)},
            {"label": "Age", "value": self.coef["Age"] * age},
            {"label": "Mileage", "value": self.coef["KM_k"] * km / 1000},
            {"label": "CNG kit", "value": self.coef["CNG"] * (1 if cng else 0)},
        ]

    def trends(self, age: float, km: float, cng: bool):
        return {
            "age": {
                "x": AGE_RANGE,
                "series": {m: [self.shown(m, a, km, cng) for a in AGE_RANGE] for m in self.models},
            },
            "km": {
                "x": KM_RANGE,
                "series": {m: [self.shown(m, age, k, cng) for k in KM_RANGE] for m in self.models},
            },
        }

    def compare(self, age: float, km: float, cng: bool):
        return {m: self.shown(m, age, km, cng) for m in self.models}


predictor = Predictor()
