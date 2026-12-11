from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from backend.predictor import predictor
from backend.schemas import CarInput, PredictionOut

FRONTEND = Path(__file__).resolve().parent.parent / "frontend"

app = FastAPI(title="Used Car Price Predictor")


# ---------- API ----------
@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/models")
def models():
    return {"models": predictor.models}


@app.post("/api/predict", response_model=PredictionOut)
def predict(car: CarInput):
    if car.model not in predictor.models:
        raise HTTPException(status_code=422, detail=f"Unknown model '{car.model}'")
    raw = predictor.predict(car.model, car.age, car.km, car.cng)
    shown = max(raw, 0)
    return {
        "price_lakh": round(shown, 2),
        "price_pkr": int(round(shown * 100_000)),
        "below_zero": raw < 0,
        "raw_lakh": round(raw, 4),
        "intercept": predictor.intercept,
        "features": predictor.feature_rows(car.model, car.age, car.km, car.cng),
        "waterfall": predictor.waterfall(car.model, car.age, car.km, car.cng),
        "trends": predictor.trends(car.age, car.km, car.cng),
        "compare": predictor.compare(car.age, car.km, car.cng),
    }


# ---------- Frontend ----------
app.mount("/static", StaticFiles(directory=FRONTEND), name="static")


@app.get("/", include_in_schema=False)
def home():
    return FileResponse(FRONTEND / "index.html")
