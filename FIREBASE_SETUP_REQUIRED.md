# Firebase Setup Required for Shopkeeper App

## Current Status
⚠️ The shopkeeper app currently has a **DUMMY Firebase configuration** that will not work for push notifications.

## Why This is Needed
The shopkeeper app uses Firebase Cloud Messaging (FCM) to receive:
- New order notifications
- Order status updates
- Customer messages

Without proper Firebase setup, the app will show this error:
```
❌ FCM: Failed to get token: Please set a valid API key
```

## Setup Instructions

### Step 1: Create Firebase Project
1. Go to https://console.firebase.google.com
2. Click "Add project" (or use existing project)
3. Enter project name: "NexKirana Shopkeeper"
4. Enable/disable Google Analytics (optional)
5. Click "Create project"

### Step 2: Add Android App to Firebase
1. In Firebase Console, click the Android icon to add Android app
2. Fill in the details:
   - **Android package name:** `com.nexkirana.shopkeeper`
   - **App nickname:** Shopkeeper App (optional)
   - **Debug signing certificate SHA-1:** Leave blank for now (optional for FCM)
3. Click "Register app"

### Step 3: Download Configuration File
1. Click "Download google-services.json"
2. Save the file to your computer

### Step 4: Replace Dummy Configuration
```bash
# Navigate to shopkeeper directory
cd shopkeeper

# Backup the dummy file (optional)
cp android/app/google-services.json android/app/google-services.json.backup

# Copy your downloaded file
# Replace /path/to/downloaded with actual path
cp /path/to/downloaded/google-services.json android/app/google-services.json
```

### Step 5: Enable Cloud Messaging
1. In Firebase Console, go to "Project Settings" (gear icon)
2. Click on "Cloud Messaging" tab
3. Under "Cloud Messaging API (Legacy)", ensure it's enabled
4. Note the "Server Key" (you may need this for backend)

### Step 6: Rebuild the App
```bash
# Clean and rebuild
npx expo prebuild --clean
npx expo run:android
```

## Verification

After setup, you should see in the logs:
```
✅ FCM: Permission granted
✅ FCM token obtained: [token-string]
```

Instead of:
```
❌ FCM: Failed to get token: Please set a valid API key
```

## Current Dummy Configuration

The current `google-services.json` contains:
```json
{
  "project_info": {
    "project_id": "shopkeeper-temp",
    ...
  },
  "api_key": [
    {
      "current_key": "AIzaSyDummy-Key-For-Build-Only"
    }
  ]
}
```

This is a placeholder and **will not work** for push notifications.

## What Happens Without Proper Setup?

- ❌ App builds successfully but FCM fails
- ❌ No push notifications received
- ❌ Shopkeeper won't be notified of new orders in real-time
- ✅ Socket.io will still work for in-app updates
- ✅ App functionality otherwise works normally

## Need Help?

If you encounter issues:
1. Verify package name matches exactly: `com.nexkirana.shopkeeper`
2. Ensure google-services.json is in `android/app/` directory
3. Check Firebase Console for any errors
4. Rebuild app after replacing the file

## Alternative: Use Expo Push Notifications

If you prefer not to use Firebase, you can:
1. Remove Firebase dependencies
2. Use Expo's push notification service instead
3. Update backend to send Expo push tokens

However, Firebase FCM is recommended for production apps.
