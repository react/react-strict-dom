/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict-local
 */

import type { ReactNativeProps } from '../../types/renderer.native';
import type { Style } from '../../types/styles';

import * as React from 'react';
import * as ReactNative from '../react-native';

import { hasElementChildren } from './ContextElement';
import { applyInheritedStyles } from './useStyleProps';

/**
 * React Native's Text is a component around its native component. It adds about
 * as much work as the native component itself, and most of it is for props that
 * most text doesn't have. This is true if it would only add the props below.
 *
 * Changing between Text and its native component creates a new native element, so
 * this is never true if that could be noticed: if there is a ref, or if there are
 * children that would lose their state.
 */
export function canUseNativeText(nativeProps: ReactNativeProps): boolean {
  const { children, numberOfLines, onPress, ref, style } = nativeProps;
  return (
    onPress == null &&
    ref == null &&
    (numberOfLines == null || numberOfLines >= 0) &&
    typeof style.fontWeight !== 'number' &&
    style.userSelect == null &&
    style.verticalAlign == null &&
    !hasElementChildren(children)
  );
}

/**
 * Adds the props that Text gives to its native component
 */
export function applyNativeTextProps(nativeProps: ReactNativeProps): void {
  const disabled = nativeProps.accessibilityState?.disabled;
  if (ReactNative.Platform.OS === 'ios') {
    nativeProps.accessible ??= true;
  } else if (ReactNative.Platform.OS === 'android') {
    nativeProps.accessible ??= false;
  }
  nativeProps.allowFontScaling = true;
  if (disabled != null) {
    nativeProps.disabled = disabled;
  }
  nativeProps.ellipsizeMode = 'tail';
}

type TextElement = Readonly<{
  NativeComponent: $FlowFixMe,
  nativeProps: ReactNativeProps
}>;

const cachedElements: WeakMap<Style, TextElement> = new WeakMap();

// The only styles are inherited, so text with the same parent styles shares them
function getTextElement(inheritedStyles: Style): TextElement {
  const cachedElement = cachedElements.get(inheritedStyles);
  if (cachedElement != null) {
    return cachedElement;
  }
  // React Native clips text by default
  const nativeProps = { style: { overflow: 'visible' } } as ReactNativeProps;
  applyInheritedStyles(nativeProps, inheritedStyles, {
    provideInheritableStyle: false,
    withInheritedStyle: true,
    withTextStyle: true
  });
  let NativeComponent: $FlowFixMe = ReactNative.Text;
  if (nativeProps.animated === true) {
    NativeComponent = ReactNative.Animated.Text;
  } else if (canUseNativeText(nativeProps)) {
    NativeComponent = ReactNative.NativeText;
    applyNativeTextProps(nativeProps);
  }
  const element = { NativeComponent, nativeProps };
  cachedElements.set(inheritedStyles, element);
  return element;
}

/**
 * React Native doesn't support strings within a View
 */
export function createTextElement(
  text: string,
  inheritedStyles: Style
): React.Node {
  const { NativeComponent, nativeProps } = getTextElement(inheritedStyles);
  return <NativeComponent {...nativeProps} children={text} />;
}
