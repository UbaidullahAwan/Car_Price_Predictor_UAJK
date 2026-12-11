import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from fastapi.testclient import TestClient  # noqa: E402

from index import app  # noqa: E402

client = TestClient(app)
CIVIC = {"model": "Civic", "age": 5, "km": 60000, "cng": True}


def test_home_page_and_assets():
    assert client.get("/").status_code == 200
    for f in ("style.css", "script.js", "vendor/chart.umd.js"):
        assert client.get("/static/" + f).status_code == 200


def test_health_and_models():
    assert client.get("/api/health").json() == {"status": "ok"}
    models = client.get("/api/models").json()["models"]
    assert "Alto" in models and "Civic" in models


def test_prediction_matches_known_value():
    r = client.post("/api/predict", json=CIVIC)
    assert r.status_code == 200
    assert r.json()["price_lakh"] == 19.23


def test_explanation_adds_up():
    d = client.post("/api/predict", json=CIVIC).json()
    assert len(d["features"]) == 8
    total = d["intercept"] + sum(f["contribution"] for f in d["features"])
    assert abs(total - d["raw_lakh"]) < 0.01
    assert abs(sum(s["value"] for s in d["waterfall"]) - d["raw_lakh"]) < 0.01


def test_trends_and_compare():
    d = client.post("/api/predict", json=CIVIC).json()
    assert len(d["trends"]["age"]["x"]) == 21
    assert len(d["trends"]["km"]["x"]) == 31
    assert set(d["compare"]) == set(d["trends"]["age"]["series"])
    assert d["trends"]["age"]["series"]["Civic"][5] == 19.23


def test_unknown_model_rejected():
    r = client.post("/api/predict", json={"model": "Ferrari", "age": 1, "km": 1000, "cng": False})
    assert r.status_code == 422
