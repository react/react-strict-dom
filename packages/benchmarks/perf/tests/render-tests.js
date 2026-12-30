/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use strict';

const { createSuite } = require('../helpers');
const { mount, tests } = require('../../render/renderer');

// Limit the time (in seconds) spent on each test
const maxTime = 1;

/**
 * Each operation renders the whole test, e.g., a list of 100 elements.
 */
function runMountSuite(options) {
  const { suite, test } = createSuite('render: mount', options);

  tests.forEach(({ create, name }) => {
    test(name, {
      fn: () => {
        mount(create(0)).unmount();
      },
      maxTime
    });
  });

  suite.run();
}

function runUpdateSuite(options) {
  const { suite, test } = createSuite('render: update', options);

  tests.forEach(({ create, name }) => {
    let count = 0;
    let root;
    test(name, {
      fn: () => {
        count += 1;
        root.update(create(count % 2));
      },
      maxTime,
      onComplete: () => {
        root.unmount();
      },
      onStart: () => {
        root = mount(create(0));
      }
    });
  });

  suite.run();
}

function runSuites(options) {
  runMountSuite(options);
  runUpdateSuite(options);
}

module.exports = runSuites;
