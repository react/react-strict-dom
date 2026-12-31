/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use strict';

const { fork } = require('child_process');

const platformFlags = {
  // Hermes doesn't have a JIT compiler
  native: ['--jitless'],
  web: []
};

// The names of the suites in 'client/index.js'
const suites = ['elements', 'animated'];

function runSuite(script, platform, suite, flags) {
  return new Promise((resolve, reject) => {
    let results = null;
    const child = fork(script, [platform, suite], {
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

/**
 * Runs a script for each suite on each platform, and returns the list of all the
 * results that the scripts send. More flags for Node.js can be passed in for
 * each platform. Each platform needs its own process, because the JIT compiler
 * can only be turned off for a whole process. Each suite has its own process, so
 * that adding tests to one doesn't change the results of another. They run one at
 * a time, so that they don't affect each other's timings.
 */
async function runPlatforms(script, flags = {}) {
  const results = [];
  for (const platform of Object.keys(platformFlags)) {
    for (const suite of suites) {
      results.push(
        ...(await runSuite(script, platform, suite, flags[platform] ?? []))
      );
    }
  }
  return results;
}

module.exports = { runPlatforms };
