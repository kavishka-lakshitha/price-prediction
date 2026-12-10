"""
FreshLanka - read the CBSL Daily Price Report PDFs into a price table
=====================================================================
Reads every data/cbsl_reports/price_report_YYYYMMDD_e.pdf (see fetch_cbsl_reports.py),
takes the table "Wholesale and Retail Prices: Selected Food Commodities" and keeps
TODAY's price of the 9 vegetables the model uses, for Pettah and Dambulla,
wholesale and retail. Output (the format update_prices.py reads):
    data/cbsl_daily_prices.csv   date,vegetable,market,price_type,price

Usage:  python parse_cbsl_reports.py          (needs:  pip install pdfplumber)
Then:   python update_prices.py data/cbsl_daily_prices.csv --retrain
"""
import csv
import glob
import os
import re
import sys

import pdfplumber

HERE = os.path.dirname(os.path.abspath(__file__))
IN_DIR = os.path.join(HERE, "data", "cbsl_reports")
OUT = os.path.join(HERE, "data", "cbsl_daily_prices.csv")

# row name in the report -> vegetable name used by the app / model
ITEMS = [
    (r"Beans", "Beans"), (r"Carrot", "Carrot"), (r"Cabbage", "Cabbage"), (r"Tomato", "Tomato"),
    (r"Brinjal", "Brinjal"), (r"Pumpkin", "Pumpkin"), (r"Snake\s*gourd", "Snake Gourd"),
    (r"Big\s*Onion\s*\((?:Imp|lmp|Imported)\.?\)", "Onion"), (r"Potato\s*\(Local\)", "Potato"),
]
ROW = [(re.compile(rf"^\s*{pat}\s+Rs\.?\s*/\s*kg\s+(.*)$", re.I), veg) for pat, veg in ITEMS]
VALUE = re.compile(r"n\.?a\.?|\d[\d ,]*\.\d{2}", re.I)
# 10 values per row: Pettah W (yest, today), Dambulla W, Pettah R, Dambulla R, Narahenpita R
TODAY = {1: ("Pettah", "Wholesale"), 3: ("Dambulla", "Wholesale"), 5: ("Pettah", "Retail"), 7: ("Dambulla", "Retail")}


def number(tok):
    if tok.lower().startswith("n"):
        return None
    return float(tok.replace(" ", "").replace(",", ""))


def parse(path):
    date = re.search(r"(\d{4})(\d{2})(\d{2})", os.path.basename(path))
    date = f"{date.group(1)}-{date.group(2)}-{date.group(3)}"
    rows, problems = [], []
    with pdfplumber.open(path) as pdf:
        text = "\n".join(p.extract_text() or "" for p in pdf.pages)
    if "Selected Food Commodities" not in text:
        return date, rows, ["no price table"]
    found = set()
    for line in text.splitlines():
        for rx, veg in ROW:
            m = rx.match(line)
            if not m or veg in found:
                continue
            vals = VALUE.findall(m.group(1))
            if len(vals) != 10:
                problems.append(f"{veg}: {len(vals)} values")
                continue
            found.add(veg)
            for i, (market, ptype) in TODAY.items():
                v = number(vals[i])
                if v is not None and 5 <= v <= 5000:
                    rows.append({"date": date, "vegetable": veg, "market": market, "price_type": ptype, "price": v})
    missing = [v for _, v in ITEMS if v not in found]
    if missing:
        problems.append("missing " + ", ".join(missing))
    return date, rows, problems


def main():
    files = sorted(glob.glob(os.path.join(IN_DIR, "price_report_*_e.pdf")))
    if not files:
        sys.exit(f"No reports in {IN_DIR} - run fetch_cbsl_reports.py first.")
    allrows, bad = [], 0
    for f in files:
        try:
            date, rows, problems = parse(f)
        except Exception as e:
            date, rows, problems = os.path.basename(f), [], [f"unreadable ({e})"]
        allrows += rows
        if problems:
            bad += 1
            print(f"  {date}: {'; '.join(problems)}")
    with open(OUT, "w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=["date", "vegetable", "market", "price_type", "price"])
        w.writeheader()
        w.writerows(sorted(allrows, key=lambda r: (r["date"], r["vegetable"], r["market"], r["price_type"])))
    days = len({r["date"] for r in allrows})
    print(f"\nRead {len(files)} reports: {len(allrows)} prices from {days} days "
          f"({min(r['date'] for r in allrows)} to {max(r['date'] for r in allrows)}). {bad} report(s) had notes above.")
    print(f"Saved {os.path.relpath(OUT, HERE)}")


if __name__ == "__main__":
    main()
