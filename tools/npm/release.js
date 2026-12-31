#!/usr/bin/env node
/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use strict';

const { execSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { hideBin } = require('yargs/helpers');
const yargs = require('yargs/yargs');

const args = yargs(hideBin(process.argv))
  .option('commit', {
    type: 'boolean'
  })
  .option('pkg-version', {
    alias: 'v',
    type: 'string',
    demandOption: true
  }).argv;

const commit = args.commit;
const pkgVersion = args['pkg-version'];

console.log(`Creating release version "${pkgVersion}"`);

const repoRoot = path.join(__dirname, '../..');
const packageJsonData = require('../../package.json');

// Collect workspaces and package manifests
// Each workspace entry is a directory name followed by '/*'
const workspacePaths = packageJsonData.workspaces.flatMap((w) => {
  const parent = path.join(repoRoot, path.dirname(w));
  return fs
    .readdirSync(parent, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(parent, entry.name));
});

const workspaces = workspacePaths
  .map((dir) => {
    const directory = path.resolve(dir);
    const packageJsonPath = path.join(directory, 'package.json');

    if (!fs.existsSync(packageJsonPath)) {
      console.warn(`Skipping missing package.json: ${packageJsonPath}`);
      return null;
    }

    const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));

    return { directory, packageJson, packageJsonPath };
  })
  .filter(Boolean);

if (workspaces.length === 0) {
  console.error('No valid packages found. Aborting.');
  process.exit(1);
}

// update each package version and its dependencies
const workspaceNames = workspaces.map(({ packageJson }) => packageJson.name);
workspaces.forEach(({ packageJson, packageJsonPath }) => {
  packageJson.version = pkgVersion;
  workspaceNames.forEach((name) => {
    if (packageJson.dependencies && packageJson.dependencies[name]) {
      packageJson.dependencies[name] = pkgVersion;
    }
    if (packageJson.devDependencies && packageJson.devDependencies[name]) {
      packageJson.devDependencies[name] = pkgVersion;
    }
    // Ranges don't match prerelease versions, which contain a hyphen
    if (
      pkgVersion.includes('-') &&
      packageJson.peerDependencies &&
      packageJson.peerDependencies[name]
    ) {
      packageJson.peerDependencies[name] = pkgVersion;
    }
  });

  fs.writeFileSync(
    packageJsonPath,
    JSON.stringify(packageJson, null, 2) + '\n'
  );
});

console.log('Package manifest update complete');

// Change working directory to the repo root
process.chdir(path.join(__dirname, '../..'));

execSync('npm install', { stdio: 'inherit' });

// Commit changes
if (commit) {
  // add changes
  execSync('git add .', { stdio: 'inherit' });
  // commit
  execSync(`git commit -m "${pkgVersion}" --no-verify`, { stdio: 'inherit' });
}
