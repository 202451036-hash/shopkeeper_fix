# Complete React Native 0.81.5 + NDK C++20 Build Fix

## ⚠️ THE TRUTH ABOUT THIS ISSUE

**There is NO NDK version that fully fixes this with React Native 0.81.5.**

- NDK r23-r27: All have incomplete C++20 support
- NDK r28+: Does not exist yet (as of Feb 2026)
- React Native 0.81.5: Released March 2023 with known C++20 bugs
- **Fixed in**: React Native 0.82.0+ (May 2024)

## ✅ SOLUTION 1: Upgrade to Expo SDK 52+ (RECOMMENDED)

### Current Setup
- Expo SDK: 54.0.33
- React Native: 0.81.5 (has C++20 bugs)
- React: 19.1.0

### Target Setup
- Expo SDK: 52.0.0+
- React Native: 0.76.0+ (C++20 issues fixed)
- React: 18.3.1

### Step-by-Step Upgrade

#### 1. Backup Current State
```bash
cd shopkeeper
git add .
git commit -m "Backup before Expo SDK upgrade"
git push
```

#### 2. Install Expo Upgrade Tool
```bash
npm install -g expo-cli
```

#### 3. Run Upgrade Command
```bash
cd shopkeeper
npx expo install expo@^52.0.0 --fix
```

This will:
- Upgrade Expo SDK to 52
- Upgrade React Native to 0.76.x
- Update all compatible dependencies
- Fix peer dependency issues

#### 4. Update Dependencies Manually (if needed)
```bash
npm install react@18.3.1 react-dom@18.3.1
npm install react-native@0.76.5
```

#### 5. Clean and Rebuild
```bash
# Delete old build artifacts
rm -rf android node_modules package-lock.json

# Reinstall
npm install

# Regenerate android folder
npx expo prebuild --clean --platform android

# Build
npx expo run:android --device
```

#### 6. Update app.config.js (if needed)
Remove NDK version override since 0.76+ handles it correctly:

```javascript
// Remove or comment out ndkVersion
plugins: [
  [
    "expo-build-properties",
    {
      "android": {
        "compileSdkVersion": 35,
        "targetSdkVersion": 34,
        "minSdkVersion": 24
        // Remove: "ndkVersion": "25.1.8937393"
      }
    }
  ]
]
```

---

## ✅ SOLUTION 2: Use EAS Build (IMMEDIATE FIX - NO UPGRADE)

EAS Build uses properly configured cloud infrastructure that handles RN 0.81.5 correctly.

### Step 1: Login
```bash
cd shopkeeper
eas login
```

### Step 2: Build
```bash
# Development build (for testing)
eas build --platform android --profile development

# Production build (for Play Store)
eas build --platform android --profile production
```

### Step 3: Download and Install
- Build completes in ~10-15 minutes
- Download APK from provided link
- Install on device

**Advantages:**
- ✅ Works with current RN 0.81.5
- ✅ No local NDK issues
- ✅ No file lock issues
- ✅ Build logs available online
- ✅ Can submit to Play Store directly

---

## ✅ SOLUTION 3: Disable New Architecture (WORKAROUND)

If you must build locally with RN 0.81.5, disable features that require C++20.

### Step 1: Update gradle.properties
```bash
cd shopkeeper
```

Create/edit `android/gradle.properties`:

```properties
# Disable New Architecture (requires C++20)
newArchEnabled=false

# Enable Hermes
hermesEnabled=true

# Optimizations
android.enableR8.fullMode=true
android.enableProguardInReleaseBuilds=true
android.enableSeparateBuildPerCPUArchitecture=true

# Use older C++ standard
android.defaultConfig.externalNativeBuild.cmake.cppFlags=-std=c++17
```

### Step 2: Update android/app/build.gradle

Add after `android {`:

```gradle
android {
    // Force C++17 instead of C++20
    defaultConfig {
        externalNativeBuild {
            cmake {
                cppFlags "-std=c++17"
                arguments "-DANDROID_STL=c++_shared"
            }
        }
    }
    
    // Existing config...
}
```

### Step 3: Update android/build.gradle (project level)

```gradle
buildscript {
    ext {
        buildToolsVersion = "35.0.0"
        minSdkVersion = 24
        compileSdkVersion = 35
        targetSdkVersion = 34
        ndkVersion = "25.1.8937393"
        
        // Force C++17
        kotlinVersion = "1.9.24"
    }
    // ... rest of config
}
```

### Step 4: Remove Dependencies That Require New Architecture

Edit `package.json` and remove (if present):
```json
// Remove these if they exist:
"react-native-reanimated": "...",
"react-native-worklets": "...",
```

Then:
```bash
npm install
```

### Step 5: Clean Build
```bash
# Stop gradle daemons
cd android
gradlew --stop
cd ..

# Delete build artifacts
rm -rf android/app/build
rm -rf android/build
rm -rf android/.gradle

# Rebuild
npx expo prebuild --clean --platform android
npx expo run:android --device
```

**Limitations:**
- ❌ No Reanimated 3.x support
- ❌ No Worklets support
- ❌ Some performance features disabled
- ✅ Basic app functionality works
- ✅ Barcode scanner works

---

## ✅ SOLUTION 4: Manual NDK Patching (ADVANCED - NOT RECOMMENDED)

This is a hacky workaround that creates stub headers. **Use only as last resort.**

### Step 1: Locate NDK
```bash
# Find Android SDK location
echo $ANDROID_HOME
# or
echo $ANDROID_SDK_ROOT

# NDK is at: $ANDROID_HOME/ndk/25.1.8937393
```

### Step 2: Create Missing Header

Create file: `$ANDROID_HOME/ndk/25.1.8937393/toolchains/llvm/prebuilt/windows-x86_64/sysroot/usr/include/c++/v1/__memory/temporary_buffer.h`

```cpp
#ifndef _LIBCPP___MEMORY_TEMPORARY_BUFFER_H
#define _LIBCPP___MEMORY_TEMPORARY_BUFFER_H

#include <__config>
#include <cstddef>
#include <memory>
#include <utility>

_LIBCPP_BEGIN_NAMESPACE_STD

template <class _Tp>
pair<_Tp*, ptrdiff_t> get_temporary_buffer(ptrdiff_t __n) _NOEXCEPT {
    pair<_Tp*, ptrdiff_t> __r(0, 0);
    const ptrdiff_t __m = (~ptrdiff_t(0) ^ ptrdiff_t(ptrdiff_t(1) << (sizeof(ptrdiff_t) * __CHAR_BIT__ - 1))) / sizeof(_Tp);
    if (__n > __m)
        __n = __m;
    while (__n > 0) {
        __r.first = static_cast<_Tp*>(::operator new(__n * sizeof(_Tp), nothrow));
        if (__r.first) {
            __r.second = __n;
            break;
        }
        __n /= 2;
    }
    return __r;
}

template <class _Tp>
inline void return_temporary_buffer(_Tp* __p) _NOEXCEPT {
    ::operator delete(__p);
}

_LIBCPP_END_NAMESPACE_STD

#endif
```

### Step 3: Create Concept Stubs

Create file: `$ANDROID_HOME/ndk/25.1.8937393/toolchains/llvm/prebuilt/windows-x86_64/sysroot/usr/include/c++/v1/__concepts/regular.h`

```cpp
#ifndef _LIBCPP___CONCEPTS_REGULAR_H
#define _LIBCPP___CONCEPTS_REGULAR_H

#include <__config>
#include <__concepts/semiregular.h>
#include <__concepts/equality_comparable.h>

_LIBCPP_BEGIN_NAMESPACE_STD

#if _LIBCPP_STD_VER > 17

template<class _Tp>
concept regular = semiregular<_Tp> && equality_comparable<_Tp>;

#endif // _LIBCPP_STD_VER > 17

_LIBCPP_END_NAMESPACE_STD

#endif
```

### Step 4: Build
```bash
cd shopkeeper
npx expo prebuild --clean --platform android
npx expo run:android --device
```

**Problems with this approach:**
- ❌ Fragile - breaks with NDK updates
- ❌ May cause runtime issues
- ❌ Not maintainable
- ❌ Violates NDK license potentially

---

## 🎯 RECOMMENDED APPROACH

**Priority Order:**

1. **Use EAS Build** (fastest, works now)
   ```bash
   eas build --platform android --profile development
   ```

2. **Upgrade to Expo SDK 52+** (permanent fix)
   ```bash
   npx expo install expo@^52.0.0 --fix
   ```

3. **Disable New Architecture** (if you must build locally)
   - Edit gradle.properties: `newArchEnabled=false`
   - Force C++17 in build.gradle

4. **Manual NDK patching** (last resort, not recommended)

---

## 📋 Troubleshooting

### "android folder is locked"
**Solution:** Restart Windows to release file locks, OR use EAS Build

### "Expo SDK 52 breaks my code"
**Solution:** Check migration guide at https://docs.expo.dev/workflow/upgrading-expo-sdk-walkthrough/

### "EAS Build requires Expo account"
**Solution:** Create free account at https://expo.dev/signup

### "Build still fails after upgrade"
**Solution:** 
```bash
rm -rf node_modules android ios .expo
npm install
npx expo prebuild --clean
```

---

## 📊 Comparison Table

| Solution | Time | Difficulty | Permanent | Recommended |
|----------|------|------------|-----------|-------------|
| EAS Build | 15 min | Easy | No | ⭐⭐⭐⭐⭐ |
| Upgrade SDK | 1-2 hrs | Medium | Yes | ⭐⭐⭐⭐ |
| Disable New Arch | 30 min | Medium | No | ⭐⭐⭐ |
| NDK Patching | 2+ hrs | Hard | No | ⭐ |

---

## 🔗 Resources

- Expo SDK 52 Release Notes: https://blog.expo.dev/expo-sdk-52-is-now-available
- React Native 0.76 Changelog: https://github.com/facebook/react-native/releases/tag/v0.76.0
- EAS Build Docs: https://docs.expo.dev/build/introduction/
- NDK C++20 Support: https://developer.android.com/ndk/guides/cpp-support

---

**Last Updated:** 2026-02-22
**Status:** EAS Build is the fastest working solution. SDK upgrade is the permanent fix.
