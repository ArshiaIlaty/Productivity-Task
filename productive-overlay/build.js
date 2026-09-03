#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('🚀 Building Productivity Overlay Extension...\n');

// Create dist directory
const distDir = path.join(__dirname, 'dist');
if (!fs.existsSync(distDir)) {
  fs.mkdirSync(distDir, { recursive: true });
}

// Copy extension files to dist
const extensionFiles = [
  'manifest.json',
  'background.js',
  'content.js',
  'rules.js',
  'style.css',
  'popup.html',
  'popup.js',
  'options.html',
  'options.js',
  'icon-16.png',
  'icon-48.png',
  'icon-128.png'
];

console.log('📁 Copying extension files...');
extensionFiles.forEach(file => {
  const srcPath = path.join(__dirname, file);
  const destPath = path.join(distDir, file);
  
  if (fs.existsSync(srcPath)) {
    fs.copyFileSync(srcPath, destPath);
    console.log(`  ✓ ${file}`);
  } else {
    console.log(`  ⚠ ${file} not found`);
  }
});

// Create zip file
console.log('\n📦 Creating zip archive...');
try {
  const zipPath = path.join(distDir, 'productive-overlay-extension.zip');
  
  // Remove existing zip if it exists
  if (fs.existsSync(zipPath)) {
    fs.unlinkSync(zipPath);
  }
  
  // Create zip using system zip command
  execSync(`cd "${distDir}" && zip -r productive-overlay-extension.zip . -x "*.zip"`, { stdio: 'inherit' });
  
  console.log(`  ✓ Created ${zipPath}`);
  
  // Get file size
  const stats = fs.statSync(zipPath);
  const fileSizeInKB = Math.round(stats.size / 1024);
  console.log(`  📊 File size: ${fileSizeInKB} KB`);
  
} catch (error) {
  console.error('  ❌ Error creating zip:', error.message);
  process.exit(1);
}

console.log('\n✅ Build completed successfully!');
console.log('\n📋 Next steps:');
console.log('  1. Test the extension by loading the dist/ folder in Chrome');
console.log('  2. The zip file is ready for distribution');
console.log('  3. Upload to GitHub releases or distribute directly');
