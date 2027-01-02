/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict-local
 */

import type { CallbackRef } from '../../types/react';
import type {
  HostInstance,
  ReactNativeStyle
} from '../../types/renderer.native';
import type { AnimationState } from './styleAnimation';
import type { StyleEnvironment } from './useStyleEnvironment';
import type { Transitions } from './styleTransition';

import * as React from 'react';
import { getEnvironment, subscribeToEnvironment } from './useStyleEnvironment';
import { NO_TRANSITIONS } from './styleTransition';

export type ElementState = {
  readonly animation: AnimationState | void,
  // The last ref that was given to the native component
  elementRef: ?Readonly<{
    callback: CallbackRef<HostInstance>,
    ref: unknown,
    viewportScale: number
  }>,
  // The pseudo-states that the element is in
  readonly pseudoStates: number,
  // The style that the next transition starts from. It's set once the style of a
  // new element is known.
  style: ?ReactNativeStyle,
  readonly transitions: Transitions
};

export type SetElementState = (
  state: (prevState: ElementState) => ElementState
) => void;

const createState = (): ElementState => ({
  animation: undefined,
  elementRef: null,
  pseudoStates: 0,
  style: null,
  transitions: NO_TRANSITIONS
});

/**
 * Every element has this state, and an effect that starts transitions and
 * subscribes to the values that its styles depend on, such as the screen size.
 * Most elements need neither of them, and each additional hook makes every element
 * slower and use more memory.
 */
export function useElementState(
  usesEnvironment: boolean
): [ElementState, SetElementState, ?StyleEnvironment] {
  const [state, setState] = React.useState<ElementState>(createState);
  const environment = usesEnvironment ? getEnvironment() : null;
  const { transitions } = state;

  React.useEffect(() => {
    for (const property in transitions) {
      transitions[property].timer.start();
    }
    if (environment != null) {
      const update = () => setState((prevState) => ({ ...prevState }));
      const unsubscribe = subscribeToEnvironment(update);
      if (getEnvironment() !== environment) {
        // It changed after the element rendered
        update();
      }
      return unsubscribe;
    }
  }, [environment, transitions]);

  return [state, setState, environment];
}

/**
 * Keeps the first style of an element, in case it has a transition later
 */
export function setInitialStyle(
  state: ElementState,
  style: ReactNativeStyle
): void {
  state.style ??= style;
}
