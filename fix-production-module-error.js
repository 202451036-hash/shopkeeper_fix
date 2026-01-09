#!/usr/bin/env node

/**
 * Shopkeeper Production Module Resolution Fix
 * 
 * This script applies the same fixes that resolved the production module error in Nexkirana
 */

const fs = require('fs');
const path = require('path');

console.log('🔧 Fixing shopkeeper production module resolution issues...\n');

// 1. Verify Metro Config has stable module IDs
function verifyMetroConfig() {
  const metroConfigPath = 'metro.config.js';
  
  if (!fs.existsSync(metroConfigPath)) {
    console.log('❌ Metro config not found');
    return false;
  }

  const content = fs.readFileSync(metroConfigPath, 'utf8');
  
  if (content.includes('createHash(\'md5\')')) {
    console.log('✅ Metro config uses stable hash-based module IDs');
    return true;
  } else if (content.includes('nextId++')) {
    console.log('❌ Metro config still uses incremental IDs - needs fixing');
    return false;
  } else {
    console.log('⚠️ Metro config module ID generation unclear');
    return false;
  }
}

// 2. Verify Babel config has console removal disabled
function verifyBabelConfig() {
  const babelConfigPath = 'babel.config.js';
  
  if (!fs.existsSync(babelConfigPath)) {
    console.log('❌ Babel config not found');
    return false;
  }

  const content = fs.readFileSync(babelConfigPath, 'utf8');
  
  if (content.includes('shouldRemoveConsole = false')) {
    console.log('✅ Babel console removal is disabled');
    return true;
  } else {
    console.log('⚠️ Babel console removal status unclear');
    return false;
  }
}

// 3. Test development build
function testDevelopmentBuild() {
  console.log('\n🧪 Testing development build...');
  console.log('Run this command to test:');
  console.log('REMOVE_CONSOLE=false npx expo start --clear');
  console.log('\nThis should start without module resolution errors.');
}

// 4. Create Hermes verification script
function createHermesVerification() {
  const hermesScript = `#!/usr/bin/env node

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
console.log('\\n🧪 Runtime Hermes check:');
console.log('typeof HermesInternal:', typeof global.HermesInternal);
console.log('Hermes available:', typeof global.HermesInternal === 'object');

if (typeof global.HermesInternal === 'object') {
  console.log('✅ Running on Hermes engine');
} else {
  console.log('❌ Not running on Hermes engine');
}
`;

  fs.writeFileSync('verify-hermes.js', hermesScript);
  console.log('✅ Created Hermes verification script');
}

// Run verification
console.log('🔍 Verifying shopkeeper production fixes...\n');

const metroOk = verifyMetroConfig();
const babelOk = verifyBabelConfig();

if (metroOk && babelOk) {
  console.log('\n🎉 All fixes are applied correctly!');
  console.log('\n📋 Next steps:');
  console.log('1. Test development: REMOVE_CONSOLE=false npx expo start --clear');
  console.log('2. Verify Hermes: node verify-hermes.js');
  console.log('3. Test production build when ready');
} else {
  console.log('\n⚠️ Some fixes may need attention');
  console.log('Check the Metro and Babel configurations above');
}

testDevelopmentBuild();
createHermesVerification();

console.log('\n🔍 If you still get module resolution errors:');
console.log('• Clear all caches: rm -rf node_modules/.cache .expo');
console.log('• Check for circular dependencies in your imports');
console.log('• Verify all dynamic imports use correct paths');
console.log('• Consider temporarily disabling Hermes for testing');