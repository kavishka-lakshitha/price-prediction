@echo off
REM FreshLanka - bring the price model up to date with the newest CBSL daily price reports:
REM   1) download new report PDFs  2) read the prices  3) add them  4) retrain the model
REM Afterwards restart the ML service (close its window and run start-backend.bat).
cd /d "%~dp0..\ML Services"
if exist ".venv\Scripts\python.exe" (
  set "PY=.venv\Scripts\python.exe"
) else (
  set "PY=python"
)
echo [1/4] Downloading new reports...
%PY% fetch_cbsl_reports.py || goto fail
echo [2/4] Reading prices from the PDFs...
%PY% -m pip install --quiet pdfplumber==0.11.10
%PY% parse_cbsl_reports.py || goto fail
echo [3/4] + [4/4] Adding the prices and retraining (about 2 minutes)...
%PY% update_prices.py data\cbsl_daily_prices.csv --retrain || goto fail
echo Updating the accuracy evidence (model\NEW_DATA_EVIDENCE.md)...
%PY% evaluate_new_data.py || goto fail
echo.
echo Done. Restart the ML service to use the new model.
pause
exit /b 0
:fail
echo.
echo Something failed - see the message above. The old model is still in place.
pause
exit /b 1
