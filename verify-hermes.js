#!/usr/bin/env node

/**
 * Verify Hermes is working correctly in shopkeeper app
 */

console.log('🔍 Checking Hermes configuration...');

const fs = require('fs');
const path = require('path');

// Check gradle.properties
const gradlePropsPath = path.join('android', 'gradle.properties');
if (fs.existsSync(gradlePropsPath)) {
  const content = fs.readFileSync(gradlePropsPath, 'utf8');
  
  if (content.includes('hermesEnabled=true')) {
    console.log('✅ Hermes is enabled in gradle.properties');
  } else {
    console.log('❌ Hermes is not enabled in gradle.properties');
  }
} else {
  console.log('❌ gradle.properties not found');
}

// Check if we're in a Hermes environment at runtime
console.log('\n🧪 Runtime Hermes check:');
console.log('typeof HermesInternal:', typeof global.HermesInternal);
console.log('Hermes available:', typeof global.HermesInternal === 'object');

if (typeof global.HermesInternal === 'object') {
  console.log('✅ Running on Hermes engine');
} else {
  console.log('❌ Not running on Hermes engine');
}
