# FreshLanka — ML Services (price forecasting)

Forecasts weekly vegetable prices **1, 2 and 4 weeks ahead** with an **80% likely price range**,
for 9 vegetables at the **Dambulla** and **Pettah** markets (wholesale and retail).
The model is trained only on **observed market prices**.

| | |
|---|---|
| Data | vegetablesSriLanka v1.1.0 (Talagala, Jayarathne & Talagala, CRAN 2026): daily Dambulla/Pettah retail and wholesale prices, Aug 2016 – Mar 2026, averaged to 17,320 weekly prices (36 series) |
| Vegetables | Beans, Brinjal, Cabbage, Carrot, Onion, Potato, Pumpkin, Snake Gourd, Tomato |
| Model | Average of 3 models (gradient boosting with absolute-error loss, extra trees, ridge regression) predicting log(future price / last price), one ensemble per horizon |
| Price range | 10% / 90% quantile gradient boosting, widened by conformal calibration on the last 2 years so it really covers ~80% |
| Features | 16 leak-free features from earlier weeks only (momentum, distance from 12-week and last-year level, other market, Dambulla wholesale hub, same time last year, volatility, retail–wholesale margin, whole-market move) + vegetable / market / price type |

## Results (test period Jan 2024 – Mar 2026, never seen in training)

Next week (4,090 forecasts):

| Method | MAE (Rs/kg) | RMSE | R² | MAPE |
|---|---|---|---|---|
| Mean price per vegetable, market and type | 122.7 | 182.2 | −0.29 | 38.7% |
| 4-week moving average | 62.5 | 102.6 | 0.59 | 24.6% |
| Naive (last week's price) | 44.4 | 76.4 | 0.77 | 16.3% |
| Previous FreshLanka model (Random Forest) | 42.8 | 72.6 | 0.80 | 15.8% |
| **New ensemble** | **41.8** | **71.6** | **0.80** | **15.5%** |

By horizon:

| Horizon | Naive MAE | **Ensemble MAE** | Better than naive | R² | Direction right (moves > 5%) | 80% range coverage |
|---|---|---|---|---|---|---|
| 1 week | 44.4 | **41.8** | 6.0% | 0.80 | 63.7% | 77.0% |
| 2 weeks | 65.2 | **58.9** | 9.7% | 0.63 | 66.5% | 77.8% |
| 4 weeks | 91.4 | **76.2** | 16.6% | 0.40 | 71.0% | 80.4% |

Robustness (one-week model retrained for each test year): 2023 MAE 29.4 vs naive 31.0 ·
2024 43.5 vs 46.1 · 2025 42.1 vs 44.5 — the ensemble is better every year.

All numbers are produced by `train_model.py` (`model/summary.json`, `model/results_*.csv`, figures `model/fig_*.png`).

**Honest limits.** Next-week prices move close to a random walk, so the gain over "same as last
week" is modest (6%); the model helps most for 2–4 weeks ahead. The ranges are wide for volatile
vegetables (carrot, beans, tomato). The published dataset ends on **9 March 2026**: until newer
prices are added (below), the service flags its forecasts as **outdated** and the app shows no
buy/sell signal from them.

## Run

```bash
cd "ML Services"
python -m venv .venv
.venv\Scripts\activate            # Windows   (macOS/Linux: source .venv/bin/activate)
pip install -r requirements.txt
uvicorn predict_api:app --port 8001
```
Check: http://localhost:8001/ and http://localhost:8001/docs

## Keep forecasts current — add newer market prices

The forecasts become "current" again as soon as the latest weeks of Dambulla/Pettah prices are added
(e.g. from the HARTI or Central Bank daily price reports). Two ways:

1. **CSV + script** (simplest):
   ```bash
   python update_prices.py new_prices.csv            # columns: date,vegetable,market,price_type,price
   python update_prices.py new_prices.csv --retrain  # also retrain the models
   ```
   then restart the service. Daily prices are averaged to weeks automatically.
2. **API**: put `ML_ADMIN_KEY=...` in `ML Services/.env` (see `.env.example`), then
   `POST /prices` with header `X-Admin-Key` — the service reloads at once.

New prices are stored in `data/price_updates.csv`; the original dataset is never changed.
When market data is old but FreshLanka has ≥ 8 of the last 12 weeks of listing prices for a
vegetable in that market's area, the backend forecasts from those listing prices instead.

## API

| Endpoint | Purpose |
|---|---|
| `GET /` | status and data freshness |
| `GET /meta` | vegetables, markets, price types, district → market map, accuracy |
| `GET /forecast?vegetable=Carrot&market=Dambulla&price_type=Wholesale` | 1/2/4-week forecast + range, last 12 weeks, seasonal pattern |
| `GET /forecast?...&as_of=2025-06-02` | back-test: forecast using only prices up to that week |
| `GET /forecast/all?market=Pettah&price_type=Retail` | every vegetable |
| `POST /predict` | forecast from your own weekly price history (used for FreshLanka listing prices) |
| `GET /history?vegetable=&market=&price_type=&weeks=26` | observed weekly prices |
| `POST /prices` | add newer observed prices (admin key) |

## Files

| File | |
|---|---|
| `price_features.py` | the **one** feature builder used by both training and the service |
| `train_model.py` | training, evaluation, baselines, figures (≈ 1–2 min) |
| `predict_api.py` | FastAPI service |
| `update_prices.py` | add newer prices from a CSV |
| `tests/test_ml_service.py` | 16 tests (ML-01 … ML-16) → `model/ml_service_test_results.json` |
| `data/vegetablesSriLanka_weekly.csv` | weekly prices (source dataset) |
| `model/` | trained models, metadata, seasonal profile, results, figures |

Run the tests: `python tests/test_ml_service.py` (16/16 pass).

The old files `veg_price_model.pkl`, `feature_cols.pkl`, `model_meta.json` and
`data/wfp_lka_vegetables.csv` belong to the earlier model trained on the generated
dataset; they are no longer used and can be deleted.
