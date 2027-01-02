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
import type { StrictReactDOMImageProps } from '../../types/StrictReactDOMImageProps';
import type { Styles } from '../../types/styles';
import type { ElementStyleOptions } from './useStyleProps';

import * as React from 'react';
import * as ReactNative from '../react-native';

import { StyleAnimation } from './styleAnimation';
import { useElementContext } from './ContextElement';
import { useNativeProps } from './useNativeProps';
import { useStrictDOMElement } from './useStrictDOMElement';
import * as css from '../css';

const styleOptions: ElementStyleOptions = {
  provideInheritableStyle: false,
  withInheritedStyle: false,
  withTextStyle: false
};

const MAX_SIZES = 100;
const sizeStyles: Map<string, Styles> = new Map();

// Images with the same size share a style, so that the result of resolving it is
// cached
function getSizeStyle(width: number, height: number): Styles {
  const key = `${width},${height}`;
  let style = sizeStyles.get(key);
  if (style == null) {
    if (sizeStyles.size >= MAX_SIZES) {
      sizeStyles.clear();
    }
    style = css.create({
      size: { aspectRatio: width / height, height, width }
    }).size;
    sizeStyles.set(key, style);
  }
  return style;
}

// Plain (non-hook) helper so it can mutate the caller-owned `nativeProps`
// without a defensive copy (a hook may not mutate its own return value).
function applyImageProps(
  nativeProps: ReactNativeProps,
  props: StrictReactDOMImageProps,
  elementRef: ?CallbackRef<HostInstance>
): void {
  const {
    alt,
    crossOrigin,
    height,
    onError,
    onLoad,
    referrerPolicy,
    src,
    srcSet,
    width
  } = props;

  // Tag-specific props

  if (alt != null) {
    nativeProps.alt = alt;
  }
  if (crossOrigin != null) {
    nativeProps.crossOrigin = crossOrigin;
  }
  if (height != null) {
    nativeProps.height = height;
  }
  if (onError != null) {
    nativeProps.onError = function () {
      onError({
        type: 'error'
      });
    };
  }
  if (onLoad != null) {
    nativeProps.onLoad = function (e) {
      const { source } = e.nativeEvent;
      onLoad({
        target: {
          naturalHeight: source?.height,
          naturalWidth: source?.width
        },
        type: 'load'
      });
    };
  }
  if (referrerPolicy != null) {
    nativeProps.referrerPolicy = referrerPolicy;
  }
  if (src != null) {
    nativeProps.src = src;
  }
  if (srcSet != null) {
    nativeProps.srcSet = srcSet;
  }
  if (width != null) {
    nativeProps.width = width;
  }

  // Component-specific props

  // RN Image fades in over 300ms on Android by default. That is not a web
  // behavior, so disable it. CSS transitions can still animate opacity.
  nativeProps.fadeDuration = 0;

  if (elementRef != null) {
    nativeProps.ref = elementRef;
  }
}

export function createStrictDOMImageComponent<
  T,
  P extends StrictReactDOMImageProps
>(
  tagName: string,
  _defaultProps?: P
): component(ref?: React.RefSetter<T>, ...P) {
  component Component(ref: React.RefSetter<T>, ...props: P) {
    let NativeComponent:
      | typeof ReactNative.Image
      | typeof ReactNative.Animated.Image = ReactNative.Image;
    const context = useElementContext();

    const { height, width } = props;

    /**
     * Resolve global HTML and style props
     */

    const defaultProps =
      height != null && width != null
        ? {
            style: [_defaultProps?.style, getSizeStyle(width, height)]
          }
        : _defaultProps;

    const { animation, nativeProps, state } = useNativeProps(
      defaultProps,
      props,
      context,
      styleOptions
    );

    const elementRef = useStrictDOMElement(state, ref, {
      tagName,
      viewportScale: context.viewportScale
    });

    applyImageProps(nativeProps, props, elementRef);

    // Use Animated components if necessary
    if (nativeProps.animated === true) {
      NativeComponent = ReactNative.Animated.Image;
    }

    let element: React.Node =
      typeof props.children === 'function' ? (
        // $FlowFixMe[incompatible-use] - Flow thinks React.Node could be a function.
        props.children(nativeProps)
      ) : (
        // strict-dom's wide ReactNativeProps spreads onto RN's exact
        // ImageProps; harmless extras are ignored at runtime.
        // $FlowFixMe[incompatible-use]
        <NativeComponent {...nativeProps} />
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
