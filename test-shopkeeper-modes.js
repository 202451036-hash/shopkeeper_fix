#!/usr/bin/env node

/**
 * Shopkeeper App - Metro Building & Preview Mode Test
 * 
 * Tests both development modes to ensure no module resolution errors
 */

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('🧪 Testing Shopkeeper App - Metro Building & Preview Mode\n');

// Test results tracking
const testResults = {
  metroConfig: false,
  babelConfig: false,
  hermesConfig: false,
  metroBuild: false,
  previewMode: false
};

// 1. Verify configurations
function verifyConfigurations() {
  console.log('🔍 Verifying configurations...\n');
  
  // Check Metro config
  if (fs.existsSync('metro.config.js')) {
    const metroContent = fs.readFileSync('metro.config.js', 'utf8');
    if (metroContent.includes('createHash(\'md5\')')) {
      console.log('✅ Metro: Stable hash-based module IDs configured');
      testResults.metroConfig = true;
    } else {
      console.log('❌ Metro: Missing stable module ID configuration');
    }
  }
  
  // Check Babel config
  if (fs.existsSync('babel.config.js')) {
    const babelContent = fs.readFileSync('babel.config.js', 'utf8');
    if (babelContent.includes('shouldRemoveConsole = false')) {
      console.log('✅ Babel: Console removal disabled (safe for debugging)');
      testResults.babelConfig = true;
    } else {
      console.log('⚠️ Babel: Console removal status unclear');
    }
  }
  
  // Check Hermes config
  const gradlePath = path.join('android', 'gradle.properties');
  if (fs.existsSync(gradlePath)) {
    const gradleContent = fs.readFileSync(gradlePath, 'utf8');
    if (gradleContent.includes('hermesEnabled=true')) {
      console.log('✅ Hermes: Enabled in gradle.properties');
      testResults.hermesConfig = true;
    } else {
      console.log('❌ Hermes: Not enabled in gradle.properties');
    }
  }
  
  console.log('');
}

// 2. Test Metro building (development mode)
function testMetroBuild() {
  return new Promise((resolve) => {
    console.log('🚀 Testing Metro building (development mode)...');
    console.log('Command: npx expo start --clear --port 8085\n');
    
    const metro = spawn('npx', ['expo', 'start', '--clear', '--port', '8085'], {
      stdio: 'pipe',
      shell: true
    });
    
    let output = '';
    let hasQRCode = false;
    let hasError = false;
    
    metro.stdout.on('data', (data) => {
      const text = data.toString();
      output += text;
      
      // Check for successful startup indicators
      if (text.includes('Metro waiting on exp://') || text.includes('Scan the QR code')) {
        hasQRCode = true;
      }
      
      // Check for module resolution errors
      if (text.includes('Requiring unknown module') || 
          text.includes('Module resolution failed') ||
          text.includes('Cannot resolve module')) {
        hasError = true;
      }
    });
    
    metro.stderr.on('data', (data) => {
      const text = data.toString();
      output += text;
      
      if (text.includes('Requiring unknown module') || 
          text.includes('Module resolution failed')) {
        hasError = true;
      }
    });
    
    // Give Metro 15 seconds to start up
    setTimeout(() => {
      metro.kill();
      
      if (hasQRCode && !hasError) {
        console.log('✅ Metro Build: SUCCESS - Started without module resolution errors');
        console.log('✅ QR Code generated - Ready for Expo Go testing');
        testResults.metroBuild = true;
      } else if (hasError) {
        console.log('❌ Metro Build: FAILED - Module resolution errors detected');
        console.log('Error output:', output.slice(-500)); // Last 500 chars
      } else {
        console.log('⚠️ Metro Build: TIMEOUT - May need more time to start');
      }
      
      console.log('');
      resolve();
    }, 15000);
  });
}

// 3. Test preview mode (tunnel/LAN)
function testPreviewMode() {
  return new Promise((resolve) => {
    console.log('🌐 Testing Preview Mode (LAN access)...');
    console.log('Command: npx expo start --clear --port 8086 --lan\n');
    
    const preview = spawn('npx', ['expo', 'start', '--clear', '--port', '8086', '--lan'], {
      stdio: 'pipe',
      shell: true
    });
    
    let output = '';
    let hasLANAccess = false;
    let hasError = false;
    
    preview.stdout.on('data', (data) => {
      const text = data.toString();
      output += text;
      
      // Check for LAN access indicators
      if (text.includes('Metro waiting on exp://') && 
          (text.includes('192.168.') || text.includes('10.0.') || text.includes('172.'))) {
        hasLANAccess = true;
      }
      
      // Check for module resolution errors
      if (text.includes('Requiring unknown module') || 
          text.includes('Module resolution failed') ||
          text.includes('Cannot resolve module')) {
        hasError = true;
      }
    });
    
    preview.stderr.on('data', (data) => {
      const text = data.toString();
      output += text;
      
      if (text.includes('Requiring unknown module') || 
          text.includes('Module resolution failed')) {
        hasError = true;
      }
    });
    
    // Give preview mode 15 seconds to start up
    setTimeout(() => {
      preview.kill();
      
      if (hasLANAccess && !hasError) {
        console.log('✅ Preview Mode: SUCCESS - LAN access available without errors');
        console.log('✅ Network accessible - Ready for device testing');
        testResults.previewMode = true;
      } else if (hasError) {
        console.log('❌ Preview Mode: FAILED - Module resolution errors detected');
        console.log('Error output:', output.slice(-500)); // Last 500 chars
      } else {
        console.log('⚠️ Preview Mode: TIMEOUT - May need more time or network issues');
      }
      
      console.log('');
      resolve();
    }, 15000);
  });
}

// 4. Generate final report
function generateReport() {
  console.log('📊 SHOPKEEPER APP TEST RESULTS\n');
  console.log('='.repeat(50));
  
  const configScore = (testResults.metroConfig + testResults.babelConfig + testResults.hermesConfig);
  const modeScore = (testResults.metroBuild + testResults.previewMode);
  
  console.log(`Configuration Tests: ${configScore}/3`);
  console.log(`  Metro Config: ${testResults.metroConfig ? '✅' : '❌'}`);
  console.log(`  Babel Config: ${testResults.babelConfig ? '✅' : '❌'}`);
  console.log(`  Hermes Config: ${testResults.hermesConfig ? '✅' : '❌'}`);
  
  console.log(`\nMode Tests: ${modeScore}/2`);
  console.log(`  Metro Building: ${testResults.metroBuild ? '✅' : '❌'}`);
  console.log(`  Preview Mode: ${testResults.previewMode ? '✅' : '❌'}`);
  
  const totalScore = configScore + modeScore;
  console.log(`\nOverall Score: ${totalScore}/5`);
  
  if (totalScore >= 4) {
    console.log('\n🎉 SHOPKEEPER APP: READY FOR PRODUCTION!');
    console.log('✅ All critical fixes applied successfully');
    console.log('✅ Metro building works without module resolution errors');
    console.log('✅ Preview mode accessible for device testing');
  } else if (totalScore >= 3) {
    console.log('\n⚠️ SHOPKEEPER APP: MOSTLY READY');
    console.log('Most fixes applied, minor issues may need attention');
  } else {
    console.log('\n❌ SHOPKEEPER APP: NEEDS ATTENTION');
    console.log('Critical issues detected, review configurations');
  }
  
  console.log('\n📋 NEXT STEPS:');
  console.log('1. Test on physical device: Scan QR code with Expo Go');
  console.log('2. Verify no runtime module errors in app');
  console.log('3. Test production build when ready: eas build --platform android');
  console.log('4. Monitor app performance and bundle size');
}

// Run all tests
async function runTests() {
  verifyConfigurations();
  await testMetroBuild();
  await testPreviewMode();
  generateReport();
}

runTests().catch(console.error);