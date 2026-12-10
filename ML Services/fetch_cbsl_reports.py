"""
FreshLanka - download the Central Bank of Sri Lanka "Daily Price Report" PDFs
==============================================================================
These reports are the source of the vegetable prices in the dataset (Pettah and
Dambulla, wholesale and retail, Rs/kg). This script only DOWNLOADS them into
    ML Services/data/cbsl_reports/price_report_YYYYMMDD_e.pdf
Files already downloaded are skipped, so it is safe to run again later to fetch
only the newest days. Weekends / holidays have no report and are skipped.

Usage:
    python fetch_cbsl_reports.py                 # from 2026-02-16 up to today
    python fetch_cbsl_reports.py 2026-11-01      # from a chosen date
Uses only the Python standard library.
"""
import datetime as dt
import os
import sys
import time
import urllib.error
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "data", "cbsl_reports")
URL = "https://www.cbsl.gov.lk/sites/default/files/cbslweb_documents/statistics/pricerpt/price_report_{:%Y%m%d}_e.pdf"
# starts 3 weeks before the dataset ends (2026-03-09) so the new data can be checked against it
DEFAULT_START = dt.date(2026, 2, 16)


def fetch(day):
    path = os.path.join(OUT, f"price_report_{day:%Y%m%d}_e.pdf")
    if os.path.exists(path) and os.path.getsize(path) > 10_000:
        return "have"
    req = urllib.request.Request(URL.format(day), headers={"User-Agent": "Mozilla/5.0 (FreshLanka student project)"})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=40) as r:
                data = r.read()
            if not data.startswith(b"%PDF"):
                return "none"
            with open(path, "wb") as f:
                f.write(data)
            return "new"
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return "none"          # no report that day (holiday)
            time.sleep(2 + attempt * 3)
        except Exception:
            time.sleep(2 + attempt * 3)
    return "error"


def main():
    start = dt.date.fromisoformat(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_START
    end = dt.date.today()
    os.makedirs(OUT, exist_ok=True)
    days = [start + dt.timedelta(n) for n in range((end - start).days + 1)]
    days = [d for d in days if d.weekday() < 5]
    print(f"Downloading CBSL daily price reports {start} -> {end} ({len(days)} weekdays) into\n  {OUT}\n")
    count = {"new": 0, "have": 0, "none": 0, "error": 0}
    for i, d in enumerate(days, 1):
        s = fetch(d)
        count[s] += 1
        mark = {"new": "downloaded", "have": "already have", "none": "no report", "error": "FAILED"}[s]
        print(f"  [{i:3d}/{len(days)}] {d}  {mark}")
        if s == "new":
            time.sleep(0.4)            # be polite to the CBSL server
    print(f"\nDone: {count['new']} downloaded, {count['have']} already here, "
          f"{count['none']} days without a report, {count['error']} failed.")
    total = len([f for f in os.listdir(OUT) if f.endswith('.pdf')])
    print(f"{total} report PDFs are now in data/cbsl_reports.")
    if count["error"]:
        print("Some downloads failed (internet?) - run this again; it only fetches the missing ones.")


if __name__ == "__main__":
    main()
