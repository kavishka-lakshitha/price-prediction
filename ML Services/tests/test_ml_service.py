"""Black-box and parity tests of the FreshLanka price forecast service (ML-01 to ML-16).
Run from the "ML Services" folder:   python tests/test_ml_service.py
Results are written to model/ml_service_test_results.json.
"""
import json
import os
import shutil
import sys
import tempfile
import time

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, HERE)
os.environ["FRESHLANKA_TODAY"] = "2026-11-21"      # fixed "today" so the outdated-data checks are repeatable
os.environ["ML_ADMIN_KEY"] = "test-admin-key"

import numpy as np
import pandas as pd
from fastapi.testclient import TestClient

import price_features as pf
import predict_api as api

# keep the real data/price_updates.csv untouched during the tests
TMP = tempfile.mkdtemp()
pf.UPDATES_FILE = os.path.join(TMP, "price_updates.csv")
api.reload_data()

c = TestClient(api.app)
rows = []


def rec(i, test, ok, actual):
    rows.append({"id": i, "test": test, "result": "Pass" if ok else "Fail", "actual": actual})
    print("PASS" if ok else "FAIL", i, test, "->", actual)


Q = {"vegetable": "Carrot", "market": "Dambulla", "price_type": "Wholesale"}
H = [300, 310, 295, 320, 330, 315, 340, 350, 345, 360, 355, 370]
REQ = {**Q, "week": "2026-11-23", "weekly_prices": H}

r = c.get("/"); rec("ML-01", "Service status endpoint", r.status_code == 200, f"HTTP {r.status_code}")

m = c.get("/meta").json()
rec("ML-02", "Metadata endpoint",
    len(m["vegetables"]) == 9 and m["markets"] == ["Dambulla", "Pettah"] and m["horizons_weeks"] == [1, 2, 4]
    and len(m["district_market"]) == 25,
    f"{len(m['vegetables'])} vegetables, {len(m['markets'])} markets, {len(m['price_types'])} price types, "
    f"horizons {m['horizons_weeks']}, {len(m['district_market'])} districts mapped")

r = c.get("/forecast", params=Q); j = r.json(); f = j.get("forecasts", [])
ok = r.status_code == 200 and len(f) == 3 and all(x["low"] <= x["predicted_price"] <= x["high"] and x["predicted_price"] > 0 for x in f)
rec("ML-03", "Forecast 1, 2 and 4 weeks ahead with price range", ok,
    "; ".join(f"{x['horizon_weeks']}w Rs {x['predicted_price']} ({x['low']}-{x['high']})" for x in f))

codes = [c.get("/forecast", params={"vegetable": v, "market": mk, "price_type": t}).status_code
         for v in m["vegetables"] for mk in m["markets"] for t in m["price_types"]]
rec("ML-04", "Every vegetable x market x price type", all(s == 200 for s in codes), f"{codes.count(200)}/{len(codes)} HTTP 200")

r = c.get("/forecast", params={**Q, "vegetable": "Leeks"}); rec("ML-05", "Unsupported vegetable (Leeks)", r.status_code == 400, f"HTTP {r.status_code}")
r = c.get("/forecast", params={**Q, "market": "Jaffna"}); rec("ML-06", "Unsupported market", r.status_code == 400, f"HTTP {r.status_code}")
r = c.post("/predict", json={**REQ, "week": "23/11/2026"}); rec("ML-07", "Invalid date format", r.status_code == 400, f"HTTP {r.status_code}")
r = c.post("/predict", json={**REQ, "weekly_prices": [300, 310, 320, 330, 340]}); rec("ML-08", "Fewer than 8 weekly prices", r.status_code == 400, f"HTTP {r.status_code}")
r = c.post("/predict", json={**REQ, "weekly_prices": H[:-1] + [0]}); rec("ML-09", "Zero price in the history", r.status_code == 400, f"HTTP {r.status_code}")

r = c.post("/predict", json=REQ); j = r.json()
rec("ML-10", "Forecast from a supplied weekly history (marketplace prices)",
    r.status_code == 200 and j["source"] == "custom" and j["last_price"] == 370 and not j["is_outdated"],
    f"HTTP {r.status_code}, week {j.get('forecasts', [{}])[0].get('week')}: Rs {j.get('predicted_price')} (last Rs {j.get('last_price')})")

# ML-11: the service builds exactly the training features (shared price_features.py)
d = pf.usable(pf.build_features(pf.make_panel(pf.load_prices())))
Xtr = pf.feature_matrix(d, api.FEATURES)
sample = d[d.week >= "2024-01-01"].sample(50, random_state=1)
diffs = []
for i, t in sample.iterrows():
    row = api.features_at(t.sid, t.week)
    xs = pf.feature_matrix(pd.DataFrame([row]), api.FEATURES).values[0]
    diffs.append(float(np.max(np.abs(xs - Xtr.loc[i].values))))
rec("ML-11", "Service features equal training features (50 test weeks)", max(diffs) < 1e-9, f"largest difference {max(diffs):.2e}")

j = c.get("/forecast", params=Q).json()
os.environ["FRESHLANKA_TODAY"] = "2026-03-16"; j2 = c.get("/forecast", params=Q).json(); os.environ["FRESHLANKA_TODAY"] = "2026-11-21"
rec("ML-12", "Outdated market data is flagged", j["is_outdated"] and not j2["is_outdated"],
    f"data as of {j['data_as_of']}: {j['weeks_since_data']} weeks old -> outdated={j['is_outdated']}; one week later -> outdated={j2['is_outdated']}")

new = {"prices": [{"week": w, "vegetable": "Carrot", "market": "Dambulla", "price_type": "Wholesale", "price": p}
                  for w, p in zip(pd.date_range("2026-03-16", periods=36, freq="7D").strftime("%Y-%m-%d"), np.linspace(255, 300, 36))]}
r_no = c.post("/prices", json=new)
r_ok = c.post("/prices", json=new, headers={"X-Admin-Key": "test-admin-key"})
j = c.get("/forecast", params=Q).json()
rec("ML-13", "Adding newer prices (admin key) makes the forecast current",
    r_no.status_code == 401 and r_ok.status_code == 201 and j["data_as_of"] == "2026-11-16" and not j["is_outdated"],
    f"no key HTTP {r_no.status_code}; with key HTTP {r_ok.status_code}; forecast now from {j['data_as_of']} (outdated={j['is_outdated']})")
pf.UPDATES_FILE = os.path.join(TMP, "none.csv"); api.reload_data()

j = c.get("/forecast", params={"vegetable": "Tomato", "market": "Pettah", "price_type": "Retail", "as_of": "2025-06-02"}).json()
_p = pf.load_prices(); actual = _p[(_p.sid == "Tomato|Retail|Pettah") & (_p.week == pd.Timestamp("2025-06-09"))].price
rec("ML-14", "Back-test: forecast as of a past week", j["forecasts"][0]["week"] == "2025-06-09" and len(actual) == 1,
    f"forecast for 2025-06-09 Rs {j['forecasts'][0]['predicted_price']} ({j['forecasts'][0]['low']}-{j['forecasts'][0]['high']}), actual Rs {float(actual.iloc[0])}")

t0 = time.time()
for _ in range(20):
    c.get("/forecast", params=Q)
ms = (time.time() - t0) / 20 * 1000
rec("ML-15", "Response time", ms < 1000, f"average {ms:.0f} ms per forecast")

meta = api.META
ok = all(meta["test_mae"][str(h)] < meta["naive_mae"][str(h)] and meta["range_coverage"][str(h)] >= 0.75 for h in (1, 2, 4))
rec("ML-16", "Model beats naive forecast at every horizon; ~80% range coverage", ok,
    "; ".join(f"{h}w MAE {meta['test_mae'][str(h)]} vs naive {meta['naive_mae'][str(h)]}, coverage {meta['range_coverage'][str(h)]:.0%}" for h in (1, 2, 4)))

shutil.rmtree(TMP, ignore_errors=True)
json.dump(rows, open(os.path.join(api.MODEL_DIR, "ml_service_test_results.json"), "w"), indent=2)
passed = sum(x["result"] == "Pass" for x in rows)
print(f"{passed} / {len(rows)} passed")
sys.exit(0 if passed == len(rows) else 1)
