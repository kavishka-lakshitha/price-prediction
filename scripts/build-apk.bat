@echo off
REM ============================================================
REM  FreshLanka - build the Android APK with EAS (cloud build)
REM  The APK talks to this PC at http://192.168.43.143:5002 / 5003
REM  (set in Froentend\eas.json -> build.preview.env).
REM  If your PC's IP is different, change it there first.
REM ============================================================
cd /d "%~dp0.."

echo Your PC's current IPv4 address:
ipconfig | findstr /C:"IPv4"
ipconfig | findstr /C:"192.168.43.143" >nul
if errorlevel 1 (
  echo.
  echo WARNING: this PC is NOT on 192.168.43.143 right now.
  echo The APK will call 192.168.43.143. Connect to the same hotspot first,
  echo or edit the IP in Froentend\eas.json before building.
  echo.
  choice /M "Build anyway"
  if errorlevel 2 exit /b
)

REM Log in to Expo with the saved token, if there is one
if exist "expo_token.txt" (
  set /p EXPO_TOKEN=<expo_token.txt
)

cd /d "%~dp0..\Froentend"
if not exist "..\.git" if not exist ".git" set EAS_NO_VCS=1

REM Use a globally installed EAS CLI (the npx cache was broken: ERR_MODULE_NOT_FOUND is-wsl)
where eas >nul 2>&1
if errorlevel 1 (
  echo Installing EAS CLI...
  if exist "%LOCALAPPDATA%\npm-cache\_npx" rmdir /s /q "%LOCALAPPDATA%\npm-cache\_npx"
  call npm install -g eas-cli
)
call eas build -p android --profile preview --clear-cache
echo.
echo When the build finishes, open the link above on your phone and install the APK.
pause
