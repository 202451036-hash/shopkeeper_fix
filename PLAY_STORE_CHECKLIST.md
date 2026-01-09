# Play Store Submission Checklist - Shopkeeper

## 🚨 CRITICAL FIXES (MUST COMPLETE BEFORE SUBMISSION)

### 1. Production Keystore ❌
- [ ] Generate production keystore using keytool
- [ ] Store keystore in secure location (NOT in git)
- [ ] Save keystore passwords in password manager
- [ ] Configure EAS secrets with keystore credentials
- [ ] Get SHA-1 and SHA-256 fingerprints
- [ ] Add fingerprints to Firebase Console
- [ ] Download updated google-services.json
- [ ] Test production build with new keystore

**Status:** ❌ Using debug keystore - WILL BE REJECTED

### 2. SDK Version Configuration ✅
- [x] targetSdkVersion 34 configured
- [x] minSdkVersion 24 configured
- [x] gradle.properties matches app.config.js

**Status:** ✅ CORRECT

### 3. Privacy Policy ❌
- [ ] Create privacy policy document
- [ ] Host privacy policy on public URL
- [ ] Add privacy policy URL to app.config.js
- [ ] Add privacy policy URL to Play Console

**Status:** ❌ REQUIRED - Missing privacy policy URL

### 4. App Store Assets ❌
- [ ] App icon (512x512 PNG)
- [ ] Feature graphic (1024x500 PNG)
- [ ] Phone screenshots (minimum 2, recommended 8)
- [ ] Tablet screenshots (if supporting tablets)
- [ ] Promo video (optional but recommended)

**Status:** ❌ Need to verify and prepare assets

---

## 📋 PLAY CONSOLE SETUP

### Store Listing
- [ ] App name: "Shopkeeper"
- [ ] Short description (80 chars max)
- [ ] Full description (4000 chars max)
- [ ] App category: Business
- [ ] Tags/keywords
- [ ] Contact email
- [ ] Website URL (optional)
- [ ] Phone number (optional)

### Graphics
- [ ] Upload app icon (512x512)
- [ ] Upload feature graphic (1024x500)
- [ ] Upload screenshots (2-8 images)
- [ ] Upload promo video (optional)

### Content Rating
- [ ] Complete IARC questionnaire
- [ ] Answer all content questions
- [ ] Receive content rating

### Target Audience
- [ ] Select target age groups
- [ ] Declare if designed for children
- [ ] Declare if app contains ads

### Data Safety
- [ ] Declare data collection practices
  - [ ] Personal info (name, email, phone)
  - [ ] Device ID (notifications)
  - [ ] Business data
  - [ ] Usage data
- [ ] Specify data usage purposes
- [ ] Declare encryption in transit
- [ ] Declare user data deletion option

### App Access
- [ ] Provide test account credentials (if login required)
- [ ] Explain how to access restricted features

### Ads Declaration
- [ ] Declare if app contains ads
- [ ] Specify ad types (if applicable)

### Pricing & Distribution
- [ ] Set pricing (Free/Paid)
- [ ] Select distribution countries
- [ ] Confirm content guidelines compliance

---

## 🔧 TECHNICAL CONFIGURATION

### Build Configuration ✅
- [x] Hermes engine enabled
- [x] New Architecture enabled
- [x] R8 minification enabled
- [x] Resource shrinking enabled
- [x] Bundle compression enabled
- [x] ABI splits configured
- [x] ProGuard rules configured

### Signing Configuration ⚠️
- [x] build.gradle updated for production signing
- [ ] Production keystore generated
- [ ] EAS secrets configured
- [ ] Test production build

### Firebase Configuration ⚠️
- [x] google-services.json present
- [ ] Production keystore SHA-1 added to Firebase
- [ ] Firebase security rules reviewed
- [ ] Push notifications tested

### Permissions ✅
- [x] INTERNET
- [x] POST_NOTIFICATIONS
- [x] All permissions justified

---

## 🧪 TESTING

### Pre-Build Testing
- [ ] All features work in development
- [ ] No console errors or warnings
- [ ] Proper error handling
- [ ] Offline behavior tested
- [ ] Push notifications work

### Production Build Testing
- [ ] Build production APK locally
- [ ] Install on physical device
- [ ] Test all core features
- [ ] Test push notifications
- [ ] Test order management
- [ ] Test network requests
- [ ] Verify no crashes
- [ ] Check app size (target: <100MB)
- [ ] Verify proper signing (not debug)

### Performance Testing
- [ ] App launches quickly
- [ ] Smooth navigation
- [ ] No memory leaks
- [ ] Battery usage acceptable
- [ ] Network usage optimized

---

## 📦 BUILD & SUBMIT

### Build Production AAB
```bash
cd shopkeeper
eas build --platform android --profile production
```

### Download AAB
- [ ] Download from EAS dashboard
- [ ] Verify file size
- [ ] Keep backup copy

### Upload to Play Console
- [ ] Create new release in Production track
- [ ] Upload AAB file
- [ ] Review warnings/errors
- [ ] Add release notes
- [ ] Review all information
- [ ] Start rollout to Production

---

## 📊 POST-SUBMISSION

### Monitor
- [ ] Check Play Console for review status
- [ ] Monitor crash reports
- [ ] Review user feedback
- [ ] Check ANR reports
- [ ] Monitor performance metrics

### Prepare for Updates
- [ ] Set up internal testing track
- [ ] Configure staged rollouts
- [ ] Plan update schedule

---

## ⏱️ TIMELINE

| Task | Status | Time Estimate |
|------|--------|---------------|
| Generate keystore | ❌ | 30 min |
| Update configs | ✅ | Done |
| Create privacy policy | ❌ | 2-3 hours |
| Prepare assets | ❌ | 3-4 hours |
| Complete Play Console | ❌ | 2-3 hours |
| Test production build | ❌ | 1-2 hours |
| Submit | ❌ | 30 min |
| **Total** | | **1-2 days** |
| Play Store review | | **3-7 days** |

---

## 🎯 CURRENT STATUS

**Overall Progress:** 30% Complete

**Blocking Issues:**
1. ❌ Production keystore not generated
2. ❌ Privacy policy missing
3. ❌ Play Console setup incomplete
4. ❌ Assets not verified

**Next Steps:**
1. Generate production keystore (CRITICAL)
2. Create and host privacy policy (CRITICAL)
3. Prepare graphics assets
4. Complete Play Console setup
5. Test production build
6. Submit for review

---

## 📞 RESOURCES

- **Fix Guide:** See `PLAY_STORE_FIX_GUIDE.md` for detailed instructions
- **Compliance Report:** See `PLAY_STORE_COMPLIANCE_REPORT.md` for full audit
- **EAS Build:** https://docs.expo.dev/build/introduction/
- **Play Console:** https://play.google.com/console/

---

**Last Updated:** January 5, 2026
**App Version:** 1.0.0 (versionCode: 1)
**Package Name:** com.nexkirana.shopkeeper
