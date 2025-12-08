#!/usr/bin/env node

/**
 * Fix Build Issues for Shopkeeper App
 * This script fixes the expo-router plugin resolution issue
 */

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m'
};

function log(message, color = colors.reset) {
  const timestamp = new Date().toLocaleTimeString();
  console.log(`${colors.bright}[${timestamp}]${colors.reset} ${color}${message}${colors.reset}`);
}

function logSuccess(message) {
  log(`✅ ${message}`, colors.green);
}

function logError(message) {
  log(`❌ ${message}`, colors.red);
}

function logInfo(message) {
  log(`ℹ️  ${message}`, colors.blue);
}

// Convert app.config.js to app.json to avoid dynamic config issues
function convertToStaticConfig() {
  log('🔧 Converting to static configuration...', colors.cyan);
  
  try {
    // Read the current app.config.js
    const appConfig = require('./app.config.js').default;
    
    // Write as app.json
    fs.writeFileSync('app.json', JSON.stringify({ expo: appConfig.expo }, null, 2));
    
    // Backup and remove app.config.js temporarily
    if (fs.existsSync('app.config.js')) {
      fs.renameSync('app.config.js', 'app.config.js.backup');
    }
    
    logSuccess('Converted to static app.json configuration');
    return true;
  } catch (error) {
    logError(`Failed to convert config: ${error.message}`);
    return false;
  }
}

// Restore app.config.js
function restoreConfig() {
  log('🔄 Restoring original configuration...', colors.cyan);
  
  try {
    if (fs.existsSync('app.config.js.backup')) {
      fs.renameSync('app.config.js.backup', 'app.config.js');
    }
    
    if (fs.existsSync('app.json')) {
      fs.unlinkSync('app.json');
    }
    
    logSuccess('Restored original app.config.js');
    return true;
  } catch (error) {
    logError(`Failed to restore config: ${error.message}`);
    return false;
  }
}

// Try to build with static config
function buildWithStaticConfig() {
  return new Promise((resolve) => {
    log('🚀 Building with static configuration...', colors.cyan);
    
    const build = spawn('npx', ['eas', 'build', '--platform', 'android', '--profile', 'preview', '--non-interactive'], {
      stdio: 'inherit',
      shell: true
    });
    
    build.on('close', (code) => {
      if (code === 0) {
        logSuccess('Build completed successfully!');
        resolve(true);
      } else {
        logError(`Build failed with code ${code}`);
        resolve(false);
      }
    });
  });
}

// Alternative: Use local build
function buildLocally() {
  return new Promise((resolve) => {
    log('🏗️  Attempting local build...', colors.cyan);
    logInfo('This will create a local development build');
    
    const build = spawn('npx', ['expo', 'run:android'], {
      stdio: 'inherit',
      shell: true
    });
    
    build.on('close', (code) => {
      if (code === 0) {
        logSuccess('Local build completed successfully!');
        resolve(true);
      } else {
        logError(`Local build failed with code ${code}`);
        resolve(false);
      }
    });
  });
}

// Create a minimal working build
function createMinimalBuild() {
  log('📱 Creating minimal build configuration...', colors.cyan);
  
  const minimalConfig = {
    expo: {
      name: "shopkeeper",
      slug: "shopkeeper-local",
      version: "1.0.0",
      orientation: "portrait",
      icon: "./assets/images/icon.png",
      userInterfaceStyle: "automatic",
      newArchEnabled: true,
      assetBundlePatterns: ["**/*"],
      ios: {
        supportsTablet: true,
        bundleIdentifier: "com.nexkirana"
      },
      android: {
        package: "com.nexkirana",
        permissions: [
          "android.permission.POST_NOTIFICATIONS",
          "android.permission.RECORD_AUDIO"
        ],
        adaptiveIcon: {
          foregroundImage: "./assets/images/icon.png",
          backgroundColor: "#18181b"
        },
        googleServicesFile: "./google-services.json"
      },
      web: {
        bundler: "metro",
        output: "static",
        favicon: "./assets/images/icon.png"
      },
      plugins: [
        "expo-router",
        ["expo-splash-screen", {
          image: "./assets/images/lighticon.png",
          backgroundColor: "#18181b"
        }],
        "expo-notifications"
      ],
      extra: {
        eas: {
          projectId: "553a2836-6609-4dbd-9b21-effc96af50b1"
        },
        BACKEND_URL: "https://nexbackend.onrender.com",
        router: {}
      }
    }
  };
  
  try {
    fs.writeFileSync('app.json', JSON.stringify(minimalConfig, null, 2));
    logSuccess('Created minimal build configuration');
    return true;
  } catch (error) {
    logError(`Failed to create minimal config: ${error.message}`);
    return false;
  }
}

async function main() {
  console.log(`
${colors.bright}${colors.cyan}🔧 Shopkeeper App Build Fix${colors.reset}
${colors.bright}==============================${colors.reset}

${colors.yellow}This script will fix the expo-router plugin resolution issue${colors.reset}
${colors.yellow}and attempt to build your app successfully.${colors.reset}

`);

  // Method 1: Try with static config
  logInfo('Method 1: Converting to static configuration...');
  
  if (convertToStaticConfig()) {
    const buildSuccess = await buildWithStaticConfig();
    
    if (buildSuccess) {
      restoreConfig();
      console.log(`
${colors.bright}${colors.green}🎉 Build Successful!${colors.reset}

${colors.yellow}Your shopkeeper app has been built successfully!${colors.reset}
• Check the EAS dashboard for download link
• The build will be available shortly

${colors.bright}Next steps:${colors.reset}
• Download and test the APK
• If testing passes, build for production
`);
      return;
    }
    
    restoreConfig();
  }
  
  // Method 2: Try minimal config
  logInfo('Method 2: Trying with minimal configuration...');
  
  if (createMinimalBuild()) {
    const buildSuccess = await buildWithStaticConfig();
    
    if (buildSuccess) {
      console.log(`
${colors.bright}${colors.green}🎉 Build Successful with Minimal Config!${colors.reset}

${colors.yellow}Your shopkeeper app has been built successfully!${colors.reset}
• Check the EAS dashboard for download link
• The build will be available shortly

${colors.bright}Note:${colors.reset} Built with minimal configuration for compatibility
`);
      return;
    }
  }
  
  // Method 3: Suggest manual steps
  console.log(`
${colors.bright}${colors.yellow}⚠️  Automated build failed${colors.reset}

${colors.bright}Manual steps to try:${colors.reset}

1. ${colors.cyan}Clean and reinstall dependencies:${colors.reset}
   ${colors.blue}rmdir /s node_modules${colors.reset}
   ${colors.blue}del package-lock.json${colors.reset}
   ${colors.blue}npm install${colors.reset}

2. ${colors.cyan}Try building with Expo CLI directly:${colors.reset}
   ${colors.blue}npx expo prebuild --clean${colors.reset}
   ${colors.blue}npx expo run:android${colors.reset}

3. ${colors.cyan}Use EAS Build with clean state:${colors.reset}
   ${colors.blue}npx eas build --platform android --profile preview --clear-cache${colors.reset}

4. ${colors.cyan}Check if you have Android Studio installed${colors.reset}
   ${colors.blue}Required for local Android builds${colors.reset}

${colors.bright}The issue is likely related to:${colors.reset}
• Windows file path length limitations
• Node modules corruption
• Expo Router plugin resolution

${colors.yellow}Recommendation: Try the EAS build with --clear-cache flag${colors.reset}
`);
}

// Handle process termination
process.on('SIGINT', () => {
  log('Build fix process interrupted', colors.yellow);
  restoreConfig();
  process.exit(0);
});

main().catch((error) => {
  logError(`Unexpected error: ${error.message}`);
  restoreConfig();
  process.exit(1);
});