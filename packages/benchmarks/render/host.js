/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use strict';

/**
 * The host environment that React Native's JavaScript expects. Work is queued
 * until `flush` is called, so that rendering can be measured synchronously.
 * There is no native side: host nodes are empty objects, and nothing is laid
 * out or drawn.
 */

const noop = () => {};
const emptyRect = () => [0, 0, 0, 0];

const priorities = {
  microtask: 0,
  normal: 3,
  timer: 6
};

const windowMetrics = { fontScale: 1, height: 844, scale: 3, width: 390 };

// A native module where every unknown method does nothing
function createNativeModule(methods, constants = {}) {
  return new Proxy(
    { getConstants: () => constants, ...methods },
    {
      get: (target, key) => {
        return key in target ? target[key] : key === 'then' ? undefined : noop;
      }
    }
  );
}

const nativeModules = {
  AccessibilityManager: createNativeModule({
    getCurrentReduceMotionState: (onSuccess) => onSuccess(false)
  }),
  Appearance: createNativeModule({ getColorScheme: () => 'light' }),
  DeviceInfo: createNativeModule(
    {},
    { Dimensions: { screen: windowMetrics, window: windowMetrics } }
  ),
  ExceptionsManager: createNativeModule({
    reportException: ({ message }) => {
      throw new Error(message);
    }
  }),
  I18nManager: createNativeModule({}, { isRTL: false }),
  ImageLoader: createNativeModule(),
  KeyboardObserver: createNativeModule(),
  NativeAnimatedModule: createNativeModule(),
  NativeAnimatedTurboModule: createNativeModule(),
  NativeDOMCxx: createNativeModule({
    getBoundingClientRect: emptyRect,
    linkRootNode: () => ({})
  }),
  NativeReactNativeFeatureFlagsCxx: {
    cxxNativeAnimatedEnabled: () => false,
    enableNativeCSSParsing: () => false
  },
  PlatformConstants: createNativeModule(
    {},
    {
      interfaceIdiom: 'phone',
      isTesting: false,
      osVersion: '18.0',
      reactNativeVersion: { major: 0, minor: 85, patch: 3 },
      systemName: 'iOS'
    }
  ),
  SourceCode: createNativeModule({}, { scriptURL: '' })
};

function createHost() {
  let tasks = [];
  let nextId = 1;
  let lastFiber = null;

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

  const createHostNode = () => ({});

  // Inherit the JavaScript built-ins
  const host = Object.create(globalThis);

  const globals = {
    __turboModuleProxy: (name) => nativeModules[name] ?? null,
    cancelAnimationFrame: cancel,
    clearImmediate: cancel,
    clearInterval: cancel,
    clearTimeout: cancel,
    global: host,
    globalThis: host,
    nativeFabricUIManager: {
      appendChild: noop,
      appendChildToSet: noop,
      cloneNode: createHostNode,
      cloneNodeWithNewChildren: createHostNode,
      cloneNodeWithNewChildrenAndProps: createHostNode,
      cloneNodeWithNewProps: createHostNode,
      completeRoot: noop,
      createChildSet: () => [],
      createNode: (tag, name, rootTag, props, fiber) => {
        lastFiber = fiber;
        return {};
      },
      getBoundingClientRect: emptyRect,
      registerEventHandler: noop,
      setNativeProps: noop,
      unstable_ContinuousEventPriority: 8,
      unstable_DefaultEventPriority: 32,
      unstable_DiscreteEventPriority: 2,
      unstable_getCurrentEventPriority: () => 32,
      unstable_IdleEventPriority: 268435456
    },
    nativeModuleProxy: {},
    nativeRuntimeScheduler: {
      unstable_cancelCallback: (task) => cancel(task.id),
      unstable_getCurrentPriorityLevel: () => priorities.normal,
      unstable_IdlePriority: 5,
      unstable_ImmediatePriority: 1,
      unstable_LowPriority: 4,
      unstable_NormalPriority: priorities.normal,
      unstable_now: () => performance.now(),
      unstable_requestPaint: noop,
      unstable_scheduleCallback: schedule,
      unstable_shouldYield: () => false,
      unstable_UserBlockingPriority: 2
    },
    queueMicrotask: (fn) => {
      schedule(priorities.microtask, () => fn());
    },
    requestAnimationFrame: (fn) => {
      return schedule(priorities.timer, () => fn(0)).id;
    },
    RN$Bridgeless: true,
    self: host,
    setImmediate: (fn, ...args) => {
      return schedule(priorities.microtask, () => fn(...args)).id;
    },
    setInterval: () => nextId++,
    setTimeout: (fn, delay, ...args) => {
      return schedule(priorities.timer, () => fn(...args)).id;
    },
    window: host
  };

  for (const key of Object.keys(globals)) {
    Object.defineProperty(host, key, {
      configurable: true,
      value: globals[key],
      writable: true
    });
  }

  return {
    flush,
    globals,
    // Returns the last fiber that created a host node, and forgets it
    takeLastFiber() {
      const fiber = lastFiber;
      lastFiber = null;
      return fiber;
    }
  };
}

module.exports = { createHost };
