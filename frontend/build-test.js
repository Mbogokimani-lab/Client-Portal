// Build test script to debug Vercel deployment issues
import { execSync } from 'child_process';
import { existsSync, readdirSync } from 'fs';
import path from 'path';

console.log('🔍 Starting build test...');

try {
    // Check if node_modules exists
    if (!existsSync('node_modules')) {
        console.log('❌ node_modules not found. Installing dependencies...');
        execSync('npm install', { stdio: 'inherit' });
    }

    // Check package.json
    console.log('📦 Package.json found:', existsSync('package.json'));

    // Check if dist directory exists and clean it
    if (existsSync('dist')) {
        console.log('🗑️  Cleaning dist directory...');
        execSync('rm -rf dist', { stdio: 'inherit' });
    }

    // Run build
    console.log('🏗️  Running build...');
    execSync('npm run build', { stdio: 'inherit' });

    // Check build output
    if (existsSync('dist')) {
        console.log('✅ Build successful!');
        console.log('📁 Dist contents:', readdirSync('dist'));
    } else {
        console.log('❌ Build failed - dist directory not created');
    }

} catch (error) {
    console.error('💥 Build test failed:', error.message);
    process.exit(1);
}
