/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use strict';

const fs = require('fs');

function readJsonFile(filePath) {
  try {
    const fileContents = fs.readFileSync(filePath, 'utf8');
    const data = JSON.parse(fileContents);
    return data;
  } catch (error) {
    console.error(`Error reading file ${filePath}:`, error);
    return null;
  }
}

function mergeData(base, patch) {
  const merged = {};
  function addToMerged(data, fileIndex) {
    Object.keys(data).forEach((key) => {
      if (merged[key] == null) {
        merged[key] = {};
      }
      Object.keys(data[key]).forEach((subKey) => {
        if (merged[key][subKey] == null) {
          merged[key][subKey] = {};
        }
        merged[key][subKey][fileIndex] = data[key][subKey];
      });
    });
  }
  if (base != null) {
    addToMerged(base, 1);
  }
  if (patch != null) {
    addToMerged(patch, 2);
  }
  return merged;
}

function generateComparisonData(results) {
  const baseResult = parseFloat(results[1]);
  const patchResult = parseFloat(results[2]);
  const isValidBase = !isNaN(baseResult);
  const isValidPatch = !isNaN(patchResult);
  let icon = '',
    ratioFixed = '';

  if (isValidBase && isValidPatch) {
    const ratio = patchResult === baseResult ? 1 : patchResult / baseResult;
    ratioFixed = ratio.toFixed(2);
    if (ratio < 0.95 || ratio > 1.05) {
      icon = '**!!**';
    } else if (ratio < 1) {
      icon = '-';
    } else if (ratio > 1) {
      icon = '+';
    }
  }

  return {
    baseResult: isValidBase ? baseResult.toLocaleString() : '',
    patchResult: isValidPatch ? patchResult.toLocaleString() : '',
    ratio: ratioFixed,
    icon
  };
}

function generateMarkdownTable(mergedData) {
  const suiteNames = Object.keys(mergedData);
  const changedSuiteNames = suiteNames.filter((suiteName) =>
    Object.values(mergedData[suiteName]).some(
      (results) => results[1] !== results[2]
    )
  );
  if (changedSuiteNames.length === 0) {
    return 'All sizes are the same as on the base branch.';
  }

  const rows = [];
  rows.push('| **Results** | **Base** | **Patch** | **Ratio** |  |');
  rows.push('| :--- | ---: | ---: | ---: | ---: |');
  changedSuiteNames.forEach((suiteName) => {
    rows.push('|  |  |  |  |');
    rows.push(`| **${suiteName}** |  |  |  |  |`);
    Object.keys(mergedData[suiteName]).forEach((test) => {
      const results = mergedData[suiteName][test];
      const { baseResult, patchResult, ratio, icon } =
        generateComparisonData(results);
      rows.push(
        `| &middot; ${test} | ${baseResult} | ${patchResult} | ${ratio} | ${icon} |`
      );
    });
  });
  if (changedSuiteNames.length < suiteNames.length) {
    rows.push(
      '',
      'Files with the same size as on the base branch are not shown.'
    );
  }
  return rows.join('\n');
}

function formatValue(value) {
  return value.toLocaleString(
    undefined,
    Number.isInteger(value) ? {} : { maximumSignificantDigits: 3 }
  );
}

/**
 * Smaller results are better for every metric.
 */
function formatChange(value, change, amount) {
  return change < 0
    ? `${value} (\u2212${amount}) 🟢`
    : `${value} (+${amount}) 🔴`;
}

/**
 * The result is the lowest value of any run, as other work on the machine only
 * makes a test slower. A change is only shown if every run of the patch is better,
 * or every run is worse, than every run of the base. Otherwise it could be noise.
 */
function formatResult(patchRuns, baseRuns, minChange) {
  if (patchRuns == null) {
    return '';
  }
  const patchResult = Math.min(...patchRuns);
  const value = formatValue(patchResult);
  if (baseRuns == null) {
    return value;
  }
  const change = patchResult / Math.min(...baseRuns) - 1;
  const isSeparate =
    Math.max(...patchRuns) < Math.min(...baseRuns) ||
    Math.max(...baseRuns) < Math.min(...patchRuns);
  if (!isSeparate || Math.abs(change) < minChange) {
    return value;
  }
  return formatChange(value, change, `${Math.round(Math.abs(change) * 100)}%`);
}

function formatCount(patchRuns, baseRuns) {
  if (patchRuns == null) {
    return '';
  }
  const [patchResult] = patchRuns;
  const [baseResult] = baseRuns ?? [];
  const value = formatValue(patchResult);
  const change = baseResult != null ? patchResult - baseResult : 0;
  if (change === 0) {
    return value;
  }
  return formatChange(value, change, formatValue(Math.abs(change)));
}

/**
 * A table with a row for each test, and a column for each platform and metric.
 * Only the patch results are shown, with the change from the base.
 */
function generateResultsTable(title, base, patch, minChange) {
  const { columns, countColumns, tests } = patch;
  if (columns.length === 0) {
    return null;
  }
  const rows = [];
  rows.push(`| ${title} | ${columns.join(' | ')} |`);
  rows.push(`| :--- |${' ---: |'.repeat(columns.length)}`);
  Object.keys(tests).forEach((name) => {
    const cells = columns.map((column) => {
      const patchRuns = tests[name][column];
      const baseRuns = base?.tests[name]?.[column];
      return countColumns.includes(column)
        ? formatCount(patchRuns, baseRuns)
        : formatResult(patchRuns, baseRuns, minChange);
    });
    const label = name.startsWith('Baseline') ? `**${name}**` : name;
    rows.push(`| ${label} | ${cells.join(' | ')} |`);
  });
  return rows.join('\n');
}

/**
 * The results of the tests in 'render'. Code that runs once, when a module
 * loads, is in a separate table from the code that runs on every render.
 */
function generateRenderReport(base, patch) {
  const { load, minChange, render, unchangedPlatforms = [] } = patch;
  const hasCounts = render.countColumns.length > 0;
  const note =
    base?.render != null
      ? `Changes from the base branch are shown if they are at least ${minChange * 100}%${hasCounts ? ', or for any change in the number of nodes' : ''}.`
      : 'There are no results from the base branch to compare with.';

  return [
    generateResultsTable('Test', base?.render, render, minChange),
    generateResultsTable('Startup', base?.load, load, minChange),
    render.columns.length > 0 ? note : null,
    unchangedPlatforms.length > 0
      ? `Platforms that were not measured, because their bundle is the same as on the base branch: ${unchangedPlatforms.join(', ')}.`
      : null
  ]
    .filter((section) => section != null)
    .join('\n\n');
}

/**
 * Compare up to 2 different benchmark runs
 */
const args = process.argv.slice(2);
const baseResults = args[0] ? readJsonFile(args[0]) : null;
const patchResults = args[1] ? readJsonFile(args[1]) : null;
const report =
  patchResults?.render != null
    ? generateRenderReport(baseResults, patchResults)
    : generateMarkdownTable(mergeData(baseResults, patchResults));

console.log(report);
