/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict-local
 */

import type { CustomProperties } from '../../types/styles';
import type { ReactNativeProps } from '../../types/renderer.native';
import type { StrictProps as StrictPropsOriginal } from '../../types/StrictProps';
import type { Style } from '../../types/styles';
import type { DisplayInside, ElementContext } from './ContextElement';
import type { ElementStyleOptions, StyleResult } from './useStyleProps';
import type { StyleAnimationProps } from './styleAnimation';
import type { ElementState } from './useElementState';

import { getClickHandler } from './createClickHandler';
import { errorMsg, warnMsg } from '../../shared/logUtils';
import { isPropAllowed } from '../../shared/isPropAllowed';
import {
  extendCustomProperties,
  extendCustomPropertiesWithTheme
} from './ContextElement';
import { StyleCache } from './styleCache';
import { useStyleProps } from './useStyleProps';

type StrictProps = Readonly<{
  ...StrictPropsOriginal,
  children?: React.Node | ((nativeProps: ReactNativeProps) => React.Node)
}>;

/**
 * Props validation
 */
const unsupportedProps = new Set([
  'onBeforeInput',
  'onInvalid',
  'onSelect',
  'onSelectionChange'
]);

function validateStrictProps(props: StrictProps) {
  Object.keys(props).forEach((key) => {
    const isValidProp = isPropAllowed(key);
    const isUnsupportedProp = unsupportedProps.has(key);
    if (!isValidProp) {
      errorMsg(`invalid prop "${key}"`);
    }
    if (isUnsupportedProp) {
      warnMsg(`unsupported prop "${key}"`);
    }
  });
}

/**
 * Utility to merge event handlers. `a` and `b` receive different event shapes at
 * runtime but the merged handler forwards the same event to both for side effects.
 */
function combineEventHandlers<A, B>(
  a: ?(event: A) => void,
  b: ?(event: B) => void
): ?(event: B) => void {
  if (a == null) {
    return b;
  }
  return (e: B) => {
    if (typeof a === 'function') {
      a(e as $FlowFixMe);
    }
    if (typeof b === 'function') {
      b(e);
    }
  };
}

// The most common props. Most elements don't have others, and it takes time to
// read all of them.
function applyCommonProps(
  nativeProps: ReactNativeProps,
  { children, onClick }: StrictProps
): void {
  if (typeof children !== 'function') {
    nativeProps.children = children;
  }
  // TODO: remove once PointerEvent onClick is available
  if (onClick != null) {
    nativeProps.onPress = getClickHandler(onClick);
  }
}

function hasOtherProps(props: StrictProps): boolean {
  for (const key in props) {
    if (key !== 'children' && key !== 'onClick' && key !== 'style') {
      return true;
    }
  }
  return false;
}

// Plain (non-hook) helper so it can mutate the caller-owned `nativeProps` (built
// fresh each render by `useStyleProps`) without a defensive copy.
function applyHtmlProps(
  nativeProps: ReactNativeProps,
  props: StrictProps
): void {
  const {
    'aria-busy': ariaBusy,
    'aria-checked': ariaChecked,
    'aria-current': ariaCurrent,
    'aria-description': ariaDescription,
    'aria-disabled': ariaDisabled,
    'aria-expanded': ariaExpanded,
    'aria-hidden': ariaHidden,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    'aria-live': ariaLive,
    'aria-modal': ariaModal,
    'aria-posinset': ariaPosInSet,
    'aria-pressed': ariaPressed,
    'aria-selected': ariaSelected,
    'aria-setsize': ariaSetSize,
    'aria-valuemax': ariaValueMax,
    'aria-valuemin': ariaValueMin,
    'aria-valuenow': ariaValueNow,
    'aria-valuetext': ariaValueText,
    'data-testid': dataTestID,
    id,
    onBlur,
    onFocus,
    onGotPointerCapture,
    onLostPointerCapture,
    onMouseDown,
    onMouseEnter,
    onMouseLeave,
    onMouseOut,
    onMouseOver,
    onMouseUp,
    onPointerCancel,
    onPointerDown,
    onPointerEnter,
    onPointerLeave,
    onPointerMove,
    onPointerOut,
    onPointerOver,
    onPointerUp,
    onScroll,
    onTouchCancel,
    onTouchEnd,
    onTouchMove,
    onTouchStart,
    role,
    tabIndex
  } = props;

  /**
   * Resolve common props
   */

  if (ariaDescription != null) {
    nativeProps.accessibilityHint = ariaDescription;
  }
  if (ariaHidden != null) {
    nativeProps.accessibilityElementsHidden = ariaHidden;
    if (ariaHidden === true) {
      nativeProps.importantForAccessibility = 'no-hide-descendants';
    }
  }
  if (ariaLabel != null) {
    nativeProps.accessibilityLabel = ariaLabel;
  }
  if (ariaLabelledBy != null) {
    nativeProps.accessibilityLabelledBy = ariaLabelledBy?.split(/\s*,\s*/g);
  }
  if (ariaLive != null) {
    nativeProps.accessibilityLiveRegion =
      ariaLive === 'off' ? 'none' : ariaLive;
  }
  if (ariaModal != null) {
    nativeProps.accessibilityViewIsModal = ariaModal;
  }
  if (ariaPosInSet != null) {
    nativeProps.accessibilityPosInSet = ariaPosInSet;
  }
  const ariaRole = role;
  if (ariaRole) {
    nativeProps.role = ariaRole;
  }
  if (ariaSetSize != null) {
    nativeProps.accessibilitySetSize = ariaSetSize;
  }
  // React Native has no "pressed" or "current" accessibility state. They are
  // reported as the closest native equivalents: "checked" (how React Native
  // expects a toggle button to report its state) and "selected" (how native
  // platforms mark the current item of a set, e.g., the current tab).
  // 'aria-checked' and 'aria-selected' take precedence.
  let checked = ariaChecked;
  if (checked == null && ariaPressed != null) {
    checked = ariaPressed;
  }
  let selected = ariaSelected;
  if (selected == null && ariaCurrent != null) {
    selected = ariaCurrent !== false;
  }
  if (
    ariaBusy != null ||
    checked != null ||
    ariaDisabled != null ||
    ariaExpanded != null ||
    selected != null
  ) {
    nativeProps.accessibilityState = {
      busy: ariaBusy,
      checked,
      disabled: ariaDisabled,
      expanded: ariaExpanded,
      selected
    };
  }
  if (
    ariaValueMax != null ||
    ariaValueMin != null ||
    ariaValueNow != null ||
    ariaValueText != null
  ) {
    nativeProps.accessibilityValue = {
      max: ariaValueMax,
      min: ariaValueMin,
      now: ariaValueNow,
      text: ariaValueText
    };
  }
  if (dataTestID != null) {
    nativeProps.testID = dataTestID;
  }
  if (id != null) {
    nativeProps.nativeID = id;
  }
  if (tabIndex != null) {
    nativeProps.focusable = !tabIndex;
  }

  // Events

  if (onBlur != null) {
    nativeProps.onBlur = combineEventHandlers(nativeProps.onBlur, onBlur);
  }
  if (onFocus != null) {
    nativeProps.onFocus = combineEventHandlers(nativeProps.onFocus, onFocus);
  }
  if (onGotPointerCapture != null) {
    nativeProps.onGotPointerCapture = onGotPointerCapture;
  }
  if (onLostPointerCapture != null) {
    nativeProps.onLostPointerCapture = onLostPointerCapture;
  }
  if (onMouseDown != null) {
    nativeProps.onMouseDown = onMouseDown;
  }
  if (onMouseEnter != null) {
    nativeProps.onMouseEnter = combineEventHandlers(
      nativeProps.onMouseEnter,
      onMouseEnter
    );
  }
  if (onMouseLeave != null) {
    nativeProps.onMouseLeave = combineEventHandlers(
      nativeProps.onMouseLeave,
      onMouseLeave
    );
  }
  if (onMouseOut != null) {
    nativeProps.onMouseOut = onMouseOut;
  }
  if (onMouseOver != null) {
    nativeProps.onMouseOver = onMouseOver;
  }
  if (onMouseUp != null) {
    nativeProps.onMouseUp = onMouseUp;
  }
  if (onPointerCancel != null) {
    nativeProps.onPointerCancel = combineEventHandlers(
      nativeProps.onPointerCancel,
      onPointerCancel
    );
  }
  if (onPointerDown != null) {
    nativeProps.onPointerDown = combineEventHandlers(
      nativeProps.onPointerDown,
      onPointerDown
    );
  }
  if (onPointerEnter != null) {
    nativeProps.onPointerEnter = combineEventHandlers(
      nativeProps.onPointerEnter,
      onPointerEnter
    );
  }
  if (onPointerLeave != null) {
    nativeProps.onPointerLeave = combineEventHandlers(
      nativeProps.onPointerLeave,
      onPointerLeave
    );
  }
  if (onPointerMove != null) {
    nativeProps.onPointerMove = onPointerMove;
  }
  if (onPointerOut != null) {
    nativeProps.onPointerOut = onPointerOut;
  }
  if (onPointerOver != null) {
    nativeProps.onPointerOver = onPointerOver;
  }
  if (onPointerUp != null) {
    nativeProps.onPointerUp = combineEventHandlers(
      nativeProps.onPointerUp,
      onPointerUp
    );
  }
  if (onScroll != null) {
    nativeProps.onScroll = onScroll;
  }
  if (onTouchCancel != null) {
    nativeProps.onTouchCancel = onTouchCancel;
  }
  if (onTouchEnd != null) {
    nativeProps.onTouchEnd = onTouchEnd;
  }
  if (onTouchMove != null) {
    nativeProps.onTouchMove = onTouchMove;
  }
  if (onTouchStart != null) {
    nativeProps.onTouchStart = onTouchStart;
  }
}

/**
 * A button with 'aria-pressed' is a toggle button. React Native can only
 * express that through 'accessibilityRole', which is ignored if 'role' is set.
 * Must be called after the element's default role has been resolved.
 */
export function applyToggleButtonRole(
  nativeProps: ReactNativeProps,
  props: StrictProps
): void {
  if (nativeProps.role === 'button' && props['aria-pressed'] != null) {
    delete nativeProps.role;
    nativeProps.accessibilityRole = 'togglebutton';
  }
}

/**
 * Produces the relevant React Native props to implement the global HTML props.
 */
type ReturnType = {
  animation: ?StyleAnimationProps,
  customProperties: CustomProperties,
  displayInside: DisplayInside,
  nativeProps: ReactNativeProps,
  inheritableStyle: ?Style,
  state: ElementState
};

const styleCache: StyleCache<StyleResult> = new StyleCache();

export function useNativeProps(
  defaultProps: ?StrictProps,
  props: StrictProps,
  context: ElementContext,
  elementOptions: ElementStyleOptions
): ReturnType {
  if (__DEV__) {
    validateStrictProps(props);
  }

  const { dir, hidden, style } = props;

  /**
   * Resolve style props
   */

  const entry = styleCache.getEntry(defaultProps?.style, style);
  const { theme } = entry;
  let { customProperties } = context;
  if (theme != null) {
    customProperties = entry.isStatic
      ? extendCustomPropertiesWithTheme(customProperties, theme)
      : extendCustomProperties(customProperties, theme);
  }

  const { animation, displayInside, nativeProps, inheritableStyle, state } =
    useStyleProps(entry, context, elementOptions, {
      customProperties,
      isHidden: Boolean(hidden) && hidden !== 'until-found',
      writingDirection: dir
    });

  applyCommonProps(nativeProps, props);
  if (hasOtherProps(props)) {
    applyHtmlProps(nativeProps, props);
  }

  return {
    animation,
    customProperties,
    displayInside,
    nativeProps,
    inheritableStyle,
    state
  };
}
