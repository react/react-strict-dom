/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use strict';

const fs = require('fs');
const Metro = require('metro');
const path = require('path');

const outdir = path.join(__dirname, 'build');

async function build() {
  fs.mkdirSync(outdir, { recursive: true });
  const config = await Metro.loadConfig({
    config: path.join(__dirname, 'metro.config.js')
  });
  await Metro.runBuild(config, {
    dev: false,
    entry: path.join(__dirname, 'client/index.js'),
    minify: false,
    out: path.join(outdir, 'client.js'),
    platform: 'ios'
  });
}

build().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
