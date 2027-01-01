/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict-local
 */

import type { GestureResponderEvent } from '../../types/renderer.native';
import type { StrictClickEvent } from '../../types/StrictReactDOMEvents';

/**
 * Creates an 'onPress' handler that calls 'onClick' with a click event. The
 * default action is what the element does when it is clicked (e.g., a link opens
 * its URL), unless 'onClick' calls 'event.preventDefault()'.
 */
export function createClickHandler(
  onClick: ?(event: StrictClickEvent) => void,
  defaultAction?: () => unknown
): (e: GestureResponderEvent) => void {
  return function (e: GestureResponderEvent) {
    if (onClick != null) {
      const { nativeEvent } = e;
      const nativeClickEvent: unknown = nativeEvent;
      let altKey = false;
      let ctrlKey = false;
      let metaKey = false;
      let shiftKey = false;
      let button = 0;
      if (nativeClickEvent != null) {
        if (typeof nativeClickEvent.altKey === 'boolean') {
          altKey = nativeClickEvent.altKey;
        }
        if (typeof nativeClickEvent.ctrlKey === 'boolean') {
          ctrlKey = nativeClickEvent.ctrlKey;
        }
        if (typeof nativeClickEvent.metaKey === 'boolean') {
          metaKey = nativeClickEvent.metaKey;
        }
        if (typeof nativeClickEvent.shiftKey === 'boolean') {
          shiftKey = nativeClickEvent.shiftKey;
        }
        if (typeof nativeClickEvent.button === 'number') {
          button = nativeClickEvent.button;
        }
      }
      const getModifierState = (key: string): boolean => {
        switch (key) {
          case 'Alt':
            return altKey;
          case 'Control':
            return ctrlKey;
          case 'Meta':
            return metaKey;
          case 'Shift':
            return shiftKey;
          default:
            return false;
        }
      };
      const event: { ...StrictClickEvent } = {
        altKey,
        button,
        ctrlKey,
        defaultPrevented: false,
        getModifierState,
        metaKey,
        pageX: nativeEvent.pageX,
        pageY: nativeEvent.pageY,
        preventDefault() {
          event.defaultPrevented = true;
        },
        shiftKey,
        stopPropagation() {},
        type: 'click'
      };
      onClick(event);
      if (event.defaultPrevented) {
        return;
      }
    }
    if (defaultAction != null) {
      defaultAction();
    }
  };
}

const clickHandlers: WeakMap<
  (event: StrictClickEvent) => void,
  (e: GestureResponderEvent) => void
> = new WeakMap();

/**
 * Returns the same 'onPress' handler each time it is given the same 'onClick'.
 * React Native does less work if the handler hasn't changed.
 */
export function getClickHandler(
  onClick: (event: StrictClickEvent) => void
): (e: GestureResponderEvent) => void {
  let handler = clickHandlers.get(onClick);
  if (handler == null) {
    handler = createClickHandler(onClick);
    clickHandlers.set(onClick, handler);
  }
  return handler;
}
