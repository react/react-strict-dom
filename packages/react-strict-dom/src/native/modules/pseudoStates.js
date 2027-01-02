/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict-local
 */

import type { SetElementState } from './useElementState';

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

export const ACTIVE = 1;
export const FOCUS = 2;
const MOUSE_HOVER = 4;
const POINTER_HOVER = 8;
// Either of them
export const HOVER: number = MOUSE_HOVER | POINTER_HOVER;

/**
 * The event handlers that update the pseudo-states of an element.
 * 'usedPseudoStates' are the ones that the element has styles for.
 */
export function getInteractionHandlers(
  usedPseudoStates: number,
  setState: SetElementState
): ?InteractionHandlers {
  if (usedPseudoStates === 0) {
    return null;
  }

  const update = (added: number, removed: number) => {
    setState((prevState) => {
      const pseudoStates = (prevState.pseudoStates | added) & ~removed;
      // Keep the same state if nothing changed, to avoid rendering again
      return pseudoStates === prevState.pseudoStates
        ? prevState
        : { ...prevState, pseudoStates };
    });
  };

  const usesActive = (usedPseudoStates & ACTIVE) !== 0;
  const usesFocus = (usedPseudoStates & FOCUS) !== 0;
  const usesHover = (usedPseudoStates & HOVER) !== 0;
  const handlers: InteractionHandlers = {};

  if (usesHover) {
    handlers.onMouseEnter = () => update(MOUSE_HOVER, 0);
    handlers.onMouseLeave = () => update(0, MOUSE_HOVER);
    handlers.onPointerEnter = () => update(POINTER_HOVER, 0);
  }
  if (usesFocus) {
    handlers.onBlur = () => update(0, FOCUS);
    handlers.onFocus = () => update(FOCUS, 0);
  }
  if (usesActive) {
    handlers.onPointerCancel = () => update(0, ACTIVE);
    handlers.onPointerDown = () => update(ACTIVE, 0);
    handlers.onPointerUp = () => update(0, ACTIVE);
  }
  if (usesHover || usesActive) {
    handlers.onPointerLeave = () => update(0, ACTIVE | POINTER_HOVER);
  }
  return handlers;
}
