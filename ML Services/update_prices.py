"""
FreshLanka - add newer observed market prices
==============================================
The published dataset (vegetablesSriLanka v1.1.0) ends on 9 March 2026. To make the
forecasts current, add newer Dambulla / Pettah prices (for example from the daily
price reports of HARTI or the Central Bank) with this script.

Input: a CSV with these columns (one row per day or per week):
    date,vegetable,market,price_type,price
    2026-11-16,Carrot,Dambulla,Wholesale,280
    2026-11-17,Carrot,Dambulla,Wholesale,290
  vegetable : Beans, Brinjal, Cabbage, Carrot, Onion, Potato, Pumpkin, Snake Gourd, Tomato
  market    : Dambulla or Pettah
  price_type: Retail or Wholesale
  price     : Rs per kg
Daily prices are averaged to weekly prices (weeks start on Monday), as in the dataset.

Usage:
    python update_prices.py new_prices.csv            # add / replace weeks
    python update_prices.py new_prices.csv --retrain  # and retrain the models afterwards
Restart the ML service afterwards (or use POST /prices, which reloads automatically).
"""
import argparse
import os
import subprocess
import sys

import pandas as pd

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import price_features as pf

VEGETABLES = sorted(set(pf.VEG.values()))
MARKETS, TYPES = ["Dambulla", "Pettah"], ["Retail", "Wholesale"]


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("csv")
    ap.add_argument("--retrain", action="store_true")
    a = ap.parse_args()

    d = pd.read_csv(a.csv)
    d.columns = [c.strip().lower() for c in d.columns]
    if "week" in d.columns and "date" not in d.columns:
        d = d.rename(columns={"week": "date"})
    need = {"date", "vegetable", "market", "price_type", "price"}
    if not need.issubset(d.columns):
        sys.exit(f"CSV needs the columns: {', '.join(sorted(need))}")
    d["vegetable"] = d["vegetable"].str.strip().str.title().replace({"Snake gourd": "Snake Gourd"})
    d["market"] = d["market"].str.strip().str.title()
    d["price_type"] = d["price_type"].str.strip().str.title()
    bad = d[~d.vegetable.isin(VEGETABLES) | ~d.market.isin(MARKETS) | ~d.price_type.isin(TYPES)]
    if len(bad):
        sys.exit(f"{len(bad)} row(s) have an unknown vegetable / market / price type, e.g.:\n{bad.head()}")
    d["date"] = pd.to_datetime(d["date"], errors="coerce")
    d["price"] = pd.to_numeric(d["price"], errors="coerce")
    d = d.dropna(subset=["date", "price"])
    d = d[d.price >= pf.MIN_PRICE]
    d["week"] = d["date"].map(pf.monday)
    w = d.groupby(["week", "vegetable", "market", "price_type"], as_index=False)["price"].mean().round(2)
    w["week"] = w["week"].dt.strftime("%Y-%m-%d")

    cols = ["week", "vegetable", "market", "price_type", "price"]
    old = pd.read_csv(pf.UPDATES_FILE) if os.path.exists(pf.UPDATES_FILE) else pd.DataFrame(columns=cols)
    allr = (pd.concat([old, w[cols]], ignore_index=True) if len(old) else w[cols].copy()).drop_duplicates(subset=cols[:4], keep="last")
    os.makedirs(pf.DATA_DIR, exist_ok=True)
    allr.sort_values(cols[:4]).to_csv(pf.UPDATES_FILE, index=False)
    print(f"Added {len(w)} weekly prices ({w.week.min()} to {w.week.max()}). "
          f"{len(allr)} rows now in {os.path.relpath(pf.UPDATES_FILE)}.")
    if a.retrain:
        subprocess.check_call([sys.executable, os.path.join(pf.HERE, "train_model.py")])
    print("Restart the ML service to use the new prices.")


if __name__ == "__main__":
    main()
