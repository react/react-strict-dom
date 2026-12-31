/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use strict';

const { createHost } = require('./hosts');
const fs = require('fs');
const path = require('path');

const platforms = {
  native: require('./hosts/native'),
  web: require('./hosts/web')
};

function createRenderer(platform, suite) {
  const filename = path.join(__dirname, `build/${platform}.js`);
  const { countNodeChanges, evaluate, flush, host } = createHost({
    code: fs.readFileSync(filename, 'utf8'),
    createGlobals: platforms[platform].createGlobals,
    filename
  });
  const { createRoot, suites } = host.benchmarks;
  const { loadTests, renderTests } = suites[suite];

  /**
   * Mount an element, and return functions to update and unmount it.
   */
  function mount(element) {
    const root = createRoot();
    const update = (nextElement) => {
      root.render(nextElement);
      flush();
    };
    update(element);
    return {
      unmount() {
        root.unmount();
        flush();
      },
      update
    };
  }

  return {
    countNodeChanges,
    evaluate,
    loadTests,
    mount,
    platform,
    renderTests
  };
}

module.exports = { createRenderer };
