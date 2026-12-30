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
import type { Transition } from './useStyleTransition';

import * as React from 'react';

import { StyleEnvironmentListener } from './StyleEnvironment';
import { StyleTransitionEffect } from './useStyleTransition';

// The result of an effect only depends on its props
const EnvironmentListener = React.memo(StyleEnvironmentListener);
const TransitionEffect = React.memo(StyleTransitionEffect);

export type StyleEffects = Readonly<{
  // The environment, if the styles depend on it
  environment: ?StyleEnvironment,
  setState: PseudoStateSetter,
  // The current transition, if there has been one
  transition: ?Transition
}>;

/**
 * Renders the effects used by an element's styles after the element.
 *
 * The element isn't remounted when effects are added or removed later, because
 * React matches an only child with the first of several children.
 */
export function renderWithStyleEffects(
  element: React.Node,
  styleEffects: ?StyleEffects
): React.Node {
  if (styleEffects == null) {
    return element;
  }
  const { environment, setState, transition } = styleEffects;
  return (
    <>
      {element}
      {environment != null ? (
        <EnvironmentListener environment={environment} setState={setState} />
      ) : null}
      {transition != null ? <TransitionEffect transition={transition} /> : null}
    </>
  );
}

/**
 * Children that are returned by a function could be an array or a fragment,
 * which React only matches as described above if they are in a keyed fragment.
 */
export function renderFunctionChildren<T>(
  children: (nativeProps: T) => React.Node,
  nativeProps: T
): React.Node {
  return (
    <React.Fragment key="children">{children(nativeProps)}</React.Fragment>
  );
}
