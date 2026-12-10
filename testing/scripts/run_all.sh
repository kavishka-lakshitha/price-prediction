#!/usr/bin/env bash
# FreshLanka - run ALL tests and build the reports (Linux / Mac). Usage:  bash scripts/run_all.sh
set -u
cd "$(dirname "$0")/.."
if [ ! -x .venv/bin/python ]; then
  python3 -m venv .venv && .venv/bin/python -m pip install -q -r requirements-test.txt
  SP=$(ls -d "../ML Services/.venv/lib/python3"*/site-packages 2>/dev/null | head -1)
  [ -n "$SP" ] && (cd "$SP" && pwd) > "$(.venv/bin/python -c 'import site;print(site.getsitepackages()[-1])')/freshlanka_ml_libs.pth"
fi
rm -rf reports && mkdir reports
node --test --experimental-test-coverage --test-reporter=spec --test-reporter-destination=reports/node_output.txt \
     --test-reporter=junit --test-reporter-destination=reports/junit_node.xml unit api integration frontend
grep -E "_[0-9]{3}|ℹ (tests|pass|fail)" reports/node_output.txt
.venv/bin/python -m pytest -v --junitxml=reports/junit_python.xml --html=reports/test_report.html --self-contained-html \
  --cov=price_features --cov=predict_api --cov-report=term --cov-report=html:reports/coverage_html --cov-report=json:reports/coverage_python.json
.venv/bin/python scripts/generate_excel.py
(command -v xdg-open >/dev/null && xdg-open reports/test_report.html) || (command -v open >/dev/null && open reports/test_report.html) || true
