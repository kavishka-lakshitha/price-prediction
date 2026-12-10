@echo off
REM FreshLanka - save your Gmail + App password for verification emails, then send a test email.
cd /d "%~dp0..\Backend\farmer-service"
node scripts\setup-email.js
if errorlevel 1 goto end
node scripts\test-email.js
:end
echo.
echo If the test passed: restart the farmer-service (Ctrl+C, then start it again).
pause
