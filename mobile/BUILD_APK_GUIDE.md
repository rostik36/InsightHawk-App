# 📱 InsightHawk APK Build Guide

## 🚀 **Fastest Method: Expo Go (2 minutes)**

```bash
cd C:\Projects\InsightHawk\mobile
npm install -g @expo/cli
npm install
npx expo start
```

1. Install "Expo Go" from Google Play Store
2. Scan QR code with phone camera  
3. App loads instantly - **No APK needed!**

---

## 📦 **Method 2: Cloud APK Build (Recommended)**

### Prerequisites:
```bash
npm install -g @expo/cli eas-cli
```

### Steps:
```bash
cd C:\Projects\InsightHawk\mobile

# 1. Create Expo account (free)
npx expo login

# 2. Configure project
npx eas build:configure

# 3. Build APK (takes 5-10 minutes)
npm run build:android

# 4. Download APK from provided link
```

**Result**: Gets you a `.apk` file to install directly on your phone.

---

## 🏗️ **Method 3: Local APK Build (Advanced)**

### Prerequisites:
- Android Studio installed
- Java JDK 11+
- Android SDK configured

### Steps:
```bash
cd C:\Projects\InsightHawk\mobile

# 1. Install additional dependencies
npm install -g @expo/cli

# 2. Prebuild for native development
npx expo prebuild --platform android

# 3. Build APK locally
cd android
./gradlew assembleRelease

# 4. Find APK at: android/app/build/outputs/apk/release/app-release.apk
```

---

## 📥 **Installing APK on Android**

### Method A: Direct Install
1. Copy APK to your phone
2. **Settings** > **Security** > **Install unknown apps** > Enable for File Manager
3. Tap APK file > **Install**

### Method B: ADB Install (Developer)
```bash
# Enable USB Debugging on phone first
adb install path/to/insighthawk.apk
```

---

## 🎯 **Quick Recommendation**

**For immediate testing**: Use **Expo Go** (Method 1)
**For sharing with others**: Use **Cloud Build** (Method 2)  
**For full control**: Use **Local Build** (Method 3)

---

## 📋 **Build Commands Reference**

```bash
# Development build
npx expo start

# Preview APK (cloud build)
npm run build:android

# Production APK (cloud build)
npm run build:android:prod

# Local development with device
npx expo run:android
```

---

## 🔧 **Troubleshooting**

**"Expo CLI not found"?**
```bash
npm install -g @expo/cli
```

**"Build failed"?**
- Check internet connection
- Try: `npx expo doctor` to diagnose issues

**"Can't install APK"?**
- Enable "Install unknown apps" in Android settings
- Make sure APK isn't corrupted (try redownloading)

**Want to update app later?**
- Rebuild with same package name
- Increment version number in app.json
- Install new APK (will update existing app)

---

## 📱 **What You'll Get**

✅ **Standalone APK** that works without Expo Go  
✅ **Offline functionality** (when backend is available)  
✅ **Professional app icon** and splash screen  
✅ **Same features** as development version  
✅ **Easy sharing** via APK file  

Choose the method that works best for your needs!