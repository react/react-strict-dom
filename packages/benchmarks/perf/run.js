/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use strict';

const fs = require('fs');
const yargs = require('yargs/yargs');
const { hideBin } = require('yargs/helpers');

const { createRenderer, platforms } = require('../render/renderer');
const { createResults } = require('../render/results');

// run.js --outfile filename.js
const argv = yargs(hideBin(process.argv)).option('outfile', {
  alias: 'o',
  type: 'string',
  description: 'Output file',
  demandOption: false
}).argv;
const outfile = argv.outfile;

// The number of times that each test is sampled
const ROUNDS = 20;
// The shortest time (in milliseconds) that a sample can take
const MIN_SAMPLE_TIME = 50;

/**
 * Each test has a 'setup' function that returns the operation to measure, and
 * optionally a function to call afterwards. A render operation renders the whole
 * test, e.g., a list of 100 elements.
 */
function createTests({ evaluate, loadTests, mount, platform, renderTests }) {
  return [
    ...loadTests.map(({ dependencies, modules, name }) => ({
      name,
      platform,
      setup: () => {
        const instances = evaluate(dependencies);
        return { run: () => evaluate(modules, instances) };
      },
      metric: 'loads per second',
      type: 'load'
    })),
    ...renderTests.map(({ create, name }) => ({
      name,
      platform,
      setup: () => ({ run: () => mount(create(0)).unmount() }),
      metric: 'mount',
      type: 'render'
    })),
    ...renderTests.map(({ create, name }) => ({
      name,
      platform,
      setup: () => {
        const root = mount(create(0));
        let count = 0;
        return {
          run: () => {
            count += 1;
            root.update(create(count % 2));
          },
          teardown: () => root.unmount()
        };
      },
      metric: 'update',
      type: 'render'
    }))
  ];
}

/**
 * Returns the number of operations per second.
 */
function sample({ setup }) {
  const { run, teardown } = setup();
  const startTime = performance.now();
  let count = 0;
  let duration = 0;
  while (duration < MIN_SAMPLE_TIME) {
    run();
    count += 1;
    duration = performance.now() - startTime;
  }
  teardown?.();
  return (count / duration) * 1000;
}

console.log('Running performance benchmark, please wait...');

/**
 * Other work on the machine can only make a sample slower, so the fastest one
 * is the most repeatable. Each round samples every test, so that a period when
 * the machine is slow doesn't affect every sample of the same test.
 */
const tests = platforms.flatMap((platform) =>
  createTests(createRenderer(platform))
);
const fastest = new Map(tests.map((test) => [test, 0]));
for (let i = 0; i < ROUNDS; i += 1) {
  tests.forEach((test) => {
    fastest.set(test, Math.max(fastest.get(test), sample(test)));
  });
}

const { addResult, results } = createResults({ minChange: 0.05 });
fastest.forEach((ops, { metric, name, platform, type }) => {
  const value = Number(ops.toFixed(ops < 100 ? 2 : 0));
  addResult({ metric, name, platform, type, value });
});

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
