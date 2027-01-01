/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use strict';

const platformNames = { native: 'Native', web: 'Web' };

/**
 * Collects results in the form that 'compare.js' reports as tables. There is one
 * table for the render tests and one for the load tests. Each has a row for each
 * test, and a column for each platform and metric. Changes smaller than
 * 'minChange' (e.g., 0.05 is 5%) are treated as noise, except in columns of exact
 * counts. There is a list of values for each column, with one from each run.
 */
function createResults({ minChange }) {
  const results = {
    minChange,
    render: { columns: [], countColumns: [], tests: {} },
    load: { columns: [], countColumns: [], tests: {} }
  };

  // The type is 'render' or 'load'
  function addResult({ isCount, metric, name, platform, type, value }) {
    const { columns, countColumns, tests } = results[type];
    const column = `${platformNames[platform]} ${metric}`;
    if (!columns.includes(column)) {
      columns.push(column);
      if (isCount) {
        countColumns.push(column);
      }
    }
    tests[name] ??= {};
    tests[name][column] ??= [];
    tests[name][column].push(value);
  }

  return { addResult, results };
}

module.exports = { createResults };
