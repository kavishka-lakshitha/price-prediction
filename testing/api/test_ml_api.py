"""BACKEND API TESTS of the ML price-forecast service (FastAPI, port 8001) — MLA_001 … MLA_016.
Uses FastAPI's TestClient on the real app and the real trained model (no network).
Price uploads go to a temporary copy of data/price_updates.csv.
"""
import json
import os

import pytest

from conftest import TEST_DATA

Q = "vegetable=Carrot&market=Dambulla&price_type=Wholesale"


def body():
    with open(os.path.join(TEST_DATA, "predict_weekly_prices.json"), encoding="utf-8") as f:
        return json.load(f)


def test_MLA_001_status(client, record_actual):
    """MLA-001 GET / returns the service status."""
    r = client.get("/")
    j = r.json()
    assert r.status_code == 200 and j["status"] == "ok" and j["horizons_weeks"] == [1, 2, 4]
    record_actual("MLA-001", f"HTTP 200, status ok, horizons [1,2,4], data_last_week {j['data_last_week']}")


def test_MLA_002_meta(client, record_actual):
    """MLA-002 GET /meta returns vegetables, markets and the model's test accuracy."""
    j = client.get("/meta").json()
    for k in ("vegetables", "markets", "price_types", "district_market", "test_mae", "naive_mae", "range_coverage"):
        assert k in j
    assert len(j["vegetables"]) == 9
    record_actual("MLA-002", f"HTTP 200, 9 vegetables, markets {j['markets']}, test MAE (1 week) {j['test_mae'].get('1', j['test_mae'])}")


def test_MLA_003_forecast_happy_path(client, record_actual):
    """MLA-003 GET /forecast for Carrot, Dambulla, Wholesale."""
    r = client.get(f"/forecast?{Q}")
    j = r.json()
    assert r.status_code == 200
    assert [f["horizon_weeks"] for f in j["forecasts"]] == [1, 2, 4]
    assert all(f["low"] <= f["predicted_price"] <= f["high"] for f in j["forecasts"])
    f1 = j["forecasts"][0]
    record_actual("MLA-003", f"HTTP 200, last Rs {j['last_price']}, next week Rs {f1['predicted_price']} ({f1['low']}–{f1['high']}), 3 horizons")


def test_MLA_004_forecast_unsupported_vegetable(client, record_actual):
    """MLA-004 /forecast with a vegetable the model does not know."""
    r = client.get("/forecast?vegetable=Leeks&market=Dambulla")
    assert r.status_code == 400 and r.json()["detail"].startswith("Unsupported vegetable 'Leeks'")
    record_actual("MLA-004", f"HTTP 400 \"{r.json()['detail'][:40]}…\"")


def test_MLA_005_forecast_missing_parameter(client, record_actual):
    """MLA-005 /forecast without the required market parameter."""
    r = client.get("/forecast?vegetable=Carrot")
    assert r.status_code == 422 and r.json()["detail"][0]["loc"] == ["query", "market"]
    record_actual("MLA-005", "HTTP 422, detail says query parameter 'market' is missing")


def test_MLA_006_forecast_bad_date(client, record_actual):
    """MLA-006 /forecast back-test with a badly formatted as_of date."""
    r = client.get(f"/forecast?{Q}&as_of=09-06-2025")
    assert r.status_code == 400 and r.json()["detail"] == "as_of must be in YYYY-MM-DD format"
    record_actual("MLA-006", f"HTTP 400 \"{r.json()['detail']}\"")


def test_MLA_007_unsupported_method(client, record_actual):
    """MLA-007 POST /forecast and DELETE /meta are not allowed."""
    a, b = client.post(f"/forecast?{Q}"), client.delete("/meta")
    assert a.status_code == 405 and b.status_code == 405
    assert a.json()["detail"] == "Method Not Allowed"
    record_actual("MLA-007", "POST /forecast → 405 'Method Not Allowed'; DELETE /meta → 405")


def test_MLA_008_backtest(client, record_actual):
    """MLA-008 Back-test: forecast for the week of 9 Jun 2025 using only older prices."""
    r = client.get(f"/forecast?{Q}&as_of=2025-06-09")
    f1 = r.json()["forecasts"][0]
    assert r.status_code == 200 and f1["low"] <= f1["predicted_price"] <= f1["high"]
    record_actual("MLA-008", f"HTTP 200, predicted Rs {f1['predicted_price']} (range {f1['low']}–{f1['high']})")


def test_MLA_009_predict_from_weekly_prices(client, record_actual):
    """MLA-009 POST /predict with 12 weekly prices from the marketplace."""
    r = client.post("/predict", json=body())
    j = r.json()
    assert r.status_code == 200 and j["source"] == "custom" and len(j["forecasts"]) == 3
    record_actual("MLA-009", f"HTTP 200, source 'custom', next week Rs {j['forecasts'][0]['predicted_price']}")


@pytest.mark.parametrize("raw", ["null", "{\"vegetable\": ", "not json"])
def test_MLA_010_predict_null_or_malformed_json(client, record_actual, raw):
    """MLA-010 POST /predict with a null or malformed JSON body."""
    r = client.post("/predict", content=raw, headers={"Content-Type": "application/json"})
    assert r.status_code == 422
    record_actual("MLA-010", "null, cut-off JSON and plain text → HTTP 422 (validation error, no crash)")


def test_MLA_011_predict_missing_field_and_wrong_type(client, record_actual):
    """MLA-011 POST /predict with a missing field and a text price."""
    a = client.post("/predict", json={k: v for k, v in body().items() if k != "weekly_prices"})
    b = client.post("/predict", json={**body(), "weekly_prices": ["abc"] * 12})
    c = client.post("/predict", json={**body(), "weekly_prices": []})
    assert a.status_code == 422 and b.status_code == 422 and c.status_code == 422
    record_actual("MLA-011", "missing weekly_prices, text prices and an empty list → HTTP 422")


def test_MLA_012_predict_business_rules(client, record_actual):
    """MLA-012 POST /predict: negative price, too few weeks, gap in the last 4 weeks, bad date."""
    b = body()
    neg = client.post("/predict", json={**b, "weekly_prices": [-1] + b["weekly_prices"][1:]})
    few = client.post("/predict", json={**b, "weekly_prices": [300, 310, 320, 330, 340]})
    gap = client.post("/predict", json={**b, "weekly_prices": b["weekly_prices"][:-1] + [None]})
    bad = client.post("/predict", json={**b, "week": "23/11/2026"})
    assert (neg.status_code, neg.json()["detail"]) == (400, "weekly_prices must be greater than zero")
    assert (few.status_code, few.json()["detail"]) == (400, "at least 8 of the last 12 weeks need a price")
    assert (gap.status_code, gap.json()["detail"]) == (400, "the last 4 weeks before the forecast week must all have a price")
    assert (bad.status_code, bad.json()["detail"]) == (400, "week must be in YYYY-MM-DD format")
    record_actual("MLA-012", "4 × HTTP 400: 'greater than zero', 'at least 8 of the last 12 weeks', 'last 4 weeks … must all have a price', 'YYYY-MM-DD'")


def test_MLA_013_history(client, record_actual):
    """MLA-013 GET /history: valid request and out-of-range weeks."""
    ok = client.get(f"/history?{Q}&weeks=8")
    bad = client.get(f"/history?{Q}&weeks=0")
    assert ok.status_code == 200 and 1 <= len(ok.json()["prices"]) <= 8
    assert bad.status_code == 422
    record_actual("MLA-013", f"weeks=8 → HTTP 200 with {len(ok.json()['prices'])} prices; weeks=0 → HTTP 422")


def test_MLA_014_forecast_all_unknown_market(client, record_actual):
    """MLA-014 GET /forecast/all for a market that does not exist; valid market returns all vegetables."""
    bad = client.get("/forecast/all?market=Kandy")
    ok = client.get("/forecast/all?market=Dambulla")
    assert bad.status_code == 400 and bad.json()["detail"].startswith("Unsupported market 'Kandy'")
    assert ok.status_code == 200 and len(ok.json()["forecasts"]) >= 1
    record_actual("MLA-014", f"Kandy → HTTP 400; Dambulla → HTTP 200 with {len(ok.json()['forecasts'])} vegetables")


def test_MLA_015_price_upload_security(client, restore_ml_data, record_actual):
    """MLA-015 POST /prices: disabled without ML_ADMIN_KEY, wrong key rejected."""
    row = {"prices": [{"week": "2026-11-30", "vegetable": "Carrot", "market": "Dambulla", "price_type": "Wholesale", "price": 300}]}
    off = client.post("/prices", json=row)
    os.environ["ML_ADMIN_KEY"] = "right-key"
    wrong = client.post("/prices", json=row, headers={"X-Admin-Key": "guess"})
    assert (off.status_code, off.json()["detail"]) == (503, "Price updates are disabled: set ML_ADMIN_KEY for the ML service.")
    assert (wrong.status_code, wrong.json()["detail"]) == (401, "Invalid admin key.")
    record_actual("MLA-015", "no admin key configured → 503; wrong key → 401 'Invalid admin key.'")


def test_MLA_016_price_upload_validation(client, restore_ml_data, record_actual):
    """MLA-016 POST /prices: future week, zero price and a valid row."""
    os.environ["ML_ADMIN_KEY"] = "right-key"
    h = {"X-Admin-Key": "right-key"}
    row = {"week": "2026-11-30", "vegetable": "Carrot", "market": "Dambulla", "price_type": "Wholesale", "price": 300}
    fut = client.post("/prices", json={"prices": [{**row, "week": "2099-01-05"}]}, headers=h)
    zero = client.post("/prices", json={"prices": [{**row, "price": 0}]}, headers=h)
    ok = client.post("/prices", json={"prices": [row]}, headers=h)
    assert (fut.status_code, fut.json()["detail"]) == (400, "week 2099-01-05 is in the future")
    assert zero.status_code == 422
    assert ok.status_code == 201 and ok.json()["added"] == 1
    record_actual("MLA-016", "future week → 400; price 0 → 422; valid row → 201 added 1 (temporary data file)")
