/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const yargs = require('yargs/yargs');
const { hideBin } = require('yargs/helpers');

const { createResults } = require('../render/results');
const { runPlatforms } = require('../render/run');

// run.js --outfile filename.js
const argv = yargs(hideBin(process.argv)).option('outfile', {
  alias: 'o',
  type: 'string',
  description: 'Output file',
  demandOption: false
}).argv;

async function run() {
  console.log('Running memory benchmark, please wait...');

  // Results rarely change by more than this between runs of the same code
  const { addResult, results } = createResults({ minChange: 0.01 });
  const measurements = await runPlatforms(path.join(__dirname, 'measure.js'), {
    // Don't compile code in the background while the heap is measured
    web: ['--single-threaded']
  });
  measurements.forEach(addResult);

  const resultsString = JSON.stringify(results, null, 2);

  // Print / Write results
  const timestamp = new Date().toISOString().replace(/[-:]|\..*/g, '');
  const outpath =
    argv.outfile || path.join(process.cwd(), `logs/memory-${timestamp}.json`);
  fs.mkdirSync(path.dirname(outpath), { recursive: true });
  fs.writeFileSync(outpath, `${resultsString}\n`);

  console.log(resultsString);
  console.log('Results written to', outpath);
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
