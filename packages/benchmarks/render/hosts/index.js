/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use strict';

const vm = require('vm');

const priorities = {
  microtask: 0,
  normal: 3,
  timer: 6
};

/**
 * Work is queued until 'flush' is called, so that rendering can be measured
 * synchronously.
 */
function createTaskQueue() {
  let tasks = [];
  let nextId = 1;

  function schedule(priority, fn) {
    const task = { fn, id: nextId++, priority };
    tasks.push(task);
    return task;
  }

  function cancel(id) {
    tasks = tasks.filter((task) => task.id !== id);
  }

  function flush() {
    let count = 0;
    while (tasks.length > 0) {
      // Take the oldest of the tasks with the highest priority
      let index = 0;
      for (let i = 1; i < tasks.length; i += 1) {
        if (tasks[i].priority < tasks[index].priority) {
          index = i;
        }
      }
      let fn = tasks.splice(index, 1)[0].fn;
      // A scheduler task returns a function if it has more work to do
      while (typeof fn === 'function') {
        fn = fn(false);
      }
      count += 1;
      if (count > 10000) {
        throw new Error('Rendering did not settle');
      }
    }
  }

  return { cancel, flush, priorities, schedule };
}

/**
 * Evaluates a bundle in a mock host environment. The globals are passed to the
 * bundle as arguments, so that the globals of Node.js aren't modified.
 */
function createHost({ code, createGlobals, filename }) {
  const queue = createTaskQueue();
  const { cancel, flush, schedule } = queue;
  const modules = new Map();
  let nodeChangeCount = 0;

  // Inherit the JavaScript built-ins
  const host = Object.create(globalThis);

  const globals = {
    cancelAnimationFrame: cancel,
    clearImmediate: cancel,
    clearInterval: cancel,
    clearTimeout: cancel,
    global: host,
    globalThis: host,
    queueMicrotask: (fn) => {
      schedule(priorities.microtask, () => {
        fn();
      });
    },
    requestAnimationFrame: (fn) => {
      return schedule(priorities.timer, () => {
        fn(0);
      }).id;
    },
    self: host,
    setImmediate: (fn, ...args) => {
      return schedule(priorities.normal, () => {
        fn(...args);
      }).id;
    },
    setInterval: () => 0,
    setTimeout: (fn, delay, ...args) => {
      return schedule(priorities.timer, () => {
        fn(...args);
      }).id;
    },
    window: host,
    ...createGlobals({
      ...queue,
      onNodeChange: () => {
        nodeChangeCount += 1;
      }
    })
  };

  for (const key of Object.keys(globals)) {
    Object.defineProperty(host, key, {
      configurable: true,
      value: globals[key],
      writable: true
    });
  }

  const args = {
    ...globals,
    // Metro defines its module functions as properties of the global object
    __d: (factory, id, dependencies) => {
      modules.set(id, { dependencies, factory });
      host.__d(factory, id, dependencies);
    },
    __r: (id) => host.__r(id)
  };

  vm.compileFunction(code, Object.keys(args), { filename })(
    ...Object.values(args)
  );

  /**
   * Evaluates modules again, in order, and returns the new instances. They use
   * each other and the instances that are passed in, and otherwise the existing
   * instances of modules.
   */
  function evaluate(ids, initialInstances) {
    const instances = new Map(initialInstances);
    const requireModule = (id) =>
      instances.has(id) ? instances.get(id).exports : host.__r(id);
    ids.forEach((id) => {
      const { dependencies, factory } = modules.get(id);
      const module = { exports: {} };
      instances.set(id, module);
      factory(
        host,
        requireModule,
        null,
        null,
        module,
        module.exports,
        dependencies
      );
    });
    return instances;
  }

  /**
   * Returns the number of host nodes that a function creates or updates.
   */
  function countNodeChanges(fn) {
    const initialCount = nodeChangeCount;
    fn();
    return nodeChangeCount - initialCount;
  }

  return { countNodeChanges, evaluate, flush, host };
}

module.exports = { createHost };
