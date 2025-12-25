# FCM Token Not Saved - Quick Fix ✅

## Problem
Backend logs show:
```
Token exists: false
⚠️ No push token found for shopkeeper 31
```

This means the FCM token is **not saved in the database**.

## Why This Happens

The shopkeeper app generates an FCM token and tries to send it to the backend, but:

1. **Shopkeeper hasn't logged in after installing new build**
2. **Token was generated but failed to send to backend**
3. **Network error during token upload**
4. **Backend endpoint not receiving the token**

## Solution

### Step 1: Shopkeeper Must Re-Login

The shopkeeper (ID 31) needs to:

1. **Open the shopkeeper app**
2. **Logout** (if already logged in)
3. **Login again**

When they login, the app will:
- Generate FCM token
- Send token to backend
- Save token in database

### Step 2: Verify Token is Sent

Check app logs after login for:
```
🔑 FCM Token obtained: ...
✅ FCM token sent to backend successfully
```

### Step 3: Verify Token in Database

Run this query on your database:
```sql
SELECT id, name, expo_push_token 
FROM shopkeepers 
WHERE id = 31;
```

Should show a long FCM token (not NULL).

---

## Alternative: Manual Token Send

If re-login doesn't work, the shopkeeper can manually trigger token send:

### Option 1: Use Test Screen

1. Open shopkeeper app
2. Go to test FCM notification screen
3. Tap "Initialize Notifications"
4. Check logs for success message

### Option 2: Restart App

1. Force close shopkeeper app
2. Reopen app
3. App will auto-initialize notifications on startup

---

## Backend Endpoint

The app sends token to:
```
PUT /api/shopkeeper/profile/:id
Body: { expo_push_token: "FCM_TOKEN_HERE" }
```

### Check Backend Logs

On Render.com, look for:
```
PUT /api/shopkeeper/profile/31
```

If you see this request, check if it has `expo_push_token` in the body.

---

## Common Issues

### Issue 1: "User ID not found"

**Cause:** Shopkeeper not logged in  
**Fix:** Login to the app

### Issue 2: "Failed to update push token"

**Cause:** Network error or backend issue  
**Fix:** Check backend logs, verify endpoint is working

### Issue 3: Token sent but not saved

**Cause:** Backend not updating database  
**Fix:** Check backend route handler in `nexbackend/routes/shopkeeperRoute.js`

---

## Verification Steps

### 1. Check App Logs
```
✅ Shopkeeper Firebase notifications initialized
🔑 FCM Token obtained: ...
✅ FCM token sent to backend successfully
```

### 2. Check Backend Logs
```
PUT /api/shopkeeper/profile/31
Body contains: expo_push_token
```

### 3. Check Database
```sql
SELECT expo_push_token FROM shopkeepers WHERE id = 31;
-- Should return a long token string
```

### 4. Test Notification
Place an order from customer app and check if shopkeeper receives notification.

---

## Quick Commands

### Check Token in Database
```sql
-- Check if token exists
SELECT id, name, 
  CASE 
    WHEN expo_push_token IS NULL THEN '❌ No token'
    WHEN expo_push_token LIKE 'ExponentPushToken%' THEN '⚠️ Expo token (should be FCM)'
    ELSE '✅ FCM token'
  END as token_status,
  LEFT(expo_push_token, 30) as token_preview
FROM shopkeepers 
WHERE id = 31;
```

### Test Notification from Backend
```bash
cd nexbackend
node diagnose-notifications.js
```

---

## Expected Flow

1. **Shopkeeper logs in** → App generates FCM token
2. **App sends token** → Backend receives PUT request
3. **Backend saves token** → Database updated
4. **Customer places order** → Backend sends FCM notification
5. **Shopkeeper receives notification** → Pop-up appears ✅

---

## Current Status

- ✅ App code is correct (sends token after login)
- ✅ Backend code is correct (accepts and saves token)
- ❌ **Shopkeeper 31 needs to re-login to send token**

---

**Action Required:** Shopkeeper must logout and login again to send FCM token to backend.

**Date:** December 25, 2024
