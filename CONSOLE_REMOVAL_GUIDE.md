# Console Removal Configuration Guide

## Overview

The Shopkeeper app is configured with `babel-plugin-transform-remove-console` to enable console statement removal for production builds. **By default, console removal is DISABLED** to preserve debugging capabilities during development.

## Current Configuration

- **Plugin**: `babel-plugin-transform-remove-console` (installed as devDependency)
- **Default State**: DISABLED - all console statements are preserved
- **Preserved Statements**: `console.error()` and `console.warn()` are always kept, even when removal is enabled
- **Removed Statements**: `console.log()`, `console.info()`, `console.debug()`, etc. (when enabled)

## Why Console Removal is Disabled by Default

Console statements are valuable for:
- Debugging during development
- Troubleshooting production issues
- Understanding app behavior in the field
- Monitoring user flows and errors

We keep console removal disabled until you're ready for final production optimization.

## How to Enable Console Removal

### Option 1: Environment Variable (Recommended)

Set the `REMOVE_CONSOLE` environment variable to `true` when building:

```bash
# For EAS Build
REMOVE_CONSOLE=true eas build --platform android --profile production

# For local builds
REMOVE_CONSOLE=true expo build:android

# For Expo development builds
REMOVE_CONSOLE=true expo run:android --variant release
```

### Option 2: Update EAS Build Configuration

Add the environment variable to your `eas.json` build profile:

```json
{
  "build": {
    "production": {
      "env": {
        "REMOVE_CONSOLE": "true"
      },
      "android": {
        "buildType": "app-bundle"
      }
    },
    "preview": {
      "env": {
        "REMOVE_CONSOLE": "false"
      }
    }
  }
}
```

### Option 3: Modify babel.config.js Directly

If you want console removal always enabled, change this line in `babel.config.js`:

```javascript
// Change from:
const shouldRemoveConsole = process.env.REMOVE_CONSOLE === 'true';

// To:
const shouldRemoveConsole = true;
```

**Warning**: This will remove console statements in all builds, including development.

## Verification

To verify console removal is working:

1. Add a test console.log statement in your code
2. Build with `REMOVE_CONSOLE=true`
3. Inspect the bundled JavaScript (use Metro bundler visualization tools)
4. The console.log should be absent, but console.error and console.warn should remain

## Best Practices

1. **Development**: Keep console removal disabled for easier debugging
2. **Staging/Preview**: Test with console removal disabled to catch issues
3. **Production**: Enable console removal for final app store releases
4. **Monitoring**: Use proper error tracking (Sentry, Crashlytics) instead of console logs for production monitoring

## Size Impact

Enabling console removal typically reduces bundle size by:
- **Small apps**: 5-10 KB
- **Medium apps**: 10-30 KB
- **Large apps with many logs**: 30-100 KB

The actual savings depend on how many console statements are in your codebase.

## Troubleshooting

### Console statements still appear in production

- Verify `REMOVE_CONSOLE=true` is set during build
- Clear Metro bundler cache: `expo start --clear`
- Check babel.config.js for correct configuration

### App crashes after enabling console removal

- Some third-party libraries may rely on console methods
- Check if any code uses console methods for critical functionality
- Consider keeping specific console methods using the `exclude` option

### Need to keep specific console methods

Edit the plugin configuration in `babel.config.js`:

```javascript
shouldRemoveConsole && [
  'babel-plugin-transform-remove-console',
  { 
    exclude: ['error', 'warn', 'info'] // Add methods to preserve
  }
]
```

## Related Documentation

- [babel-plugin-transform-remove-console](https://www.npmjs.com/package/babel-plugin-transform-remove-console)
- [Expo Build Configuration](https://docs.expo.dev/build/eas-json/)
- [Metro Bundler Configuration](https://docs.expo.dev/guides/customizing-metro/)
