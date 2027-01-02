/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict-local
 */

import * as React from 'react';
import { ACTIVE, FOCUS, HOVER } from './styleCache';
import { shallowEqual } from './shallowEqual';

export type InteractionHandlers = {
  onBlur?: () => void,
  onFocus?: () => void,
  onMouseEnter?: () => void,
  onMouseLeave?: () => void,
  onPointerCancel?: () => void,
  onPointerDown?: () => void,
  onPointerEnter?: () => void,
  onPointerLeave?: () => void,
  onPointerUp?: () => void
};

type Interaction = {
  handlers: ?InteractionHandlers,
  // The pseudo-states that the element is in
  pseudoStates: number
};

type PseudoState = Readonly<{
  active: boolean,
  focus: boolean,
  mouseHover: boolean,
  pointerHover: boolean
}>;

const initialState: PseudoState = {
  active: false,
  focus: false,
  mouseHover: false,
  pointerHover: false
};

/**
 * All the pseudo-states share one hook, as most elements don't use any.
 * 'usedPseudoStates' are the ones that the element has styles for.
 */
export function usePseudoStates(usedPseudoStates: number): Interaction {
  const [state, setState] = React.useState<PseudoState>(initialState);

  const isActiveStyledElement = (usedPseudoStates & ACTIVE) !== 0;
  const isFocusStyledElement = (usedPseudoStates & FOCUS) !== 0;
  const isHoverStyledElement = (usedPseudoStates & HOVER) !== 0;

  let handlers: ?InteractionHandlers = null;
  if (isHoverStyledElement || isFocusStyledElement || isActiveStyledElement) {
    // Keep the same state if nothing changed, to avoid rendering again
    const setPseudoState = (nextState: Partial<PseudoState>) => {
      setState((prevState) => {
        const newState = { ...prevState, ...nextState };
        return shallowEqual(newState, prevState) ? prevState : newState;
      });
    };
    handlers = {} as InteractionHandlers;
    if (isHoverStyledElement) {
      handlers.onMouseEnter = () => setPseudoState({ mouseHover: true });
      handlers.onMouseLeave = () => setPseudoState({ mouseHover: false });
      handlers.onPointerEnter = () => setPseudoState({ pointerHover: true });
    }
    if (isFocusStyledElement) {
      handlers.onBlur = () => setPseudoState({ focus: false });
      handlers.onFocus = () => setPseudoState({ focus: true });
    }
    if (isActiveStyledElement) {
      handlers.onPointerCancel = () => setPseudoState({ active: false });
      handlers.onPointerDown = () => setPseudoState({ active: true });
      handlers.onPointerUp = () => setPseudoState({ active: false });
    }
    if (isHoverStyledElement || isActiveStyledElement) {
      handlers.onPointerLeave = () =>
        setPseudoState({ active: false, pointerHover: false });
    }
  }

  return {
    handlers,
    pseudoStates:
      (state.active ? ACTIVE : 0) |
      (state.focus ? FOCUS : 0) |
      (state.mouseHover || state.pointerHover ? HOVER : 0)
  };
}
