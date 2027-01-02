/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use strict';

const { createRenderer } = require('../render/renderer');

const [platform, suite, build] = process.argv.slice(2);

// The first samples fill caches and collect feedback for the VM. The heap isn't
// stable until about the 12th sample, or later if the JIT compiler is on, as it
// also contains the compiled code.
const WARMUPS = platform === 'native' ? 20 : 60;
const SAMPLES = 9;
// A single load uses so little memory that other changes to the heap affect it
const LOADS = 100;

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
    const { allocated, retained } = measure(() =>
      Array.from({ length: LOADS }, () => evaluate(modules, instances))
    );
    samples.push({ allocated: allocated / LOADS, retained: retained / LOADS });
  }

  return getMedians(samples);
}

function measureMount({ mount }, { create, size }) {
  const samples = [];

  for (let i = 0; i < WARMUPS + SAMPLES; i += 1) {
    const { allocated, result, retained } = measure(() => mount(create(0)));
    result.unmount();
    samples.push({ allocated: allocated / size, retained: retained / size });
  }

  return getMedians(samples);
}

/**
 * The memory retained isn't measured, because React keeps the previous version
 * of each component until the next update.
 */
function measureUpdate({ mount }, { create, size }) {
  const root = mount(create(0));
  const samples = [];

  for (let i = 1; i <= WARMUPS + SAMPLES; i += 1) {
    const { allocated } = measure(() => root.update(create(i % 2)));
    samples.push({ allocated: allocated / size });
  }
  root.unmount();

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

const renderer = createRenderer(platform, suite, build);
const results = [];

renderer.loadTests.forEach((test) => {
  const { name } = test;
  const { allocated, retained } = measureLoad(renderer, test);
  Object.entries({
    'Memory retained': retained,
    'Memory allocated': allocated
  }).forEach(([metric, bytes]) => {
    const value = Math.round(bytes);
    results.push({ metric, name, platform, type: 'load', unit: 'B', value });
  });
});

function addRenderResult({ name }, metric, value, unit) {
  results.push({ metric, name, platform, type: 'render', unit, value });
}

renderer.renderTests.forEach((test) => {
  if (!test.isUpdateOnly) {
    const { allocated, retained } = measureMount(renderer, test);
    addRenderResult(test, 'Memory retained', Math.round(retained), 'B');
    addRenderResult(
      test,
      'Memory allocated on mount',
      Math.round(allocated),
      'B'
    );
  }
});

// Updates change how the VM stores objects, so measure every mount before them
renderer.renderTests.forEach((test) => {
  const { allocated } = measureUpdate(renderer, test);
  addRenderResult(
    test,
    'Memory allocated on update',
    Math.round(allocated),
    'B'
  );

  // The mock DOM doesn't count nodes
  if (platform === 'native') {
    const { mounted, updated } = countNodes(renderer, test);
    if (!test.isUpdateOnly) {
      addRenderResult(test, 'Nodes changed on mount', mounted);
    }
    addRenderResult(test, 'Nodes changed on update', updated);
  }
});

process.send(results);
