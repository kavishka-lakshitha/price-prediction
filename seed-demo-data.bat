@echo off
REM ============================================================
REM  FreshLanka - add the demo data for the viva (run ONCE)
REM  Farmers: Kithmal Tharinda, Hirushi Herath, Malithi Induwari
REM  Buyers : Theekshana Dunalajana, Ovini Galathure
REM  + listings, orders, chats, notifications, saved farms.
REM
REM  Only ADDS data - nothing is deleted. Safe to run again.
REM  Start PostgreSQL and start-backend.bat FIRST.
REM ============================================================
cd /d "%~dp0"
node Backend\seed\seed_demo_data.js
echo.
pause
