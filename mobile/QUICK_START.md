# 🚀 InsightHawk Mobile - Quick Start

## **Fastest Way (2 minutes):**

```bash
# 1. Navigate to mobile folder
cd C:\Projects\InsightHawk\mobile

# 2. Run the build script
scripts\build-apk.bat
```

**OR manually:**

```bash
# 1. Install dependencies  
npm install

# 2. Start development server
npx expo start

# 3. Install "Expo Go" on your Android phone

# 4. Scan QR code with your phone camera
```

## **What You'll See:**

📱 **On Your Phone:**
- InsightHawk app loads in Expo Go
- Dashboard shows "HEALTHY" backend status  
- Stocks tab lists 20 companies (AAPL, GOOGL, etc.)
- Settings tab shows app info

## **For Real APK File:**

```bash
# Install Expo CLI
npm install -g @expo/cli eas-cli

# Login to Expo (free account)
npx expo login

# Build APK (5-10 minutes)
npm run build:android
```

You'll get a download link for the `.apk` file!

## **Troubleshooting:**

**❌ "Connection Error"?**
- Make sure backend is running: `cd ..\backend && python -m uvicorn api.main:app --host 127.0.0.1 --port 8001`

**❌ "Command not found"?**  
- Install Node.js from https://nodejs.org
- Restart Command Prompt

**❌ "Network error"?**
- Connect phone and computer to same WiFi
- Try: `npx expo start --tunnel`

## **Success! 🎉**

Your InsightHawk mobile app should now be running with:
- ✅ Live backend connection
- ✅ Real company data  
- ✅ Professional UI
- ✅ Cross-platform support