/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use strict';

const path = require('path');

const { runBenchmark } = require('../render/run');

runBenchmark({
  name: 'perf',
  minChange: 0.05,
  runs: 4,
  script: path.join(__dirname, 'measure.js')
}).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
