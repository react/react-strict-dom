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

import { applyInheritedStyles } from './useStyleProps';

type Props = Readonly<{
  children: string,
  inheritedStyles: Style
}>;

const cachedProps: WeakMap<Style, ReactNativeProps> = new WeakMap();

// The only styles are inherited, so text with the same parent styles shares them
function getTextProps(inheritedStyles: Style): ReactNativeProps {
  let nativeProps = cachedProps.get(inheritedStyles);
  if (nativeProps == null) {
    // React Native clips text by default
    nativeProps = { style: { overflow: 'visible' } } as ReactNativeProps;
    applyInheritedStyles(nativeProps, inheritedStyles, {
      provideInheritableStyle: false,
      withInheritedStyle: true,
      withTextStyle: true
    });
    cachedProps.set(inheritedStyles, nativeProps);
  }
  return nativeProps;
}

export function TextString(props: Props): React.Node {
  const { children, inheritedStyles } = props;
  const nativeProps = getTextProps(inheritedStyles);

  const NativeComponent =
    nativeProps.animated === true
      ? ReactNative.Animated.Text
      : ReactNative.Text;

  return (
    // strict-dom's wide ReactNativeProps spreads onto RN's exact TextProps;
    // harmless extras are ignored at runtime.
    // $FlowFixMe[incompatible-type]
    <NativeComponent {...nativeProps} children={children} />
  );
}
