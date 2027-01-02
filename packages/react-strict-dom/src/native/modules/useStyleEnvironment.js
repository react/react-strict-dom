/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict-local
 */

import * as React from 'react';
import * as ReactNative from '../react-native';

import { shallowEqual } from './shallowEqual';

type Listener = () => void;

/**
 * The global values that styles can depend on
 */
export type StyleEnvironment = Readonly<{
  colorScheme: 'light' | 'dark',
  fontScale: number,
  prefersReducedMotion: boolean,
  viewportHeight: number,
  viewportWidth: number
}>;

const listeners: Set<Listener> = new Set();

let currentEnvironment: ?StyleEnvironment = null;
let isInitialized = false;
let prefersReducedMotion = false;

function createEnvironment(): StyleEnvironment {
  const { fontScale, height, width } = ReactNative.Dimensions.get('window');
  const colorScheme = ReactNative.Appearance.getColorScheme();
  return {
    colorScheme: colorScheme === 'dark' ? 'dark' : 'light',
    fontScale,
    prefersReducedMotion,
    viewportHeight: height,
    viewportWidth: width
  };
}

export function getEnvironment(): StyleEnvironment {
  let environment = currentEnvironment;
  // There are no listeners for changes until an element subscribes
  if (environment == null || !isInitialized) {
    const nextEnvironment = createEnvironment();
    if (environment == null || !shallowEqual(nextEnvironment, environment)) {
      environment = nextEnvironment;
      currentEnvironment = nextEnvironment;
    }
  }
  return environment;
}

function updateEnvironment() {
  const nextEnvironment = createEnvironment();
  if (!shallowEqual(nextEnvironment, getEnvironment())) {
    currentEnvironment = nextEnvironment;
    Array.from(listeners).forEach((listener) => {
      listener();
    });
  }
}

function setPrefersReducedMotion(isReduceMotionEnabled: boolean) {
  prefersReducedMotion = isReduceMotionEnabled;
  updateEnvironment();
}

function ensureInitialized() {
  if (isInitialized) {
    return;
  }
  isInitialized = true;

  ReactNative.Dimensions.addEventListener('change', updateEnvironment);
  ReactNative.Appearance.addChangeListener(updateEnvironment);
  ReactNative.AccessibilityInfo.addEventListener(
    'reduceMotionChanged',
    setPrefersReducedMotion
  );
  ReactNative.AccessibilityInfo.isReduceMotionEnabled().then(
    setPrefersReducedMotion,
    () => {
      // Silently ignore if the native module is not available (e.g., on VR)
    }
  );
  // Values may have changed after they were first read and before the listeners
  // were added
  updateEnvironment();
}

export function subscribeToEnvironment(listener: Listener): () => void {
  listeners.add(listener);
  ensureInitialized();
  return () => {
    listeners.delete(listener);
  };
}

/**
 * All elements share one subscription to each source of these values, so that
 * each element only needs to subscribe once.
 */
export function useStyleEnvironment(): StyleEnvironment {
  return React.useSyncExternalStore(
    subscribeToEnvironment,
    getEnvironment,
    getEnvironment
  );
}
