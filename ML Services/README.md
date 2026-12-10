# FreshLanka — ML Services (price forecasting)

Forecasts weekly vegetable prices **1, 2 and 4 weeks ahead** with an **80% likely price range**,
for 9 vegetables at the **Dambulla** and **Pettah** markets (wholesale and retail).
The model is trained only on **observed market prices**.

| | |
|---|---|
| Data | vegetablesSriLanka v1.1.0 (Talagala, Jayarathne & Talagala, CRAN 2026): daily Dambulla/Pettah retail and wholesale prices, Aug 2016 – Mar 2026 (17,320 weekly prices) **+ new Mar – Dec 2026 prices from the Central Bank Daily Price Reports** (1,422 weekly prices, `data/price_updates.csv`) = **18,706 weekly prices to 7 Dec 2026** (36 series) |
| Vegetables | Beans, Brinjal, Cabbage, Carrot, Onion, Potato, Pumpkin, Snake Gourd, Tomato |
| Model | Average of 3 models (gradient boosting with absolute-error loss, extra trees, ridge regression) predicting log(future price / last price), one ensemble per horizon |
| Price range | 10% / 90% quantile gradient boosting, widened by conformal calibration on the last 2 years; it held the real price 77–80% of the time in the 2024–26 test |
| Features | 16 leak-free features from earlier weeks only (momentum, distance from 12-week and last-year level, other market, Dambulla wholesale hub, same time last year, volatility, retail–wholesale margin, whole-market move) + vegetable / market / price type |

## New data added (Mar – Dec 2026) — evidence: `model/NEW_DATA_EVIDENCE.md`

The published dataset stops on 9 Mar 2026. The newer prices come from the **same source the dataset
authors used**, the Central Bank of Sri Lanka Daily Price Reports (199 PDFs, 16 Feb – 9 Dec 2026):

```
python fetch_cbsl_reports.py                       # download the PDFs   -> data/cbsl_reports/
python parse_cbsl_reports.py                       # read the price table -> data/cbsl_daily_prices.csv
python update_prices.py data/cbsl_daily_prices.csv # weekly means          -> data/price_updates.csv
python train_model.py                              # retrain on old + new data
python evaluate_new_data.py                        # evidence report + forward test + figure
```

- **Parser check:** for the 3 full weeks that are in both the dataset and the PDFs, 108/108 weekly prices
  are equal within Rs 0.50 — the reader gets the same numbers as the published dataset.
- **Forward test (true out-of-sample):** a model trained only up to 9 Mar 2026 forecast every week from
  16 Mar to 7 Dec 2026 (1,314 forecasts per horizon, prices it had never seen):

| Horizon | Model MAE | Naive MAE | Better | MAPE | R² | 80% range coverage |
|---|---|---|---|---|---|---|
| 1 week | **34.7** | 35.5 | 2.2% | 12.9% | 0.86 | 85.1% |
| 2 weeks | **50.9** | 52.1 | 2.1% | 18.5% | 0.71 | 85.2% |
| 4 weeks | **68.3** | 71.9 | 5.0% | 24.0% | 0.48 | 85.5% |

  Figure `model/fig_forward_test_2026.png`; every forecast in `model/forward_test_2026_predictions.csv`.
- The live model is now retrained on all data to 7 Dec 2026, so forecasts are **current** (not "outdated").

## Results (test period Jan 2024 – Dec 2026, never seen in training)

Next week (5,404 forecasts):

| Method | MAE (Rs/kg) | RMSE | R² | MAPE |
|---|---|---|---|---|
| Mean price per vegetable, market and type | 127.1 | 181.9 | −0.37 | 39.7% |
| 4-week moving average | 59.1 | 95.8 | 0.62 | 22.9% |
| Naive (last week's price) | 42.3 | 71.4 | 0.79 | 15.5% |
| Previous FreshLanka model (Random Forest) | 41.0 | 68.1 | 0.81 | 15.2% |
| **New ensemble** | **40.1** | **67.1** | **0.81** | **14.9%** |

By horizon:

| Horizon | Naive MAE | **Ensemble MAE** | Better than naive | R² | Direction right (moves > 5%) | 80% range coverage |
|---|---|---|---|---|---|---|
| 1 week | 42.3 | **40.1** | 5.2% | 0.81 | 62.1% | 77.9% |
| 2 weeks | 62.0 | **56.8** | 8.4% | 0.65 | 65.0% | 78.9% |
| 4 weeks | 86.6 | **74.4** | 14.1% | 0.42 | 68.8% | 81.6% |

Bootstrap (2,000 resamples of whole test weeks): the ensemble is better than naive by Rs 2.2/kg at 1 week
(95% CI 1.4–3.3), Rs 5.2 at 2 weeks (3.2–8.1) and Rs 12.3 at 4 weeks (7.4–19.6) — every interval is above 0.

(Before the new data was added — test Jan 2024 – Mar 2026 — the same model scored 41.8 / 58.9 / 76.2.)

Robustness (one-week model retrained for each test year): 2023 MAE 29.4 vs naive 31.0 ·
2024 43.5 vs 46.1 · 2025 42.1 vs 44.5 — the ensemble is better every year.

All numbers are produced by `train_model.py` (`model/summary.json`, `model/results_*.csv`, figures `model/fig_*.png`).

**Independent check (Dec 2026, before the new data).** `train_model.py` was re-run from scratch and reproduced every number above
exactly. Recomputing the errors from `model/test_predictions.csv` and resampling whole test weeks
(2,000 bootstrap samples) shows the ensemble beats "same as last week" at every horizon, not by luck:
it is Rs 2.7/kg better at 1 week (95% CI 1.7–3.7), Rs 6.4 at 2 weeks (4.0–8.7) and Rs 15.2 at 4 weeks
(10.3–20.6). No prediction is negative and every range contains its prediction. At 1 week, 47% of
forecasts are within 10% of the real price and 73% within 20%. The service builds exactly the
training features (ML-11) and `tests/test_ml_service.py` passes 16/16.

**Range coverage by vegetable (1 week, 2024 – Mar 2026, before the new data).** Onion 87%, Potato 88%, Pumpkin 83%, Cabbage 78%,
Snake Gourd 76%, Beans 73%, Brinjal 73%, Tomato 68%, Carrot 65%. Ranges are too narrow for the most
volatile vegetables because 2024–26 prices moved more than in the 2022–23 calibration years.
Calibrating each vegetable separately was tried; it helped Tomato (77%) but not Carrot (63%), so the
single calibration was kept. Newer prices (`update_prices.py`) and re-training are the real fix.

**Honest limits.** Next-week prices move close to a random walk, so the gain over "same as last
week" is modest (6%); the model helps most for 2–4 weeks ahead. The ranges are wide for volatile
vegetables (carrot, beans, tomato). The data now runs to **7 Dec 2026**. If it is not refreshed
(weekly: the 5 commands above), the service flags forecasts older than 3 weeks as **outdated** and the
app shows no buy/sell signal from them.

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
| `fetch_cbsl_reports.py` / `parse_cbsl_reports.py` | download / read the Central Bank daily price PDFs |
| `evaluate_new_data.py` | evidence for the new data: parser check, forward test, bootstrap → `model/NEW_DATA_EVIDENCE.md` |
| `tests/test_ml_service.py` | 16 tests (ML-01 … ML-16) → `model/ml_service_test_results.json` |
| `data/vegetablesSriLanka_weekly.csv` | weekly prices (source dataset) |
| `model/` | trained models, metadata, seasonal profile, results, figures |

Run the tests: `python tests/test_ml_service.py` (16/16 pass).

The old files `veg_price_model.pkl`, `feature_cols.pkl`, `model_meta.json` and
`data/wfp_lka_vegetables.csv` belong to the earlier model trained on the generated
dataset; they are no longer used and can be deleted.
