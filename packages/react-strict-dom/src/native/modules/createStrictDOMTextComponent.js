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
  ReactNativeProps
} from '../../types/renderer.native';
import type { StrictProps as StrictPropsOriginal } from '../../types/StrictProps';

import * as React from 'react';
import * as ReactNative from '../react-native';

import {
  hasElementChildren,
  ProvideElementContext,
  useElementContext
} from './ContextElement';
import { StyleAnimation } from './styleAnimation';
import { createClickHandler } from './createClickHandler';
import { openLink } from './openLink';
import { applyToggleButtonRole, useNativeProps } from './useNativeProps';
import { useStrictDOMElement } from './useStrictDOMElement';

type StrictProps = Readonly<{
  ...StrictPropsOriginal,
  children?: React.Node | ((nativeProps: ReactNativeProps) => React.Node)
}>;

// Plain (non-hook) helper so it can mutate the caller-owned `nativeProps`
// without a defensive copy (a hook may not mutate its own return value).
function applyTextProps(
  nativeProps: ReactNativeProps,
  props: StrictProps,
  tagName: string,
  elementRef: ?CallbackRef<HostInstance>
): void {
  const { href, label, onClick } = props;

  // Tag-specific props

  if (tagName === 'a') {
    nativeProps.role ??= 'link';
    if (href != null) {
      nativeProps.onPress = createClickHandler(onClick, () => openLink(href));
    }
  } else if (tagName === 'br') {
    nativeProps.children = '\n';
  } else if (
    tagName === 'h1' ||
    tagName === 'h2' ||
    tagName === 'h3' ||
    tagName === 'h4' ||
    tagName === 'h5' ||
    tagName === 'h6'
  ) {
    nativeProps.role ??= 'heading';
  } else if (tagName === 'option') {
    nativeProps.children = label;
  }

  // Component-specific props

  if (elementRef != null) {
    nativeProps.ref = elementRef;
  }

  // Workaround: Android doesn't support ellipsis truncation if Text is selectable
  // See #136
  const disableUserSelect =
    ReactNative.Platform.OS === 'android' &&
    nativeProps.numberOfLines != null &&
    nativeProps.style.userSelect !== 'none';

  // $FlowExpectedError[unsafe-object-assign]
  nativeProps.style = Object.assign(
    nativeProps.style,
    disableUserSelect ? { userSelect: 'none' } : null
  );

  // Native components historically clip text. Opt into web-style default of
  // visible overflow by default
  if (nativeProps.style.overflow == null) {
    nativeProps.style.overflow = 'visible';
  }
}

export function createStrictDOMTextComponent<T, P extends StrictProps>(
  tagName: string,
  defaultProps?: P
): component(ref?: React.RefSetter<T>, ...P) {
  component Component(ref?: React.RefSetter<T>, ...props: P) {
    let NativeComponent:
      | typeof ReactNative.Text
      | typeof ReactNative.Animated.Text = ReactNative.Text;
    const context = useElementContext();
    const elementRef = useStrictDOMElement<T>(ref, {
      tagName,
      viewportScale: context.viewportScale
    });

    /**
     * Resolve global HTML and style props
     */

    const { animation, customProperties, nativeProps, inheritableStyle } =
      useNativeProps(defaultProps, props, context, {
        provideInheritableStyle:
          (tagName !== 'br' && tagName !== 'option') ||
          hasElementChildren(props.children),
        withInheritedStyle: true,
        withTextStyle: true
      });

    applyTextProps(nativeProps, props, tagName, elementRef);
    applyToggleButtonRole(nativeProps, props);

    // Use Animated components if necessary
    if (nativeProps.animated === true) {
      NativeComponent = ReactNative.Animated.Text;
    }

    /**
     * Construct tree
     */

    const provideContext = (node: React.Node) => (
      <ProvideElementContext
        children={node}
        customProperties={customProperties}
        inheritableStyle={inheritableStyle}
      />
    );

    // The context is provided within the native element, so that the element isn't
    // remounted if its children are added later
    const children = hasElementChildren(nativeProps.children)
      ? provideContext(nativeProps.children)
      : nativeProps.children;

    let element: React.Node =
      typeof props.children === 'function' ? (
        // $FlowFixMe[incompatible-use] - Flow thinks React.Node could be a function.
        provideContext(props.children(nativeProps))
      ) : (
        // strict-dom's wide ReactNativeProps spreads onto RN's exact Text
        // props; harmless extras are ignored at runtime.
        // $FlowFixMe[incompatible-type]
        <NativeComponent {...nativeProps} children={children} />
      );

    if (animation != null) {
      element = <StyleAnimation {...animation}>{element}</StyleAnimation>;
    }

    return element;
  }

  // eslint-disable-next-line no-unreachable
  Component.displayName = `html.${tagName}`;
  return Component;
}
