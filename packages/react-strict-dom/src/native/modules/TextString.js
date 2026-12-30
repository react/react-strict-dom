/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict-local
 */

import * as React from 'react';
import * as ReactNative from '../react-native';

import { useCustomProperties } from './ContextCustomProperties';
import { useStyleProps } from './useStyleProps';

type Props = Readonly<{|
  children: string
|}>;

// React Native clips text by default
const defaultStyle = { overflow: 'visible' };

export function TextString(props: Props): React.Node {
  const { children } = props;

  const customProperties = useCustomProperties();

  const { nativeProps } = useStyleProps(defaultStyle, {
    customProperties,
    provideInheritableStyle: false,
    withInheritedStyle: true,
    withTextStyle: true
  });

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
