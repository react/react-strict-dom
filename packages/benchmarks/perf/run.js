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
const outfile = argv.outfile;

async function run() {
  console.log('Running performance benchmark, please wait...');

  const { addResult, results } = createResults({ minChange: 0.05 });
  const measurements = await runPlatforms(path.join(__dirname, 'measure.js'));
  measurements.forEach(addResult);

  const resultsString = JSON.stringify(results, null, 2);

  // Print / Write results
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0'); // Month is 0-indexed
  const day = String(now.getDate()).padStart(2, '0');
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const timestamp = `${year}${month}${day}-${hours}${minutes}`;

  const dirpath = `${process.cwd()}/logs`;
  const filepath = `${dirpath}/perf-${timestamp}.json`;
  if (!fs.existsSync(dirpath)) {
    fs.mkdirSync(dirpath);
  }
  const outpath = outfile || filepath;
  fs.writeFileSync(outpath, `${resultsString}\n`);

  console.log(resultsString);
  console.log('Results written to', outpath);
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
