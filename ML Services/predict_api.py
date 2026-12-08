"""
FreshLanka - Price Forecast Service (FastAPI)
=============================================
Serves the models produced by train_model.py (model/forecast_models.joblib).
Forecasts 1, 2 and 4 weeks ahead with an 80% price range, for 9 vegetables at the
Dambulla and Pettah markets (retail and wholesale), from observed market prices.

Endpoints
  GET  /                       status, data freshness
  GET  /meta                   supported vegetables / markets / price types, district->market map, accuracy
  GET  /forecast               ?vegetable=Carrot&market=Dambulla&price_type=Wholesale
  GET  /forecast/all           ?market=Dambulla&price_type=Wholesale   (every vegetable)
  POST /predict                forecast from a weekly price history you supply (e.g. FreshLanka listings)
  GET  /history                ?vegetable=&market=&price_type=&weeks=26
  POST /prices                 add newer observed weekly prices (needs header X-Admin-Key = ML_ADMIN_KEY)

Run:  uvicorn predict_api:app --port 8001
"""
import json
import os
import sys
import threading
from datetime import date
from typing import List, Optional

import joblib
import numpy as np
import pandas as pd
from fastapi import FastAPI, Header, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import price_features as pf

# Optional settings file "ML Services/.env" (KEY=VALUE lines), e.g. ML_ADMIN_KEY=...
_env = os.path.join(pf.HERE, ".env")
if os.path.exists(_env):
    for _line in open(_env, encoding="utf-8"):
        _k, _, _v = _line.strip().partition("=")
        if _k and not _k.startswith("#") and _v and _k not in os.environ:
            os.environ[_k.strip()] = _v.strip().strip('"')

MODEL_DIR = os.path.join(pf.HERE, "model")
BUNDLE = joblib.load(os.path.join(MODEL_DIR, "forecast_models.joblib"))
FEATURES = BUNDLE["feature_cols"]
HORIZONS = sorted(BUNDLE["horizons"])
for _h in BUNDLE["horizons"].values():          # single-row predictions are faster without worker threads
    for _m in _h["members"]:
        if hasattr(_m, "n_jobs"):
            _m.n_jobs = 1
META = json.load(open(os.path.join(MODEL_DIR, "model_meta.json"), encoding="utf-8"))
SEASONAL = json.load(open(os.path.join(MODEL_DIR, "seasonal.json"), encoding="utf-8"))
VEGETABLES, MARKETS, TYPES = META["vegetables"], META["markets"], META["price_types"]
TYPICAL = META["typical_error_by_vegetable"]          # {horizon: {veg: {mae, mape}}}
OUTDATED_AFTER_WEEKS = 3        # forecasts from older data are flagged as outdated
MIN_WEEKS = 8

app = FastAPI(title="FreshLanka Price Forecast API", version="2.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

_lock = threading.Lock()
STATE = {}


def today():
    override = os.environ.get("FRESHLANKA_TODAY")       # lets tests pin "today"
    return pd.Timestamp(override) if override else pd.Timestamp(date.today())


def reload_data():
    """Load observed prices (+ updates) and pre-compute the feature row for the next
    week of every series, so /forecast answers instantly."""
    prices = pf.load_prices()
    d = pf.build_features(pf.make_panel(prices, extend_weeks=1))
    last_obs = prices.groupby("sid")["week"].max()
    nxt = d[d["week"] == d["sid"].map(last_obs) + pd.Timedelta(weeks=1)]
    nxt = pf.usable(nxt).set_index("sid")
    with _lock:
        STATE.update(prices=prices, next_rows=nxt, last_obs=last_obs,
                     data_last_week=prices["week"].max())


reload_data()


# ---------------------------------------------------------------- core
def _check(veg, market, ptype):
    if veg not in VEGETABLES:
        raise HTTPException(400, f"Unsupported vegetable '{veg}'. Supported: {VEGETABLES}")
    if market not in MARKETS:
        raise HTTPException(400, f"Unsupported market '{market}'. Supported: {MARKETS}")
    if ptype not in TYPES:
        raise HTTPException(400, f"Unsupported price type '{ptype}'. Supported: {TYPES}")


def _forecast_row(row):
    """row: one feature row (Series) for forecast week `row.week`, last price = row.lag_1."""
    X = pf.feature_matrix(pd.DataFrame([row]), FEATURES)
    last = float(row["lag_1"])
    out = []
    for h in HORIZONS:
        m = BUNDLE["horizons"][h]
        e = float(np.mean([mm.predict(X)[0] for mm in m["members"]]))
        lo = float(m["lo"].predict(X)[0]) - m["q"]
        hi = float(m["hi"].predict(X)[0]) + m["q"]
        lo, hi = min(lo, e), max(hi, e)
        price = last * np.exp(e)
        typ = TYPICAL[str(h)].get(row["veg"], {})
        out.append({"horizon_weeks": h, "week": str((row["week"] + pd.Timedelta(weeks=h - 1)).date()),
                    "predicted_price": round(price, 2), "low": round(last * np.exp(lo), 2), "high": round(last * np.exp(hi), 2),
                    "change_pct": round((np.exp(e) - 1) * 100, 1),
                    "typical_error": typ.get("mae"), "typical_error_pct": typ.get("mape")})
    return last, out


def _seasonal(sid, when):
    s = SEASONAL.get(sid)
    if not s:
        return None
    woy = str(int(when.isocalendar()[1]))
    nxt = s["next_4_weeks"].get(woy) or s["next_4_weeks"].get(str(min(int(woy), 52)))
    idx = s["month_index"].get(str(when.month))
    out = {"month": int(when.month), "month_index": idx,
           "month_vs_year_pct": round((idx - 1) * 100, 1) if idx else None, "next_4_weeks": None}
    if nxt:
        reliable = nxt["same_direction_share"] >= 0.7 and nxt["years"] >= 5 and abs(nxt["median_change_pct"]) >= 3
        direction = "up" if nxt["median_change_pct"] > 0 else "down"
        out["next_4_weeks"] = {**nxt, "pattern": direction if reliable else "no clear pattern"}
    # typical price at this time of year (same weeks +/-2, last 3 years of observed data)
    p = STATE["prices"]; g = p[p.sid == sid]
    g = g[g.week > g.week.max() - pd.Timedelta(weeks=160)]
    w = g.week.dt.isocalendar().week.astype(int).values
    dist = np.minimum((w - int(woy)) % 52, (int(woy) - w) % 52)
    near = g.price.values[dist <= 2]
    if len(near):
        out["typical_price_this_time_of_year"] = {"mean": round(float(near.mean()), 1),
                                                  "min": round(float(near.min()), 1), "max": round(float(near.max()), 1),
                                                  "weeks_used": int(len(near))}
    return out


def _recent(sid, end_week, n=12):
    p = STATE["prices"]
    g = p[(p.sid == sid) & (p.week < end_week)].sort_values("week").tail(n)
    return [{"week": str(w.date()), "price": round(float(v), 2)} for w, v in zip(g.week, g.price)]


def _response(row, veg, market, ptype, source, recent):
    last, fc = _forecast_row(row)
    as_of = row["week"] - pd.Timedelta(weeks=1)
    age = int((today() - as_of).days // 7)
    return {"vegetable": veg, "market": market, "price_type": ptype, "source": source,
            "last_price": round(last, 2), "data_as_of": str(as_of.date()),
            "weeks_since_data": age, "is_outdated": age > OUTDATED_AFTER_WEEKS,
            "forecasts": fc, "predicted_price": fc[0]["predicted_price"], "predicted_change_pct": fc[0]["change_pct"],
            "typical_error": fc[0]["typical_error"], "recent_prices": recent,
            "seasonal": _seasonal(f"{veg}|{ptype}|{market}", today()),
            "range_coverage": META["range_coverage_target"]}


def features_at(sid, week):
    """Feature row for forecasting `week` from observed prices before it (used for
    as_of back-tests and by the tests to prove the features equal the training ones)."""
    with _lock:
        p = STATE["prices"]
    p = p[(p.week < week) & (p.week >= week - pd.Timedelta(weeks=60))]
    d = pf.build_features(pf.make_panel(p, extend_weeks=1))
    row = pf.usable(d[(d.sid == sid) & (d.week == week)])
    return None if row.empty else row.iloc[0].copy()


def forecast_latest(veg, market, ptype, as_of=None):
    _check(veg, market, ptype)
    sid = f"{veg}|{ptype}|{market}"
    if as_of is not None:
        row = features_at(sid, pf.monday(as_of) + pd.Timedelta(weeks=1))
    else:
        with _lock:
            rows = STATE["next_rows"]
        row = rows.loc[sid].copy() if sid in rows.index else None
        if row is not None:
            row["sid"] = sid
    if row is None:
        raise HTTPException(404, f"Not enough recent observed prices for {veg} ({ptype}, {market}).")
    row["veg"], row["type"], row["market"] = veg, ptype, market
    return _response(row, veg, market, ptype, "market_data", _recent(sid, row["week"]))


# ---------------------------------------------------------------- endpoints
@app.get("/")
def status():
    last = STATE["data_last_week"]
    return {"status": "ok", "model": META["model"], "horizons_weeks": HORIZONS,
            "data_last_week": str(last.date()), "weeks_since_data": int((today() - last).days // 7),
            "trained_at": META["trained_at"]}


@app.get("/meta")
def meta():
    return {"vegetables": VEGETABLES, "markets": MARKETS, "price_types": TYPES, "horizons_weeks": HORIZONS,
            "district_market": META["district_market"], "regions": META["regions"],
            "data_last_week": str(STATE["data_last_week"].date()), "trained_at": META["trained_at"],
            "test_period": META["evaluation_test_period"], "test_mae": META["test_mae"], "test_mape": META["test_mape"],
            "naive_mae": META["naive_mae"], "range_coverage": META["range_coverage"],
            "typical_error_by_vegetable": TYPICAL, "outdated_after_weeks": OUTDATED_AFTER_WEEKS}


@app.get("/forecast")
def forecast(vegetable: str, market: str, price_type: str = "Wholesale",
             as_of: Optional[str] = Query(None, description="Back-test: forecast using only prices up to this week (YYYY-MM-DD)")):
    when = None
    if as_of:
        try:
            when = pd.to_datetime(as_of, format="%Y-%m-%d")
        except Exception:
            raise HTTPException(400, "as_of must be in YYYY-MM-DD format")
    return forecast_latest(vegetable, market, price_type, when)


@app.get("/forecast/all")
def forecast_all(market: str, price_type: str = "Wholesale"):
    if market not in MARKETS:
        raise HTTPException(400, f"Unsupported market '{market}'. Supported: {MARKETS}")
    out = []
    for v in VEGETABLES:
        try:
            out.append(forecast_latest(v, market, price_type))
        except HTTPException:
            pass
    return {"market": market, "price_type": price_type, "forecasts": out}


@app.get("/history")
def history(vegetable: str, market: str, price_type: str = "Wholesale", weeks: int = Query(26, ge=1, le=520)):
    _check(vegetable, market, price_type)
    return {"vegetable": vegetable, "market": market, "price_type": price_type,
            "prices": _recent(f"{vegetable}|{price_type}|{market}", STATE["data_last_week"] + pd.Timedelta(weeks=1), weeks)}


class PredictionInput(BaseModel):
    vegetable: str
    market: str = Field(..., description="Market whose price behaviour the series follows (Dambulla or Pettah)")
    price_type: str = "Wholesale"
    week: str = Field(..., description="First week to forecast (YYYY-MM-DD); the last price is for the week before")
    weekly_prices: List[Optional[float]] = Field(..., min_length=1, max_length=60,
                                                 description="Weekly prices, oldest to newest, one per week, null = no price that week")


@app.post("/predict")
def predict(data: PredictionInput):
    _check(data.vegetable, data.market, data.price_type)
    try:
        week = pf.monday(pd.to_datetime(data.week, format="%Y-%m-%d"))
    except Exception:
        raise HTTPException(400, "week must be in YYYY-MM-DD format")
    p = list(data.weekly_prices)
    if any(x is not None and x <= 0 for x in p):
        raise HTTPException(400, "weekly_prices must be greater than zero")
    if sum(x is not None for x in p[-12:]) < MIN_WEEKS:
        raise HTTPException(400, f"at least {MIN_WEEKS} of the last 12 weeks need a price")
    if any(x is None for x in p[-4:]):
        raise HTTPException(400, "the last 4 weeks before the forecast week must all have a price")
    weeks = [week - pd.Timedelta(weeks=len(p) - i) for i in range(len(p))]
    custom = pd.DataFrame({"veg": data.vegetable, "type": data.price_type, "market": data.market,
                           "week": weeks, "price": p}).dropna()
    custom["sid"], custom["is_custom"] = "custom", True
    with _lock:
        real = STATE["prices"]
    lo_w = week - pd.Timedelta(weeks=60)
    real = real[(real.week >= lo_w) & (real.week < week)]
    parts = [pf.make_panel(custom, extend_weeks=1)]
    if len(real):
        parts.insert(0, pf.make_panel(real, extend_weeks=1))
    d = pf.build_features(pd.concat(parts, ignore_index=True))
    row = d[(d.sid == "custom") & (d.week == week)]
    if row.empty or row[pf.REQUIRED_LAGS].isna().any(axis=None):
        raise HTTPException(400, "not enough weekly prices to build a forecast")
    recent = [{"week": str(w.date()), "price": round(float(v), 2)} for w, v in zip(custom.week, custom.price)][-12:]
    return _response(row.iloc[0], data.vegetable, data.market, data.price_type, "custom", recent)


class PriceRow(BaseModel):
    week: str
    vegetable: str
    market: str
    price_type: str
    price: float = Field(..., gt=0)


class PriceUpload(BaseModel):
    prices: List[PriceRow] = Field(..., min_length=1, max_length=5000)


@app.post("/prices", status_code=201)
def add_prices(body: PriceUpload, x_admin_key: Optional[str] = Header(None)):
    key = os.environ.get("ML_ADMIN_KEY")
    if not key:
        raise HTTPException(503, "Price updates are disabled: set ML_ADMIN_KEY for the ML service.")
    if x_admin_key != key:
        raise HTTPException(401, "Invalid admin key.")
    rows = []
    for r in body.prices:
        _check(r.vegetable, r.market, r.price_type)
        try:
            wk = pf.monday(pd.to_datetime(r.week, format="%Y-%m-%d"))
        except Exception:
            raise HTTPException(400, f"invalid week '{r.week}' (use YYYY-MM-DD)")
        if wk > today():
            raise HTTPException(400, f"week {r.week} is in the future")
        rows.append({"week": str(wk.date()), "vegetable": r.vegetable, "market": r.market,
                     "price_type": r.price_type, "price": round(r.price, 2)})
    added = append_updates(pd.DataFrame(rows))
    reload_data()
    return {"added": added, "data_last_week": str(STATE["data_last_week"].date())}


def append_updates(new):
    """Merge weekly rows into data/price_updates.csv (same series+week -> replaced)."""
    cols = ["week", "vegetable", "market", "price_type", "price"]
    old = pd.read_csv(pf.UPDATES_FILE) if os.path.exists(pf.UPDATES_FILE) else pd.DataFrame(columns=cols)
    allr = (pd.concat([old, new[cols]], ignore_index=True) if len(old) else new[cols].copy()).drop_duplicates(subset=cols[:4], keep="last")
    allr.sort_values(cols[:4]).to_csv(pf.UPDATES_FILE, index=False)
    return int(len(new))
