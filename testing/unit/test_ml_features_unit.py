"""UNIT TESTS of the ML feature code and model (UT_022 – UT_026).
Run:  pytest unit -v      (from the testing folder)
"""
import os

import numpy as np
import pandas as pd
import pytest
from fastapi import HTTPException

from conftest import TEST_DATA


def test_UT_022_monday_week_start(pf, record_actual):
    """UT-022 monday() moves any date to the Monday of its week."""
    assert pf.monday("2026-12-09") == pd.Timestamp("2026-12-07")    # Wednesday
    assert pf.monday("2026-12-07") == pd.Timestamp("2026-12-07")    # already Monday
    assert pf.monday("2026-12-13 18:30") == pd.Timestamp("2026-12-07")  # Sunday evening
    record_actual("UT-022", "Wed 2026-12-09, Mon 2026-12-07 and Sun 2026-12-13 18:30 all → 2026-12-07")


def test_UT_023_safe_log_ratio_edge_cases(pf, record_actual):
    """UT-023 _safe_log_ratio(): normal values, zero and missing values do not crash."""
    out = pf._safe_log_ratio([110, 100, 5, np.nan], [100, 0, 0, 100])
    assert out[0] == pytest.approx(np.log(1.1))
    assert np.isinf(out[1]) and np.isinf(out[2])
    assert np.isnan(out[3])
    record_actual("UT-023", f"log(110/100)={out[0]:.4f}; divide by zero → inf (no error); NaN input → NaN")


def test_UT_024_load_prices_cleaning_and_updates(pf, record_actual):
    """UT-024 load_prices(): drops prices below Rs 5 and unknown items, renames items, applies updates."""
    d = pf.load_prices(os.path.join(TEST_DATA, "prices_sample.csv"),
                       os.path.join(TEST_DATA, "price_updates_sample.csv"))
    carrot = d[d.veg == "Carrot"].set_index("week")["price"]
    assert len(carrot) == 2                                         # Rs 3 row removed
    assert carrot[pd.Timestamp("2025-01-13")] == 275                # Wednesday update replaced Monday's 260
    assert set(d.veg) == {"Carrot", "Onion"}                        # Leeks is not a model vegetable
    assert d.sid.iloc[0].count("|") == 2
    record_actual("UT-024", "Rs 3 price dropped, 'Big Onion (Imp)'→Onion, Leeks ignored, update 2025-01-15 replaced week 2025-01-13 (260→275)")


def test_UT_025_features_use_only_past_prices(pf, record_actual):
    """UT-025 build_features(): lag_1 is last week's price, and this week's price never leaks into its own features."""
    weeks = pd.date_range("2024-01-01", periods=20, freq="7D")
    prices = pd.DataFrame({"veg": "Carrot", "type": "Wholesale", "market": "Dambulla", "week": weeks,
                           "price": np.arange(200, 220, dtype=float), "sid": "Carrot|Wholesale|Dambulla", "is_custom": False})
    d1 = pf.build_features(pf.make_panel(prices))
    changed = prices.copy()
    changed.loc[15, "price"] = 9999                                  # change the price of week 15 only
    d2 = pf.build_features(pf.make_panel(changed))
    assert d1.loc[15, "lag_1"] == 214                                # price of week 14
    cols = [c for c in pf.NUMERIC_FEATURES + pf.REQUIRED_LAGS if c in d1.columns]
    pd.testing.assert_series_equal(d1.loc[15, cols], d2.loc[15, cols], check_names=False)
    assert len(pf.usable(d1)) < len(d1)                              # early weeks without history are dropped
    record_actual("UT-025", f"lag_1 of week 15 = 214 (week 14); changing week 15 to 9999 left its {len(cols)} features unchanged; usable() dropped {len(d1) - len(pf.usable(d1))} early rows")


def test_UT_026_model_prediction_and_input_check(ml_api, record_actual):
    """UT-026 _forecast_row() gives 1/2/4-week forecasts inside the range; _check() rejects unsupported input."""
    row = ml_api.STATE["next_rows"].loc["Carrot|Wholesale|Dambulla"].copy()
    row["sid"], row["veg"], row["type"], row["market"] = "Carrot|Wholesale|Dambulla", "Carrot", "Wholesale", "Dambulla"
    last, out = ml_api._forecast_row(row)
    assert [f["horizon_weeks"] for f in out] == [1, 2, 4]
    assert all(f["low"] <= f["predicted_price"] <= f["high"] and f["predicted_price"] > 0 for f in out)
    with pytest.raises(HTTPException) as e:
        ml_api._check("Leeks", "Dambulla", "Wholesale")
    assert e.value.status_code == 400 and "Unsupported vegetable 'Leeks'" in e.value.detail
    f1 = out[0]
    record_actual("UT-026", f"Carrot: last Rs {last:.0f}, next week Rs {f1['predicted_price']} (range {f1['low']}–{f1['high']}); 'Leeks' → HTTP 400")
