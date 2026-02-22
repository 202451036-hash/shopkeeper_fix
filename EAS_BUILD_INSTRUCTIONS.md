# EAS Cloud Build - Quick Start

## ✅ Status: Ready to Build

EAS CLI is installed and configured. The local file lock issue is bypassed by building in the cloud.

## 🚀 Build Commands

### Option 1: Development Build (Recommended for Testing)
```bash
cd shopkeeper
eas build --platform android --profile development
```

**What you get:**
- APK file (easy to install)
- Development client enabled
- Internal distribution
- Backend: https://nexbackend.onrender.com

### Option 2: Preview Build (Production-like)
```bash
cd shopkeeper
eas build --platform android --profile preview
```

**What you get:**
- APK file
- Production optimizations
- Internal distribution

### Option 3: Production Build (Play Store Ready)
```bash
cd shopkeeper
eas build --platform android --profile production
```

**What you get:**
- AAB file (Android App Bundle)
- Full optimizations (R8, ProGuard, resource shrinking)
- Ready for Play Store submission
- Auto-incremented version

### Option 4: Production APK (For Direct Distribution)
```bash
cd shopkeeper
eas build --platform android --profile production-apk
```

**What you get:**
- APK file with production optimizations
- Can be distributed directly (not via Play Store)

## 📱 After Build Completes

1. **Download APK/AAB**: EAS will provide a download link
2. **Install on Device**: 
   - For APK: Download to phone and install
   - For AAB: Use bundletool or upload to Play Console
3. **Test Barcode Scanning**:
   - Open Products screen
   - Tap "Add Product" → "Scan Barcode"
   - Grant camera permission
   - Scan a barcode

## 🔍 Monitor Build Progress

```bash
# View build logs in real-time
eas build:list

# Or check on Expo dashboard
# https://expo.dev/accounts/[your-account]/projects/shopkeeper/builds
```

## ⚙️ Build Configuration

All profiles are configured in `eas.json`:

- **development**: Debug APK with dev client
- **preview**: Production APK for testing
- **production**: AAB for Play Store (auto-increment version)
- **production-apk**: Production APK for direct distribution

## 🎯 Optimizations Included

All builds include:
- ✅ R8/ProGuard minification
- ✅ Resource shrinking
- ✅ ABI splits (arm64-v8a, armeabi-v7a)
- ✅ Console log removal (production builds)
- ✅ Hermes engine
- ✅ Bundle compression

## 🐛 Troubleshooting

### "Not logged in"
```bash
eas login
# Enter your Expo account credentials
```

### "Project not configured"
Already configured! Project ID: `4943102c-90e2-488d-a30c-772fd1f10d53`

### "Build failed"
Check build logs:
```bash
eas build:list
# Click on the failed build to see logs
```

## 📋 What's Included in the Build

### Barcode Scanning Feature
- ✅ `components/BarcodeScanner.jsx` - Camera scanner
- ✅ `services/inventoryApi.js` - API integration
- ✅ `app/(tabs)/products.jsx` - Integrated workflow

### Backend Integration
- ✅ Production backend: https://nexbackend.onrender.com
- ✅ All 6 inventory endpoints
- ✅ JWT authentication

### Features Ready to Test
1. Scan existing product → Restock modal
2. Scan global catalog product → Add to shop
3. Scan unknown barcode → Manual entry
4. View scan history
5. Low stock alerts
6. Price history tracking

## 🎉 Next Steps After Successful Build

1. Install APK on your device (CPH2823)
2. Login as shopkeeper
3. Test barcode scanning workflow
4. Verify API integration with production backend
5. Test all inventory features
6. Submit to Play Store (if using production profile)

---

**Build Time**: ~10-15 minutes
**Cost**: Free tier available (limited builds per month)
**Advantages**: No local NDK/C++ issues, proper build environment, build logs available online
