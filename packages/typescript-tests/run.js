/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use strict';

/**
 * Checks the published types as they are used on web and native. This includes
 * errors within the type definitions, which `skipLibCheck` would hide. Errors
 * in the type definitions of other packages (e.g., React Native) are ignored.
 */

const { spawnSync } = require('node:child_process');

const configs = {
  web: 'tsconfig.json',
  native: 'tsconfig.native.json'
};

for (const [name, config] of Object.entries(configs)) {
  const { error, status, stdout } = spawnSync(
    'tsc',
    ['--project', config, '--pretty', 'false'],
    { cwd: __dirname, encoding: 'utf8', shell: process.platform === 'win32' }
  );
  if (error != null) {
    throw error;
  }

  // The lines after the first line of an error are indented
  const errors = stdout.split(/\r?\n(?=\S)/).filter((s) => s.trim() !== '');
  const ownErrors = errors.filter((s) => !/^[^(]*node_modules\//.test(s));

  if (ownErrors.length > 0 || (status !== 0 && errors.length === 0)) {
    console.error(`${name}: failed\n\n${ownErrors.join('\n')}`);
    process.exitCode = 1;
  } else {
    console.log(`${name}: passed`);
  }
}
