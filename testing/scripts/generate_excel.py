"""Builds testing/reports/Test_Cases.xlsx (+ one CSV per sheet) from the latest test results.

Reads:  reports/junit_node.xml, reports/junit_python.xml   (Pass / Fail / skipped)
        reports/actual/*.json                               ("Actual Result" text recorded by each test)
        catalog.py                                          (descriptions, steps, data, expected)
Run:    python testing/scripts/generate_excel.py
"""
import csv
import glob
import json
import os
import re
import sys
import xml.etree.ElementTree as ET

HERE = os.path.dirname(os.path.abspath(__file__))
TESTING = os.path.dirname(HERE)
REPORTS = os.path.join(TESTING, "reports")
sys.path.insert(0, TESTING)
import catalog  # noqa: E402

from openpyxl import Workbook  # noqa: E402
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side  # noqa: E402
from openpyxl.worksheet.datavalidation import DataValidation  # noqa: E402

ID_RE = re.compile(r"(?<![A-Z])([A-Z]{2,4})_(\d{3})")


def load_results():
    status, message = {}, {}
    for xml in glob.glob(os.path.join(REPORTS, "junit_*.xml")):
        for tc in ET.parse(xml).getroot().iter("testcase"):
            m = ID_RE.search(tc.get("name", ""))
            if not m:
                continue
            tid = f"{m.group(1)}-{m.group(2)}"
            fail = tc.find("failure") if tc.find("failure") is not None else tc.find("error")
            skip = tc.find("skipped")
            s = "Fail" if fail is not None else "Not Run" if skip is not None else "Pass"
            prev = status.get(tid)
            if prev == "Fail" or (prev == "Pass" and s == "Not Run"):
                continue
            status[tid] = s
            if fail is not None:
                message[tid] = "FAIL: " + (fail.get("message") or (fail.text or "")).strip().splitlines()[0][:200]
            elif skip is not None:
                message[tid] = "Not run: " + (skip.get("message") or "skipped")
    actual = {}
    for f in sorted(glob.glob(os.path.join(REPORTS, "actual", "*.json")), key=os.path.getmtime):
        actual.update(json.load(open(f, encoding="utf-8")))
    return status, message, actual


def result_for(tid, status, message, actual):
    if tid in catalog.MANUAL:
        return catalog.MANUAL[tid], "Not Run (manual)"
    s = status.get(tid)
    if s is None:
        return "Not run in the last test run", "Not Run"
    if s == "Pass":
        return actual.get(tid, "Passed"), "Pass"
    return message.get(tid, s), s


GREEN, BLUE, YELLOW = "1B5E20", "1F3864", "FFF9C4"
thin = Side(style="thin", color="9E9E9E")
BORDER = Border(left=thin, right=thin, top=thin, bottom=thin)


def write_sheet(wb, title, headers, widths, rows, header_color):
    ws = wb.create_sheet(title)
    ws.append(headers)
    for r in rows:
        ws.append(r)
    for i, w in enumerate(widths, 1):
        ws.column_dimensions[ws.cell(1, i).column_letter].width = w
    for c in ws[1]:
        c.font = Font(bold=True, color="FFFFFF")
        c.fill = PatternFill("solid", fgColor=header_color)
        c.alignment = Alignment(wrap_text=True, vertical="center", horizontal="center")
        c.border = BORDER
    status_col = len(headers)
    for row in ws.iter_rows(min_row=2):
        for c in row:
            c.alignment = Alignment(wrap_text=True, vertical="top")
            c.border = BORDER
        st = row[status_col - 1]
        st.fill = PatternFill("solid", fgColor=YELLOW)
        st.font = Font(bold=True, color={"Pass": "1B5E20", "Fail": "C62828"}.get(st.value, "8D6E00"))
        st.alignment = Alignment(horizontal="center", vertical="top", wrap_text=True)
        row[0].font = Font(bold=True)
    dv = DataValidation(type="list", formula1='"Pass,Fail,Not Run,Not Run (manual)"', allow_blank=True)
    ws.add_data_validation(dv)
    col = ws.cell(1, status_col).column_letter
    dv.add(f"{col}2:{col}{ws.max_row}")
    ws.freeze_panes = "B2"
    ws.row_dimensions[1].height = 30
    with open(os.path.join(REPORTS, title.replace(" ", "_") + ".csv"), "w", newline="", encoding="utf-8-sig") as f:
        csv.writer(f).writerows([headers] + rows)
    return rows


def main():
    os.makedirs(REPORTS, exist_ok=True)
    status, message, actual = load_results()
    wb = Workbook()
    wb.remove(wb.active)

    unit = [[i, d, s, data, e, *result_for(i, status, message, actual)] for i, d, s, data, e in catalog.UNIT]
    write_sheet(wb, "Unit Testing",
                ["Test Case ID", "Test Description", "Test Steps", "Test Data", "Expected Result", "Actual Result", "Status"],
                [11, 34, 34, 34, 32, 44, 12], unit, GREEN)
    api = [[i, ep, sc, st, e, *result_for(i, status, message, actual)] for i, ep, sc, st, e in catalog.API]
    write_sheet(wb, "Backend API Testing",
                ["Test Case ID", "API Endpoint", "Test Scenario", "Test Steps", "Expected Result", "Actual Result", "Status (Pass/Fail)"],
                [11, 30, 28, 32, 38, 44, 12], api, BLUE)
    it = [[i, n, d, s, data, e, *result_for(i, status, message, actual)] for i, n, d, s, data, e in catalog.INTEGRATION]
    write_sheet(wb, "Integration Testing",
                ["Test Case ID", "Test Name", "Description", "Test Steps", "Test Data", "Expected Results", "Actual Results", "Status"],
                [11, 28, 34, 36, 26, 32, 44, 14], it, GREEN)

    out = os.path.join(REPORTS, "Test_Cases.xlsx")
    wb.save(out)

    # summary
    cov = {}
    pj = os.path.join(REPORTS, "coverage_python.json")
    if os.path.exists(pj):
        cov["Python (ML service)"] = json.load(open(pj))["totals"]["percent_covered"]
    nt = os.path.join(REPORTS, "node_output.txt")
    if os.path.exists(nt):
        m = re.search(r"all files\s*\|\s*([\d.]+)", open(nt, encoding="utf-8", errors="ignore").read())
        if m:
            cov["Node.js (backend + app logic)"] = float(m.group(1))
    lines = ["", "FreshLanka test summary", "=" * 62, f"{'Category':<22}{'Total':>7}{'Passed':>8}{'Failed':>8}{'Not run':>9}"]
    for name, rows in (("Unit", unit), ("Backend API", api), ("Integration", it)):
        st = [r[-1] for r in rows]
        lines.append(f"{name:<22}{len(st):>7}{st.count('Pass'):>8}{st.count('Fail'):>8}{len(st) - st.count('Pass') - st.count('Fail'):>9}")
    allst = [r[-1] for r in unit + api + it]
    lines.append(f"{'TOTAL':<22}{len(allst):>7}{allst.count('Pass'):>8}{allst.count('Fail'):>8}{len(allst) - allst.count('Pass') - allst.count('Fail'):>9}")
    lines.append("")
    for k, v in cov.items():
        lines.append(f"Line coverage, {k}: {v:.1f}%")
    lines += ["", "Findings:"] + [f" - {f}" for f in catalog.FINDINGS] + ["", f"Excel: {out}"]
    text = "\n".join(lines)
    print(text)
    open(os.path.join(REPORTS, "summary.txt"), "w", encoding="utf-8").write(text)


if __name__ == "__main__":
    main()
