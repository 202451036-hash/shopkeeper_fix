# Notification Troubleshooting Guide

## Issue Fixed: Notifications Not Working on Auto-Login

### Problem
Notifications were only initialized during manual login in `signin.jsx`, but NOT when the app auto-redirected users with existing tokens. This meant:
- Users who stayed logged in never received notifications
- Only fresh logins would initialize FCM
- Background message handler was missing

### Solution Applied
1. **Added notification initialization to `app/(tabs)/_layout.jsx`** - Runs whenever users enter the authenticated area, regardless of login method
2. **Added background message handler to `app/_layout.jsx`** - Handles notifications when app is in background or quit state
3. **Duplicate initialization prevented** - The `isInitialized` flag in `notificationIntegration.js` prevents redundant setup

## Current Setup

### Notification Flow
1. **Auto-login path**: `index.jsx` → `(tabs)/_layout.jsx` → Initialize notifications ✅
2. **Manual login path**: `signin.jsx` → `(tabs)/_layout.jsx` → Initialize notifications ✅
3. Duplicate initialization is prevented by `isInitialized` flag in `notificationIntegration.js`

### Files Modified
- `shopkeeper/app/(tabs)/_layout.jsx` - Added notification initialization on mount
- `shopkeeper/app/_layout.jsx` - Added background message handler for FCM

## Testing Checklist

### 1. Check Firebase Configuration
```bash
# Verify google-services.json has real values (not dummy data)
cat shopkeeper/google-services.json
```

**Current Issue**: The `google-services.json` contains placeholder values:
- `project_id: "shopkeeper-temp"`
- `api_key: "AIzaSyDummy-Key-For-Build-Only"`

**Action Required**: Replace with real Firebase project configuration from Firebase Console.

### 2. Test Notification Permissions
```javascript
// Check in app logs when launching
// Should see:
// ✅ FCM: Permission granted
// 📱 FCM Token: [actual token]
```

### 3. Verify Token Registration
```javascript
// Check logs for:
// ✅ FCM token sent to backend successfully
// ✅ Subscribed to topics for shopkeeper [id]
```

### 4. Test Notification Scenarios

#### A. Foreground Notifications
- App is open and active
- Should display notification banner
- Check logs: `📬 FCM: Foreground message received`

#### B. Background Notifications
- App is minimized
- Should show in notification tray
- Tapping opens app

#### C. Quit State Notifications
- App is fully closed
- Should show in notification tray
- Tapping launches app

## Common Issues & Solutions

### Issue 1: No FCM Token Generated
**Symptoms**: Logs show "❌ FCM: Token is null or empty"

**Solutions**:
1. Verify `google-services.json` has real Firebase project data
2. Check Android package name matches: `com.nexkirana.shopkeeper`
3. Rebuild app: `npx expo run:android`
4. Clear app data and reinstall

### Issue 2: Permission Denied
**Symptoms**: Logs show "❌ FCM: Permission not granted"

**Solutions**:
1. Check Android 13+ runtime permission is requested
2. Verify `POST_NOTIFICATIONS` permission in AndroidManifest.xml ✅ (already present)
3. Manually grant permission in device settings
4. Request permission again in app

### Issue 3: Token Not Sent to Backend
**Symptoms**: Logs show "❌ Failed to send FCM token to backend"

**Solutions**:
1. Check backend API endpoint is accessible
2. Verify authentication token is valid
3. Check backend logs for errors
4. Ensure backend accepts FCM tokens in `expo_push_token` field

### Issue 4: Notifications Not Displayed
**Symptoms**: Token exists but no notifications appear

**Solutions**:
1. Check notification channel is created (handled by Expo)
2. Verify app has notification permission enabled
3. Test with Firebase Console "Cloud Messaging" test message
4. Check device "Do Not Disturb" mode is off

## Backend Requirements

### API Endpoints Needed
```javascript
// Update FCM token
POST /api/shopkeeper/update-expo-push-token
Body: { expo_push_token: "fcm_token_here" }

// Alternative endpoint
POST /api/shopkeeper/save-push-token
Body: { token: "fcm_token_here" }
```

### Database Schema
```sql
-- Shopkeepers table should have:
ALTER TABLE shopkeepers ADD COLUMN expo_push_token TEXT;
```

### Sending Notifications
```javascript
// Backend should use Firebase Admin SDK
const admin = require('firebase-admin');

await admin.messaging().send({
  token: shopkeeper.expo_push_token,
  notification: {
    title: 'New Order',
    body: 'You have a new order #1234'
  },
  data: {
    orderId: '1234',
    type: 'new_order'
  }
});
```

## Debugging Commands

### View App Logs
```bash
# Android
npx expo run:android
# or
adb logcat | grep -i "fcm\|notification"
```

### Test FCM Token
```bash
# Use Firebase Console > Cloud Messaging > Send test message
# Paste FCM token from app logs
```

### Check Notification Settings
```bash
# Android
adb shell dumpsys notification
```

## Next Steps

1. **Replace Firebase Config**: Get real `google-services.json` from Firebase Console
2. **Test on Device**: Build and install on physical device
3. **Verify Backend**: Ensure backend accepts and stores FCM tokens
4. **Send Test Notification**: Use Firebase Console to send test message
5. **Monitor Logs**: Check app logs for initialization and token registration

## Log Messages to Look For

### Success
```
🔔 Initializing notifications in tabs layout...
✅ FCM: Permission granted
📱 FCM Token: [token]
✅ FCM token sent to backend successfully
✅ Subscribed to topics for shopkeeper [id]
✅ Notifications initialized successfully
```

### Failure
```
❌ FCM: Permission not granted
❌ FCM: Token is null or empty
❌ Failed to send FCM token to backend
⚠️ Notifications failed to initialize
```

## Additional Resources

- [Firebase Cloud Messaging Docs](https://firebase.google.com/docs/cloud-messaging)
- [React Native Firebase Messaging](https://rnfirebase.io/messaging/usage)
- [Expo Notifications](https://docs.expo.dev/versions/latest/sdk/notifications/)
