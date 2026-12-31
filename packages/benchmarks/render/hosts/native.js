/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use strict';

const { version } = require('react-native/package.json');

/**
 * The environment that React Native's JavaScript expects. There is no native
 * side: host nodes are empty objects, and nothing is laid out or drawn. The only
 * record of native work is the number of nodes that are created or updated.
 */

const noop = () => {};
const emptyRect = () => [0, 0, 0, 0];

const [major, minor, patch] = version.split('.').map(Number);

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
  NativeDOMCxx: createNativeModule({
    getBoundingClientRect: emptyRect,
    linkRootNode: () => ({})
  }),
  NativePerformanceCxx: createNativeModule({
    getSupportedPerformanceEntryTypes: () => [],
    now: () => performance.now(),
    timeOrigin: () => 0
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
      reactNativeVersion: { major, minor, patch },
      systemName: 'iOS'
    }
  ),
  SourceCode: createNativeModule({}, { scriptURL: '' })
};

const createHostNode = () => ({});

function createGlobals({ cancel, onNodeChange, priorities, schedule }) {
  // Creates a node, or updates the props of one. Nodes are immutable, so their
  // ancestors are also cloned, but with the same props. That isn't counted.
  const createChangedNode = () => {
    onNodeChange();
    return createHostNode();
  };

  const nativeAnimatedModule = createNativeModule({
    // Native code runs the animation, and then calls back with the last value
    startAnimatingNode: (id, tag, { toValue }, onEnd) => {
      schedule(priorities.timer, () => {
        onEnd({ finished: true, value: toValue });
      });
    }
  });
  const modules = {
    ...nativeModules,
    NativeAnimatedModule: nativeAnimatedModule,
    NativeAnimatedTurboModule: nativeAnimatedModule
  };

  return {
    __turboModuleProxy: (name) => modules[name] ?? null,
    nativeFabricUIManager: {
      appendChild: noop,
      appendChildToSet: noop,
      cloneNode: createHostNode,
      cloneNodeWithNewChildren: createHostNode,
      cloneNodeWithNewChildrenAndProps: createChangedNode,
      cloneNodeWithNewProps: createChangedNode,
      completeRoot: noop,
      createChildSet: () => [],
      createNode: createChangedNode,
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
    RN$Bridgeless: true
  };
}

module.exports = { createGlobals };
