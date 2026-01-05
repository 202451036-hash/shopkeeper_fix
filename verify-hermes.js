#!/usr/bin/env node

/**
 * Hermes Verification Script
 * 
 * This script verifies that Hermes is properly configured and working
 * in the React Native application.
 */

console.log('=== Hermes Configuration Verification ===\n');

// Check 1: Verify app.config.js has jsEngine set to hermes
console.log('✓ Checking app.config.js configuration...');
try {
  const appConfig = require('./app.config.js');
  const jsEngine = appConfig.default?.expo?.jsEngine || appConfig.expo?.jsEngine;
  
  if (jsEngine === 'hermes') {
    console.log('  ✓ jsEngine is set to "hermes" in app.config.js');
  } else if (!jsEngine) {
    console.log('  ⚠ jsEngine not explicitly set (defaults to hermes in Expo SDK 48+)');
  } else {
    console.log(`  ✗ jsEngine is set to "${jsEngine}" instead of "hermes"`);
  }
} catch (error) {
  console.log('  ✗ Error reading app.config.js:', error.message);
}

// Check 2: Verify gradle.properties has hermesEnabled=true
console.log('\n✓ Checking gradle.properties configuration...');
const fs = require('fs');
const path = require('path');

try {
  const gradlePropsPath = path.join(__dirname, 'android', 'gradle.properties');
  const gradleProps = fs.readFileSync(gradlePropsPath, 'utf8');
  
  if (gradleProps.includes('hermesEnabled=true')) {
    console.log('  ✓ hermesEnabled=true found in gradle.properties');
  } else if (gradleProps.includes('hermesEnabled=false')) {
    console.log('  ✗ hermesEnabled=false found in gradle.properties');
  } else {
    console.log('  ⚠ hermesEnabled not found in gradle.properties');
  }
} catch (error) {
  console.log('  ✗ Error reading gradle.properties:', error.message);
}

// Check 3: Verify Hermes is available in node_modules
console.log('\n✓ Checking Hermes installation...');
try {
  const hermesPath = path.join(__dirname, 'node_modules', 'react-native', 'sdks', 'hermesc');
  if (fs.existsSync(hermesPath)) {
    console.log('  ✓ Hermes compiler found in node_modules');
  } else {
    console.log('  ⚠ Hermes compiler not found (may be installed during build)');
  }
} catch (error) {
  console.log('  ✗ Error checking Hermes installation:', error.message);
}

// Check 4: Runtime detection (only works when app is running)
console.log('\n✓ Runtime Hermes detection:');
console.log('  ℹ To verify Hermes at runtime, check if global.HermesInternal exists');
console.log('  ℹ You can add this to your app: console.log("Using Hermes:", !!global.HermesInternal)');

console.log('\n=== Verification Complete ===');
console.log('\nTo test Hermes in a running app, add this code to your app:');
console.log('  if (global.HermesInternal) {');
console.log('    console.log("✓ Hermes is enabled");');
console.log('  } else {');
console.log('    console.log("✗ Hermes is NOT enabled");');
console.log('  }');
