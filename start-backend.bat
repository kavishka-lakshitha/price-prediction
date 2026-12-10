@echo off
REM ============================================================
REM  FreshLanka - start the 3 backend services (each in its own window)
REM    ML service      -> http://localhost:8001
REM    Farmer service  -> http://<PC-IP>:5002
REM    Buyer service   -> http://<PC-IP>:5003
REM  PostgreSQL must already be running.
REM ============================================================
cd /d "%~dp0"

REM --- make sure Backend\farmer-service\.env has the database settings (copies missing ones from buyer-service\.env) ---
node "Backend\farmer-service\scripts\repair-env.js"

REM --- ML service (uses ML Services\.venv if it exists) ---
if exist "ML Services\.venv\Scripts\python.exe" (
  set "PY=.venv\Scripts\python.exe"
) else (
  set "PY=python"
)
start "FreshLanka ML :8001" cmd /k "cd /d "%~dp0ML Services" && %PY% -m uvicorn predict_api:app --port 8001"

REM --- Farmer service ---
if not exist "Backend\farmer-service\node_modules" (
  echo Installing farmer-service packages...
  pushd "Backend\farmer-service" & call npm install & popd
)
start "FreshLanka Farmer :5002" cmd /k "cd /d "%~dp0Backend\farmer-service" && npm start"

REM --- Buyer service ---
if not exist "Backend\buyer-service\node_modules" (
  echo Installing buyer-service packages...
  pushd "Backend\buyer-service" & call npm install & popd
)
start "FreshLanka Buyer :5003" cmd /k "cd /d "%~dp0Backend\buyer-service" && npm start"

echo.
echo Backend is starting in 3 new windows.
echo Your PC's Wi-Fi IP address (the phone connects to this):
ipconfig | findstr /C:"IPv4"
echo.
echo Test from your phone's browser:  http://YOUR-IP:5002/health
echo Then run start-app.bat
pause
