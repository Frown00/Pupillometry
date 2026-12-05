import { readFile } from 'node:fs/promises';
import { stdout } from 'node:process';

const [packageJson, packageLock, forgeConfig, workflow] = await Promise.all([
  readFile('package.json', 'utf8'),
  readFile('package-lock.json', 'utf8'),
  readFile('forge.config.mjs', 'utf8'),
  readFile('.github/workflows/publish.yml', 'utf8'),
]);

const packageData = JSON.parse(packageJson);
const requiredTargets = [
  ['macOS arm64', 'darwin', 'arm64'],
  ['macOS x64', 'darwin', 'x64'],
  ['Windows x64', 'win32', 'x64'],
  ['Linux x64', 'linux', 'x64'],
];

for (const [label, platform, arch] of requiredTargets) {
  if (!workflow.includes(`- label: ${label}`)) {
    throw new Error(`Missing release target: ${label}`);
  }
  if (!workflow.includes(`platform: ${platform}`) || !workflow.includes(`arch: ${arch}`)) {
    throw new Error(`Missing platform/architecture pair for ${label}`);
  }
}

if (!workflow.includes('workflow_dispatch:')) {
  throw new Error('Release workflow must be manual');
}

if (/push:\s*\n\s*-? \s*tags:|GITHUB_TOKEN|publish:app|electron-forge publish/.test(workflow)) {
  throw new Error('Release workflow must not publish automatically');
}

if (forgeConfig.includes('PublisherGitHub') || forgeConfig.includes('publishers:')) {
  throw new Error('Forge configuration must not include an automatic publisher');
}

if ('publish:app' in packageData.scripts) {
  throw new Error('Package scripts must not expose an automatic publish command');
}

if ('build' in packageData || 'electron-builder' in packageData.devDependencies) {
  throw new Error('Legacy electron-builder configuration must be removed');
}

for (const lockfile of ['yarn.lock', 'pnpm-lock.yaml']) {
  try {
    await readFile(lockfile, 'utf8');
    throw new Error(`Legacy lockfile must be removed: ${lockfile}`);
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error;
    }
  }
}

if (!packageLock.includes('"name": "pupillometry"')) {
  throw new Error('npm package-lock.json must remain the active lockfile');
}

stdout.write('Release configuration includes four manual build targets and no publisher.\n');
