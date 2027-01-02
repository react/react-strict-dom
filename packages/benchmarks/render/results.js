/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use strict';

/**
 * Collects results in the form that 'compare.js' reports. There is one result for
 * each metric of each test on each platform, with a list of the values from each
 * run. Changes smaller than 'minChange' (e.g., 0.05 is 5%) are treated as noise,
 * except in results without a unit, which are exact counts.
 */
function createResults({ minChange, name }) {
  const results = new Map();

  // The type is 'render' or 'load'
  function addResult({ value, ...result }) {
    const key = [
      result.platform,
      result.type,
      result.name,
      result.metric
    ].join();
    if (!results.has(key)) {
      results.set(key, { ...result, values: [] });
    }
    results.get(key).values.push(value);
  }

  function getResults() {
    return { name, minChange, results: [...results.values()] };
  }

  return { addResult, getResults };
}

module.exports = { createResults };
