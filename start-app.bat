@echo off
REM ============================================================
REM  FreshLanka - start the Expo app for your Android phone
REM  1. Phone and PC on the SAME Wi-Fi / hotspot
REM  2. Open Expo Go on the phone and scan the QR code
REM  The app finds the backend on this PC automatically.
REM ============================================================
cd /d "%~dp0Froentend"
if not exist node_modules (
  echo Installing app packages...
  call npm install
)
npx expo start -c --lan
