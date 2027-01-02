/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use strict';

const { fork } = require('child_process');
const fs = require('fs');
const path = require('path');
const yargs = require('yargs/yargs');
const { hideBin } = require('yargs/helpers');

const { createResults } = require('./results');

const patchBuild = path.join(__dirname, 'build');

const platformFlags = {
  // Hermes doesn't have a JIT compiler
  native: ['--jitless'],
  web: []
};
const platforms = Object.keys(platformFlags);

// The names of the suites in 'client/index.js'
const suites = ['elements', 'animated'];

const argv = yargs(hideBin(process.argv))
  .option('outfile', {
    alias: 'o',
    type: 'string',
    description: 'Output file'
  })
  .option('base-build', {
    type: 'string',
    description:
      'A copy of "render/build" from the base branch to also measure. Platforms with the same bundle are skipped.'
  })
  .option('base-outfile', {
    type: 'string',
    description: 'Output file for the results of "base-build"'
  })
  .option('all', {
    type: 'boolean',
    description: 'Include platforms with the same bundle as "base-build"'
  })
  .implies('base-build', 'base-outfile').argv;

function runSuite({ build, flags, platform, script, suite }) {
  return new Promise((resolve, reject) => {
    let results = null;
    const child = fork(script, [platform, suite, build], {
      execArgv: [...process.execArgv, ...platformFlags[platform], ...flags]
    });
    child.on('message', (message) => {
      results = message;
    });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0 && results != null) {
        resolve(results);
      } else {
        reject(
          new Error(
            `The ${platform} ${suite} benchmark failed (exit code ${code})`
          )
        );
      }
    });
  });
}

function isSameBundle(platform, baseBuild) {
  const [base, patch] = [baseBuild, patchBuild].map((build) =>
    fs.readFileSync(path.join(build, `${platform}.js`))
  );
  return base.equals(patch);
}

function writeResults(outfile, results) {
  fs.mkdirSync(path.dirname(outfile), { recursive: true });
  fs.writeFileSync(outfile, `${JSON.stringify(results, null, 2)}\n`);
  console.log('Results written to', outfile);
}

/**
 * Runs a script for each suite on each platform, and writes the results that the
 * scripts send. Each platform needs its own process, because the JIT compiler can
 * only be turned off for a whole process. Each suite has its own process, so that
 * adding tests to one doesn't change the results of another.
 *
 * The speed of a machine can change over time. If there is a build of the base
 * branch, its runs alternate with those of the patch so that both are affected.
 *
 * - concurrency: The number of processes that run at the same time.
 * - flags: More flags for Node.js, for each platform.
 * - minChange: See 'createResults'.
 * - runs: The number of times to run each suite.
 */
async function runBenchmark({
  concurrency = 1,
  flags = {},
  minChange,
  name,
  runs = 1,
  script
}) {
  console.log(`Running ${name} benchmark, please wait...`);

  const { baseBuild } = argv;
  const unchangedPlatforms =
    baseBuild != null && !argv.all
      ? platforms.filter((platform) => isSameBundle(platform, baseBuild))
      : [];

  const patch = { build: patchBuild, ...createResults({ minChange, name }) };
  let base =
    baseBuild != null
      ? {
          build: path.resolve(baseBuild),
          ...createResults({ minChange, name })
        }
      : null;
  const versions = base != null ? [base, patch] : [patch];

  const tasks = platforms
    .filter((platform) => !unchangedPlatforms.includes(platform))
    .flatMap((platform) =>
      suites.flatMap((suite) =>
        Array.from({ length: runs }, (_, i) =>
          // Take turns to go first
          (i % 2 === 0 ? versions : versions.toReversed()).map((version) => ({
            platform,
            suite,
            version
          }))
        ).flat()
      )
    );

  const queue = [...tasks.keys()];
  const measurements = [];
  async function runTasks() {
    while (queue.length > 0) {
      const index = queue.shift();
      const { platform, suite, version } = tasks[index];
      if (version !== patch && base == null) {
        continue;
      }
      try {
        measurements[index] = await runSuite({
          build: version.build,
          flags: flags[platform] ?? [],
          platform,
          script,
          suite
        });
      } catch (error) {
        if (version === patch) {
          throw error;
        }
        // These scripts can be too new to run the build of the base branch
        console.error('There are no results for the base branch.', error);
        base = null;
      }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, runTasks));

  // The order of the tasks is the order of the results
  tasks.forEach(({ version }, index) => {
    measurements[index]?.forEach(version.addResult);
  });

  const timestamp = new Date().toISOString().replace(/[-:]|\..*/g, '');
  const results = { ...patch.getResults(), unchangedPlatforms };
  console.log(JSON.stringify(results, null, 2));
  writeResults(argv.outfile ?? `logs/${name}-${timestamp}.json`, results);
  if (base != null) {
    writeResults(argv.baseOutfile, base.getResults());
  }
}

module.exports = { runBenchmark };
