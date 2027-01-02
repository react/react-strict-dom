/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use strict';

const fs = require('fs');
const path = require('path');

const benchmarks = ['perf', 'memory', 'size'];

const sections = [
  {
    title: 'Native',
    platform: 'native',
    tables: { Test: 'render', Startup: 'load' }
  },
  {
    title: 'Web',
    platform: 'web',
    tables: { Test: 'render', Startup: 'load' }
  },
  { title: 'Size', platform: null, tables: { File: 'size' } }
];

const platformTitles = { native: 'Native', web: 'Web' };

// The most changes to show outside of the full results, in each direction
const MAX_CHANGES = 10;

/**
 * The size of each file has the same form as the results in 'render/results.js'.
 */
function createSizeResults(sizes) {
  return {
    name: 'size',
    minChange: 0,
    results: Object.entries(sizes).flatMap(([name, { compressed, minified }]) =>
      Object.entries({ Minified: minified, Compressed: compressed }).map(
        ([metric, value]) => ({
          metric,
          name,
          platform: null,
          type: 'size',
          unit: 'B',
          values: [value]
        })
      )
    )
  };
}

/**
 * Reads the results of one benchmark from a file, or of every benchmark from a
 * directory with a file for each of them, e.g., 'perf.json'.
 */
function readBenchmarks(filePath) {
  const files = fs.statSync(filePath).isDirectory()
    ? benchmarks
        .map((name) => path.join(filePath, `${name}.json`))
        .filter((file) => fs.existsSync(file))
    : [filePath];
  return files.map((file) => {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    return data.results != null ? data : createSizeResults(data);
  });
}

/**
 * The value of a result is the lowest of any run, as other work on the machine only
 * makes a test slower. A change is only reported if every run of the patch is
 * better, or every run is worse, than every run of the base. Otherwise it could be
 * noise.
 */
function compareRuns(baseRuns, patchRuns, minChange) {
  const value = Math.min(...patchRuns);
  if (baseRuns == null) {
    return { baseValue: null, change: 0, value };
  }
  const baseValue = Math.min(...baseRuns);
  const change = value === baseValue ? 0 : value / baseValue - 1;
  const isSeparate =
    Math.max(...patchRuns) < baseValue || Math.max(...baseRuns) < value;
  const isChange = isSeparate && Math.abs(change) >= minChange;
  return { baseValue, change: isChange ? change : 0, value };
}

function compareBenchmark(base, patch) {
  return patch.results.map((result) => {
    const { metric, name, platform, type, unit, values } = result;
    const baseResult = base?.results.find(
      (other) =>
        other.metric === metric &&
        other.name === name &&
        other.platform === platform &&
        other.type === type
    );
    // Results without a unit are exact counts
    const minChange = unit != null ? patch.minChange : 0;
    return { ...result, ...compareRuns(baseResult?.values, values, minChange) };
  });
}

function formatValue(value, unit) {
  return value.toLocaleString(
    'en-US',
    unit === 'ms'
      ? { maximumSignificantDigits: 3, minimumSignificantDigits: 3 }
      : {}
  );
}

/**
 * Smaller results are better for every metric.
 */
function formatChange({ baseValue, change, unit, value }) {
  const percentage = Math.abs(change) * 100;
  const amount =
    unit == null
      ? formatValue(Math.abs(value - baseValue))
      : `${percentage >= 1 ? Math.round(percentage) : percentage.toPrecision(1)}%`;
  return change < 0 ? `\u2212${amount} 🟢` : `+${amount} 🔴`;
}

function generateTable(headings, rows) {
  const alignments = headings.map((_, i) => (i === 0 ? ':---' : '---:'));
  return [headings, alignments, ...rows]
    .map((cells) => `| ${cells.join(' | ')} |`)
    .join('\n');
}

/**
 * The size of a file when minified is only included if it has the same size when
 * compressed, because most changes affect both.
 */
function getChanges(results) {
  const changes = results.filter(({ change }) => change !== 0);
  return changes.filter(
    ({ metric, name, type }) =>
      type !== 'size' ||
      metric === 'Compressed' ||
      !changes.some(
        (other) => other.name === name && other.metric === 'Compressed'
      )
  );
}

/**
 * The screen is listed first, because it's the closest test to a real app.
 */
function isScreen({ name }) {
  return name === 'screen';
}

function generateChanges(changes) {
  if (changes.length === 0) {
    return 'No results changed.';
  }
  const worse = changes.filter(({ change }) => change > 0);
  const better = changes.filter(({ change }) => change < 0);
  const summary = [
    better.length > 0 ? `${better.length} better 🟢` : null,
    worse.length > 0 ? `${worse.length} worse 🔴` : null
  ].filter((count) => count != null);

  const rows = [worse, better]
    .flatMap((group) =>
      group
        .toSorted(
          (a, b) =>
            isScreen(b) - isScreen(a) || Math.abs(b.change) - Math.abs(a.change)
        )
        .slice(0, MAX_CHANGES)
    )
    .map((result) => {
      const { baseValue, metric, name, platform, unit, value } = result;
      const [base, patch] = [baseValue, value].map((number) =>
        [formatValue(number, unit), unit].filter(Boolean).join(' ')
      );
      const label =
        platform != null ? `${platformTitles[platform]}: ${name}` : name;
      return [label, metric, base, patch, formatChange(result)];
    });

  return [
    `**${summary.join(', ')}**`,
    generateTable(['Changed', 'Result', 'Base', 'PR', 'Change'], rows),
    changes.length > rows.length
      ? `The other ${changes.length - rows.length} changes are in the full results.`
      : null
  ]
    .filter((part) => part != null)
    .join('\n\n');
}

/**
 * A table with a row for each test, and a column for each metric. Only the patch
 * results are shown, with the change from the base.
 */
function generateResultsTable(title, results) {
  const names = [...new Set(results.map(({ name }) => name))];
  const columns = new Map(
    results.map((result) => [result.metric, result.unit])
  );
  const headings = [...columns].map(([metric, unit]) =>
    unit != null ? `${metric} (${unit})` : metric
  );
  const rows = names.map((name) => [
    name.startsWith('Baseline') ? `**${name}**` : name,
    ...[...columns.keys()].map((metric) => {
      const result = results.find(
        (other) => other.name === name && other.metric === metric
      );
      if (result == null) {
        return '';
      }
      const value = formatValue(result.value, result.unit);
      return result.change !== 0 ? `${value} (${formatChange(result)})` : value;
    })
  ]);
  return generateTable([title, ...headings], rows);
}

/**
 * Explains what the numbers in the full results mean.
 */
function generateDescription(patch) {
  const measured = patch.filter(({ results }) => results.length > 0);
  const limits = measured
    .filter(({ minChange }) => minChange > 0)
    .map(({ minChange, name }) => `${minChange * 100}% for ${name}`);
  return [
    'Smaller is better for every result.',
    limits.length > 0
      ? 'The time is for a whole screen, or a list of 100 of each element. The memory and nodes are for a whole screen, or one of each element.'
      : null,
    measured.some(({ name }) => name === 'size')
      ? 'The size is for the code when minified (terser), and then compressed (brotli).'
      : null,
    limits.length > 0
      ? `Smaller changes than these are not shown, because they could be noise: ${limits.join(', ')}.`
      : null
  ]
    .filter((part) => part != null)
    .join(' ');
}

function generateReport(base, patch) {
  const results = patch.flatMap((benchmark) =>
    compareBenchmark(
      base.find(({ name }) => name === benchmark.name),
      benchmark
    )
  );

  const notes = [];
  const unchangedPlatforms = new Set(
    patch.flatMap((benchmark) => benchmark.unchangedPlatforms ?? [])
  );
  if (unchangedPlatforms.size > 0) {
    const titles = [...unchangedPlatforms].map((name) => platformTitles[name]);
    notes.push(
      `Not measured, because the bundle is the same as on the base branch: ${titles.join(', ')}.`
    );
  }
  const missing = patch
    .map(({ name }) => name)
    .filter((name) => !base.some((other) => other.name === name));
  if (missing.length > 0) {
    notes.push(
      `There are no results from the base branch to compare with for ${missing.join(', ')}.`
    );
  }

  const tables = sections.flatMap(({ platform, tables: types, title }) => {
    const sectionTables = Object.entries(types)
      .map(([heading, type]) => [
        heading,
        results.filter(
          (result) => result.platform === platform && result.type === type
        )
      ])
      .filter(([, tableResults]) => tableResults.length > 0)
      .map(([heading, tableResults]) =>
        generateResultsTable(heading, tableResults)
      );
    return sectionTables.length > 0 ? [`#### ${title}`, ...sectionTables] : [];
  });

  return [
    generateChanges(getChanges(results)),
    ...notes,
    '<details>\n<summary>Full results</summary>',
    generateDescription(patch),
    ...tables,
    '</details>'
  ].join('\n\n');
}

/**
 * Compare the results of the base branch and the patch. Each is a file, or a
 * directory of files.
 */
const [basePath, patchPath] = process.argv.slice(2);
console.log(
  generateReport(readBenchmarks(basePath), readBenchmarks(patchPath))
);
