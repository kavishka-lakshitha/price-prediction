@echo off
REM FreshLanka - send a test email with the Gmail settings in Backend\farmer-service\.env
cd /d "%~dp0..\Backend\farmer-service"
node scripts\test-email.js %1
pause
