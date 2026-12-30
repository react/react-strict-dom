/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict-local
 */

import type { CustomProperties, Style } from '../../types/styles';
import type {
  ReactNativeProps,
  ReactNativeStyle,
  ReactNativeStyleValue,
  StyleEnvironment
} from '../../types/renderer.native';
import type { StyleEffects } from './renderWithStyleEffects';

import * as css from '../css';

import { getStyleEnvironment } from './StyleEnvironment';
import { useInheritedStyles } from './ContextInheritedStyles';
import { usePseudoStates } from './usePseudoStates';
import {
  getTransitionProperties,
  useStyleTransition
} from './useStyleTransition';
import { useViewportScale } from './ContextViewportScale';

const inheritedProperties: ReadonlyArray<string> = [
  'color',
  'cursor',
  'fontFamily',
  'fontSize',
  'fontStyle',
  'fontVariant',
  'fontWeight',
  'letterSpacing',
  'lineHeight',
  'textAlign',
  'textDecorationColor',
  'textDecorationLine',
  'textDecorationStyle',
  'textIndent',
  'textTransform',
  'whiteSpace',
  'writingDirection'
];

type EventHandlerName =
  | 'onBlur'
  | 'onFocus'
  | 'onMouseEnter'
  | 'onMouseLeave'
  | 'onPointerCancel'
  | 'onPointerDown'
  | 'onPointerEnter'
  | 'onPointerLeave'
  | 'onPointerUp';

const eventHandlerNames: ReadonlyArray<EventHandlerName> = [
  'onBlur',
  'onFocus',
  'onMouseEnter',
  'onMouseLeave',
  'onPointerCancel',
  'onPointerDown',
  'onPointerEnter',
  'onPointerLeave',
  'onPointerUp'
];

type InheritedStyleOptions = Readonly<{
  provideInheritableStyle: boolean,
  transitionProperty?: ?ReactNativeStyleValue,
  withTextStyle: boolean,
  withInheritedStyle: boolean
}>;

type StyleOptions = {
  customProperties: ?CustomProperties,
  provideInheritableStyle: boolean,
  withTextStyle: boolean,
  withInheritedStyle: boolean,
  writingDirection?: ?('auto' | 'ltr' | 'rtl')
};

const emptyObject = {};

/**
 * Unitless lineHeight acts as a fontSize multiplier. It is only fully resolved
 * at the point at which an element is being styled, so that inherited values
 * remain correct rather than being prematurely resolved to pixel values.
 * Note: this mutates the input.
 */
function resolveUnitlessLineHeight(style: ReactNativeStyle): ReactNativeStyle {
  if (typeof style?.lineHeight === 'string') {
    const fontSize = typeof style?.fontSize === 'number' ? style.fontSize : 16;
    style.lineHeight = parseFloat(style.lineHeight) * fontSize;
  }
  return style;
}

/**
 * Produces the relevant React Native props to implement the given styles, and any
 * inheritable text styles that may be required.
 */
export function useStyleProps(
  flatStyle: Style,
  options: StyleOptions
): {
  nativeProps: ReactNativeProps,
  inheritableStyle: ?Style,
  styleEffects: ?StyleEffects
} {
  const {
    customProperties,
    provideInheritableStyle,
    withTextStyle,
    withInheritedStyle,
    writingDirection: dir
  } = options;

  const { scale: viewportScale } = useViewportScale();
  const inheritedStyles = useInheritedStyles();
  const { active, focus, hover, handlers, setState } =
    usePseudoStates(flatStyle);

  // Track if any of the styles depend on the environment
  let environment: ?StyleEnvironment = null;
  const getEnvironment = () => {
    environment = getStyleEnvironment();
    return environment;
  };

  // Get the computed style props
  const styleProps = css.props.call(
    {
      active,
      customProperties: customProperties ?? emptyObject,
      focus,
      getEnvironment,
      hover,
      inheritedFontSize:
        typeof inheritedStyles.fontSize === 'number'
          ? inheritedStyles.fontSize
          : undefined,
      viewportScale
    },
    flatStyle
  );

  if (handlers != null) {
    for (const handler of eventHandlerNames) {
      const handlerValue = handlers[handler];
      if (handlerValue != null) {
        styleProps[handler] = handlerValue;
      }
    }
  }

  // Polyfill 'dir'
  if (dir != null) {
    if (dir !== 'auto' && styleProps.style.direction == null) {
      styleProps.style.direction = dir;
    }
    styleProps.style.writingDirection = dir;
  }

  // Polyfill CSS transitions
  const { transitionProperty } = styleProps.style;
  const [styleWithAnimations, transition] = useStyleTransition(
    styleProps.style
  );
  if (styleProps.style !== styleWithAnimations) {
    // This is an internal prop used to track components that need Animated renderers
    styleProps.animated = true;
    styleProps.style = styleWithAnimations;
  }

  const inheritableStyle = applyInheritedStyles(styleProps, inheritedStyles, {
    provideInheritableStyle,
    transitionProperty,
    withInheritedStyle,
    withTextStyle
  });

  return {
    nativeProps: styleProps,
    inheritableStyle,
    styleEffects:
      environment != null || transition != null
        ? { environment, setState, transition }
        : null
  };
}

/**
 * Merges the inherited styles into the style of `styleProps`, and returns the
 * styles that children inherit.
 */
export function applyInheritedStyles(
  styleProps: ReactNativeProps,
  inheritedStyles: Style,
  options: InheritedStyleOptions
): ?Style {
  const {
    provideInheritableStyle,
    transitionProperty,
    withInheritedStyle,
    withTextStyle
  } = options;

  // These values are already computed
  const {
    color: inheritedColor,
    cursor: inheritedCursor,
    fontFamily: inheritedFontFamily,
    fontSize: inheritedFontSize,
    fontStyle: inheritedFontStyle,
    fontVariant: inheritedFontVariant,
    fontWeight: inheritedFontWeight,
    letterSpacing: inheritedLetterSpacing,
    lineHeight: inheritedLineHeight,
    textAlign: inheritedTextAlign,
    textDecorationColor: inheritedTextDecorationColor,
    textDecorationLine: inheritedTextDecorationLine,
    textDecorationStyle: inheritedTextDecorationStyle,
    textIndent: inheritedTextIndent,
    textTransform: inheritedTextTransform,
    transitionProperty: inheritedTransitionProperty,
    whiteSpace: inheritedWhiteSpace,
    writingDirection: inheritedWritingDirection
  } = inheritedStyles;

  // Create inherited values lookup for performance
  const inheritedValues: Readonly<{ [string]: ?ReactNativeStyleValue }> = {
    color: inheritedColor,
    cursor: inheritedCursor,
    fontFamily: inheritedFontFamily,
    fontSize: inheritedFontSize,
    fontStyle: inheritedFontStyle,
    fontVariant: inheritedFontVariant,
    fontWeight: inheritedFontWeight,
    letterSpacing: inheritedLetterSpacing,
    lineHeight: inheritedLineHeight,
    textAlign: inheritedTextAlign,
    textDecorationColor: inheritedTextDecorationColor,
    textDecorationLine: inheritedTextDecorationLine,
    textDecorationStyle: inheritedTextDecorationStyle,
    textIndent: inheritedTextIndent,
    textTransform: inheritedTextTransform,
    whiteSpace: inheritedWhiteSpace,
    writingDirection: inheritedWritingDirection
  };

  const inheritableStyle: ReactNativeStyle = {};
  const viewStyle: ReactNativeStyle = {};
  let hasInheritableStyle = false;

  for (const key of inheritedProperties) {
    const value = styleProps.style[key];
    const inheritedValue = inheritedValues[key];

    let val = value;
    if (
      (withInheritedStyle && value == null) ||
      value === 'inherit' ||
      value === 'unset'
    ) {
      val = inheritedValue;
      if (val != null && inheritedTransitionProperty != null && withTextStyle) {
        styleProps.animated = true;
      }
    }
    if (val != null) {
      hasInheritableStyle = true;
      inheritableStyle[key] = val;
      styleProps.style[key] = val;
    }
  }

  // Copy non-inherited properties to viewStyle
  if (hasInheritableStyle) {
    for (const key in styleProps.style) {
      if (!Object.hasOwn(inheritedValues, key)) {
        viewStyle[key] = styleProps.style[key];
      }
    }
    if (withTextStyle === true) {
      const textStyle =
        provideInheritableStyle === true
          ? { ...inheritableStyle }
          : inheritableStyle;
      // $FlowExpectedError[unsafe-object-assign]
      Object.assign(viewStyle, resolveUnitlessLineHeight(textStyle));
    }
    styleProps.style = viewStyle;
    // Tell descendants to use Animated renderers before the transition starts.
    // Switching during a press would remount them and lose the 'pointerup' event.
    if (
      getTransitionProperties(transitionProperty)?.some((property) =>
        Object.hasOwn(inheritableStyle, property)
      )
    ) {
      inheritableStyle.transitionProperty = transitionProperty;
    }
  }

  return hasInheritableStyle && provideInheritableStyle === true
    ? // Cast the owned, mutable RN-style object to StyleX's read-only `Style`
      // type expected by the inherited-style subsystem.
      (inheritableStyle as $FlowFixMe)
    : null;
}
