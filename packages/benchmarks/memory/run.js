/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use strict';

const os = require('os');
const path = require('path');

const { runBenchmark } = require('../render/run');

runBenchmark({
  name: 'memory',
  // Results rarely change by more than this between runs of the same code
  minChange: 0.01,
  // Other processes don't affect the heap
  concurrency: os.availableParallelism(),
  flags: {
    // Don't compile code in the background while the heap is measured
    web: ['--single-threaded']
  },
  script: path.join(__dirname, 'measure.js')
}).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
