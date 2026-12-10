@echo off
REM FreshLanka - create any missing tables/columns (migrations 008-010). Safe to run again.
cd /d "%~dp0..\Backend\farmer-service"
node scripts\apply-migrations.js
echo.
pause
