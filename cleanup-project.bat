@echo off
REM ============================================================
REM  FreshLanka - tidy the folder (run ONCE)
REM  Nothing is deleted. Unused / leftover files are MOVED to
REM    Downloads\FreshLanka New\_to_delete\
REM  Check the app still works, then delete that folder yourself.
REM ============================================================
setlocal
cd /d "%~dp0"
set "OUT=%~dp0..\_to_delete"
if not exist "%OUT%" mkdir "%OUT%"

echo Moving leftover files to "%OUT%" ...

REM ---- outside the project folder ----
call :mv "..\.env"               "outer\.env"
call :mv "..\.gitignore"         "outer\.gitignore"
call :mv "..\orderController.js" "outer\orderController.js"
if exist "..\CHANGES.md" if not exist "CHANGES.md" move "..\CHANGES.md" "CHANGES.md" >nul && echo   moved CHANGES.md into the project folder

REM ---- old standalone auth service (port 5000) - replaced by farmer-service /api/auth ----
call :mv "Backend\server.js"                "Backend\server.js"
call :mv "Backend\package-lock.json"        "Backend\package-lock.json"
call :mv "Backend\test_registration.js"     "Backend\test_registration.js"
call :mv "Backend\test-login.js"            "Backend\test-login.js"
call :mv "Backend\test-login-with-data.js"  "Backend\test-login-with-data.js"
call :mv "Backend\update_db.js"             "Backend\update_db.js"
call :mv "Backend\middleware"               "Backend\middleware"
call :mv "Backend\auth-service"             "Backend\auth-service"

REM ---- empty or unused backend files ----
call :mv "Backend\buyer-service\db.js"             "Backend\buyer-service\db.js"
call :mv "Backend\buyer-service\Dockerfile"        "Backend\buyer-service\Dockerfile"
call :mv "Backend\buyer-service\routes\farmer.js"  "Backend\buyer-service\routes\farmer.js"
call :mv "Backend\buyer-service\utils\stripe.js"   "Backend\buyer-service\utils\stripe.js"
call :mv "Backend\farmer-service\.env.example"     "Backend\farmer-service\.env.example"
call :mv "Backend\farmer-service\middleware\auth.js" "Backend\farmer-service\middleware\auth.js"
call :mv "Backend\farmer-service\utils\payhere.js" "Backend\farmer-service\utils\payhere.js"
call :mv "Backend\farmer-service\utils\response.js" "Backend\farmer-service\utils\response.js"
call :mv "Backend\farmer-service\models"           "Backend\farmer-service\models"
call :mv "Backend\farmer-service\service.log"      "Backend\farmer-service\service.log"
call :mv "Backend\farmer-service\service.err.log"  "Backend\farmer-service\service.err.log"

REM ---- unused app files (styling libraries were removed from package.json) ----
call :mv "Froentend\android.view.Choreographer" "Froentend\android.view.Choreographer"
call :mv "Froentend\tailwind.css"               "Froentend\tailwind.css"
call :mv "Froentend\global.css"                 "Froentend\global.css"
call :mv "Froentend\postcss.config.js"          "Froentend\postcss.config.js"
call :mv "Froentend\data"                       "Froentend\data"

REM ---- old version-1 ML model (the service uses ML Services\model\ now) ----
call :mv "ML Services\veg_price_model.pkl" "ML Services\veg_price_model.pkl"
call :mv "ML Services\feature_cols.pkl"    "ML Services\feature_cols.pkl"
call :mv "ML Services\model_meta.json"     "ML Services\model_meta.json"
call :mv "ML Services\__pycache__"         "ML Services\__pycache__"

echo.
echo Reinstalling app packages (unused libraries were removed)...
pushd Froentend
call npm install
popd

echo.
echo Done. Leftovers are in: %OUT%
echo Start the project with start-backend.bat and start-app.bat
pause
exit /b

:mv
if not exist "%~1" exit /b
for %%D in ("%OUT%\%~2") do if not exist "%%~dpD" mkdir "%%~dpD"
move "%~1" "%OUT%\%~2" >nul && echo   moved %~1
exit /b
