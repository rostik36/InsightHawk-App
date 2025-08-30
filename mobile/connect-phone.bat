@echo off
echo ========================================
echo    Connect Your Phone to InsightHawk
echo ========================================
echo.

echo Your computer IP: 192.168.31.89
echo Backend running at: http://192.168.31.89:8001
echo.

echo SOLUTION 1: Manual URL Entry (Recommended)
echo ==========================================
echo 1. Open Expo Go app on your phone
echo 2. Tap "Enter URL manually" 
echo 3. Enter: exp://192.168.31.89:19000
echo.

echo SOLUTION 2: Test Backend First
echo ===============================
echo On your phone's browser, go to:
echo http://192.168.31.89:8001/health
echo.
echo If you see {"status":"healthy"}, your network is working!
echo.

echo SOLUTION 3: Simple Web Preview
echo ==============================
echo If phone connection fails, use web preview:
echo 1. Run: npm run web
echo 2. Open browser with F12 mobile view
echo.

echo Starting Expo server...
echo Look for QR code or use manual URL above
echo.

npx expo start --lan --port 19000