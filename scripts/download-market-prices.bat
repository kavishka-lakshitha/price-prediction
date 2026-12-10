@echo off
REM FreshLanka - download the newest CBSL daily price reports (for the price model)
cd /d "%~dp0..\ML Services"
if exist ".venv\Scripts\python.exe" (
  set "PY=.venv\Scripts\python.exe"
) else (
  set "PY=python"
)
%PY% fetch_cbsl_reports.py %1
echo.
pause
