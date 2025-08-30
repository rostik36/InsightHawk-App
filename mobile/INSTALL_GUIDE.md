# InsightHawk Mobile App - Installation Guide

## Step-by-Step Setup

### 1. Prerequisites Check ✅

**Backend Status:** 
- ✅ FastAPI server is running at http://127.0.0.1:8001
- ✅ Database contains 162 companies
- ✅ API endpoints are responding correctly

**Required Tools:**
- Node.js (16+) - Download from https://nodejs.org
- Expo CLI - Install with: `npm install -g @expo/cli`

### 2. Install Mobile App

**Open Command Prompt/Terminal and run:**

```bash
# Navigate to mobile app directory
cd C:\Projects\InsightHawk\mobile

# Install dependencies (this may take 2-3 minutes)
npm install

# Start the development server
npm start
```

### 3. Run on Your Device

**Option A: On Your Phone (Recommended)**
1. Install "Expo Go" app from App Store (iOS) or Google Play (Android)
2. After running `npm start`, scan the QR code with your phone camera
3. Expo Go will open and load the InsightHawk app

**Option B: On Computer**
- Press `i` for iOS Simulator (Mac only)
- Press `a` for Android Emulator (requires Android Studio)
- Press `w` for Web browser

### 4. Test Basic Functionality

The app should show:

**Home Screen:**
- "InsightHawk" title
- Backend status: "HEALTHY" (green)
- Companies in DB: 162
- Uptime information

**Stocks Screen:**
- List of 20 companies (AAPL, GOOGL, MSFT, etc.)
- Company names and sectors
- Pull-to-refresh functionality

**Settings Screen:**
- App configuration info

### 5. Troubleshooting

**"Connection Error"?**
1. Backend server must be running at http://127.0.0.1:8001
2. If not running, start it:
   ```bash
   cd C:\Projects\InsightHawk\backend
   python -m uvicorn api.main:app --host 127.0.0.1 --port 8001
   ```

**App won't start?**
1. Clear cache: `npx expo start -c`
2. Reinstall dependencies: `rm -rf node_modules && npm install`

**Can't scan QR code?**
1. Make sure phone and computer are on same WiFi network
2. Try the `expo start --tunnel` command instead

### 6. Success Indicators

✅ **App loads without errors**  
✅ **Home screen shows "HEALTHY" status**  
✅ **Stocks screen lists 20 companies**  
✅ **Pull-to-refresh works**  
✅ **Navigation between tabs works**  

### 7. Next Steps

Once basic functionality is confirmed, we can add:
- Real-time stock prices
- Detailed company views
- Interactive charts
- Portfolio tracking
- Price alerts

---

## Quick Commands Reference

```bash
# Start app
cd C:\Projects\InsightHawk\mobile
npm start

# Start backend (if needed)
cd C:\Projects\InsightHawk\backend
python -m uvicorn api.main:app --host 127.0.0.1 --port 8001

# Clear cache
npx expo start -c

# Install Expo CLI
npm install -g @expo/cli
```