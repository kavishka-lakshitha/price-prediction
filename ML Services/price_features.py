"""
FreshLanka - shared price-feature code
=======================================
ONE place that turns weekly prices into model features. Both the training script
(train_model.py) and the prediction service (predict_api.py) import this file, so a
forecast made by the service is built from exactly the same features the model was
trained and evaluated on (tested in tests/test_ml_service.py, ML-11).

Every feature of week t uses only prices from weeks BEFORE t (no target leakage).
"""
import os

import numpy as np
import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(HERE, "data")
BASE_FILE = os.path.join(DATA_DIR, "vegetablesSriLanka_weekly.csv")
UPDATES_FILE = os.path.join(DATA_DIR, "price_updates.csv")

# dataset item name -> name used in the app
VEG = {"Brinjal": "Brinjal", "Cabbage": "Cabbage", "Carrot": "Carrot", "Big Onion (Imp)": "Onion",
       "Potato (Local)": "Potato", "Beans": "Beans", "Tomato": "Tomato", "Pumpkin": "Pumpkin",
       "Snake gourd": "Snake Gourd"}
KEY = ["veg", "type", "market"]
MIN_PRICE = 5.0          # prices below Rs 5/kg are recording errors in the source data

NUMERIC_FEATURES = [
    "weekofyear", "month",
    "chg_1", "chg_2", "chg_4w", "vs_8w_ago",            # recent momentum
    "vs_12w_mean", "vs_last_year",                       # distance from recent / last year's level
    "vs_other_markets", "veg_momentum",                  # the same vegetable in the other market/price type
    "dambulla_wholesale_chg",                            # the main wholesale hub's last change
    "last_year_next_chg", "last_year_4w_chg",            # what happened at this time last year
    "volatility_8w", "rw_spread", "all_veg_momentum",    # risk, retail margin, whole-market moves
]
REQUIRED_LAGS = ["lag_1", "lag_2", "lag_3", "lag_4", "rolling_mean_4", "rolling_mean_12"]


def monday(ts):
    ts = pd.Timestamp(ts).normalize()
    return ts - pd.Timedelta(days=ts.weekday())


def load_prices(base_file=None, updates_file=None):
    """Observed weekly prices (veg, type, market, week, price).
    data/price_updates.csv (added with update_prices.py or POST /prices) is merged on top,
    so the service can forecast from prices newer than the published dataset."""
    base_file = base_file or BASE_FILE
    updates_file = updates_file or UPDATES_FILE
    raw = pd.read_csv(base_file, parse_dates=["week"])
    d = raw[raw["item"].isin(VEG)].copy()
    d["veg"] = d["item"].map(VEG)
    d = d[KEY + ["week", "price"]]
    if updates_file and os.path.exists(updates_file):
        u = pd.read_csv(updates_file, parse_dates=["week"])
        if len(u):
            u = u.rename(columns={"vegetable": "veg", "price_type": "type"})[KEY + ["week", "price"]]
            u["week"] = u["week"].map(monday)
            d = pd.concat([d, u], ignore_index=True)
            d = d.drop_duplicates(subset=KEY + ["week"], keep="last")   # an update replaces the same week
    d = d[d["price"] >= MIN_PRICE].copy()
    d["week"] = pd.to_datetime(d["week"])
    d["sid"] = d["veg"] + "|" + d["type"] + "|" + d["market"]
    d["is_custom"] = False
    return d.sort_values(["sid", "week"]).reset_index(drop=True)


def make_panel(prices, extend_weeks=0):
    """One row per series per week on a complete weekly calendar (missing weeks = NaN).
    extend_weeks adds empty future weeks so features can be built for them."""
    out = []
    for sid, g in prices.groupby("sid", sort=True):
        idx = pd.date_range(g["week"].min(), g["week"].max() + pd.Timedelta(weeks=extend_weeks), freq="7D")
        p = g.set_index("week")["price"].reindex(idx)
        first = g.iloc[0]
        out.append(pd.DataFrame({"week": idx, "price": p.values, "sid": sid, "veg": first["veg"],
                                 "type": first["type"], "market": first["market"],
                                 "is_custom": bool(first["is_custom"])}))
    return pd.concat(out, ignore_index=True)


def _safe_log_ratio(a, b):
    with np.errstate(divide="ignore", invalid="ignore"):
        return np.log(np.asarray(a, float) / np.asarray(b, float))


def build_features(panel):
    """Adds lag and feature columns. Cross-series features (other markets, the Dambulla hub,
    the whole market) are computed from observed market series only, never from a custom
    (marketplace) series, so a custom series is compared with the real markets."""
    d = panel.sort_values(["sid", "week"]).reset_index(drop=True)
    s = d.groupby("sid")["price"]
    for k in [1, 2, 3, 4, 8, 48, 51, 52]:
        d[f"lag_{k}"] = s.shift(k)
    d["rolling_mean_4"] = s.transform(lambda x: x.shift(1).rolling(4, min_periods=3).mean())
    d["rolling_mean_12"] = s.transform(lambda x: x.shift(1).rolling(12, min_periods=8).mean())
    wchg = s.transform(lambda x: np.log(x / x.shift(1)))
    d["volatility_8w"] = wchg.groupby(d["sid"]).transform(lambda x: x.shift(1).rolling(8, min_periods=5).std())

    d["weekofyear"] = d["week"].dt.isocalendar().week.astype(int)
    d["month"] = d["week"].dt.month
    d["chg_1"] = _safe_log_ratio(d.lag_1, d.lag_2)
    d["chg_2"] = _safe_log_ratio(d.lag_2, d.lag_3)
    d["chg_4w"] = _safe_log_ratio(d.lag_1, d.lag_4)
    d["vs_8w_ago"] = _safe_log_ratio(d.lag_1, d.lag_8)
    d["vs_12w_mean"] = _safe_log_ratio(d.lag_1, d.rolling_mean_12)
    d["vs_last_year"] = _safe_log_ratio(d.lag_1, d.lag_52)
    d["last_year_next_chg"] = _safe_log_ratio(d.lag_51, d.lag_52)
    d["last_year_4w_chg"] = _safe_log_ratio(d.lag_48, d.lag_52)

    real = d[~d["is_custom"]]
    # same vegetable, all observed markets/price types, previous two weeks
    vm = real.groupby(["veg", "week"]).agg(vm1=("lag_1", "mean"), vm2=("lag_2", "mean")).reset_index()
    # Dambulla wholesale (the national hub) for the same vegetable
    dw = real[(real.market == "Dambulla") & (real.type == "Wholesale")][["veg", "week", "lag_1", "lag_2"]]
    dw = dw.rename(columns={"lag_1": "dw1", "lag_2": "dw2"})
    # retail / wholesale margin in the same market
    pv = real.pivot_table(index=["veg", "market", "week"], columns="type", values="lag_1")
    sp = pd.DataFrame(columns=["veg", "market", "week", "rw_spread"])
    if "Retail" in pv.columns and "Wholesale" in pv.columns:
        sp = pd.Series(_safe_log_ratio(pv["Retail"], pv["Wholesale"]), index=pv.index, name="rw_spread").reset_index()
    # whole-market move last week (average of every observed series)
    am = real.groupby("week")["chg_1"].mean().rename("all_veg_momentum").reset_index()

    d = d.merge(vm, on=["veg", "week"], how="left").merge(dw, on=["veg", "week"], how="left")
    d = d.merge(sp, on=["veg", "market", "week"], how="left").merge(am, on="week", how="left")
    d["vs_other_markets"] = _safe_log_ratio(d.lag_1, d.vm1)
    d["veg_momentum"] = _safe_log_ratio(d.vm1, d.vm2)
    d["dambulla_wholesale_chg"] = _safe_log_ratio(d.dw1, d.dw2)
    return d.sort_values(["sid", "week"]).reset_index(drop=True)


def feature_matrix(d, feature_cols=None):
    """Numeric features + one-hot vegetable / price type / market. Missing values -> 0
    (0 = 'no change / no difference' for every log-ratio feature)."""
    oh = pd.get_dummies(d[KEY], prefix=["vegetable", "type", "market"]).astype(int)
    X = pd.concat([d[NUMERIC_FEATURES].astype(float), oh], axis=1)
    X = X.replace([np.inf, -np.inf], np.nan).fillna(0.0)
    if feature_cols is not None:
        X = X.reindex(columns=feature_cols, fill_value=0)
    return X


def usable(d):
    """Rows with enough history to make a forecast."""
    return d.dropna(subset=REQUIRED_LAGS)
