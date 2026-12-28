const fs = require('node:fs');
const path = require('node:path');

const b64 = process.env.ANDROID_KEYSTORE_BASE64 || '';
if (!b64) {
  console.log('Warning: ANDROID_KEYSTORE_BASE64 not set, falling back to debug signing.');
  process.exit(0);
}

const keystorePath = path.join('android', 'app', 'linuxsb-release.keystore');
fs.writeFileSync(keystorePath, Buffer.from(b64.trim(), 'base64'));

const gradlePath = path.join('android', 'app', 'build.gradle');
let content = fs.readFileSync(gradlePath, 'utf8');

const releaseSigning = [
  '',
  '        release {',
  '            storeFile file("linuxsb-release.keystore")',
  '            storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")',
  '            keyAlias System.getenv("ANDROID_KEY_ALIAS")',
  '            keyPassword System.getenv("ANDROID_KEY_PASSWORD")',
  '        }',
].join('\n');

if (!content.includes('linuxsb-release.keystore')) {
  content = content.replace(/signingConfigs\s*\{/, `signingConfigs {${releaseSigning}`);
  content = content.replace(
    /(release\s*\{[\s\S]*?)signingConfig\s+signingConfigs\.debug/,
    '$1signingConfig signingConfigs.release'
  );
  fs.writeFileSync(gradlePath, content, 'utf8');
}

console.log('Release keystore configured successfully.');
