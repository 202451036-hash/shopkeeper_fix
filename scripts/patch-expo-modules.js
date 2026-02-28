#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

const packagePath = path.join(__dirname, '..', 'node_modules', 'expo-modules-core', 'package.json');

try {
  if (!fs.existsSync(packagePath)) {
    console.log('⚠️  expo-modules-core not found, skipping patch');
    process.exit(0);
  }

  const packageJson = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
  if (packageJson.main === 'index.js') {
    console.log('✅ expo-modules-core already patched');
    process.exit(0);
  }

  packageJson.main = 'index.js';
  fs.writeFileSync(packagePath, JSON.stringify(packageJson, null, 2), 'utf8');
  console.log('✅ Successfully patched expo-modules-core package.json');
} catch (error) {
  console.error('❌ Failed to patch expo-modules-core:', error.message);
  process.exit(0);
}
