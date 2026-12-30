/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use strict';

const { createHost } = require('./host');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const filename = path.join(__dirname, 'build/client.js');

/**
 * Load the client bundle into a mock React Native host environment, which is
 * passed to the bundle as arguments so that Node.js globals aren't modified.
 */
const { flush, globals, takeLastFiber } = createHost();
const host = globals.globalThis;
const args = {
  ...globals,
  // Metro defines its module functions as properties of the global object
  __d: (...params) => host.__d(...params),
  __r: (...params) => host.__r(...params)
};
vm.compileFunction(fs.readFileSync(filename, 'utf8'), Object.keys(args), {
  filename
})(...Object.values(args));
const { Fabric, tests } = host.benchmarks;

let nextRootTag = 1;

/**
 * Mount an element, and return functions to update and unmount it.
 */
function mount(element) {
  const rootTag = nextRootTag;
  // Root tags must end in 1
  nextRootTag += 10;
  const update = (nextElement) => {
    Fabric.render(nextElement, rootTag, null, true);
    flush();
  };
  update(element);
  return {
    unmount() {
      Fabric.stopSurface(rootTag);
      flush();
      takeLastFiber();
    },
    update
  };
}

function countHooks(rootFiber) {
  const classComponentTag = 1;
  let count = 0;
  const stack = [rootFiber];
  while (stack.length > 0) {
    const fiber = stack.pop();
    if (fiber.tag !== classComponentTag) {
      let hook = fiber.memoizedState;
      while (hook != null && typeof hook === 'object' && 'next' in hook) {
        count += 1;
        hook = hook.next;
      }
    }
    if (fiber.sibling != null) {
      stack.push(fiber.sibling);
    }
    if (fiber.child != null) {
      stack.push(fiber.child);
    }
  }
  return count;
}

/**
 * Count the hooks that store data. This doesn't include 'useContext'.
 */
function getHookCount(element) {
  const root = mount(element);
  let fiber = takeLastFiber();
  while (fiber.return != null) {
    fiber = fiber.return;
  }
  const count = countHooks(fiber);
  root.unmount();
  return count;
}

module.exports = { getHookCount, mount, takeLastFiber, tests };
