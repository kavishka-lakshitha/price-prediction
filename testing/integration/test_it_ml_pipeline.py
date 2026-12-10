"""INTEGRATION TESTS of the ML pipeline (IT_013, IT_014):
CSV prices → feature building → trained model → FastAPI response, and the admin price update path.
"""
import os

import pandas as pd


def test_IT_013_csv_features_model_api_give_the_same_forecast(client, ml_api, pf, record_actual):
    """IT-013 The API back-test equals the forecast built step by step from the CSV data."""
    sid = "Carrot|Wholesale|Dambulla"
    week = pf.monday(pd.Timestamp("2025-06-09")) + pd.Timedelta(weeks=1)
    row = ml_api.features_at(sid, week)                                   # CSV → features
    row["veg"], row["type"], row["market"] = "Carrot", "Wholesale", "Dambulla"
    last, manual = ml_api._forecast_row(row)                              # features → model
    api = client.get("/forecast?vegetable=Carrot&market=Dambulla&price_type=Wholesale&as_of=2025-06-09").json()  # → API
    assert [f["predicted_price"] for f in api["forecasts"]] == [f["predicted_price"] for f in manual]
    assert api["last_price"] == round(last, 2) or api["last_price"] == last
    actual = ml_api.STATE["prices"]
    seen = actual[(actual.sid == sid) & (actual.week == week)]["price"]
    record_actual("IT-013", f"API and step-by-step pipeline both give Rs {manual[0]['predicted_price']} for week {week.date()}"
                            + (f" (actual market price Rs {float(seen.iloc[0]):.0f})" if len(seen) else ""))


def test_IT_014_admin_price_upload_updates_the_forecast(client, ml_api, restore_ml_data, record_actual):
    """IT-014 POST /prices with a new week → data reloaded → forecast starts from the new price."""
    before = client.get("/").json()["data_last_week"]
    new_week = (pd.Timestamp(before) + pd.Timedelta(weeks=1)).date().isoformat()
    os.environ["FRESHLANKA_TODAY"] = (pd.Timestamp(new_week) + pd.Timedelta(days=3)).date().isoformat()
    os.environ["ML_ADMIN_KEY"] = "right-key"
    r = client.post("/prices", headers={"X-Admin-Key": "right-key"}, json={"prices": [
        {"week": new_week, "vegetable": "Carrot", "market": "Dambulla", "price_type": "Wholesale", "price": 444.0}]})
    after = client.get("/").json()["data_last_week"]
    fc = client.get("/forecast?vegetable=Carrot&market=Dambulla&price_type=Wholesale").json()
    assert r.status_code == 201 and after == new_week
    assert fc["last_price"] == 444.0
    record_actual("IT-014", f"201 added 1; data_last_week {before} → {after}; Carrot forecast now starts from Rs 444 (temporary data file)")
