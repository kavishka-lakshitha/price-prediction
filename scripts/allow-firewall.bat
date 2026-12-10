@echo off
REM ============================================================
REM  FreshLanka - run ONCE as Administrator
REM  (right-click this file -> "Run as administrator")
REM  Lets your Android phone reach the backend on this PC.
REM ============================================================
netsh advfirewall firewall delete rule name="FreshLanka backend" >nul 2>&1
netsh advfirewall firewall add rule name="FreshLanka backend" dir=in action=allow protocol=TCP localport=5002,5003,8081
if errorlevel 1 (
  echo.
  echo FAILED - right-click allow-firewall.bat and choose "Run as administrator".
) else (
  echo.
  echo Done. Ports 5002, 5003 and 8081 are open for your phone.
  echo Also make sure your Wi-Fi is set to "Private network" in Windows settings.
)
pause
