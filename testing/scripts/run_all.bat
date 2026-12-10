@echo off
rem FreshLanka - run ALL tests and build the reports (Windows). Usage:  scripts\run_all.bat
cd /d "%~dp0.."
if not exist ".venv\Scripts\python.exe" (
  echo Creating the test environment testing\.venv ...
  python -m venv .venv || goto :err
  .venv\Scripts\python.exe -m pip install -q -r requirements-test.txt || goto :err
  .venv\Scripts\python.exe -c "import pathlib,site;pathlib.Path(site.getsitepackages()[-1],'freshlanka_ml_libs.pth').write_text(str(pathlib.Path('..','ML Services','.venv','Lib','site-packages').resolve()))"
)
if exist reports rmdir /s /q reports
mkdir reports
echo.
echo ===== Node.js tests (unit, API, integration, frontend) =====
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --test --experimental-test-coverage --test-reporter=spec --test-reporter-destination=reports\node_output.txt --test-reporter=junit --test-reporter-destination=reports\junit_node.xml unit api integration frontend
type reports\node_output.txt | findstr /R "^. .*_[0-9][0-9][0-9] ^. tests ^. pass ^. fail"
echo.
echo ===== Python tests (ML unit, ML API, ML integration) =====
.venv\Scripts\python.exe -m pytest -v --junitxml=reports\junit_python.xml --html=reports\test_report.html --self-contained-html --cov=price_features --cov=predict_api --cov-report=term --cov-report=html:reports\coverage_html --cov-report=json:reports\coverage_python.json
echo.
.venv\Scripts\python.exe scripts\generate_excel.py
start "" reports\test_report.html
goto :eof
:err
echo Setup failed. Check that Python 3.11 is installed and "ML Services\.venv" exists.
