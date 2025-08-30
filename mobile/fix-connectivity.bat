@echo off
echo ========================================
echo    Expo Go Connectivity Troubleshooter
echo ========================================
echo.

echo Your local IP address:
ipconfig | findstr "IPv4 Address"
echo.

echo ========================================
echo Available connection methods:
echo 1. Tunnel (works through firewall)
echo 2. LAN (requires same WiFi network)
echo 3. Manual IP entry in Expo Go
echo ========================================
set /p choice="Enter choice (1-3): "

if "%choice%"=="1" (
    echo.
    echo Starting Expo with tunnel...
    echo This creates a public URL that works through any firewall
    npx expo start --tunnel --port 8083
) else if "%choice%"=="2" (
    echo.
    echo Starting Expo on LAN...
    echo Make sure your phone is on the same WiFi network
    npx expo start --lan --port 8083
) else if "%choice%"=="3" (
    echo.
    echo Starting local server...
    echo.
    echo Manual connection steps:
    echo 1. Open Expo Go app
    echo 2. Tap "Enter URL manually"
    echo 3. Enter: exp://192.168.31.89:8083
    echo    (or your actual IP from above)
    echo.
    npx expo start --port 8083
) else (
    echo Invalid choice
    exit /b 1
)

echo.
echo Troubleshooting tips:
echo - Make sure phone and computer are on same WiFi
echo - Try disabling Windows Firewall temporarily
echo - Check if port 8083 is blocked by router
echo - Use tunnel option if LAN doesn't work
echo.
pause