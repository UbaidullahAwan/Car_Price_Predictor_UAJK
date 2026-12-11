# Used Car Price Predictor

Multiple Linear Regression model served by a FastAPI backend, with a plain HTML/CSS/JS
frontend. Deployed on Vercel as a single site.

## Project structure

```
car-price-predictor/
├── backend/            FastAPI code
│   ├── main.py         routes: /api/health, /api/models, /api/predict (price + breakdown + trends), serves the frontend
│   ├── predictor.py    loads model/model.json and calculates the price
│   └── schemas.py      request / response validation
├── frontend/           the website (index.html, style.css, script.js, vendor/chart.umd.js = Chart.js)
├── model/
│   ├── car_price_model.pkl   trained model from Colab (original)
│   └── model.json            intercept + coefficients used by the app
├── train/
│   ├── train.py              retrain the model (template, needs your CSV)
│   ├── export_model.py       .pkl -> model.json
│   └── requirements.txt      only for training, NOT installed on Vercel
├── tests/test_api.py
├── index.py            Vercel entrypoint (imports app from backend/)
├── requirements.txt    only what Vercel needs (fastapi)
└── requirements-dev.txt
```

## Run locally

```
pip install -r requirements-dev.txt
uvicorn index:app --reload
```
Open http://127.0.0.1:8000  (API docs at /docs)

## Run tests

```
pytest
```

## Retrain (optional)

1. Put your data in `train/data/cars.csv`
2. `python train/train.py`
3. `python train/export_model.py`
4. Commit the new `model/` files and push. Vercel redeploys.

## Deploy on Vercel

1. Push this folder to GitHub (files at the repo root).
2. vercel.com -> Add New -> Project -> import the repo.
3. Leave all settings as they are and click Deploy.
