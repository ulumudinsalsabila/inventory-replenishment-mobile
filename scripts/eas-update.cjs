// Publishes an OTA update to the channel and EAS environment of an eas.json build profile.
// Since SDK 55, `eas update` requires `--environment` and then takes EXPO_PUBLIC_* from the EAS environment
// variables (expo.dev), not from local .env files. Those must hold the same values as the profile's `env`
// in eas.json; the profile's env is also passed to the process as a fallback.
// Usage (from the project root): node scripts/eas-update.cjs <preview|production> [extra eas update args]
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const [profileName, ...extraArgs] = process.argv.slice(2);
const eas = JSON.parse(fs.readFileSync(path.resolve('eas.json'), 'utf8'));
const profile = profileName && eas.build[profileName];

if (!profile || !profile.channel || !profile.env) {
  console.error(`Profil "${profileName}" tidak punya channel/env di eas.json. Pakai: preview atau production.`);
  process.exit(1);
}

const apiUrl = profile.env.EXPO_PUBLIC_API_URL || '';
if (!/^https:\/\//.test(apiUrl) || apiUrl.includes('GANTI-DENGAN')) {
  console.error(`EXPO_PUBLIC_API_URL untuk "${profileName}" belum diisi dengan URL https yang valid: ${apiUrl}`);
  process.exit(1);
}

console.log(`Publish update ke channel "${profile.channel}" (EAS environment "${profileName}").`);
console.log(`Pastikan EXPO_PUBLIC_API_URL di EAS environment "${profileName}" = ${apiUrl}`);
const args = ['eas-cli@latest', 'update', '--channel', profile.channel, '--environment', profileName, ...extraArgs];
const result = spawnSync('npx', args, {
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: { ...process.env, ...profile.env }
});
process.exit(result.status ?? 1);
