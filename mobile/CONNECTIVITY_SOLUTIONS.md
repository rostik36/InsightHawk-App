# 📱 Expo Go Connectivity Solutions

## Problem: QR Code Scanning Failed in Expo Go

When Expo Go shows "loading but failed", it's usually a network connectivity issue. Here are the solutions:

## 🌐 Solution 1: Use Tunnel (Recommended)
This works through any firewall/router:

```bash
cd C:\Projects\InsightHawk\mobile
npx expo start --tunnel --port 19000
```

- Creates a public URL accessible from anywhere
- Bypasses router/firewall restrictions
- Takes ~30 seconds to establish tunnel
- Look for the tunnel URL in the output

## 🏠 Solution 2: Same WiFi Network (LAN)
Both devices must be on the same WiFi:

```bash
npx expo start --lan --port 19000
```

**Check your network:**
- Computer IP: `192.168.31.89`
- Phone must be on same WiFi network
- Try manual URL: `exp://192.168.31.89:19000`

## 🔧 Solution 3: Manual Connection
If QR doesn't work:

1. Open Expo Go app
2. Tap "Enter URL manually"
3. Enter: `exp://192.168.31.89:19000`
4. Or use the tunnel URL from Solution 1

## 🚨 Troubleshooting Steps

### Step 1: Check Network Connection
```bash
# Run this to see your IP:
ipconfig
# Look for IPv4 Address (should be 192.168.31.89)
```

### Step 2: Test Backend Connection
```bash
# From your phone's browser, try:
http://192.168.31.89:8001/health
# Should show: {"status": "healthy", ...}
```

### Step 3: Firewall Check
- Temporarily disable Windows Firewall
- Check if Windows Defender is blocking ports
- Try tunnel option which bypasses this

### Step 4: Router Port Issues
Some routers block certain ports:
- Port 19000 (Expo default)  
- Port 8081 (React Native)
- Use tunnel to bypass router restrictions

## ⚡ Quick Fix Commands

Run this script for guided troubleshooting:
```bash
fix-connectivity.bat
```

Or use these direct commands:

```bash
# Option 1: Tunnel (works everywhere)
npx expo start --tunnel --port 19000

# Option 2: LAN (same WiFi only)
npx expo start --lan --port 19000

# Option 3: Local with manual connection
npx expo start --port 19000
```

## 🔍 What to Look For

**Successful tunnel output:**
```
› Tunnel ready
› Tunnel URL: exp://abc123.tunnel.expo.io:80
› Scan the QR code above with Expo Go (Android)
```

**Manual connection URL format:**
```
exp://YOUR_IP:19000
exp://192.168.31.89:19000
```

## 📱 Alternative Testing Methods

If Expo Go still doesn't work:

1. **Web Preview** (immediate):
   ```bash
   npm run web
   ```

2. **Browser Mobile View**:
   - Press F12 → Device toolbar
   - Select iPhone or Pixel simulation

3. **HTML Preview** (instant):
   ```bash
   start preview.html
   ```

## 🏆 Success Indicators

You'll know it's working when:
- ✅ QR code scans successfully
- ✅ App loads on your phone
- ✅ Dashboard shows backend data
- ✅ Stocks screen loads company list

## 🆘 Still Having Issues?

Try this diagnostic sequence:

1. `ipconfig` - Check your computer's IP
2. Open phone browser → `http://YOUR_IP:8001/health`
3. If step 2 works, the network is fine
4. Use tunnel: `npx expo start --tunnel --port 19000`
5. If tunnel fails, use web preview as backup

**Network Requirements:**
- Computer: Windows with IP 192.168.31.89
- Phone: Same WiFi network (192.168.31.x)
- Ports: 8001 (backend), 19000 (Expo)
- Internet: Required for tunnel option