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
import type { DisplayInside } from './ContextElement';
import type { ElementStyleOptions } from './useStyleProps';

import * as React from 'react';
import * as ReactNative from '../react-native';

import {
  hasElementChildren,
  ProvideElementContext,
  useElementContext
} from './ContextElement';
import { StyleAnimation } from './styleAnimation';
import { applyNativeTextProps, canUseNativeText } from './nativeText';
import { createClickHandler } from './createClickHandler';
import { openLink } from './openLink';
import { applyToggleButtonRole, useNativeProps } from './useNativeProps';
import { useStrictDOMElement } from './useStrictDOMElement';

type StrictProps = Readonly<{
  ...StrictPropsOriginal,
  children?: React.Node | ((nativeProps: ReactNativeProps) => React.Node)
}>;

function applyElementStyle(nativeProps: ReactNativeProps): DisplayInside {
  const { numberOfLines, style } = nativeProps;

  // Workaround: Android doesn't support ellipsis truncation if Text is selectable
  // See #136
  if (ReactNative.Platform.OS === 'android' && numberOfLines != null) {
    style.userSelect = 'none';
  }

  // Native components historically clip text. Opt into web-style default of
  // visible overflow by default
  style.overflow ??= 'visible';

  return 'flow';
}

const styleOptions: ElementStyleOptions = {
  applyElementStyle,
  provideInheritableStyle: true,
  withInheritedStyle: true,
  withTextStyle: true
};

const styleOptionsWithoutChildren: ElementStyleOptions = {
  ...styleOptions,
  provideInheritableStyle: false
};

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
}

export function createStrictDOMTextComponent<T, P extends StrictProps>(
  tagName: string,
  defaultProps?: P
): component(ref?: React.RefSetter<T>, ...P) {
  component Component(ref?: React.RefSetter<T>, ...props: P) {
    let NativeComponent:
      | typeof ReactNative.Text
      | typeof ReactNative.NativeText
      | typeof ReactNative.Animated.Text = ReactNative.Text;
    const hasTextAncestor = React.useContext(ReactNative.TextAncestorContext);
    const context = useElementContext();

    /**
     * Resolve global HTML and style props
     */

    const {
      animation,
      customProperties,
      nativeProps,
      inheritableStyle,
      state
    } = useNativeProps(
      defaultProps,
      props,
      context,
      (tagName !== 'br' && tagName !== 'option') ||
        hasElementChildren(props.children)
        ? styleOptions
        : styleOptionsWithoutChildren
    );

    const elementRef = useStrictDOMElement(state, ref, {
      tagName,
      viewportScale: context.viewportScale
    });

    applyTextProps(nativeProps, props, tagName, elementRef);
    applyToggleButtonRole(nativeProps, props);

    // Use Animated components if necessary
    if (nativeProps.animated === true) {
      NativeComponent = ReactNative.Animated.Text;
    } else if (
      // Text within other text has a different native component
      !hasTextAncestor &&
      typeof props.children !== 'function' &&
      canUseNativeText(nativeProps)
    ) {
      NativeComponent = ReactNative.NativeText;
      applyNativeTextProps(nativeProps);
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
