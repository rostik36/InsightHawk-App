# InsightHawk Mobile App - Basic Version

A minimal React Native mobile app to test connectivity with the InsightHawk backend.

## Features

- **Dashboard**: Shows backend connection status and health
- **Stocks**: Lists companies from the database (up to 20)
- **Settings**: Basic app configuration

## Prerequisites

1. **Backend Server**: Ensure your FastAPI server is running at `http://127.0.0.1:8001`
2. **Node.js**: Version 16 or higher
3. **Expo CLI**: `npm install -g expo-cli`

## Quick Start

1. **Install dependencies:**
   ```bash
   cd C:\Projects\InsightHawk\mobile
   npm install
   ```

2. **Start the development server:**
   ```bash
   npm start
   ```

3. **Run on device:**
   - Install Expo Go app on your phone
   - Scan the QR code from the terminal/browser
   - OR press `i` for iOS simulator, `a` for Android emulator

## Testing Connectivity

The app will:
- ✅ Show green "HEALTHY" status if backend is running
- ❌ Show connection error if backend is down
- 📱 Display list of companies from your database
- 🔄 Allow manual refresh to test real-time updates

## Troubleshooting

**"Connection Error"?**
1. Make sure backend server is running: `python -m uvicorn api.main:app --host 127.0.0.1 --port 8001`
2. Check that you have 162+ companies in database
3. Try refreshing the app

**App won't load?**
1. Run `npm install` to ensure all dependencies are installed
2. Clear Expo cache: `expo r -c`
3. Restart the development server

## Next Steps

Once basic connectivity is working, we can add:
- Real-time price updates
- Stock detail screens
- Charts and visualizations
- Portfolio management
- Push notifications