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

const {
  getHookCount,
  mount,
  takeLastFiber,
  tests
} = require('../render/renderer');

// run.js --outfile filename.js
const argv = yargs(hideBin(process.argv)).option('outfile', {
  alias: 'o',
  type: 'string',
  description: 'Output file',
  demandOption: false
}).argv;

const SAMPLES = 9;

function getHeapSize() {
  return process.memoryUsage().heapUsed;
}

function getMedian(values) {
  return values.sort((a, b) => a - b)[Math.floor(values.length / 2)];
}

/**
 * The heap that is in use after garbage collection is the memory retained by a
 * mounted tree. The growth without garbage collection is the memory allocated
 * to render it. The young generation must be large enough that rendering doesn't
 * start a garbage collection (see 'package.json').
 */
function measure(create) {
  const retained = [];
  const mountAllocated = [];
  const updateAllocated = [];

  // The first renders fill caches and collect feedback for the VM
  for (let i = 0; i < 5; i += 1) {
    const root = mount(create(0));
    root.update(create(1));
    root.unmount();
  }

  for (let i = 0; i < SAMPLES; i += 1) {
    global.gc();
    const initialSize = getHeapSize();
    const root = mount(create(0));
    mountAllocated.push(getHeapSize() - initialSize);

    takeLastFiber();
    global.gc();
    const mountedSize = getHeapSize();
    retained.push(mountedSize - initialSize);

    root.update(create(1));
    updateAllocated.push(getHeapSize() - mountedSize);
    root.unmount();
  }

  return {
    mountAllocated: getMedian(mountAllocated),
    retained: getMedian(retained),
    updateAllocated: getMedian(updateAllocated)
  };
}

console.log('Running memory benchmark, please wait...');

const results = {
  'memory: retained (bytes)': {},
  'memory: allocated by mount (bytes)': {},
  'memory: allocated by update (bytes)': {},
  'stateful hooks (count)': {}
};

tests.forEach(({ create, name, size }) => {
  const { mountAllocated, retained, updateAllocated } = measure(create);
  const set = (suiteName, value) => {
    results[suiteName][name] = String(Math.round(value / size));
  };
  set('memory: retained (bytes)', retained);
  set('memory: allocated by mount (bytes)', mountAllocated);
  set('memory: allocated by update (bytes)', updateAllocated);
  set('stateful hooks (count)', getHookCount(create(0)));
});

const resultsString = JSON.stringify(results, null, 2);

// Print / Write results
const timestamp = new Date().toISOString().replace(/[-:]|\..*/g, '');
const outpath =
  argv.outfile || path.join(process.cwd(), `logs/memory-${timestamp}.json`);
fs.mkdirSync(path.dirname(outpath), { recursive: true });
fs.writeFileSync(outpath, `${resultsString}\n`);

console.log(resultsString);
console.log('Results written to', outpath);
