@echo off
echo ========================================
echo    InsightHawk Mobile - Web Preview
echo ========================================
echo.

echo Checking if backend is running...
curl -s http://127.0.0.1:8001/health >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [WARNING] Backend server not detected!
    echo.
    echo Starting backend server...
    start "Backend Server" cmd /k "cd ..\backend && python -m uvicorn api.main:app --host 127.0.0.1 --port 8001"
    timeout /t 3 >nul
)

echo [OK] Backend should be running at http://127.0.0.1:8001
echo.

echo ========================================
echo Choose preview method:
echo 1. Simple HTML Preview (instant)
echo 2. Expo Web Preview (full features)
echo 3. Cancel
echo ========================================
set /p choice="Enter choice (1-3): "

if "%choice%"=="1" (
    echo.
    echo Opening simple HTML preview...
    start "" "preview.html"
) else if "%choice%"=="2" (
    echo.
    echo Installing dependencies and starting Expo web...
    call npm install
    echo.
    echo Starting Expo web server...
    echo This will open in your browser automatically
    call npx expo start --web
) else (
    echo Cancelled.
)

echo.
pause