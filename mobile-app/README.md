# InsightHawk Mobile App

A comprehensive React Native mobile application for financial market insights, built with Expo and TypeScript.

## Features

### 📊 Dashboard
- Real-time market overview
- Top gainers and losers
- Sector performance analysis
- Market statistics

### 📈 Stock Scanner
- Browse all 162+ companies
- Advanced search and filtering
- Sort by name, symbol, or sector
- Real-time price updates

### 📱 Stock Details
- Interactive price charts (1D, 1W, 1M, 3M, 1Y)
- Key financial statistics
- Company information
- Real-time price tracking

### 💼 Portfolio Manager
- Track your stock holdings
- Real-time portfolio value updates
- Gain/loss calculations
- Cost basis tracking

### 🔔 Price Alerts
- Create custom price alerts
- Price above/below notifications
- Alert management and history
- Push notification support

### ⚙️ Settings
- Dark/Light/System theme support
- Notification preferences
- Data management
- App information

## Prerequisites

- Node.js (v16 or higher)
- npm or yarn
- Expo CLI (`npm install -g @expo/cli`)
- iOS Simulator (for iOS development)
- Android Emulator or physical device (for Android development)

## Installation

1. **Clone the repository**
   ```bash
   cd C:\Projects\InsightHawk\mobile-app
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Start the Expo development server**
   ```bash
   npx expo start
   ```

4. **Run on your preferred platform**
   - Press `i` for iOS Simulator
   - Press `a` for Android Emulator
   - Scan QR code with Expo Go app on physical device

## Backend Integration

The mobile app integrates with the InsightHawk FastAPI backend running at `http://127.0.0.1:8001`.

### Required Backend Endpoints

Make sure your backend server is running and accessible at the configured URL. The app uses these endpoints:

- `GET /health` - Health check
- `GET /api/companies` - Get list of companies
- `GET /api/companies/{symbol}` - Get specific company details

### Mock Data

For development purposes, the app includes mock data services that simulate real-time price updates and market data when the backend endpoints are not fully implemented.

## Project Structure

```
src/
├── components/          # Reusable UI components
│   ├── ErrorMessage.tsx
│   ├── LoadingSpinner.tsx
│   ├── StockCard.tsx
│   └── StockChart.tsx
├── context/            # React contexts
│   └── ThemeContext.tsx
├── hooks/              # Custom React hooks
│   └── useRealTimeData.ts
├── navigation/         # Navigation configuration
│   └── AppNavigator.tsx
├── screens/            # Screen components
│   ├── AlertsScreen.tsx
│   ├── DashboardScreen.tsx
│   ├── PortfolioScreen.tsx
│   ├── SettingsScreen.tsx
│   ├── StockDetailScreen.tsx
│   └── StocksScreen.tsx
├── services/           # API and external services
│   ├── api.ts
│   └── notifications.ts
├── types/              # TypeScript type definitions
│   └── index.ts
└── utils/              # Utility functions
    └── index.ts
```

## Key Technologies

- **React Native** with **Expo** - Cross-platform mobile development
- **TypeScript** - Type safety and better developer experience
- **React Navigation** - Navigation between screens
- **React Native Chart Kit** - Financial charts and visualizations
- **Expo Notifications** - Push notifications for price alerts
- **AsyncStorage** - Local data persistence
- **React Context** - State management for themes and preferences

## Features in Detail

### Real-time Data
- Price updates every 30 seconds
- Background data fetching
- Error handling and retry logic
- Offline support with cached data

### Dark/Light Theme
- System theme detection
- Manual theme switching
- Persistent theme preferences
- Consistent styling across all screens

### Notifications
- Price alert notifications
- Portfolio update notifications
- Configurable notification preferences
- Background notification handling

### Data Persistence
- Portfolio holdings storage
- Price alerts storage
- Theme preferences
- App settings

## Development Scripts

- `npm start` - Start Expo development server
- `npm run android` - Run on Android
- `npm run ios` - Run on iOS
- `npm run web` - Run on web browser

## Building for Production

### Android
```bash
npx expo build:android
```

### iOS
```bash
npx expo build:ios
```

### Using EAS Build (Recommended)
```bash
npx eas build --platform android
npx eas build --platform ios
```

## Configuration

### Environment Variables
Create a `.env` file in the root directory:
```
API_BASE_URL=http://127.0.0.1:8001
```

### Notification Setup
The app is pre-configured for push notifications. For production deployment:
1. Configure FCM for Android
2. Configure APNS for iOS
3. Update notification credentials in Expo configuration

## Troubleshooting

### Common Issues

1. **Metro bundler issues**
   ```bash
   npx expo start --clear
   ```

2. **iOS Simulator not starting**
   - Make sure Xcode is installed
   - Check iOS Simulator is available

3. **Android emulator issues**
   - Make sure Android Studio is installed
   - Check Android SDK configuration

4. **API connection issues**
   - Verify backend server is running at `http://127.0.0.1:8001`
   - Check network connectivity
   - Review API endpoint configurations

## Contributing

1. Follow the existing code structure and patterns
2. Use TypeScript for type safety
3. Follow React Native best practices
4. Test on both iOS and Android platforms
5. Update documentation for new features

## License

This project is part of the InsightHawk platform.