/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict-local
 */

import type { PseudoStateSetter } from './usePseudoStates';
import type { StyleEnvironment } from '../../types/renderer.native';

import * as React from 'react';
import * as ReactNative from '../react-native';

import { shallowEqual } from './shallowEqual';

type Listener = () => void;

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

/**
 * Elements that use this must also render a `StyleEnvironmentListener`.
 */
export function getStyleEnvironment(): StyleEnvironment {
  let environment = currentEnvironment;
  // The environment may have changed if there are no listeners yet
  if (environment == null || !isInitialized) {
    const nextEnvironment = createEnvironment();
    if (environment == null || !shallowEqual(nextEnvironment, environment)) {
      environment = nextEnvironment;
      currentEnvironment = environment;
    }
  }
  return environment;
}

function updateEnvironment() {
  const nextEnvironment = createEnvironment();
  if (!shallowEqual(nextEnvironment, getStyleEnvironment())) {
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

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  ensureInitialized();
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Renders an element again when the environment changes. This is a component,
 * rather than a hook, so that it's only used by elements with styles that
 * depend on the environment.
 */
export function StyleEnvironmentListener({
  environment,
  setState
}: Readonly<{
  // The environment that the element was last rendered with
  environment: StyleEnvironment,
  // Used to render the element again, without changing its state
  setState: PseudoStateSetter
}>): React.Node {
  React.useEffect(() => {
    const forceUpdate = () => {
      setState((state) => ({ ...state }));
    };
    const unsubscribe = subscribe(forceUpdate);
    // Check for changes made after rendering and before subscribing
    if (getStyleEnvironment() !== environment) {
      forceUpdate();
    }
    return unsubscribe;
  }, [environment, setState]);

  return null;
}
