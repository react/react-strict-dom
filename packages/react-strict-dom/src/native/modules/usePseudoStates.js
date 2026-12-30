/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict
 */

import type { Style } from '../../types/styles';

import * as React from 'react';
import { shallowEqual } from './shallowEqual';

type InteractionHandlers = {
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
  active: boolean,
  focus: boolean,
  hover: boolean,
  handlers: ?InteractionHandlers,
  setState: PseudoStateSetter
};

type PseudoState = Readonly<{
  active: boolean,
  focus: boolean,
  mouseHover: boolean,
  pointerHover: boolean
}>;

export type PseudoStateSetter = (
  nextState: (state: PseudoState) => PseudoState
) => void;

const initialState: PseudoState = {
  active: false,
  focus: false,
  mouseHover: false,
  pointerHover: false
};

// All the pseudo-states share one hook, as most elements don't use any
export function usePseudoStates(style: Style): Interaction {
  const [state, setState] = React.useState<PseudoState>(initialState);

  let isHoverStyledElement = false;
  let isFocusStyledElement = false;
  let isActiveStyledElement = false;

  for (const key in style) {
    const styleValue = style[key];
    if (styleValue != null && typeof styleValue === 'object') {
      if (styleValue.hasOwnProperty(':hover')) {
        isHoverStyledElement = true;
      }
      if (styleValue.hasOwnProperty(':focus')) {
        isFocusStyledElement = true;
      }
      if (styleValue.hasOwnProperty(':active')) {
        isActiveStyledElement = true;
      }
      if (
        isHoverStyledElement &&
        isFocusStyledElement &&
        isActiveStyledElement
      ) {
        break;
      }
    }
  }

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
    active: state.active,
    focus: state.focus,
    hover: state.mouseHover || state.pointerHover,
    handlers,
    setState
  };
}
