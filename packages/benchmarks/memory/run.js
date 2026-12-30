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

const { createRenderer, platforms } = require('../render/renderer');
const { createResults } = require('../render/results');

// run.js --outfile filename.js
const argv = yargs(hideBin(process.argv)).option('outfile', {
  alias: 'o',
  type: 'string',
  description: 'Output file',
  demandOption: false
}).argv;

// The first samples fill caches and collect feedback for the VM. The heap isn't
// stable until about the 12th sample.
const WARMUPS = 20;
const SAMPLES = 9;

function getHeapSize() {
  return process.memoryUsage().heapUsed;
}

function getMedian(values) {
  return values.sort((a, b) => a - b)[Math.floor(values.length / 2)];
}

function getMedians(allSamples) {
  const samples = allSamples.slice(WARMUPS);
  const medians = {};
  Object.keys(samples[0]).forEach((key) => {
    medians[key] = getMedian(samples.map((sample) => sample[key]));
  });
  return medians;
}

/**
 * The heap that is in use after garbage collection is the memory retained by
 * the result of a function. The growth without garbage collection is the memory
 * allocated by the function. The young generation must be large enough that the
 * function doesn't start a garbage collection (see 'package.json').
 */
function measure(fn) {
  global.gc();
  const initialSize = getHeapSize();
  const result = fn();
  const allocated = getHeapSize() - initialSize;
  global.gc();
  const retained = getHeapSize() - initialSize;
  return { allocated, result, retained };
}

function measureLoad({ evaluate }, { dependencies, modules }) {
  const instances = evaluate(dependencies);
  const samples = [];

  for (let i = 0; i < WARMUPS + SAMPLES; i += 1) {
    const { allocated, retained } = measure(() => evaluate(modules, instances));
    samples.push({ allocated, retained });
  }

  return getMedians(samples);
}

function measureRender({ mount }, { create, size }) {
  const samples = [];

  for (let i = 0; i < WARMUPS + SAMPLES; i += 1) {
    const { allocated, result, retained } = measure(() => mount(create(0)));
    result.unmount();
    samples.push({ allocated: allocated / size, retained: retained / size });
  }

  return getMedians(samples);
}

/**
 * Rendering can also use memory and time on the native side, which is mocked.
 * This is the number of native nodes that are created, or given new props.
 */
function countNodes({ countNodeChanges, mount }, { create, size }) {
  let root;
  const mounted = countNodeChanges(() => {
    root = mount(create(0));
  });
  const updated = countNodeChanges(() => root.update(create(1)));
  root.unmount();
  return { mounted: mounted / size, updated: updated / size };
}

// Results rarely change by more than this between runs of the same code
const { addResult, results } = createResults({ minChange: 0.01 });

console.log('Running memory benchmark, please wait...');

platforms.forEach((platform) => {
  const renderer = createRenderer(platform);

  renderer.loadTests.forEach((test) => {
    const { name } = test;
    const { allocated, retained } = measureLoad(renderer, test);
    Object.entries({
      'bytes retained': retained,
      'bytes allocated': allocated
    }).forEach(([metric, value]) => {
      addResult({ metric, name, platform, type: 'load', value });
    });
  });

  renderer.renderTests.forEach((test) => {
    const { name } = test;
    const { allocated, retained } = measureRender(renderer, test);
    Object.entries({ retained, allocated }).forEach(([metric, bytes]) => {
      const value = Math.round(bytes);
      addResult({ metric, name, platform, type: 'render', value });
    });

    // The mock DOM doesn't count nodes
    if (platform === 'native') {
      const { mounted, updated } = countNodes(renderer, test);
      Object.entries({
        'nodes (mount)': mounted,
        'nodes (update)': updated
      }).forEach(([metric, value]) => {
        const type = 'render';
        addResult({ isCount: true, metric, name, platform, type, value });
      });
    }
  });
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
