@echo off
rem Build the Firefox version into dist\firefox (double-click to run)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0firefox\build.ps1"
if errorlevel 1 (
  echo.
  echo Build failed.
)
pause
