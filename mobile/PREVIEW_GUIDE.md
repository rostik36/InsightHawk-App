# 📱 Preview InsightHawk Mobile App

## 🌐 **Option 1: Web Browser Preview (Easiest)**

```bash
cd C:\Projects\InsightHawk\mobile
npm install
npx expo start --web
```

**OR:**
```bash
npm run web
```

- Opens in your default browser
- Shows mobile UI in web format
- Real-time backend connection
- Hot reload for development

---

## 💻 **Option 2: VS Code Integration**

### Install VS Code Extensions:
1. **React Native Tools** - Microsoft
2. **Expo Tools** - Expo
3. **ES7+ React/Redux/React-Native snippets**

### Open in VS Code:
```bash
cd C:\Projects\InsightHawk\mobile
code .
```

### VS Code Features:
- ✅ Syntax highlighting for React Native
- ✅ IntelliSense and autocomplete
- ✅ Integrated terminal for commands
- ✅ File explorer for easy navigation
- ✅ Git integration for version control

---

## 📱 **Option 3: Browser with Mobile Simulation**

1. **Start web version:**
   ```bash
   npx expo start --web
   ```

2. **Open browser developer tools:**
   - Press `F12` or `Ctrl+Shift+I`
   - Click device/mobile icon (📱)
   - Choose "iPhone" or "Pixel" for mobile view

3. **Best mobile simulation:**
   - iPhone 12 Pro (390x844)
   - Pixel 5 (393x851)
   - Galaxy S20 (360x800)

---

## 🔄 **Option 4: Live Preview with Hot Reload**

```bash
cd C:\Projects\InsightHawk\mobile
npx expo start
```

**Then choose:**
- Press `w` → Opens web version
- Press `i` → iOS Simulator (Mac only)  
- Press `a` → Android Emulator (if installed)
- Scan QR → Real device with Expo Go

---

## ⚡ **Quick Commands**

```bash
# Web preview
npm run web

# Development server with options
npm start

# Open in VS Code
code .

# Clear cache and restart
npx expo start -c
```

---

## 🎨 **What You'll See:**

### **Dashboard Screen:**
- InsightHawk title and branding
- Backend connection status (GREEN = healthy)
- Database stats (162 companies)
- Server uptime information

### **Stocks Screen:**
- List of 20 companies (AAPL, GOOGL, MSFT, etc.)
- Company symbols, names, and sectors
- Scroll and refresh functionality

### **Settings Screen:**
- App configuration details
- Backend URL info
- Version information

---

## 🔧 **Development Tips:**

### **Live Editing:**
- Make changes to `App.js`
- Save file → See changes instantly
- No need to rebuild/restart

### **Testing API Connection:**
- Backend must be running at `127.0.0.1:8001`
- Check browser console for API errors
- Use refresh button to test connectivity

### **Mobile-Specific Testing:**
- Use browser mobile view for accurate layout
- Test touch interactions and gestures
- Check responsive design on different screen sizes

---

## 🚀 **Recommended Workflow:**

1. **Open VS Code** → Edit code with IntelliSense
2. **Start web preview** → See changes in browser
3. **Use mobile view** → Test mobile layout  
4. **Test on real device** → Final validation with Expo Go
5. **Build APK** → Production version