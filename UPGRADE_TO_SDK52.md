# Upgrading Shopkeeper to Expo SDK 52

## What This Fixes
- ✅ React Native 0.81.5 → 0.76.5+ (C++20 issues resolved)
- ✅ NDK compatibility issues
- ✅ Local build will work
- ✅ All barcode scanning code remains compatible

## Current State
- Expo SDK: 54.0.33
- React Native: 0.81.5
- React: 19.1.0

## Target State
- Expo SDK: 52.0.0+
- React Native: 0.76.5+
- React: 18.3.1

## Step-by-Step Instructions

### Step 1: Backup Current State
```bash
cd shopkeeper
git add .
git commit -m "Backup before Expo SDK 52 upgrade"
git push
```

### Step 2: Run Upgrade Command
```bash
npx expo install expo@^52.0.0 --fix
```

This will automatically:
- Upgrade Expo SDK to 52
- Upgrade React Native to compatible version
- Update all Expo packages to compatible versions
- Fix peer dependency issues

### Step 3: Manually Update React Version
```bash
npm install react@18.3.1 react-dom@18.3.1 react-native@0.76.5
```

### Step 4: Clean Everything
```bash
# Remove old artifacts
rm -rf android
rm -rf node_modules
rm -rf package-lock.json
rm -rf .expo
```

### Step 5: Reinstall Dependencies
```bash
npm install
```

### Step 6: Regenerate Android Folder
```bash
npx expo prebuild --clean --platform android
```

### Step 7: Build and Run
```bash
npx expo run:android --device
```

## Expected Output
- Build should complete successfully
- APK installs on device CPH2823
- Barcode scanning works
- All features functional

## If Upgrade Fails

### Issue: Peer dependency conflicts
**Solution:**
```bash
npm install --legacy-peer-deps
```

### Issue: Some packages incompatible with SDK 52
**Solution:** Check compatibility and update:
```bash
npx expo-doctor
```

### Issue: Build still fails
**Solution:** Check migration guide:
https://docs.expo.dev/workflow/upgrading-expo-sdk-walkthrough/

## After Successful Upgrade

### Test Checklist
- [ ] App launches
- [ ] Login works
- [ ] Products screen loads
- [ ] Barcode scanner opens
- [ ] Camera permission granted
- [ ] Barcode scanning works
- [ ] API calls to backend work
- [ ] All tabs functional

### Commit Changes
```bash
git add .
git commit -m "Upgrade to Expo SDK 52 - fixes C++20 build issues"
git push
```

## Rollback If Needed
```bash
git reset --hard HEAD~1
npm install
```
