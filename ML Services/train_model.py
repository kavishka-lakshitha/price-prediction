"""
FreshLanka - price forecasting model: training and evaluation
==============================================================
Data: vegetablesSriLanka v1.1.0 (Talagala, Jayarathne and Talagala, CRAN 2026) - observed
daily retail and wholesale prices at the Dambulla and Pettah markets, Aug 2016 - Mar 2026,
averaged to weekly prices (data/vegetablesSriLanka_weekly.csv). Rows added later with
update_prices.py (data/price_updates.csv) are included automatically.

What is trained
  For each forecast horizon h = 1, 2 and 4 weeks ahead, an ensemble of three models
  (gradient boosting with absolute-error loss, extra trees, ridge regression) predicts
  log(price in h weeks / last observed price). The three predictions are averaged.
  An 80% price range comes from two quantile gradient-boosting models (10th / 90th
  percentile), widened by conformal calibration so that it really covers ~80% of prices.

How it is evaluated (no leakage)
  Time-ordered split: models are trained only on target weeks before 1 Jan 2024 and
  tested on Jan 2024 - the last week of data (Dec 2026 after the CBSL update). Baselines: mean price per series, 4-week moving average,
  naive (last week's price), and the previous FreshLanka Random Forest.
  After evaluation the same configuration is refitted on all data for the live service.

Usage:   python train_model.py            (about 1-2 minutes)
Outputs: model/  (forecast_models.joblib, model_meta.json, seasonal.json, results, figures)
"""
import json
import os
import sys
import time
from datetime import datetime, timezone

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import ExtraTreesRegressor, HistGradientBoostingRegressor, RandomForestRegressor
from sklearn.inspection import permutation_importance
from sklearn.linear_model import Ridge

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import price_features as pf

OUT = os.path.join(pf.HERE, "model")
os.makedirs(OUT, exist_ok=True)
SEED = 42
TEST_START = pd.Timestamp("2024-01-01")
HORIZONS = [1, 2, 4]
COVERAGE = 0.80
CALIBRATION_WEEKS = 104          # last two years before the cut-off calibrate the price range

# District -> nearest of the two markets in the dataset (Pettah = Colombo Manning Market,
# Dambulla = Dambulla Dedicated Economic Centre). Used by the backend to pick a series.
DISTRICT_MARKET = {
    **{d: "Pettah" for d in ["Colombo", "Gampaha", "Kalutara", "Galle", "Matara", "Hambantota",
                             "Ratnapura", "Kegalle", "Puttalam"]},
    **{d: "Dambulla" for d in ["Matale", "Kandy", "Nuwara Eliya", "Badulla", "Monaragala", "Anuradhapura",
                               "Polonnaruwa", "Kurunegala", "Trincomalee", "Batticaloa", "Ampara", "Jaffna",
                               "Kilinochchi", "Mannar", "Mullaitivu", "Vavuniya"]},
}


def point_models():
    return {
        "gradient_boosting": HistGradientBoostingRegressor(loss="absolute_error", max_depth=4, learning_rate=0.05,
                                                           max_iter=400, random_state=SEED),
        "extra_trees": ExtraTreesRegressor(n_estimators=200, min_samples_leaf=20, max_features=0.5,
                                           random_state=SEED, n_jobs=-1),
        "ridge": Ridge(alpha=1.0),
    }


def quantile_model(q):
    return HistGradientBoostingRegressor(loss="quantile", quantile=q, max_depth=4, learning_rate=0.05,
                                         max_iter=300, random_state=SEED)


def fit_ensemble(X, t):
    return [m.fit(X, t) for m in point_models().values()]


def predict_ensemble(members, X):
    return np.mean([m.predict(X) for m in members], axis=0)


def fit_interval(X, t, weeks):
    """Conformalised quantile regression: fit the 10%/90% models on all but the last
    CALIBRATION_WEEKS, measure how far real prices fall outside on those weeks, widen by
    that amount, then refit the quantile models on everything."""
    a = (1 - COVERAGE) / 2
    cut = weeks.max() - pd.Timedelta(weeks=CALIBRATION_WEEKS)
    fit, cal = weeks <= cut, weeks > cut
    lo, hi = quantile_model(a).fit(X[fit], t[fit]), quantile_model(1 - a).fit(X[fit], t[fit])
    score = np.maximum(lo.predict(X[cal]) - t[cal], t[cal] - hi.predict(X[cal]))
    n = int(cal.sum())
    q = float(np.quantile(score, min(1.0, np.ceil((n + 1) * COVERAGE) / n)))
    return {"lo": quantile_model(a).fit(X, t), "hi": quantile_model(1 - a).fit(X, t), "q": q}


def metrics(y, p):
    y, p = np.asarray(y, float), np.asarray(p, float)
    return {"MAE": float(np.mean(np.abs(y - p))), "RMSE": float(np.sqrt(np.mean((y - p) ** 2))),
            "R2": float(1 - np.sum((y - p) ** 2) / np.sum((y - y.mean()) ** 2)),
            "MAPE": float(np.mean(np.abs(y - p) / y) * 100)}


def horizon_rows(d, h):
    """Rows whose target (price h weeks after the forecast week starts) is observed."""
    fut = d.groupby("sid")["price"].shift(-(h - 1))
    r = d.assign(target_price=fut, target_week=d["week"] + pd.Timedelta(weeks=h - 1)).dropna(subset=["target_price"])
    return r.assign(target=np.log(r["target_price"] / r["lag_1"])).reset_index(drop=True)


def main():
    t_start = time.time()
    prices = pf.load_prices()
    d = pf.usable(pf.build_features(pf.make_panel(prices)))
    feature_cols = list(pf.feature_matrix(d).columns)
    desc = {"source": "vegetablesSriLanka v1.1.0 (CRAN, 2026) + CBSL Daily Price Reports Mar-Dec 2026 (data/price_updates.csv), weekly means of daily prices",
            "observed_weekly_prices": int(len(prices)), "series": int(prices["sid"].nunique()),
            "vegetables": sorted(prices["veg"].unique().tolist()), "markets": sorted(prices["market"].unique().tolist()),
            "price_types": sorted(prices["type"].unique().tolist()),
            "first_week": str(prices["week"].min().date()), "last_week": str(prices["week"].max().date()),
            "updates_rows": int(len(pd.read_csv(pf.UPDATES_FILE))) if os.path.exists(pf.UPDATES_FILE) else 0}
    print("data:", desc)

    evaluation, per_veg_all, test_frames, bundle = {}, {}, {}, {"feature_cols": feature_cols, "horizons": {}}
    for h in HORIZONS:
        r = horizon_rows(d, h)
        X, t = pf.feature_matrix(r, feature_cols), r["target"].values
        tr = (r["target_week"] < TEST_START).values
        te = (r["week"] >= TEST_START).values
        y, last = r.loc[te, "target_price"].values, r.loc[te, "lag_1"].values

        # ---- evaluation models (trained before 2024 only)
        t0 = time.time()
        members = fit_ensemble(X[tr], t[tr])
        e = predict_ensemble(members, X[te]); pred = last * np.exp(e)
        iv = fit_interval(X[tr], t[tr], r.loc[tr, "week"])
        lo = last * np.exp(iv["lo"].predict(X[te]) - iv["q"]); hi = last * np.exp(iv["hi"].predict(X[te]) + iv["q"])
        fit_s = time.time() - t0

        means = r[tr].groupby("sid")["price"].mean()
        preds = {"Mean price per vegetable, market and type": r.loc[te, "sid"].map(means).values,
                 "4-week moving average": r.loc[te, "rolling_mean_4"].values,
                 "Naive (last observed price)": last}
        if h == 1:   # the previous FreshLanka model (Random Forest, original 10 features), for comparison
            old_cols = ["weekofyear", "month", "chg_1", "chg_2", "chg_4w", "vs_12w_mean", "vs_last_year",
                        "vs_other_markets", "veg_momentum", "dambulla_wholesale_chg"]
            Xo = X[[c for c in X.columns if c in old_cols or c.startswith(("vegetable_", "type_", "market_"))]]
            rf = RandomForestRegressor(n_estimators=400, min_samples_leaf=20, max_features=0.5, random_state=SEED, n_jobs=-1)
            preds["Previous model (Random Forest)"] = last * np.exp(rf.fit(Xo[tr], t[tr]).predict(Xo[te]))
            for name, m in point_models().items():
                preds[f"Single model: {name.replace('_', ' ')}"] = last * np.exp(m.fit(X[tr], t[tr]).predict(X[te]))
        preds["FreshLanka ensemble (new)"] = pred
        res = {k: metrics(y, v) for k, v in preds.items()}

        chg = np.log(y / last); clear = np.abs(chg) > 0.05
        res["FreshLanka ensemble (new)"].update({
            "direction_accuracy_clear_moves": float(np.mean(np.sign(chg[clear]) == np.sign(e[clear]))),
            "clear_moves": int(clear.sum()),
            "range_coverage": float(np.mean((y >= lo) & (y <= hi))),
            "median_range_width_pct": float(np.median((hi - lo) / pred) * 100),
            "improvement_vs_naive_pct": float((1 - res["FreshLanka ensemble (new)"]["MAE"] / res["Naive (last observed price)"]["MAE"]) * 100),
            "test_rows": int(te.sum()), "train_rows": int(tr.sum()), "fit_seconds": round(fit_s, 1)})
        evaluation[h] = res

        pv = pd.DataFrame({"veg": r.loc[te, "veg"].values, "y": y, "p": pred, "n": last})
        per_veg_all[h] = {v: {"MAE": float(np.mean(np.abs(g.y - g.p))), "MAPE": float(np.mean(np.abs(g.y - g.p) / g.y) * 100),
                              "Naive MAE": float(np.mean(np.abs(g.y - g.n)))} for v, g in pv.groupby("veg")}
        test_frames[h] = r.loc[te, ["sid", "week", "target_week", "veg", "market", "type", "lag_1", "target_price"]].assign(
            prediction=pred, low=lo, high=hi)
        if h == 1:
            eval_h1 = {"X_test": X[te], "y_log": t[te], "members": members}
        print(f"h={h}: ensemble MAE {res['FreshLanka ensemble (new)']['MAE']:.2f} vs naive "
              f"{res['Naive (last observed price)']['MAE']:.2f}  coverage {res['FreshLanka ensemble (new)']['range_coverage']:.3f}")

        # ---- production models: same configuration refitted on ALL observed data
        bundle["horizons"][h] = {"members": fit_ensemble(X, t), **fit_interval(X, t, r["week"])}

    # ---- robustness: one-week model retrained for three different test years
    r1 = horizon_rows(d, 1); X1 = pf.feature_matrix(r1, feature_cols)
    by_year = {}
    for yr in [2023, 2024, 2025]:
        a = (r1["target_week"] < f"{yr}-01-01").values
        b = ((r1["week"] >= f"{yr}-01-01") & (r1["week"] < f"{yr + 1}-01-01")).values
        p = r1.loc[b, "lag_1"].values * np.exp(predict_ensemble(fit_ensemble(X1[a], r1["target"].values[a]), X1[b]))
        yb = r1.loc[b, "target_price"].values
        ms = r1[a].groupby("sid")["price"].mean()
        by_year[str(yr)] = {"Ensemble MAE": metrics(yb, p)["MAE"], "Naive MAE": metrics(yb, r1.loc[b, "lag_1"])["MAE"],
                            "Mean baseline MAE": metrics(yb, r1.loc[b, "sid"].map(ms))["MAE"],
                            "Ensemble R2": metrics(yb, p)["R2"], "test_rows": int(b.sum())}

    # ---- which features matter (permutation importance of the one-week ensemble on the test period)
    class Ens:
        def __init__(s, m): s.m = m
        def fit(s, *a): return s
        def predict(s, X): return predict_ensemble(s.m, X)
    pi = permutation_importance(Ens(eval_h1["members"]), eval_h1["X_test"], eval_h1["y_log"], n_repeats=3,
                                random_state=SEED, scoring="neg_mean_absolute_error")
    importance = pd.Series(pi.importances_mean, index=feature_cols).sort_values(ascending=False)

    # ---- seasonal pattern (descriptive, from all observed years)
    seasonal = {}
    for sid, g in prices.groupby("sid"):
        g = g.set_index("week")["price"].asfreq("7D")
        year_mean = g.rolling(52, center=True, min_periods=26).mean()
        idx = (g / year_mean).dropna()
        month_index = idx.groupby(idx.index.month).median()
        fwd = np.log(g.shift(-4) / g).dropna()
        woy = fwd.groupby(fwd.index.isocalendar().week.values)
        seasonal[sid] = {
            "month_index": {int(m): round(float(v), 3) for m, v in month_index.items()},
            "next_4_weeks": {int(w): {"median_change_pct": round(float(np.expm1(v.median()) * 100), 1),
                                      "same_direction_share": round(float(max((v > 0).mean(), (v < 0).mean())), 2),
                                      "years": int(len(v))} for w, v in woy},
        }

    # ---- save
    bundle.update({"version": 2, "trained_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                   "data_last_week": desc["last_week"]})
    joblib.dump(bundle, os.path.join(OUT, "forecast_models.joblib"), compress=3)
    json.dump(seasonal, open(os.path.join(OUT, "seasonal.json"), "w"))
    ens = {h: evaluation[h]["FreshLanka ensemble (new)"] for h in HORIZONS}
    meta = {
        "model": "Ensemble of gradient boosting (absolute error), extra trees and ridge regression",
        "target": "log(price h weeks ahead / last observed price)",
        "horizons_weeks": HORIZONS, "range_coverage_target": COVERAGE,
        "vegetables": desc["vegetables"], "markets": desc["markets"], "price_types": desc["price_types"],
        "district_market": DISTRICT_MARKET, "regions": sorted(DISTRICT_MARKET),
        "data": desc, "trained_at": bundle["trained_at"],
        "evaluation_train_period": ["2016-09-26", "2023-12-25"],
        "evaluation_test_period": [str(TEST_START.date()), desc["last_week"]],
        "test_mae": {h: round(ens[h]["MAE"], 2) for h in HORIZONS},
        "test_mape": {h: round(ens[h]["MAPE"], 2) for h in HORIZONS},
        "naive_mae": {h: round(evaluation[h]["Naive (last observed price)"]["MAE"], 2) for h in HORIZONS},
        "range_coverage": {h: round(ens[h]["range_coverage"], 3) for h in HORIZONS},
        "typical_error_by_vegetable": {h: {v: {"mae": round(x["MAE"], 2), "mape": round(x["MAPE"], 1)}
                                           for v, x in per_veg_all[h].items()} for h in HORIZONS},
        "feature_count": len(feature_cols),
    }
    json.dump(meta, open(os.path.join(OUT, "model_meta.json"), "w"), indent=2)

    rows = []
    for h in HORIZONS:
        for k, v in evaluation[h].items():
            rows.append({"horizon_weeks": h, "model": k, **{m: v[m] for m in ("MAE", "RMSE", "R2", "MAPE")}})
    pd.DataFrame(rows).round(3).to_csv(os.path.join(OUT, "results_by_horizon.csv"), index=False)
    pd.DataFrame([{"horizon_weeks": h, "vegetable": v, **x} for h in HORIZONS for v, x in per_veg_all[h].items()]).round(2) \
        .to_csv(os.path.join(OUT, "results_per_vegetable.csv"), index=False)
    pd.DataFrame(by_year).T.round(3).to_csv(os.path.join(OUT, "results_by_test_year.csv"))
    importance.round(5).to_csv(os.path.join(OUT, "feature_importance.csv"), header=["importance"])
    pd.concat([f.assign(horizon_weeks=h) for h, f in test_frames.items()]).round(2) \
        .to_csv(os.path.join(OUT, "test_predictions.csv"), index=False)
    summary = {"data": desc, "evaluation": evaluation, "per_vegetable": per_veg_all, "by_test_year": by_year,
               "importance_top12": importance.head(12).round(4).to_dict(), "total_seconds": round(time.time() - t_start, 1)}
    json.dump(summary, open(os.path.join(OUT, "summary.json"), "w"), indent=2, default=float)

    try:
        make_figures(evaluation, by_year, importance, test_frames, prices)
    except Exception as ex:  # figures are optional (matplotlib may be missing)
        print("figures skipped:", ex)
    print(json.dumps({"test_mae": meta["test_mae"], "naive_mae": meta["naive_mae"], "range_coverage": meta["range_coverage"],
                      "seconds": summary["total_seconds"]}, indent=1))


def make_figures(evaluation, by_year, importance, test_frames, prices):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 10, "axes.spines.top": False, "axes.spines.right": False})
    GREY, BLUE, GREEN, ORANGE = "#9AA5B1", "#3B6EA5", "#2E7D32", "#D9822B"

    # 1. one-week comparison
    e1 = evaluation[1]
    order = ["Mean price per vegetable, market and type", "4-week moving average", "Naive (last observed price)",
             "Previous model (Random Forest)", "FreshLanka ensemble (new)"]
    labels = ["Mean\nbaseline", "4-week\naverage", "Naive\n(last week)", "Previous\nRandom Forest", "New\nensemble"]
    cols = [GREY, GREY, BLUE, ORANGE, GREEN]
    fig, ax = plt.subplots(1, 2, figsize=(10.5, 3.7))
    for a, m, title in zip(ax, ["MAE", "R2"], ["MAE (Rs/kg) - lower is better", "R² - higher is better"]):
        vals = [e1[o][m] for o in order]
        bars = a.bar(labels, vals, color=cols, width=0.62); a.set_title(title, fontsize=10); a.axhline(0, color="black", lw=0.6)
        for b, v in zip(bars, vals):
            a.text(b.get_x() + b.get_width() / 2, v + (2 if m == "MAE" else (0.02 if v >= 0 else -0.08)),
                   f"{v:.2f}" if m == "R2" else f"{v:.1f}", ha="center", fontsize=8)
        a.tick_params(axis="x", labelsize=8)
        if m == "R2": a.set_ylim(-0.45, 1.0)
    fig.suptitle(f"Next-week forecasts on observed prices, Jan 2024 - {prices['week'].max():%b %Y}", fontsize=11)
    fig.tight_layout(); fig.savefig(os.path.join(OUT, "fig_model_comparison.png"), dpi=200); plt.close(fig)

    # 2. accuracy by horizon
    hs = sorted(evaluation)
    fig, ax = plt.subplots(figsize=(7.2, 3.6)); x = np.arange(len(hs)); w = 0.26
    for i, (k, c, lab) in enumerate([("Mean price per vegetable, market and type", GREY, "Mean baseline"),
                                     ("Naive (last observed price)", BLUE, "Naive"), ("FreshLanka ensemble (new)", GREEN, "Ensemble")]):
        v = [evaluation[h][k]["MAE"] for h in hs]
        bars = ax.bar(x + (i - 1) * w, v, w, color=c, label=lab)
        for b in bars: ax.text(b.get_x() + b.get_width() / 2, b.get_height() + 1.5, f"{b.get_height():.0f}", ha="center", fontsize=7)
    ax.set_xticks(x); ax.set_xticklabels([f"{h} week{'s' if h > 1 else ''} ahead" for h in hs]); ax.set_ylabel("MAE (Rs/kg)")
    ax.legend(frameon=False, fontsize=8); ax.set_title(f"Forecast error by horizon (test Jan 2024 - {prices['week'].max():%b %Y})", fontsize=10)
    fig.tight_layout(); fig.savefig(os.path.join(OUT, "fig_accuracy_by_horizon.png"), dpi=200); plt.close(fig)

    # 3. actual vs predicted (one week)
    f1 = test_frames[1]
    fig, ax = plt.subplots(figsize=(5.2, 5)); mx = float(np.percentile(f1.target_price, 99.5))
    ax.scatter(f1.target_price, f1.prediction, s=5, alpha=0.35, color=GREEN); ax.plot([0, mx], [0, mx], "k--", lw=1)
    ax.set_xlim(0, mx); ax.set_ylim(0, mx); ax.set_xlabel("Actual price (Rs/kg)"); ax.set_ylabel("Predicted price (Rs/kg)")
    ax.set_title("Ensemble: actual vs predicted next-week price", fontsize=10)
    fig.tight_layout(); fig.savefig(os.path.join(OUT, "fig_actual_vs_predicted.png"), dpi=200); plt.close(fig)

    # 4. forecast example with 80% range
    ex = f1[f1.sid == "Carrot|Retail|Dambulla"].set_index("target_week").sort_index()
    ex = ex.reindex(pd.date_range(ex.index.min(), ex.index.max(), freq="7D"))
    fig, ax = plt.subplots(figsize=(10, 3.4))
    ax.fill_between(ex.index, ex.low, ex.high, color=GREEN, alpha=0.15, label="80% price range")
    ax.plot(ex.index, ex.target_price, color=BLUE, lw=1.4, label="Actual")
    ax.plot(ex.index, ex.prediction, color=GREEN, lw=1.2, ls="--", label="Forecast (one week ahead)")
    ax.set_ylabel("Price (Rs/kg)"); ax.legend(frameon=False, fontsize=8)
    ax.set_title("Carrot, Dambulla retail: next-week forecast and price range", fontsize=10)
    fig.tight_layout(); fig.savefig(os.path.join(OUT, "fig_forecast_example.png"), dpi=200); plt.close(fig)

    # 5. feature importance
    top = importance.head(12)[::-1]
    fig, ax = plt.subplots(figsize=(6.5, 4.2)); ax.barh(top.index, top.values, color=BLUE)
    ax.set_xlabel("Increase in MAE of log change when shuffled"); ax.set_title("Permutation importance (top 12)", fontsize=10)
    fig.tight_layout(); fig.savefig(os.path.join(OUT, "fig_feature_importance.png"), dpi=200); plt.close(fig)

    # 6. robustness by year
    yy = pd.DataFrame(by_year).T
    fig, ax = plt.subplots(figsize=(7.5, 3.4)); x = np.arange(len(yy)); w = 0.26
    for i, (c, col) in enumerate([("Mean baseline MAE", GREY), ("Naive MAE", BLUE), ("Ensemble MAE", GREEN)]):
        bars = ax.bar(x + (i - 1) * w, yy[c].astype(float), w, color=col, label=c.replace(" MAE", ""))
        for b in bars: ax.text(b.get_x() + b.get_width() / 2, b.get_height() + 2, f"{b.get_height():.0f}", ha="center", fontsize=7)
    ax.set_xticks(x); ax.set_xticklabels([f"Test year {k}" for k in yy.index]); ax.set_ylabel("MAE (Rs/kg)")
    ax.legend(frameon=False, fontsize=8); ax.set_title("Robustness: retrained for three different test years", fontsize=10)
    fig.tight_layout(); fig.savefig(os.path.join(OUT, "fig_by_year.png"), dpi=200); plt.close(fig)


if __name__ == "__main__":
    main()
